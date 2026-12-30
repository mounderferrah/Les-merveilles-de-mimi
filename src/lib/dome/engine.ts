// Loads and runs the dome of the collection page. Like the hero's engine it only talks in messages,
// so that it can live in a worker (worker.ts).
import sheets from '@/assets/dome/dome.json';
import { clamp } from '../gl';
import { createScene, type Layout, type Scene } from './scene';

export type Message =
  | { type: 'start'; canvas: HTMLCanvasElement | OffscreenCanvas; pictures: { panels: string; flora: string }; layout: Layout; scroll: number; still: boolean }
  | { type: 'layout'; layout: Layout }
  | { type: 'scroll'; y: number }
  | { type: 'pointer'; x: number; y: number }
  | { type: 'show'; on: boolean };
export type Report = 'ready' | 'failed';

const SLOW = 1 / 42; // average frame above which the picture gets coarser
const IDLE = 3; // seconds without a pointer before the light wanders by itself
const PULL = 46; // px the hand can drag the water along

const picture = async (url: string) => createImageBitmap(await (await fetch(url)).blob(), { premultiplyAlpha: 'premultiply' });

export function createEngine(report: (state: Report) => void) {
  let scene: Scene | null = null;
  let layout: Layout | null = null;
  let still = false, shown = true;
  let t = 0, last = 0, frame = 0;
  let quality = 1, frames = 0, spent = 0, slow = 0;
  // The page tells where it is a moment late: `pace` is how fast it moves, to make up for that
  let scroll = 0, told = 0, pace = 0;
  const light = { x: 0, y: 0 }, hand = { x: 0, y: 0 }, pull = { x: 0, y: 0 };
  let seen = -IDLE * 2;

  const fit = () => { if (layout) scene?.layout({ ...layout, dpr: layout.dpr * quality }); };
  const paint = (dt: number) => { scene?.draw(t, dt, scroll + (performance.now() - told < 60 ? pace * 0.014 : 0), light, pull); };

  const step = (now: number) => {
    frame = 0;
    if (!scene || !layout) return;
    const real = (now - last) / 1000, dt = Math.min(0.05, Math.max(0, real));
    last = now;
    t += dt;
    if (t - seen > IDLE) {
      hand.x = layout.width * (0.5 + 0.4 * Math.sin(t * 0.31));
      hand.y = layout.height * (0.5 - 0.4 * Math.cos(t * 0.23));
    }
    const follow = 1 - Math.exp(-dt * (t - seen > IDLE ? 1.4 : 9)), rest = Math.exp(-dt * 6);
    light.x += (hand.x - light.x) * follow;
    light.y += (hand.y - light.y) * follow;
    pull.x *= rest;
    pull.y *= rest;
    paint(dt);
    // Too slow for this device, and not just for a moment? Draw fewer pixels.
    if (real < 0.25 && ++frames > 12) spent += real;
    if (frames === 60) {
      slow = spent / 48 > SLOW ? slow + 1 : 0;
      if (slow > 1 && quality > 0.5) { quality *= 0.78; slow = 0; fit(); }
      frames = spent = 0;
    }
    run();
  };
  const run = () => { if (scene && shown && !still && !frame) frame = requestAnimationFrame(step); };

  const start = async (m: Extract<Message, { type: 'start' }>) => {
    layout = m.layout;
    still = m.still;
    scroll = m.scroll;
    const [panels, flora] = await Promise.all([picture(m.pictures.panels), picture(m.pictures.flora)]);
    const made = createScene(m.canvas, sheets, { panels, flora }, still);
    if (!made) throw new Error('WebGL2 with half-float pictures is not available');
    panels.close();
    flora.close();
    while (!made.compiled()) await new Promise((done) => setTimeout(done, 16));
    made.check();
    scene = made;
    m.canvas.addEventListener('webglcontextlost', () => { scene = null; report('failed'); });
    fit();
    light.x = hand.x = layout.width * 0.7;
    light.y = hand.y = layout.height * 0.25;
    last = performance.now();
    paint(0);
    report('ready');
    run();
  };

  return {
    post(m: Message) {
      switch (m.type) {
        case 'start':
          start(m).catch((e) => { console.warn('[Collection] keeping the plain page:', e); report('failed'); });
          break;
        case 'layout':
          layout = m.layout;
          fit();
          if (!frame) paint(0);
          break;
        case 'scroll': {
          const now = performance.now(), gap = now - told;
          pace = gap > 4 && gap < 60 ? pace * 0.4 + clamp(((m.y - scroll) / gap) * 1000, -6000, 6000) * 0.6 : 0;
          scroll = m.y;
          told = now;
          if (still) { pace = 0; paint(0); }
          break;
        }
        case 'pointer':
          if (t - seen < 0.2) {
            pull.x = clamp(pull.x + (m.x - hand.x) * 0.5, -PULL, PULL);
            pull.y = clamp(pull.y + (m.y - hand.y) * 0.5, -PULL, PULL);
          }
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
      cancelAnimationFrame(frame);
      shown = false;
      scene?.dispose();
      scene = null;
    },
  };
}
