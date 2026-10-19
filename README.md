# HCS Landing Page

Public marketing site for HCS — the AI system that watches a horse's stall camera day and night and alerts the owner when something looks wrong.

Bilingual (English / Arabic with RTL), built with Next.js 16 + React 19, statically generated.

## Quick start

```bash
npm install
npm run dev
```

Open http://localhost:3000. `/` redirects to `/en` or `/ar` based on the browser language.

| Script          | What it does                               |
| --------------- | ------------------------------------------ |
| `npm run dev`   | Dev server with hot reload                 |
| `npm run build` | Production build (`/en`, `/ar` pre-rendered) |
| `npm run start` | Serve the production build                 |
| `npm run lint`  | ESLint                                     |

Static export (plain HTML in `out/`, e.g. for Cloudflare Pages):

```bash
STATIC_EXPORT=1 npm run build
```

> Next.js 16 differs from older versions in places (e.g. `middleware.ts` is now `proxy.ts`). See `AGENTS.md`.

## Page sections (top to bottom)

`app/[lang]/page.tsx` assembles the page from these components:

| Section            | Component                         | What it shows                                        |
| ------------------ | --------------------------------- | ---------------------------------------------------- |
| Loading screen     | `Preloader.tsx`                   | Counter while hero images load                       |
| Hero               | `HorseReveal.tsx`, `HeroParallax.tsx` | Horse cut-out, idle breathing loop (`HorseIdle.tsx`), anatomy lens (`HeroAnatomy.tsx`), scroll-driven headline |
| Nav                | `NavMenu.tsx`                     | Full-screen menu on phones                           |
| Features           | `FeaturesStory.tsx`               | Watch → Notice → Alert flow                          |
| Showcase           | `ShowcaseStage.tsx`, `AppScreens.tsx` | "HCS Watch" mobile app screens (`public/assets/app-screens/`) |
| Demo               | `ProcessedDemo.tsx`               | Real model output on a colic (rolling) clip          |
| Capabilities       | `Capabilities.tsx`                | What HCS does now vs. planned                        |
| Hardware           | `HardwareStage.tsx`               | Interactive 3D camera + band (`<model-viewer>`, `.glb`) |
| Plans              | `PlanLedger.tsx`                  | Three service tiers (no prices yet)                  |
| Contact + footer   | `ContactClose.tsx`                | Contact details and footer links                     |

## Folder structure

```
./
├── app/
│   ├── [lang]/
│   │   ├── layout.tsx        # <html lang/dir>, fonts, SEO metadata per language
│   │   └── page.tsx          # The page, section by section
│   ├── globals.css           # Main styles + design tokens (CSS variables)
│   ├── scaffold.css          # Base layout grid
│   ├── features-flow.css     # Features section
│   ├── capabilities.css      # Capabilities section
│   ├── showcase-mobile.css   # Showcase on small screens
│   ├── icon.png              # Favicon
│   └── apple-icon.png        # iOS home-screen icon
├── components/               # One file per section (see table above)
├── content/
│   └── copy.ts               # ALL page text, en + ar, in one place
├── public/
│   ├── assets/               # Images, videos, 3D models used by the page
│   ├── _worker.js            # Cloudflare Pages: `/` → /en or /ar (static export only)
│   └── _routes.json          # Cloudflare Pages routing for the worker
├── proxy.ts                  # `/` → /en or /ar when running on a Node server
└── model-viewer.d.ts         # TypeScript types for the <model-viewer> element
```

## Common tasks

- **Change text** — edit `content/copy.ts`. Every string exists under `en` and `ar`; keep both in sync.
- **Contact details** — `contact` block in `content/copy.ts`. The email is HCS's real address, `HCS@horsecaresolutions.com`. There is no phone number; add a `phone` channel there if one is wanted.
- **Contact form** — `components/ContactForm.tsx` posts to the stable API's `POST /contact` (in `backend/`), which files the message in the admin website's Inbox and emails the sender a copy. Build with `NEXT_PUBLIC_API_URL=https://api.horsecaresolutions.com` (defaults to `http://localhost:3000`), and list this site's address in the API's `LANDING_ORIGINS` so browsers may call it. Until Amazon SES is set up the form still works (messages reach the Inbox) but no email is sent; the step-by-step SES guide is [`EMAIL_SETUP.md` on the `main` branch](https://github.com/darwiiiish/HCS/blob/main/EMAIL_SETUP.md) (step 11 covers this site).
- **Colours / fonts** — CSS variables at the top of `app/globals.css`; fonts are loaded in `app/[lang]/layout.tsx`.
- **Swap an image or video** — replace the file in `public/assets/` keeping the same name, or update the path in the component.
- **Add a language** — add it to `LANGS` in `content/copy.ts`, `proxy.ts` and `_worker.js`, then add its copy block.

## Notes

- Every file in `public/assets/` is used by the page. `hcs-clinic-*.source.txt` records where each demo clip came from and its licence (CC BY 4.0, credited on the page) — keep it next to the clip.
- `ProcessedDemo.tsx` timings are measured from the clips `hcs-clinic-rolling.mp4` and `hcs-clinic-repositioning.mp4`; if you replace a clip, update its timings (see the comment at the top of the file).
- The site is fully static; only the contact form calls out, to the stable API.
