# Email setup: Brevo for HCS@horsecaresolutions.com

This guide switches on HCS's email, step by step. Afterwards:

- the **landing page's contact form** and the app's **Request Access**
  form (on the sign-in page) file each message in the admin website's
  **Inbox** and email the sender a confirmation;
- **members** write from the app (menu → **Messages**) and get answers in the
  app and by email;
- anyone emailing **HCS@horsecaresolutions.com** from Gmail, Outlook or
  anywhere else lands in the same Inbox;
- every answer an admin writes in the Inbox is emailed from
  `HCS@horsecaresolutions.com`, in the same thread in the person's mailbox,
  and their reply comes back into the same conversation.

[Brevo](https://www.brevo.com) sends and receives the email; its free plan
covers 300 emails a day, to any address, with no approval to wait for.
There are no mailboxes to pay for: the Inbox is the only place HCS's email
is read.

Nothing breaks before this is done. The form and the app still reach the
Inbox, and the API only logs who it *would* have emailed. So you can deploy
first and set up email afterwards.

## How it fits together

```
 Someone's mailbox ── HCS@horsecaresolutions.com ──► Cloudflare Email Routing (MX)
                                                       └─ forwards to HCS@reply.horsecaresolutions.com
 Replies to HCS's emails go straight to ─────────────► HCS@reply.horsecaresolutions.com
                                                       └─ Brevo (MX) parses it ──► POST https://api.…/mail/inbound ──► Inbox

 Inbox answer ──► API outbox (retries if Brevo is busy) ──► Brevo SMTP relay ──► the person's mailbox
                                                             └─ webhook ──► POST https://api.…/mail/events
                                                                            (delivered / bounced / spam)

 Landing page form ──► POST https://api.…/contact ──► Inbox + confirmation email to the sender
```

Why two addresses: Brevo only parses email for a domain other than the one
it sends from, so it receives at `reply.horsecaresolutions.com`. Every email
HCS sends carries `Reply-To: HCS@reply.horsecaresolutions.com`, and Cloudflare
forwards the public address there, so people only ever see
`HCS@horsecaresolutions.com`.

Why SMTP and not Brevo's HTTP API: only SMTP lets the API set
`In-Reply-To` and `References`, which keep an answer in the person's thread.

The code is in [`backend/src/messages/`](backend/src/messages/); the admin
Inbox in [`admin/src/app/(admin)/inbox/`](admin/src/app/(admin)/inbox/).

## Before you start

- [ ] The server running, as in [DEPLOYMENT.md](DEPLOYMENT.md) steps 1–6,
      with the API reachable at `https://api.horsecaresolutions.com`.
- [ ] The domain's DNS on Cloudflare (Email Routing is a Cloudflare feature).
- [ ] A free Brevo account (brevo.com) with the company details filled in.

> **Cloudflare DNS:** add every record below as **DNS only** (grey cloud).

> **Brevo blocks API calls from addresses it does not know.** Run the API
> calls below from the server, and add the server's IP under Brevo →
> **Security → Authorized IPs**. Brevo's firewall also refuses requests
> without a User-Agent, so send one (curl does).

---

## 1. Brevo keys

Brevo → your name → **SMTP & API**:

- **SMTP** tab: note the **Login** (`…@smtp-brevo.com`) and **Generate a new
  SMTP key** (`xsmtpsib-…`). The server sends with these.
- **API Keys** tab: **Generate a new API key** (`xkeysib-…`). Only needed for
  the setup calls below.

In the examples, `$BREVO_KEY` is the API key.

## 2. Let Brevo send as horsecaresolutions.com

```bash
curl -s -X POST https://api.brevo.com/v3/senders/domains \
  -H "api-key: $BREVO_KEY" -H "content-type: application/json" \
  -d '{"name":"horsecaresolutions.com"}'
```

Brevo answers with the DNS records to add. At the time of writing:

| Type | Name | Value |
|---|---|---|
| CNAME | `brevo1._domainkey` | `b1.horsecaresolutions-com.dkim.brevo.com` |
| CNAME | `brevo2._domainkey` | `b2.horsecaresolutions-com.dkim.brevo.com` |
| TXT | `@` | `brevo-code:…` (yours) |
| TXT | `_dmarc` | `v=DMARC1; p=none; rua=mailto:rua@dmarc.brevo.com` |

Then ask Brevo to check them, and create the sender:

```bash
curl -s -X PUT https://api.brevo.com/v3/senders/domains/horsecaresolutions.com/authenticate -H "api-key: $BREVO_KEY"
curl -s -X POST https://api.brevo.com/v3/senders -H "api-key: $BREVO_KEY" \
  -H "content-type: application/json" -d '{"name":"HCS","email":"HCS@horsecaresolutions.com"}'
```

Also add Brevo to the domain's SPF record (step 5 creates it):
`v=spf1 include:_spf.mx.cloudflare.net include:spf.brevo.com ~all`.

## 3. Let Brevo receive at reply.horsecaresolutions.com

At Cloudflare:

| Type | Name | Value | Priority |
|---|---|---|---|
| MX | `reply` | `inbound1.sendinblue.com` | 10 |
| MX | `reply` | `inbound2.sendinblue.com` | 20 |

Brevo only accepts an inbound domain it has verified, so register
`reply.horsecaresolutions.com` the same way as step 2 (its own two DKIM
CNAMEs under `brevo1._domainkey.reply` / `brevo2._domainkey.reply`, and the
`brevo-code` TXT on `reply`), then authenticate it.

## 4. The two webhooks

Pick a secret of at least 24 characters (`openssl rand -hex 24`): it goes in
`.env` as `MAIL_WEBHOOK_TOKEN` (step 6), and Brevo sends it with every
webhook in the `X-HCS-Webhook-Token` header. Requests without it are refused.

```bash
H='[{"key":"X-HCS-Webhook-Token","value":"<the secret>"}]'
# Email received at reply.horsecaresolutions.com
curl -s -X POST https://api.brevo.com/v3/webhooks -H "api-key: $BREVO_KEY" -H "content-type: application/json" \
  -d "{\"type\":\"inbound\",\"events\":[\"inboundEmailProcessed\"],\"domain\":\"reply.horsecaresolutions.com\",
       \"url\":\"https://api.horsecaresolutions.com/mail/inbound\",\"headers\":$H}"
# What became of each email HCS sent
curl -s -X POST https://api.brevo.com/v3/webhooks -H "api-key: $BREVO_KEY" -H "content-type: application/json" \
  -d "{\"type\":\"transactional\",\"events\":[\"delivered\",\"hardBounce\",\"softBounce\",\"spam\",\"blocked\",\"invalid\"],
       \"url\":\"https://api.horsecaresolutions.com/mail/events\",\"headers\":$H}"
```

## 5. Forward HCS@horsecaresolutions.com

Cloudflare → the domain → **Email** → **Email Routing** → **Enable**. It adds
its own MX and SPF records on the domain; keep them.

1. **Destination addresses** → add `HCS@reply.horsecaresolutions.com`.
   Cloudflare emails it a verification link, which arrives in the **admin
   Inbox** (once steps 3, 4 and 6 are done). Open the link in a browser.
2. **Routing rules** → **Create address**: `HCS@horsecaresolutions.com` →
   **Send to an email** → `HCS@reply.horsecaresolutions.com`.

The domain must have **no other MX records**: if another mail service holds
other addresses at the domain, they stop working.

## 6. Switch it on

On the server, add to the project's `.env` (next to `docker-compose.yml`):

```ini
MAIL_FROM=HCS@horsecaresolutions.com
MAIL_FROM_NAME=HCS
MAIL_REPLY_TO=HCS@reply.horsecaresolutions.com
SMTP_USER=…@smtp-brevo.com
SMTP_PASSWORD=xsmtpsib-…
MAIL_WEBHOOK_TOKEN=<the secret from step 4>
# Where the landing page is served, so browsers let its contact form call the API:
LANDING_ORIGINS=https://horsecaresolutions.com,https://www.horsecaresolutions.com
```

Apply it:

```bash
docker compose up -d --build api
docker compose logs --tail 50 api
```

The API checks these settings when it starts. If one is wrong it stops and
says which (e.g. `SMTP_USER and SMTP_PASSWORD are required when MAIL_FROM is
set`). Fix it in `.env` and run `up -d` again.

## 7. The landing page and the app

**Landing page** (`landing` branch). The contact form calls the API at the
address it was built with:

```ini
NEXT_PUBLIC_API_URL=https://api.horsecaresolutions.com
```

The site's own address must be allowed by the API's CORS settings
(`LANDING_ORIGINS`, or `CORS_ORIGINS` where a server file overrides it). To
check from any shell:

```bash
curl -si -X OPTIONS https://api.horsecaresolutions.com/contact \
  -H "Origin: https://horsecaresolutions.com" \
  -H "Access-Control-Request-Method: POST" | grep -i access-control-allow-origin
# access-control-allow-origin: https://horsecaresolutions.com
```

**Mobile app.** Members' messages and the sign-in page's **Request Access**
form work as they are: the form posts to the same `/contact` as the landing
page, so nothing needs adding to the release build.

## 8. Check it works

| Check | Expect |
|---|---|
| Send the landing page's contact form with any address | a **Form** conversation, and a confirmation email to that address; in the Inbox its status turns **Delivered** |
| From a Gmail account, email `HCS@horsecaresolutions.com` | within seconds, a new **Email** conversation in the admin Inbox |
| Answer it in the Inbox | it arrives in Gmail in the same thread, from `HCS <HCS@horsecaresolutions.com>` |
| In Gmail, ⋮ → **Show original** on that answer | DKIM and DMARC **PASS** |
| Reply to it from Gmail | the reply joins the same conversation |
| In the app: menu → **Messages** → **New message**, then answer it in the Inbox | an **App** conversation; the answer shows in the app and arrives by email |

## Troubleshooting

| Problem | Look at |
|---|---|
| Email to HCS@ never reaches the Inbox | Cloudflare → Email Routing: the destination is **Verified** and the rule is on; `nslookup -type=mx reply.horsecaresolutions.com`; Brevo → Transactional → **Inbound** logs; `docker compose logs api` around `/mail/inbound` |
| `/mail/*` answers 403 | the `X-HCS-Webhook-Token` header in the Brevo webhook must equal `MAIL_WEBHOOK_TOKEN` |
| `/mail/*` answers 404 | `MAIL_WEBHOOK_TOKEN` is not set |
| An email arrived but was skipped (`not added: spam`, `automatic`, `own`) | as intended: Brevo scored it as spam (15 or more), it was an auto-reply or out-of-office, or it came from HCS's own address |
| Answers stay **Sending…** | `docker compose logs api` (`will be retried` / `failed`); the API tries 8 times over about an hour, waiting longer each time, then marks it **Not sent** |
| An answer is marked **Not sent** | the reason is shown under it. A `535` means a wrong `SMTP_USER`/`SMTP_PASSWORD`; check Brevo → Security → **Authorized IPs** includes the server |
| The contact form says it could not send | the browser console: a CORS error means the API's allowed origins or `NEXT_PUBLIC_API_URL` |
| The contact form says to try later | the same address sent 5 messages within 10 minutes; it clears by itself |
| Gmail files HCS's answers as spam | the PASS results in **Show original**; a new domain needs a few days of normal sending to build a reputation |

## Development

Nothing to set up: without `MAIL_FROM`, the API sends nothing and logs each
email it would have sent (`Not sent (MAIL_FROM unset): to …`). The form, the
app and the Inbox all work. Received email needs Brevo and a public HTTPS
address, so it is tested on the server. The e2e tests
([`backend/test/messages.e2e-spec.ts`](backend/test/messages.e2e-spec.ts))
cover the whole flow with a fake relay and Brevo-shaped webhooks.

## Settings reference

| Variable | Required | Meaning |
|---|---|---|
| `MAIL_FROM` | to send | HCS's address. Unset: nothing is emailed |
| `MAIL_FROM_NAME` | no (`HCS`) | the name shown beside it in mailboxes |
| `MAIL_REPLY_TO` | to receive replies | `HCS@reply.horsecaresolutions.com`. Unset: replies go to `MAIL_FROM` |
| `SMTP_USER`, `SMTP_PASSWORD` | with `MAIL_FROM` | Brevo's SMTP login and SMTP key |
| `SMTP_HOST`, `SMTP_PORT` | no (`smtp-relay.brevo.com`, `587`) | another relay, if ever |
| `MAIL_WEBHOOK_TOKEN` | to receive and for delivery status | the webhook secret (24+ characters). Unset: `/mail/*` answers 404 |
| `LANDING_ORIGINS` | for the form | the landing page's addresses, comma separated |
