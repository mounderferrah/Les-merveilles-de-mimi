# Critical User Journeys

These journeys must never break. A change touching a CUJ requires verifying that journey before claiming done. New user-visible features should extend this table.

All rows are `[inferred — confirm]` until the product owner reviews them.

---

| ID | Journey | Steps (user's words) | Code location | Test coverage |
|---|---|---|---|---|
| CUJ-01 | Home page loads and impresses | 1. Open `/`. 2. Intro (falling ingredients, "Enter") shows from the first paint, before JS has loaded; honey pours from the top, runs into the letters, then drains off them: the title ends brown with a few hanging drops, and nothing stays at the top of the screen; the page cannot scroll behind it. 3. "Enter" — even if tapped before JS has loaded — lets a curtain of honey run down and uncovers the hero: balls of dough rise into the title and are baked, inside an illuminated wheel that fills the screen to its edges, turns, and answers the pointer or touch. Without WebGL both titles are simply there; with reduced motion nothing moves. 4. Headline and CTAs are visible. | `page.tsx`, `Preloader.tsx`, `public/honey.js`, `Hero.tsx`, `HeroIllumination.tsx`, `Journey.tsx`, `lib/hero/`, `lib/journey/` | None — untested |
| CUJ-02 | Browse collection and open a product | 1. Click "Découvrir la Collection" in hero. 2. `/collection` opens on the title inside a turning dome. 3. All 21 sweets follow, each in its arch with name, price and order button. 4. Click a photo: it grows into a window with description, price and order button. 5. Zoom with wheel, pinch, double click or tap, or the − 100 % + buttons (up to 5×); drag to look around. 6. Arrows, arrow keys or a swipe (at 100 %) turn to the next sweet of the chosen category. 7. Esc or × closes it; the page is where it was. | `collection/page.tsx`, `SweetCard.tsx`, `CreationLightbox.tsx`, `lib/zoom.ts` | None — untested |
| CUJ-03 | Filter collection by category | 1. On `/collection`, click a category (e.g. "Boîtes Cadeaux"). 2. Only its sweets are shown, the page goes to the first of them if it was further down, and the rivers find new ways. 3. Click "Tous" to reset. | `collection/page.tsx` | None — untested |
| CUJ-04 | Reach WhatsApp from lightbox | 1. On `/collection`, click "Commander via WhatsApp" on a card or in the window. 2. WhatsApp opens with the atelier's number and a message that names the sweet, in the visitor's language. | `data/contact.ts`, `SweetCard.tsx`, `CreationLightbox.tsx` | None — untested |
| CUJ-05 | Scroll the full home page | 1. After hero, scroll through Story (with its four numbers) → RibbonGallery → Signature → Moments (latest creations and reviews) → Finale (contact). 2. All sections animate in without layout shift or JS error. 3. The numbers end on 16+, 1000+, 3000+ and 100%, also when the browser translates the page. 4. The menu's Histoire and Contact land on their sections, also from `/collection`. | All home page section components | None — untested |
| CUJ-06 | Browse the ribbons | 1. On the home page, three rows of photos glide by inside one illuminated drawing; everything moves as one piece, without gaps or jumps. 2. Drag it with mouse or finger: it follows, and no product opens. 3. Click a photo: `/collection` opens. | `RibbonGallery.tsx` | None — untested |
| CUJ-07 | Sit down at the Eid table | 1. Scroll to the lantern: its candle burns, and the gâteaux arrive on the bronze tray one by one. 2. Turn the tray with mouse or finger: it follows and runs on; a finger still scrolls the page up and down. 3. Point at a gâteau (or tap it): it rises and shows its name and price. 4. Click it (or tap the label): `/collection` opens. Without WebGL the photo stays; with reduced motion the tray stands still but can be turned. | `Signature.tsx`, `EidTable.tsx`, `lib/tray/` | None — untested |
| CUJ-08 | Follow the water through the collection | 1. On `/collection`, the dome covers the whole window and turns slowly. 2. Scroll: the flowers of its star flow down between the cards, joined like water, and leave the star white; the panels at the sides stay and keep turning. 3. At "Une création vous plaît ?" everything unites in a medallion around the words. 4. Scroll back: it all returns. The drawing keeps its place beside the cards, also in a fast swipe. Without WebGL the grounds are plain; with reduced motion nothing travels. | `CollectionDome.tsx`, `lib/dome/` | None — untested |
| CUJ-09 | Travel with the wheel | 1. On the home page, scroll from the hero: the wheel folds its petals, rolls to the numbers and settles around them. 2. At "L'Art de la Douceur" it lies down behind the arches as a ribbon, and its petals become the garden's crown; drag the garden: the crown goes along. 3. It rolls out again beside the lantern and settles around the reviews. 4. At the end it opens over the whole screen around the contact details. 5. Scroll back: it all returns. No text is ever covered; on a phone the wheel waits in the margin. Without WebGL the medallions stand alone; with reduced motion the wheel stands still at each place. | `Journey.tsx`, `lib/journey/` | None — untested |
| CUJ-10 | Look at the latest creations | 1. Five arches, one open; the next opens every few seconds. 2. Pointing at an arch or reaching it with Tab opens it; a click opens the post or video on Instagram. 3. On a phone the first tap opens an arch, the second follows the link. 4. The dots under the reviews turn to another voice. | `Moments.tsx` | None — untested |

---

## How to Verify a CUJ Before Claiming Done

```bash
npm run build        # must exit 0
npx tsc --noEmit     # must exit 0
npm run dev          # start dev server
# Then manually walk the journey steps in a browser
# For CUJ-04: confirm the wa.me/ link opens the correct number
```

For layout-sensitive journeys (CUJ-01, CUJ-05), also check at mobile width (375px) and tablet (768px).
