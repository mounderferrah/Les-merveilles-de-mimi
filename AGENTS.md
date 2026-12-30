<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

---

# Les Merveilles de Mimi — Operating Manual

This is a luxury artisan pastry showcase (Next.js 16.2.9 / React 19 / TypeScript strict / Tailwind CSS 4 / Framer Motion 12). Two public routes, no backend, no database — product data is hardcoded in components. The site's purpose is **brand awareness** for a domestic Algerian pastry atelier; the conversion action is a WhatsApp or Instagram DM. See `docs/` for the full picture.

---

## The Loop

Every task — no matter how small — follows this sequence:

1. **Ground** — read `AGENTS.md`, the relevant `docs/` files, and neighboring source files *before* writing anything.
2. **Plan** — for anything beyond a trivial one-liner, state the plan first. Touch `docs/quality/debt-map.md` if the task is near a listed risk zone.
3. **Implement** — small steps; keep the build green after each change.
4. **Verify** — run the real check commands below and prove the change works. Never claim done without evidence.
5. **Encode** — if a mistake could repeat, write the fix into a doc, test, or rule in the same session (use `/encode-lesson`).

---

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start dev server on `localhost:3000` |
| `npm run build` | Production build — **required before every push** |
| `npm run lint` | ESLint (next config) |
| `npx tsc --noEmit` | Type-check (no standalone typecheck script) |

**"Green" = `npm run build` exits 0 AND `npx tsc --noEmit` exits 0.**  
There is no test suite yet; Playwright is installed but unused.

---

## Docs Map

| Task type | Read first |
|---|---|
| Adding a new section / component | `docs/architecture/overview.md`, `docs/conventions/code-style.md` |
| Editing product catalog | `docs/product/prd.md`, `docs/product/critical-user-journeys.md` |
| Anything near a risky area | `docs/quality/debt-map.md` |
| New architectural decision | `docs/architecture/decisions/` |
| Requirements / scope questions | `docs/product/prd.md` |

---

## Architecture As It Is

```
src/
  app/
    layout.tsx          — root layout, Google Fonts, SmoothScroll wrapper
    page.tsx            — home page ('use client' — Preloader gate + section stack)
    globals.css         — Tailwind base + custom utilities
    collection/
      page.tsx          — collection under the dome: title, filter bar, SweetCard grid, last words, window
  components/
    Preloader.tsx       — entrance animation (server-rendered + CSS only; must work before JS loads)
    Navbar.tsx          — site nav
    Journey.tsx         — the illuminated wheel that travels through the home page (lib/journey, WebGL2 in a worker); [data-stop] marks its places
    Hero.tsx            — full-screen hero: title, tagline and CTAs; the wheel stands open around them
    HeroIllumination.tsx — starts the hero's baked title (lib/hero, WebGL2 in a worker)
    Wordmark.tsx        — the title as outlines + real text; honey and dough grow into these shapes
    Story.tsx           — brand story "16 Ans de Douce Tradition", with Numbers beside it: one screen
    Numbers.tsx         — medallion with four counters (16+yr, 1000+clients, 3000+boxes, 100% handmade), used by Story
    RibbonGallery.tsx   — one draggable illuminated garden with 3 rows of photos in its openings; click → collection
    Signature.tsx       — quote over the Eid table
    EidTable.tsx        — lantern photo, then lib/tray on top of it: living flame, bronze tray of 3D gâteaux
    Moments.tsx         — latest Instagram posts as an arcade, and 5 reviews in a medallion
    Finale.tsx          — end of the home page: contact info, nav, social links in the heart of the wheel
    Footer.tsx          — the same for the collection page
    CollectionDome.tsx  — starts lib/dome behind the collection; tells it where [data-opening], [data-sweet], [data-end] are
    SweetCard.tsx       — one sweet in its tiled arch, with price and WhatsApp order
    ProductPhoto.tsx    — product photo, whichever file format it was saved in
    CreationLightbox.tsx — window onto one sweet: zoom (lib/zoom.ts), previous/next, order
    SmoothScroll.tsx    — Lenis smooth scroll wrapper
public/
  *.jpg                 — 6 product photos (2 products still missing images)
```

**Data model** (no DB): `Product` in `src/data/products.ts`, 21 products, used by the collection, the ribbons and the Eid tray; texts by product key in `messages/*.json`; contact links in `src/data/contact.ts`.

---

## Rules for New Code

- Follow `docs/conventions/code-style.md` section (b) in **new** files. Match existing patterns only when editing inside a legacy module.
- Inventory existing code before adding anything — reuse, never recreate.
- No new `any`. No new `@ts-ignore` (use `@ts-expect-error` with a comment if truly necessary).
- New user-visible features must extend `docs/product/critical-user-journeys.md`.
- Conventional Commits: `feat:`, `fix:`, `docs:`, `chore:`, `refactor:`.
- Never weaken a gate (lint rule, tsconfig, build step) to make work pass.
- Boy-scout cleanup is **opt-in** — only when explicitly requested.

---

## Legacy Zones — Handle with Care

| Zone | Risk | Safe approach |
|---|---|---|
| `lib/journey/`, `lib/hero/`, `lib/tray/`, `lib/dome/`, `public/honey.js` | Hand-written WebGL2, each in its own worker; they only exchange messages with the page. | Read ADR 0003 first (0004 for the dome, 0005 for the travelling wheel). No `z-index` on a home section itself. Check desktop, phone, reduced motion and the no-WebGL fallback after any change. |
| `page.tsx` `'use client'` root | Disables RSC for the entire home page. | Accept it; do not try to split into server/client without a deliberate plan. |
| three / R3F / drei / GSAP | Installed, fully unused. | Do not add new uses without a feature spec; do not remove without confirming nothing imports them. |
| Placeholder contact data | Phone, email, Facebook URL are placeholders. | Never display them as real; update when real data is provided. |

---

## When Unsure

Stop after **two failed attempts** at the same fix. Ask one concrete question instead of pushing a hack. If a doc conflicts with the code, the doc is likely stale — flag it and propose a doc fix in the same session.
