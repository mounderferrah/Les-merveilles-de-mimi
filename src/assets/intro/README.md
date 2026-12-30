# Intro ingredients

Images for the falling ingredients in `src/components/Preloader.tsx`. They are the
first thing a visitor downloads, so keep them tiny (all 12 together: ~60 KB).

To add or replace one:

- Transparent WebP, quality ~60, cropped tight to the ingredient, 170–230 px on the
  long side (about twice its size on screen).
- No shadow under the ingredient — it looks wrong once the piece is turning.
- `*-near.webp` are the out-of-focus close-ups: ~96 px, blurred in the file itself.
- Import it in `Preloader.tsx` and place it in `FAR`, `MIDDLE` or `NEAR`.

The full-size originals (1536×1024 PNG) are in git history:
`git show 4cfbe04^:public/elements/nut.png > nut.png`
