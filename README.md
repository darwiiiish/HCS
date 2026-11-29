# HCS Landing Page

Public marketing site for HCS — the AI system that watches a horse's stall camera day and night and alerts the owner when something looks wrong.

Bilingual (English / Arabic with RTL), built with Next.js 16 + React 19, statically generated.

## Quick start

```bash
npm install
npm run dev
```

Open http://localhost:3000. `/` redirects to `/en` or `/ar` based on the browser language.

Run the demo-button browser regression check against a running site with `HCS_TEST_URL=http://localhost:3000 node scripts/test-mobile-demo.mjs` (requires Playwright Chromium). It checks real mobile taps and desktop reveal behavior in both languages without submitting the contact form.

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

**Deploy to the live server** (horsecaresolutions.com serves the static files in `~/site`):

```bash
scripts/deploy-server.sh --build-only   # build committed code and check it; deploys nothing
scripts/deploy-server.sh                # build, back up ~/site to ~/site-backups/, deploy, check live
```

The script builds from a clean checkout of the commit, never from the working folder, so uncommitted
work can't reach the live site. Commit (and push) first; it prints the rollback command when it finishes.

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
| FAQ                | `FaqSection.tsx`                  | Eleven questions, also sent as FAQPage data          |
| Contact + footer   | `ContactClose.tsx`                | Contact details and footer links                     |

## Folder structure

```
./
├── app/
│   ├── [lang]/
│   │   ├── layout.tsx        # <html lang/dir>, fonts, SEO metadata per language
│   │   ├── page.tsx          # The page, section by section
│   │   └── blog/             # Blog home, articles ([slug]) and author pages
│   ├── robots.ts, sitemap.ts # robots.txt and sitemap.xml (lists every article)
│   ├── globals.css           # Main styles + design tokens (CSS variables)
│   ├── scaffold.css          # Base layout grid
│   ├── features-flow.css     # Features section
│   ├── capabilities.css      # Capabilities section
│   ├── showcase-mobile.css   # Showcase on small screens
│   ├── icon.png              # Favicon
│   └── apple-icon.png        # iOS home-screen icon
├── components/               # One file per section (see table above)
├── content/
│   ├── copy.ts               # ALL landing page text, en + ar, in one place
│   ├── site.ts               # The live address used in canonical links and structured data
│   └── blog/                 # Articles (en/, ar/), their list (posts.ts), authors, blog text
├── lib/blog.ts               # Reads and renders the articles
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
- **Add a blog article** — see "Blog" below.
- **Add a language** — add it to `LANGS` in `content/copy.ts`, `proxy.ts` and `_worker.js`, then add its copy block.

## Blog

`/en/blog` and `/ar/blog`. Each article is two Markdown files with the same name, one per language:
`content/blog/en/<slug>.md` and `content/blog/ar/<slug>.md`. The page's title, description and picture
come from its entry in `content/blog/posts.ts`; the Markdown is only the body.

1. Write both files. Start with a short introduction, then `## Sections` (they become the "In this
   article" list). Link to other articles as `/en/blog/<slug>`; links to unpublished ones stay plain
   text until those go live. Put a clip on its own line with `{{clip:rolling}}` (keys in `lib/blog.ts`).
2. Add an entry to `POSTS` in `content/blog/posts.ts`: slug, topic (`cluster`), dates, author, picture,
   and the title, description and picture text in both languages. Mark one article per topic `pillar`.
3. Leave `status: "review"` while it is being checked. Preview it with `BLOG_DRAFTS=1 STATIC_EXPORT=1 npm run build`.
4. **Health articles (`health: true`) need a vet's review before they go live.** Add the vet as
   `reviewer` (name and credentials in both languages); the page then shows "Reviewed by" and sends it
   as `reviewedBy` to search engines.
5. If the picture is WebP, add a 1200×630 JPEG of it as `public/assets/share/<same name>.jpg` for link
   previews (some apps don't show WebP); the article uses it on its own when it exists.
6. Set `status: "published"`, commit, and deploy. The article joins the sitemap on its own.

Write for people, not for search: something an owner would keep or share, with sources for every
health fact. Google rewards a few useful articles over many thin ones.

## Notes

### Current landing server

- `horsecaresolutions.com` and `www.horsecaresolutions.com` use DNS-only A records pointing to `185.218.125.54`.
- Caddy serves the production static export from `/home/agamy/apps/site`; its configuration is `/home/agamy/.config/caddy/Caddyfile`.
- Domain migration backups are under `/home/agamy/backups/hcs-domain/`.
- The local checkout is `/home/agamy/HCS-landing`. Build with `STATIC_EXPORT=1 NEXT_PUBLIC_API_URL=https://api.horsecaresolutions.com npm run build`; the output is `out/`. The existing deployment script publishes committed code to `~/apps/site`.
- Cloudflare credentials are in the Git-ignored `.env.cloudflare` file with owner-only access. `.env.example` lists placeholders; never commit real credentials.

- Every file in `public/assets/` is used by the page. `hcs-clinic-*.source.txt` records where each demo clip came from and its licence (CC BY 4.0, credited on the page) — keep it next to the clip.
- `ProcessedDemo.tsx` timings are measured from the clips `hcs-clinic-rolling.mp4` and `hcs-clinic-repositioning.mp4`; if you replace a clip, update its timings (see the comment at the top of the file).
- The site is fully static; only the contact form calls out, to the stable API.
