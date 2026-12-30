# Product Overview

**Les Merveilles de Mimi** is a luxury brand showcase website for a 13-year-old Algerian artisan pastry atelier. It is a static marketing site with no backend, no checkout, and no user accounts. The primary call-to-action is to contact the business via WhatsApp or follow on Instagram.

---

## Main User Flows

### 1. Arrival & Impression (Home Page)
The visitor lands on an intro in which honey pours from the top, runs into the letters of the title and drains off, leaving them brown with a few hanging drops. A curtain of honey then uncovers the hero: balls of dough rise into "Les Merveilles de Mimi" and are baked, inside a slowly turning illuminated wheel with Arabic calligraphy that fills the screen to its edges. Two CTAs appear — "Découvrir la Collection" (links to `/collection`) and "Nous Contacter" (links to `/contact`, which currently returns 404).

### 2. Brand Story Scroll (Home Page)
The wheel folds up and travels with the visitor from section to section: around the numbers, into the crown of the ribbon gallery, past the lantern, around the reviews, and open again at the end. The sections in sequence:
- **Story** — brand history copy, "16 Ans de Douce Tradition", next to a medallion with four animated counters: 16+ years, 1000+ clients, 3000+ boxes, 100% handmade
- **Ribbon Gallery** — three rows of product photos in the openings of one endless illuminated drawing that moves as a whole; it can be dragged, and clicking a photo opens the collection
- **Signature** — the brand quote over an Eid table: a lantern with a burning candle, mint tea, and a bronze tray of the atelier's gâteaux in 3D that can be turned by hand
- **Latest creations and reviews** — five Instagram posts and videos in an arcade whose arches open in turn, and 5 customer reviews in a medallion
- **End** — WhatsApp, phone, social links and navigation in the heart of the open wheel

### 3. Browse the Collection (`/collection`)
The page opens under a slowly turning Persian dome: a star of golden flowers on deep blue, inside carved and tiled panels. On scrolling, the flowers flow out of the star and run like water between the sweets, while the panels keep turning at the sides; at the last words they unite again in a medallion. A sticky filter bar (Tous / Gâteaux Traditionnels / Spécialités aux Pistaches / Boîtes Cadeaux) goes along with the 21 sweets. Clicking a photo opens a window where it can be zoomed up to 5 times, with description, price and an order button.

### 4. Contact from the Collection
Every sweet, and its window, has a WhatsApp button that opens a message naming the sweet; the window and the end of the page also link to Instagram. This is the conversion endpoint for the entire site.

---

## Shipped Capabilities

| Capability | Component(s) |
|---|---|
| Intro: honey forms the title | `Preloader.tsx`, `public/honey.js` |
| Full-screen hero: title baked from dough | `Hero.tsx`, `HeroIllumination.tsx` |
| Illuminated wheel that travels through the home page | `Journey.tsx`, `lib/journey/` |
| Smooth scroll (Lenis) | `SmoothScroll.tsx` |
| Brand story copy | `Story.tsx` |
| Animated social-proof counters | `Numbers.tsx` |
| Endless illuminated gallery of product photos | `RibbonGallery.tsx` |
| Signature quote over a 3D Eid table | `Signature.tsx`, `EidTable.tsx` |
| Latest Instagram posts and customer reviews | `Moments.tsx` |
| Category-filtered product gallery | `collection/page.tsx` |
| Dome that flows between the sweets | `CollectionDome.tsx`, `lib/dome/` |
| Window onto one sweet (zoom, keyboard, swipe, order) | `CreationLightbox.tsx`, `lib/zoom.ts` |
| Global nav; contact at the end of each page | `Navbar.tsx`, `Finale.tsx` (home), `Footer.tsx` (collection) |

---

## Integrations

| Integration | Purpose | Status |
|---|---|---|
| Google Fonts | Cormorant Garamond, Playfair Display, Inter, Poppins | Live |
| WhatsApp `wa.me/` deep-link | Primary contact channel | Placeholder number |
| Instagram `@les_merveilles_de_mimi_` | Social presence + follower CTA | Real handle |
| Facebook | Footer social link | Placeholder (`href="#"`) |
| Email `contact@lesmerveillesdmimi.dz` | Footer contact info | Unverified |
