# App Store listing: HCS

Everything to enter in App Store Connect, matched to the app and to
https://horsecaresolutions.com/en/privacy. Screenshots are in `screenshots/`,
made by `tool/ios_store_screenshots.sh`. Limits are Apple's: name and subtitle
30, promotional text 170, keywords 100, description 4000.

## App information

| Field | Value |
|---|---|
| Name | HCS |
| Bundle ID | `com.hcs.hcsApp` (register it under Identifiers first, with Push Notifications on; also `com.hcs.hcsApp.NotificationService`) |
| SKU | `hcs-ios` |
| Primary language | English (U.S.) |
| Localizations | Arabic, Hebrew |
| Primary category | Lifestyle |
| Content rights | Does not contain, show or access third-party content |
| Price | Free, all countries where HCS has members |
| Copyright | 2026 Horse Care Solutions |
| Support URL | https://horsecaresolutions.com |
| Marketing URL | https://horsecaresolutions.com |
| Privacy policy URL | https://horsecaresolutions.com/privacy |

## Version 1.0.0

**Description:** the full description in
[../google-play/LISTING.md](../google-play/LISTING.md), in each language as it
is there. **What's New** is not asked for on a first version.

### English

| Field | Value |
|---|---|
| Subtitle (29) | Your horse, live and reported |
| Promotional text (121) | Watch your horse in its stall, live, and read the day it had: water, feed, rest and care, with the video of every moment. |
| Keywords (97) | `horse,stable,equine,stall camera,horse care,livery,barn,equestrian,daily report,hydration,feeding` |

### العربية (ar)

| Field | Value |
|---|---|
| Subtitle (30) | حصانك مباشرةً وفي تقارير يومية |
| Promotional text (89) | شاهد حصانك في إسطبله مباشرة، واقرأ يومه: الماء والعلف والراحة والعناية، مع فيديو كل لحظة. |
| Keywords (69) | `حصان,خيول,إسطبل,كاميرا,رعاية الخيل,فروسية,تقرير يومي,ترطيب,تغذية,مربط` |

### עברית (he)

| Field | Value |
|---|---|
| Subtitle (27) | הסוס שלך, בשידור חי ובדוחות |
| Promotional text (100) | צפה בסוס שלך באורווה בשידור חי, וקרא איך עבר עליו היום: מים, מזון, מנוחה וטיפול, עם סרטון של כל רגע. |
| Keywords (67) | `סוס,סוסים,אורווה,מצלמה,טיפול בסוסים,רכיבה,דוח יומי,שתייה,תזונה,חווה` |

### Screenshots

The app runs on iPhone and iPad, so App Store Connect needs both sizes; the
smaller iPhones and iPads are scaled from these.

| Display | Folder | Size |
|---|---|---|
| iPhone 6.9" | `screenshots/iphone-6.9/` | 1320 x 2868 |
| iPad 13" | `screenshots/ipad-13/` | 2064 x 2752 |

Upload in order: 1 stable, 2 sign in, 3 reports, 4 daily report, 5 hydration.

## App Review information

HCS accounts are made by HCS, so the reviewer cannot get in on their own.
Give a demo member whose email is in the server's `DEMO_MEMBER_EMAILS`: the
server writes a made-up day for its horse every few minutes and keeps 14
days of reports filed (backend `src/demo`), so Dashboard and Reports are
never empty, whenever Apple looks. Sign in with it on an iPad before you
submit. Keep it after launch. Use a password that is easy to type: a few
wrong tries lock sign-in for a minute.

Paste into **Notes** (and, while a rejection is open, as the reply in App
Review):

> **Demo account**
> Email: `<demo email>`
> Password: `<demo password>`
> No two-factor step. The account has one horse, "Obsidian Crown". Its
> Dashboard shows today as it goes, and Reports holds a daily report for
> each of the last 14 days. Nothing needs a special device or location.
> Every account in the app is the same kind; HCS staff work in a separate
> web admin site, not in this app.
>
> **Payments (guideline 3.1.1)**
> The app is free and sells nothing: it has no purchases, prices,
> subscriptions or links to buy, and nothing in it is locked behind a
> payment. HCS installs cameras in the stalls of a stable and services them
> on site; the horse owner or the stable arranges that with HCS directly,
> outside the app, as an on-site installation and service agreement. HCS
> then creates the owner's account. The app is the companion to that
> physical service: it shows the owner their horse from the cameras HCS
> installed, and the daily care reports. These are services delivered and
> used outside the app (guideline 3.1.3(e)). In build 10 we removed the
> plan name the previous build showed on the profile page, and the "Become
> a member" wording on the sign-in page, which may have suggested something
> to buy.
>
> **Other**
> People who are not HCS clients can tap Request Access on the sign-in page
> to contact HCS; it sells nothing. A member deletes their account in the
> app: Menu, Profile, Delete account, then their password. Please do not
> delete the demo account. The description of what the horse does is a
> monitoring aid, not a veterinary diagnosis.

Contact: the name, phone and HCS@horsecaresolutions.com of whoever answers
Apple during review.

## Age rating

Answer **None** or **No** to every question: no violence, no mature or
suggestive themes, no gambling, no medical or treatment information (it is
about a horse, not a person), no unrestricted web access (links open the
phone's browser), no user-generated content (the only conversation is between
a member and HCS Support), no messaging between users, no advertising.
Expected rating: **4+**.

## App Privacy

Tracking: **No**. The app has no advertising, analytics or crash reporting
tools, and the privacy manifest (`ios/Runner/PrivacyInfo.xcprivacy`) says the
same. All of the data below is **linked to the user**, **not used for
tracking**, and used for **App Functionality** only.

| Data type | Why |
|---|---|
| Contact Info: Name | The member's account |
| Contact Info: Email Address | Signing in, and HCS's emails |
| User Content: Customer Support | The chat with HCS Support, and the Request Access form |
| Identifiers: Device ID | The notification token, so HCS can notify this phone |

Not collected: location, contacts, photos or videos (the stall video comes
from HCS's cameras, the app uploads none), health, financial, browsing,
search, purchases, usage data, diagnostics.

## Release

| | |
|---|---|
| Version | 1.0.1 (build 10) after the 2 Dec 2026 rejection of 1.0.1 (9); every upload needs a higher build number in `pubspec.yaml` |
| Build | the `flutter build ipa --release --dart-define=...` line in [DEPLOYMENT.md](../../DEPLOYMENT.md) |
| Output | `build/ios/ipa/*.ipa`; upload with Transporter, or open `build/ios/archive/Runner.xcarchive` in Xcode's Organizer |
| Signing | Automatic, with the HCS team picked in Xcode (Runner and NotificationService targets, Signing & Capabilities) |
| Push | An APNs key (Keys, Apple Push Notifications service) uploaded to the Firebase project hcs-horsecaresolutions, Cloud Messaging, Apple app configuration |
| Export compliance | Answered in `Info.plist` (`ITSAppUsesNonExemptEncryption` false): HTTPS and the system's own encryption only |
| Minimum iOS | 15.0 |
