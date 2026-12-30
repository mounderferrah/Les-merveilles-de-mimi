// Loads and runs the hero's title. It only talks in messages, so that it can live in a
// worker (worker.ts), where nothing on the page can make it stutter — or on the page itself
// in browsers that cannot draw from a worker.
import atlas from '@/assets/journey/atlas.json';
import type { Glyph } from '@/lib/wordmark';
import { createScene, type Layout, type Scene } from './scene';

export type Message =
  | { type: 'start'; canvas: HTMLCanvasElement | OffscreenCanvas; glyphs: Glyph[]; pieces: string; layout: Layout; still: boolean }
  | { type: 'layout'; layout: Layout }
  /** The hero is uncovered. `baked`: the title is already on the page, so don't bake it again. */
  | { type: 'play'; baked: boolean }
  | { type: 'pointer'; x: number; y: number }
  | { type: 'show'; on: boolean };
export type Report = 'ready' | 'failed';

const DONE = 9; // seconds after which everything has settled
const SLOW = 1 / 42; // average frame above which the picture gets coarser
const IDLE = 3; // seconds without a pointer before the light wanders by itself

const picture = async (url: string) => createImageBitmap(await (await fetch(url)).blob(), { premultiplyAlpha: 'premultiply' });

export function createEngine(report: (state: Report) => void) {
  let scene: Scene | null = null;
  let layout: Layout | null = null;
  let still = false, playing = false, shown = true;
  let t = 0, last = 0, frame = 0;
  let quality = 1, frames = 0, spent = 0;
  // The light follows the pointer; `seen` is when it last moved
  const light = { x: 0, y: 0 }, hand = { x: 0, y: 0 };
  let seen = -IDLE * 2;

  const fit = () => {
    if (layout) scene?.layout({ ...layout, dpr: layout.dpr * quality });
  };
  const paint = (dt: number) => { scene?.draw(t, dt, light.x, light.y); };

  const step = (now: number) => {
    frame = 0;
    if (!scene || !layout) return;
    const real = (now - last) / 1000, dt = Math.min(0.05, Math.max(0, real));
    last = now;
    t += dt;
    if (t - seen > IDLE) {
      hand.x = layout.width * (0.5 + 0.42 * Math.sin(t * 0.33));
      hand.y = layout.height * (0.5 - 0.42 * Math.cos(t * 0.33));
    }
    const follow = 1 - Math.exp(-dt * (t - seen > IDLE ? 1.4 : 9));
    light.x += (hand.x - light.x) * follow;
    light.y += (hand.y - light.y) * follow;
    paint(dt);
    // Too slow for this device? Draw fewer pixels.
    if (real < 0.25 && ++frames > 12) spent += real;
    if (frames === 60) {
      if (spent / 48 > SLOW && quality > 0.5) { quality *= 0.78; fit(); }
      frames = spent = 0;
    }
    run();
  };
  const run = () => {
    if (playing && shown && !still && !frame) frame = requestAnimationFrame(step);
  };

  const start = async (m: Extract<Message, { type: 'start' }>) => {
    layout = m.layout;
    still = m.still;
    const pieces = await picture(m.pieces), scale = m.layout.letters[0].s * m.layout.dpr;
    const made = createScene(m.canvas, atlas, pieces, m.glyphs, Math.min(2.4, Math.max(1.3, scale * 1.05)));
    if (!made) throw new Error('WebGL2 is not available');
    pieces.close();
    while (!made.compiled()) await new Promise((done) => setTimeout(done, 16));
    made.check();
    scene = made;
    m.canvas.addEventListener('webglcontextlost', () => { scene = null; report('failed'); });
    if (still) t = DONE;
    fit();
    light.x = hand.x = layout.width * 0.8;
    light.y = hand.y = layout.height * 0.15;
    paint(0);
    report('ready');
    run();
  };

  return {
    post(m: Message) {
      switch (m.type) {
        case 'start':
          start(m).catch((e) => { console.warn('[Hero] keeping the plain title:', e); report('failed'); });
          break;
        case 'layout':
          layout = m.layout;
          fit();
          if (!frame) paint(0);
          break;
        case 'play':
          playing = true;
          if (m.baked) t = DONE;
          last = performance.now();
          run();
          break;
        case 'pointer':
          hand.x = m.x;
          hand.y = m.y;
          seen = t;
          break;
        case 'show':
          shown = m.on;
          last = performance.now();
          run();
      }
    },
    stop() {
      playing = false;
      cancelAnimationFrame(frame);
      scene?.dispose();
      scene = null;
    },
  };
}
