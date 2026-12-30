# 0005 — The wheel travels through the home page

**Date:** 2026-12-31 · **Status:** Accepted · **Extends:** 0003

## Context

After the collection's dome (0004) the owner wanted the same idea on the home page, but not flowing: a dense
hero without white space, whose art moves from section to section, merges with the crown of the ribbon garden
("L'Art de la Douceur"), goes on past every section without disturbing its text, and gathers again at the end
into a dense picture like the one at the start. Latest creations and reviews were to become one section.

## Decision

**One protagonist.** The hero's illuminated wheel is the only thing that travels, on one transparent canvas over
the window (`Journey.tsx`, `src/lib/journey/`, WebGL2 in a worker). It folds its petals and rolls; it never dissolves.

| Station | The wheel | Marked by |
|---|---|---|
| Hero | open, to the edges of the screen, around the title | `data-stop="hero"` |
| Story | folded around the numbers | `data-stop="numbers"` |
| Garden | unrolls into a ribbon behind the arches; palmettes and spires rise out of it as the crown | `.garden` |
| Eid table | rolls down the left edge | `.eid` |
| Creations and voices | folded around the reviews | `data-stop="voices"` |
| End | open again, around the contact details | `data-stop="finale"` |

- **Layers** (`.home` in `globals.css`): grounds and pictures at the bottom, the wheel at `z-index: 1`, everything that can be
  read or clicked at `z-index: 2`. On narrow screens the wheel waits in the margin while text goes by.
- **`path.ts` is the itinerary**: a list of [scroll position, station, how to get there]. Timing is changed here and only here.
- **One line, bent** (`wheel.ts`): every piece has a place along the middle of the inscription and a height above it.
  Bent into a circle this is the wheel; straight, it is the garden's crown. That is the whole merge.
- **The hand-over.** The garden's drawing comes without its crown (`crest.webp` is separate, `ribbon.mjs`). While the garden glides
  sideways it tells its way as a formula (`garden.ts`), so the drawn pieces land exactly on their places. Then
  the engine reports `crowned`, and the page's own crown (`.garden-crest`) replaces them: from there on they cannot drift apart.
- **The page is complete without it.** Medallions are plain HTML; the crown is hidden only while `data-journey="on"`.
  With reduced motion the wheel stands still at each station, cut to its own section.
- The canvas always runs a moment behind the page. The page sends its scroll position with a time stamp, and the engine
  works out where it is by now; also when a busy phone tells it only 20 times a second.
- `lib/hero` now draws only the title, on its own canvas that scrolls with the page.

## Consequences

- A new section on the home page needs `relative z-[2]` on its words, and a look at the wheel's way past it.
- A section must not get a `z-index` of its own, or the wheel can no longer pass between its ground and its words.
- After a change check: computer, phone, `/ar` (mirrored: the wheel passes on the other side), reduced motion, no WebGL.

To redraw the pictures:

```bash
node scripts/illumination/grounds.mjs src/assets/journey    # gold ground, gold work on the parchment
node scripts/illumination/ribbon.mjs src/assets/ribbon      # garden, crown, rosette, measures
node scripts/illumination/hero.mjs <Amiri-Bold.ttf> src/assets/journey   # pieces and bands; needs harfbuzzjs, see 0003
```
