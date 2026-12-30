# Debt Map

Append-only. Add findings here instead of fixing-by-the-way. Each entry: date, area, description, risk level (Low / Medium / High).

---

## Known Issues — 2026-06-20 (initial audit)

### HIGH — Placeholder contact data live in production
- `wa.me/213000000000` — fake phone number in `Footer.tsx`, `CreationLightbox.tsx`, `collection/page.tsx`
- `contact@lesmerveillesdmimi.dz` — unverified email in `Footer.tsx`
- Facebook `href="#"` — no URL in `Footer.tsx`
- **Risk:** Customers clicking WhatsApp reach a non-existent number. Must be updated before real launch.

### HIGH — `/contact` route linked but does not exist
- `Hero.tsx:205` links to `/contact` — this is a 404 in production.
- **Risk:** CTA click on the hero goes nowhere.

### MEDIUM — No test coverage
- Playwright installed, zero test files. No unit tests.
- **Risk:** Any refactor could break a critical user journey silently.
- **Mitigation path:** Add E2E smoke tests for the two CUJs (home load, collection browse).

### MEDIUM — Product catalog hardcoded in components
- `CREATIONS` array defined separately in `collection/page.tsx` and `RibbonGallery.tsx` — two sources of truth that can drift.
- Two creations (Cornes de Gazelle, Makroud aux Dattes) have `images: []` — shown as color-gradient placeholders.
- **Risk:** Inconsistent catalog; missing images hurt conversions.

### MEDIUM — `'use client'` on home page root
- `src/app/page.tsx` is fully client-rendered due to `useState` gate for Preloader.
- **Risk:** No RSC benefits; slightly larger JS bundle; harder to add per-section metadata.

### MEDIUM — Dead dependencies
- `three`, `@react-three/fiber`, `@react-three/drei`, `@types/three`, `@gsap/react`, `gsap` — installed, zero import sites.
- **Risk:** Adds ~450 kB to `node_modules`; could accidentally be imported; version drift.

### LOW — Hero video RAF loop is fragile
- Custom forward-reverse loop using `requestAnimationFrame` + `currentTime` seeking in `Hero.tsx`.
- Hardcoded 150 ms lookahead (`duration - 0.15`). Different video lengths or codec behavior could cause a black-frame flash.
- **Risk:** Visual glitch on video change. Do not modify `Hero.tsx` video logic casually.

### LOW — No `next/font` usage
- Fonts loaded via raw `<link>` tags in `layout.tsx`. No font optimization or preloading via `next/font`.
- **Risk:** Minor FOUT (flash of unstyled text), slightly slower LCP.

### LOW — `clsx` / `tailwind-merge` installed but unused
- Neither utility is imported anywhere. Dead code in `package.json`.

### LOW — `CalligraphyVortex.tsx` is untracked
- `src/components/CalligraphyVortex.tsx` exists on disk but is not imported anywhere and not committed.
- Either commit and use it, or delete it to keep the tree clean.

---

*Add new findings below this line with date prefix.*

### 2026-12-30 — RESOLVED — Hero video removed
- `herovid3.mp4` (42 MB) and its RAF loop are gone, replaced by the 3D calligraphy hero (ADR 0002). This closes "Hero video RAF loop is fragile" and the `three` part of "Dead dependencies"; R3F, drei and GSAP are still unused.

### 2026-12-30 — LOW — `npm run lint` fails
- 3 errors: `LanguageSwitcher.tsx:34`, `Navbar.tsx:45`, `Signature.tsx:60` (React Compiler rules). The build does not run lint, so it stays green.

### 2026-12-30 — MEDIUM — Signature.tsx animates off screen
- 75 endless animations (gold dust) run from page load, also when the section is not visible. On a 4×-slowed phone they cost 11–15 ms of style work in every frame, on the whole page.
- **Fix:** start them with `useInView`, and stop them when the section leaves the screen.

### 2026-12-30 — RESOLVED — Signature.tsx animates off screen
- The dust is gone. The Eid table that replaces it (ADR 0003) draws only while it is on screen.

### 2026-12-30 — UPDATE — `npm run lint`, dead dependencies
- Lint: the `Signature.tsx` error is gone; `LanguageSwitcher.tsx:34` and `Navbar.tsx:45` remain.
- `three` and `@types/three` are unused again since the 3D calligraphy hero was replaced (ADR 0003). They can be removed together with R3F, drei and GSAP.

### 2026-12-30 — LOW — Product names are written twice for the tray
- `src/lib/tray/models.ts` keys its 11 gâteaux by the product keys of `src/data/products.ts`. A renamed key would leave a gâteau without a label; nothing checks this.

### 2026-12-30 — RESOLVED — Endless animations of Instagram.tsx and the hero's scroll hint
- 16 floating cards and play buttons ran in every frame of the whole page, also off screen and in the hidden desktop/phone copy. They now move only while on screen; the scroll hint is plain CSS.
- **Rule of thumb:** an endless Framer Motion animation costs style work in every frame. Gate it with `useInView`, or use CSS or `element.animate()`, which run beside the page.

### 2026-12-30 — UPDATE — Contact data
- `CreationLightbox.tsx` had the fake number `213000000000`; it was unused at the time. The collection page, its cards and its window now read `src/data/contact.ts`.
- Still open: `Footer.tsx` and other home sections write their own copies of the same links.

### 2026-12-30 — LOW — Tablet menu, 768–1000 px
- The menu items touch each other, the name breaks into two lines and the button runs off the screen (`Navbar.tsx`, `md:` switches to the full menu too early). The filter bar of the collection therefore starts lower at these widths (`globals.css`, `.collection-filters`): lower it again when the menu is repaired.

### 2026-12-31 — UPDATE — Home page: sections merged, wheel travels (ADR 0005)
- `Testimonials.tsx` and `Instagram.tsx` are gone, merged into `Moments.tsx`. The home page now takes its contact links from `src/data/contact.ts`; only `Footer.tsx` (collection page) still writes its own copies.
- Lint: `LanguageSwitcher.tsx:34` and `Navbar.tsx:38` (`set-state-in-effect`) remain; both are older than this change.

### 2026-12-31 — LOW — The ribbon garden is the heaviest part of the home page for the processor
- Its 43 separately animated layers (the track and 42 rosettes) cost style work in every frame. On a phone slowed 4 times the page's own script ran at 8–50 frames per second (measured 2026-12-31), with or without the travelling wheel; what is shown while scrolling stays at 60, because the browser moves those layers by itself.
- **Fix if it ever matters:** animate only the rosettes that are in view.

### 2026-12-31 — LOW — Videos of the latest creations are links
- The arches show a photo and open Instagram. Playing the videos in place needs the video files.

### 2026-12-31 — RESOLVED — Honey turned black on a phone
- `public/honey.js` raised 0 to a power, which some phone graphics chips answer with "not a number". All shaders are guarded now; the rule and the way to test it are in ADR 0003. Not covered by an automatic check.
