// The hero's title, baked from dough on a transparent canvas of its own. The wheel around it
// belongs to the journey (src/lib/journey).
import type { Glyph } from '@/lib/wordmark';
import { type GL, pictureTexture, spriteBatch } from '../gl';
import { createDough, type Place } from './dough';

export interface Atlas { size: number[]; frames: Record<string, number[]> }
/** What the page looks like, in CSS pixels from the corner of the hero. */
export interface Layout {
  width: number; height: number; dpr: number;
  /** Centre and scale of each letter of the title. */
  letters: Place[];
}

export function createScene(canvas: HTMLCanvasElement | OffscreenCanvas, atlas: Atlas, pieces: TexImageSource, glyphs: Glyph[], detail: number) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }) as GL | null;
  if (!gl) return null;
  const dough = createDough(gl, glyphs, atlas.frames, detail);
  const batch = spriteBatch(gl, pictureTexture(gl, pieces), atlas.size, dough.crumbs);
  let view: Layout = { width: 1, height: 1, dpr: 1, letters: [] };

  return {
    /** True once the driver has compiled everything (it does so in the background where it can). */
    compiled: () => dough.compiled() && batch.compiled(),
    /** Throws if the shaders did not compile. */
    check() { dough.check(); batch.check(); },
    layout(next: Layout) {
      view = next;
      const { dpr } = next;
      canvas.width = Math.round(next.width * dpr);
      canvas.height = Math.round(next.height * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      dough.place(next.letters.map((p) => ({ x: p.x * dpr, y: p.y * dpr, s: p.s * dpr })));
    },
    /** `t`: seconds since the hero was uncovered. `x`, `y`: the light, in CSS pixels. */
    draw(t: number, dt: number, x: number, y: number) {
      const { width: w, height: h, dpr: D } = view, light = [x * D, y * D];
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      dough.draw(t, dt, light[0], light[1], [(x / w - 0.5) * 2, (y / h - 0.5) * 2], batch, () => batch.flush([(w / 2) * D, (h / 2) * D], D, light));
    },
    dispose() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
export type Scene = NonNullable<ReturnType<typeof createScene>>;
