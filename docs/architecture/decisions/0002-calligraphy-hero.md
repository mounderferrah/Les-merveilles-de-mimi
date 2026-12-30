# 0002 — 3D calligraphy hero instead of video

**Date:** 2026-12-30 · **Status:** Superseded by 0003

## Context

The hero was a 42 MB video that competed with everything else for bandwidth. The owner asked
for something elegant, classic and interactive, inspired by old Arabic calligraphy.

## Decision

A sheet of interlocking calligraphy — words from the atelier's world — cast in relief with
three.js. One SVG is the single source for both versions:

1. The flat ink drawing is server-rendered and shows at once.
2. `HeroCalligraphy.tsx` loads three.js in the background, during the intro.
3. On "Entrer" the same outlines rise off the page in a wave. Letters near the pointer lift
   and turn to gold; a tap sends a ripple; left alone, a slow light wanders.

Choices worth keeping:

- **Plain three.js, not R3F.** One scene with no React state in it; R3F would add weight only.
- **Dynamic import only**, so three.js never delays the first load.
- **Motion lives in a small texture** (one texel per stroke), so the whole sheet draws in a
  handful of calls and phones build only the strips they show.
- **The room the gold reflects is math in the shader**, not an environment map: preparing the
  map (PMREM) froze the page for ~0.7 s. Shaders compile with `compileAsync` for the same reason.
- **Fallbacks:** no WebGL or no real GPU → flat drawing. Reduced motion → still relief.
  Off screen, in a background tab or under the intro → nothing is drawn. Slow device → lower resolution.

## Consequences

The hero went from 42 MB to a ~14 kB drawing plus ~130 kB of code. The scene is custom WebGL:
change it with care, and check it on a real phone.
