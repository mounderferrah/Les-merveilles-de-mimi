# 0004 — The collection under a dome

**Date:** 2026-12-30 · **Status:** Accepted · **Extends:** 0003

## Context

The owner asked for a full remake of `/collection` after the photo of a Persian dome: dense drawings
that move behind the page and cover its empty space; on scrolling, part of them flows between the
sweets like water and leaves its old place white, while the outer panels stay and keep turning; at the
last words everything unites again in one shape. The photos must be zoomable.

## Decision

**One drawing behind the whole page** (`src/lib/dome/`, WebGL2 in a worker, as in 0003). The canvas fills the
window and stays there; the page scrolls over it and sends its position.

- **The vault** turns at the edges and never leaves: kite-shaped panels in rings, each ring 1.24 times larger.
- **The garland** is about 100 pieces (`garland.ts`), and each of them has a place in three shapes: the star of the
  opening, a river between the cards, and the medallion around the last words. A piece moves from one shape
  to the next along the river, so nothing appears or fades: what leaves the star is what flows.
- **The water** under the garland is one surface around the pieces, so rivers join, part and close like a liquid.
- **The rivers know the cards** (`river.ts`): `CollectionDome.tsx` measures `[data-opening]`, `[data-sweet]` and
  `[data-end]` and the ways between them are laid out again on every resize and filter change.

**The window onto one sweet** (`CreationLightbox.tsx`) is a native `<dialog>`: focus, Esc and the page behind it are the
browser's work. Zoom (`src/lib/zoom.ts`) writes transforms directly, without React. The untouched photo
is only downloaded on the first zoom. The dome pauses while the window is open.

## Consequences

- A new kind of card on this page needs `data-sweet`, or the rivers will run behind it.
- Text over the canvas needs a ground of its own: the panels pass under it.
- Without WebGL the page keeps plain night-blue and ivory grounds; with reduced motion nothing travels
  or turns, and the shapes fade into each other.
- `docs/product/critical-user-journeys.md` (CUJ-02, 03, 04, 08) lists what to try after a change.

To redraw the pictures (about 3 seconds):

```bash
node scripts/illumination/dome.mjs src/assets/dome
```
