# Email setup: Amazon SES for HCS@horsecaresolutions.com

This guide switches on HCS's email, step by step. Afterwards:

- the **landing page's contact form** files each message in the admin
  website's **Inbox** and emails the sender a confirmation;
- **members** write from the app (menu → **Messages**) and get answers in the
  app and by email;
- anyone emailing **HCS@horsecaresolutions.com** from Gmail, Outlook or
  anywhere else lands in the same Inbox;
- every answer an admin writes in the Inbox is emailed from
  `HCS@horsecaresolutions.com`, in the same thread in the person's mailbox,
  and their reply comes back into the same conversation.

Amazon SES sends and receives the email. There are no mailboxes to pay for:
the Inbox is the only place HCS's email is read.

Nothing breaks before this is done. The form and the app still reach the
Inbox, and the API only logs who it *would* have emailed. So you can deploy
first and set up email afterwards.

Expect about an hour of work, plus waiting for DNS (minutes to a few hours)
and for AWS to approve production sending (usually about a day).

## How it fits together

```
 Someone's mailbox ── HCS@horsecaresolutions.com ──► SES (MX record)
                                                      ├──► S3  hcs-inbound-mail   (the email itself; deleted once read)
                                                      └──► SNS hcs-inbound ──► POST https://api.…/mail/inbound ──► Inbox

 Inbox answer ──► API outbox (retries if SES is busy) ──► SES ──► the person's mailbox
                                                          └──► SNS hcs-ses-events ──► POST https://api.…/mail/events
                                                                                       (Delivered / Bounced / Complaint)

 Landing page form ──► POST https://api.…/contact ──► Inbox + confirmation email to the sender
```

The code is in [`backend/src/messages/`](backend/src/messages/); the admin
Inbox in [`admin/src/app/(admin)/inbox/`](admin/src/app/(admin)/inbox/).

## Before you start

You need:

- [ ] The server running, as in [DEPLOYMENT.md](DEPLOYMENT.md) steps 1–6,
      with the API reachable at its `API_SITE` (below:
      `api.horsecaresolutions.com`).
- [ ] An AWS account you can sign in to as an administrator.
- [ ] Access to the DNS records of `horsecaresolutions.com` (at the
      registrar, or Cloudflare if the domain's DNS is there).
- [ ] The AWS CLI on any computer (`aws configure` with an administrator's
      keys), for three commands. AWS CloudShell, in the console's top bar,
      already has it.

Then pick a **region** and use it for everything below (SES, S3, SNS). It
must be one where SES **receives** email. `eu-west-1` (Ireland),
`us-east-1` and `us-west-2` always have, and since 2023 so do others,
e.g. `eu-central-1` (Frankfurt) and `eu-west-2` (London). Check the
current list under "Email receiving" in
[SES endpoints and quotas](https://docs.aws.amazon.com/general/latest/gr/ses.html).
The server's own region is a good choice.

Fill in this table as you go; step 9 needs all of it:

| Value | Where it comes from | Yours |
|---|---|---|
| `<region>` | chosen above, e.g. `eu-west-1` | |
| `<account-id>` | 12 digits, top right of the AWS console | |
| inbound topic ARN | step 5 | |
| events topic ARN | step 5 | |

> **Cloudflare DNS?** Add every record below as **DNS only** (grey cloud).
> Proxied (orange) records break DKIM and mail delivery.

---

## 1. Let SES send as horsecaresolutions.com

1. AWS console → **Amazon SES** (check the region, top right) →
   **Configuration: Identities** → **Create identity** → **Domain** →
   `horsecaresolutions.com`.
   - Leave **Easy DKIM**, **RSA_2048_BIT** on, and **Publish DNS records to
     Route53** on only if the domain's DNS is in Route 53.
   - Tick **Use a custom MAIL FROM domain** → `mail` (making
     `mail.horsecaresolutions.com`), **Behavior on MX failure**: *Use default
     MAIL FROM domain*.
2. SES shows the DNS records to publish. Add each one at the DNS provider
   **exactly** as shown (copy and paste, don't retype):

   | Type | Name | Value | Why |
   |---|---|---|---|
   | CNAME ×3 | `…._domainkey.horsecaresolutions.com` | `….dkim.amazonses.com` | DKIM: proves the email really is HCS's |
   | MX | `mail.horsecaresolutions.com` | `10 feedback-smtp.<region>.amazonses.com` | where bounces go |
   | TXT | `mail.horsecaresolutions.com` | `"v=spf1 include:amazonses.com ~all"` | SPF for SES |
   | TXT | `_dmarc.horsecaresolutions.com` | `"v=DMARC1; p=none"` | DMARC (not listed by SES: add it yourself) |

   Some DNS providers add the domain to the name for you: there, enter
   `mail` rather than `mail.horsecaresolutions.com`.

   Leave `rua=` out of the DMARC record: reports would go to an address SES
   does not accept. After the checks in step 11 have passed for a few weeks,
   change `p=none` to `p=quarantine`.
3. Wait until the identity shows **Verified**, DKIM **Successful** and
   MAIL FROM **Successful** (refresh the page; minutes to a few hours).

## 2. Ask AWS to let SES send to anyone

A new SES account is in the **sandbox**: it only sends to addresses you have
verified yourself. While you wait for approval, you can still test: under
**Identities**, create an **Email address** identity for your own Gmail and
click the link SES sends you.

SES → **Account dashboard** → **Request production access**:

- **Mail type**: Transactional.
- **Website URL**: `https://horsecaresolutions.com`.
- **Use case description**, for example:

  > HCS sends one-to-one emails only: answers from our staff to people who
  > contacted us through our website's contact form, our mobile app or by
  > email, and a single confirmation to someone who has just used the
  > contact form. There are no newsletters or bulk sending. Expected volume
  > is under 100 emails a day. Bounces and complaints are received through
  > an SES configuration set and SNS, and are shown on the conversation;
  > the contact form is rate limited per address and has bot protection.

Approval usually takes about a day, and AWS replies by email.

## 3. Send HCS's incoming email to SES

**First check what receives the domain's email today:**

```bash
nslookup -type=mx horsecaresolutions.com
```

The record below sends **all** of the domain's email to SES. If another
mailbox service (Google Workspace, Microsoft 365, the registrar's mail)
holds other addresses at the domain, they stop working, unless each is
added to the rule in step 6 and read in the Inbox. Decide before going on.

At the DNS provider, add (and remove any other MX record on the domain
itself; the one on `mail.` from step 1 stays):

| Type | Name | Value |
|---|---|---|
| MX | `horsecaresolutions.com` | `10 inbound-smtp.<region>.amazonaws.com` |

## 4. The bucket for received email

S3 → **Create bucket**:

- **Name**: `hcs-inbound-mail` (bucket names are worldwide: if it is taken,
  pick another and use that name everywhere below).
- **Region**: `<region>`.
- Leave **Block all public access** on, and the default encryption (SSE-S3).

Then, in the bucket:

- **Management** → **Create lifecycle rule** → name `expire-inbound`, scope
  **Limit to prefix** `inbound/`, action **Expire current versions of
  objects** after **1** day. The API deletes each email once it has read
  it; this removes anything left behind.
- **Permissions** → **Bucket policy** → **Edit**, paste, and fill in
  `<account-id>`:

  ```json
  {
    "Version": "2012-10-17",
    "Statement": [{
      "Sid": "SesWritesReceivedMail",
      "Effect": "Allow",
      "Principal": { "Service": "ses.amazonaws.com" },
      "Action": "s3:PutObject",
      "Resource": "arn:aws:s3:::hcs-inbound-mail/inbound/*",
      "Condition": { "StringEquals": { "aws:SourceAccount": "<account-id>" } }
    }]
  }
  ```

## 5. The two SNS topics

SNS → **Topics** → **Create topic**, type **Standard**, twice:

- `hcs-inbound` (SES says "an email arrived");
- `hcs-ses-events` (SES says "delivered", "bounced", "complaint").

For **each** topic: **Edit** → **Access policy** → add this statement to
the `Statement` list (with that topic's own name in the ARN), then save:

```json
{
  "Sid": "SesPublishes",
  "Effect": "Allow",
  "Principal": { "Service": "ses.amazonaws.com" },
  "Action": "sns:Publish",
  "Resource": "arn:aws:sns:<region>:<account-id>:hcs-inbound",
  "Condition": { "StringEquals": { "AWS:SourceAccount": "<account-id>" } }
}
```

Have SNS sign its messages with SHA-256 (the API checks every signature):

```bash
for topic in hcs-inbound hcs-ses-events; do
  aws sns set-topic-attributes --region <region> \
    --topic-arn arn:aws:sns:<region>:<account-id>:$topic \
    --attribute-name SignatureVersion --attribute-value 2
done
```

Copy both topic ARNs into the table at the top. **Don't create any
subscriptions yet**: the API must know the ARNs first (step 10).

## 6. The receiving rule

SES → **Email receiving** → **Create rule set** `hcs` → **Set as active**
(only one rule set is active per region). In it, **Create rule**
`hcs-inbox`:

- **Recipient conditions**: `HCS@horsecaresolutions.com`. Mail services treat
  `HCS@` and `hcs@` as the same address, and so does SES.
- **Spam and virus scanning**: on. The API drops email that SES marks as spam
  or as carrying a virus.
- **Add action** → **Deliver to Amazon S3 bucket**: bucket
  `hcs-inbound-mail`, **Object key prefix** `inbound/`, **SNS topic**
  `hcs-inbound`. (SES may offer to add the bucket policy itself; the one
  from step 4 is already enough.)

## 7. Delivery reports

SES → **Configuration sets** → **Create set** `hcs-mail`. Then **Event
destinations** → **Add destination**:

- **Event types**: Deliveries, Hard bounces, Complaints, Rejects.
- **Destination**: Amazon SNS, topic `hcs-ses-events`.

## 8. Give the server access

The API needs to send through SES and to read and delete the received
emails in S3, and nothing else.

**On EC2 (recommended: no keys to store):**

1. IAM → **Roles** → **Create role** → trusted entity **AWS service**, use
   case **EC2** → skip the managed policies → name `hcs-server`. Then open
   the role → **Add permissions** → **Create inline policy** → JSON:

   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Sid": "SendAsHcs",
         "Effect": "Allow",
         "Action": ["ses:SendEmail", "ses:SendRawEmail"],
         "Resource": [
           "arn:aws:ses:<region>:<account-id>:identity/horsecaresolutions.com",
           "arn:aws:ses:<region>:<account-id>:configuration-set/hcs-mail"
         ]
       },
       {
         "Sid": "ReadReceivedMail",
         "Effect": "Allow",
         "Action": ["s3:GetObject", "s3:DeleteObject"],
         "Resource": "arn:aws:s3:::hcs-inbound-mail/inbound/*"
       }
     ]
   }
   ```

   While SES is still in the sandbox (step 2), add the ARN of each email
   address identity you verified for testing to the first `Resource` list,
   e.g. `arn:aws:ses:<region>:<account-id>:identity/you@gmail.com`.
2. EC2 → the server → **Actions** → **Security** → **Modify IAM role** →
   `hcs-server` → **Update IAM role**.
3. The API runs in a container, one network hop further from the instance
   than the server itself, so allow that hop:

   ```bash
   aws ec2 modify-instance-metadata-options --region <region> \
     --instance-id <the server's i-… id> \
     --http-put-response-hop-limit 2 --http-endpoint enabled
   ```

**Not on EC2:** IAM → **Users** → **Create user** `hcs-server` with the same
inline policy → **Security credentials** → **Create access key** (use case
"Application running outside AWS"). Put the two keys in `.env` in step 9 as
`AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`. Keep them out of git.

## 9. Switch it on

On the server, add to the project's `.env` (next to `docker-compose.yml`):

```ini
MAIL_FROM=HCS@horsecaresolutions.com
MAIL_FROM_NAME=HCS
AWS_REGION=<region>
SES_CONFIGURATION_SET=hcs-mail
MAIL_INBOUND_BUCKET=hcs-inbound-mail
MAIL_INBOUND_TOPIC_ARN=arn:aws:sns:<region>:<account-id>:hcs-inbound
MAIL_EVENTS_TOPIC_ARN=arn:aws:sns:<region>:<account-id>:hcs-ses-events
# Where the landing page is served, so browsers let its contact form call the API:
LANDING_ORIGINS=https://horsecaresolutions.com,https://www.horsecaresolutions.com
# Only without the EC2 role (step 8):
# AWS_ACCESS_KEY_ID=
# AWS_SECRET_ACCESS_KEY=
```

Apply it as in DEPLOYMENT.md step 10:

```bash
git pull
docker compose up -d --build
docker compose logs --tail 50 api
```

The API checks these settings when it starts. If one is wrong it stops and
says which (e.g. `AWS_REGION is required when MAIL_FROM … is set`). Fix it
in `.env` and run `up -d` again.

## 10. Subscribe the API to the topics

SNS → **Topics** → each topic → **Create subscription**, protocol
**HTTPS**:

| Topic | Endpoint |
|---|---|
| `hcs-inbound` | `https://api.horsecaresolutions.com/mail/inbound` |
| `hcs-ses-events` | `https://api.horsecaresolutions.com/mail/events` |

Leave **Enable raw message delivery** off. The API confirms each
subscription itself: within seconds both show **Confirmed**, and
`docker compose logs api` says `Subscribed to arn:aws:sns:…`.

If one stays **Pending confirmation**, the ARN in `.env` doesn't match the
topic exactly, or the API isn't reachable over HTTPS at that address. Fix
it, restart the API, then select the subscription → **Request
confirmation**.

## 11. The landing page and the app

**Landing page** (`landing` branch). The contact form calls the API at the
address it was built with. Set it in the hosting's build settings (on
Cloudflare Pages: **Settings** → **Environment variables**, for
Production), then deploy again:

```ini
NEXT_PUBLIC_API_URL=https://api.horsecaresolutions.com
```

The site's own address must be in `LANDING_ORIGINS` (step 9), or the
browser blocks the call (a CORS error in the browser console). To check
from any shell:

```bash
curl -si -X OPTIONS https://api.horsecaresolutions.com/contact \
  -H "Origin: https://horsecaresolutions.com" \
  -H "Access-Control-Request-Method: POST" | grep -i access-control-allow-origin
# access-control-allow-origin: https://horsecaresolutions.com
```

**Mobile app.** Members' messages work as they are. The app's "Email the
office" button opens the address it was built with: add
`--dart-define=CLUB_EMAIL=HCS@horsecaresolutions.com` to the release build
(DEPLOYMENT.md step 8).

## 12. Check it works

Do these in order. In the sandbox, use only addresses you verified in step 2
(SES's `…@simulator.amazonses.com` addresses always work).

| Check | Expect |
|---|---|
| From a Gmail account, email `HCS@horsecaresolutions.com` | within seconds, a new **Email** conversation in the admin Inbox, and an unread count beside **Inbox** |
| Answer it in the Inbox | it arrives in Gmail in the same thread, from `HCS <HCS@horsecaresolutions.com>`; in the Inbox its status turns **Delivered** |
| In Gmail, ⋮ → **Show original** on that answer | SPF, DKIM and DMARC all **PASS** |
| Reply to it from Gmail | the reply joins the same conversation |
| Send the landing page's contact form | a **Form** conversation, and a confirmation email to the address entered |
| In the app: menu → **Messages** → **New message**, then answer it in the Inbox | an **App** conversation; the answer shows in the app and arrives by email |
| Send the form as `bounce@simulator.amazonses.com`, then answer it | the answer shows **Bounced** |
| S3 → `hcs-inbound-mail` | empty (each email is deleted once read) |

## Troubleshooting

| Problem | Look at |
|---|---|
| Email to HCS@ never reaches the Inbox | the MX record (step 3: `nslookup -type=mx horsecaresolutions.com`); the rule set is **active** (step 6); the `hcs-inbound` subscription is **Confirmed** (step 10); `docker compose logs api` around `/mail/inbound` |
| The API logs `Not a message from the expected SNS topic` | `MAIL_INBOUND_TOPIC_ARN` / `MAIL_EVENTS_TOPIC_ARN` in `.env` must match the topic ARNs exactly |
| An email arrived but was skipped (`not added: spam`, `virus`, `automatic`, `own`) | as intended: SES flagged it, it was an auto-reply or out-of-office, or it came from HCS's own address |
| Answers stay **Sending…** | `docker compose logs api` (`will be retried` / `failed`); the role and the hop limit (step 8); the API tries 8 times over about an hour, waiting longer each time, then marks it **Not sent** |
| An answer is marked **Not sent** | the reason is shown under it. `Email address is not verified` means SES is still in the sandbox (step 2) |
| The contact form says it could not send | the browser console: a CORS error means `LANDING_ORIGINS` (step 9) or `NEXT_PUBLIC_API_URL` (step 11) |
| The contact form says to try later | the same address sent 5 messages within 10 minutes; it clears by itself |
| Gmail files HCS's answers as spam | the PASS results in **Show original**; a new domain needs a few days of normal sending to build a reputation |
| SES sends you a warning about bounces or complaints | SES → **Reputation metrics**; each bounced or complained conversation is marked in the Inbox |

## Development

Nothing to set up: without `MAIL_FROM`, the API sends nothing and logs each
email it would have sent (`Not sent (MAIL_FROM unset): to …`). The form, the
app and the Inbox all work. Received email needs AWS and a public HTTPS
address, so it is tested on the server. The e2e tests
([`backend/test/messages.e2e-spec.ts`](backend/test/messages.e2e-spec.ts))
cover the whole flow with a fake SES and signed SNS messages.

## Settings reference

| Variable | Required | Meaning |
|---|---|---|
| `MAIL_FROM` | to send | HCS's address. Unset: nothing is emailed |
| `MAIL_FROM_NAME` | no (`HCS`) | the name shown beside it in mailboxes |
| `AWS_REGION` | with `MAIL_FROM` | the SES/S3/SNS region |
| `SES_CONFIGURATION_SET` | for delivery status | the set from step 7 |
| `MAIL_INBOUND_BUCKET` | to receive | the bucket from step 4 |
| `MAIL_INBOUND_TOPIC_ARN` | to receive | `hcs-inbound`. Unset: `/mail/inbound` answers 404 |
| `MAIL_EVENTS_TOPIC_ARN` | for delivery status | `hcs-ses-events`. Unset: `/mail/events` answers 404 |
| `LANDING_ORIGINS` | for the form | the landing page's addresses, comma separated |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | only off EC2 | the IAM user's keys (step 8) |
