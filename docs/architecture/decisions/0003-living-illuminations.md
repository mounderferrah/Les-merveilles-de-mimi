# 0003 — Living illuminations: honey, wheel, garden, Eid table

**Date:** 2026-12-30 · **Status:** Accepted · **Supersedes:** 0002 · **Extended by:** 0005

## Context

The owner tried the 3D calligraphy hero and the bronze plates in the ribbons and turned both
down: not well fitted, too thick. The new wishes: a dense, interactive 2D hero, a title that is
animated in the intro (honey) and in the hero (baking), fine drawings that run along with the
ribbon photos in one united movement, and a real-looking bronze tray of 3D gâteaux by the lantern.

## Decision

**One drawing language.** `scripts/illumination/` draws every ornament from the same motifs
(Persian and Ottoman illumination: teal, night green, gold) and writes finished pictures to
`src/assets/`. The page never builds ornaments at run time.

| Where | What | Code |
|---|---|---|
| Intro | Honey pours, runs along the strokes, draws tight and drains off the page's own brown title, leaving a few drops; leaves as a curtain | `public/honey.js` |
| Hero | The title rises from dough and is baked | `src/lib/hero/` |
| Whole home page | Wheel of illuminated rings, open in the hero (since 0005 it travels) | `src/lib/journey/` |
| Ribbons | One endless drawing with 3 rows of openings; plain DOM and CSS transforms | `RibbonGallery.tsx` |
| Lantern | Photo with a living flame, bronze tray, 11 kinds of gâteaux, tea, garland | `src/lib/tray/` |

Choices worth keeping:

- **Workers.** Each WebGL drawing runs in a worker on an OffscreenCanvas (`src/lib/offscreen.ts`)
  and talks only in messages, so page work cannot make it stutter, and it cannot block the page.
- **Plain WebGL2, no three.js.** The tray needs six small shaders. three.js would add ~130 kB, and
  its prepared surroundings took seconds to compile on Windows. The room that metal reflects is a formula.
- **The ribbons are handed to the browser.** Only a dragging hand moves them frame by frame; the way they
  settle and drift on is a formula, given to `element.animate()` in advance. On a phone with a slow
  processor this took them from 9 to about 30 frames per second.
- **The gâteaux are code** (`models.ts`): sculpted after the product photos, no files to download.
- **The page is complete without them.** Titles are real text and outlines in the HTML; the lantern
  is an ordinary photo. A drawing only covers them once its first picture is really there.
- **Restraint:** reduced motion → one still picture (the tray can still be turned by hand); nothing
  is drawn off screen; slow device → coarser picture; the tray loads only when the lantern section is near.

## Consequences

Four hand-written shader scenes to look after. After any change, check desktop, phone, `/ar`,
reduced motion and a browser without WebGL. Shader errors show only at run time: open the page.

**Shaders: never `pow`, `sqrt`, `inversesqrt` or `log` of 0 or less.** Computers answer 0; some phones answer "not a number", which is
drawn solid black (the intro's honey, found on the owner's phone on 2026-12-31). Write `pow(max(x,1e-5),y)`. A computer cannot
show this fault by itself: to look for it, replace these functions through `shaderSource` with ones that return
`uintBitsToFloat(0x7fc00000u)` for such values, in the page and in every worker script.

To redraw the pictures:

```bash
node scripts/illumination/ribbon.mjs src/assets/ribbon
node scripts/illumination/tray.mjs src/assets/tray
node scripts/illumination/room.mjs public/ramadan.png src/assets/tray
# Need the Arabic / Latin font files and `harfbuzzjs`, which is not a dependency of the site:
node scripts/illumination/hero.mjs <Amiri-Bold.ttf> src/assets/journey
node scripts/illumination/wordmark.mjs <roman.ttf> <italic.ttf> src/lib/wordmark.ts
```
