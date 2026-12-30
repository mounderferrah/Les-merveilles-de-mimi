// Loads and runs the travelling wheel. Like the other drawings it only talks in messages, so that
// it can live in a worker (worker.ts).
import atlas from '@/assets/journey/atlas.json';
import { clamp, smooth } from '../gl';
import { type GardenWay, now } from './garden';
import { createScene, type Layout, type Scene } from './scene';

type Sources = { atlas: string; bands: string; ground: string; halkar: string };
export type Message =
  | { type: 'start'; canvas: HTMLCanvasElement | OffscreenCanvas; pictures: Sources; layout: Layout; scroll: number; still: boolean }
  | { type: 'layout'; layout: Layout }
  /** `at`: when that was, by the clock of `now()`. */
  | { type: 'scroll'; y: number; at: number }
  /** The hero is uncovered. `baked`: its title is already on the page, so there is no oven to be seen. */
  | { type: 'play'; baked: boolean }
  | { type: 'garden'; way: GardenWay }
  | { type: 'pointer'; x: number; y: number }
  | { type: 'tap'; x: number; y: number };
/** `crowned`: the wheel has become the garden's crown, and the page can show its own. */
export type Report = 'ready' | 'failed' | { crowned: boolean };

const DONE = 9; // seconds after which everything has settled
const SLOW = 1 / 42; // average frame above which the picture gets coarser
const IDLE = 3; // seconds without a pointer before the light wanders by itself

const picture = async (url: string) => createImageBitmap(await (await fetch(url)).blob(), { premultiplyAlpha: 'premultiply' });

export function createEngine(report: (state: Report) => void) {
  let scene: Scene | null = null;
  let layout: Layout | null = null;
  let still = false, playing = false, crowned = false;
  let t = 0, baking = 0, last = 0, frame = 0;
  let quality = 1, frames = 0, spent = 0, slow = 0;
  // The page tells where it is a moment late, and on a busy phone not for every picture: `pace` is
  // how fast it moves, and `beat` how often it tells
  let scroll = 0, told = 0, pace = 0, beat = 16;
  const light = { x: 0, y: 0 }, hand = { x: 0, y: 0 };
  let seen = -IDLE * 2;
  let way: GardenWay | null = null, uncovered = 0;

  const fit = () => { if (layout) scene?.layout({ ...layout, dpr: layout.dpr * quality }, scroll); };
  /** Where the page is by now. */
  const where = () => {
    const since = now() - told;
    return scroll + (pace / 1000) * Math.min(since + 4, beat + 6) * (1 - smooth(beat + 20, beat + 70, since));
  };
  const paint = (dt: number) => {
    if (!scene) return;
    if (still) { scene.rest(scroll, DONE, light.x, light.y); return; }
    const rests = scene.draw(t, baking, dt, Math.max(0, where()), light.x, light.y);
    if (rests !== crowned) { crowned = rests; report({ crowned }); }
  };

  const step = (time: number) => {
    frame = 0;
    if (!scene || !layout) return;
    const real = (time - last) / 1000, dt = Math.min(0.05, Math.max(0, real));
    last = time;
    t += dt;
    baking += dt;
    const idle = t - seen > IDLE;
    if (idle) Object.assign(hand, scene.stroll(t));
    const follow = 1 - Math.exp(-dt * (idle ? 1.4 : 9));
    light.x += (hand.x - light.x) * follow;
    light.y += (hand.y - light.y) * follow;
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
  const run = () => { if (scene && playing && !still && !frame) frame = requestAnimationFrame(step); };

  const start = async (m: Extract<Message, { type: 'start' }>) => {
    layout = m.layout;
    still = m.still;
    scroll = m.scroll;
    const [pieces, bands, ground, halkar] = await Promise.all([m.pictures.atlas, m.pictures.bands, m.pictures.ground, m.pictures.halkar].map(picture));
    const small = m.layout.width < 700;
    const made = createScene(m.canvas, atlas, { atlas: pieces, bands, ground, halkar }, { petals: small ? 12 : 20, bees: still ? 0 : small ? 2 : 3, still });
    if (!made) throw new Error('WebGL2 is not available');
    for (const image of [pieces, bands, ground, halkar]) image.close();
    while (!made.compiled()) await new Promise((done) => setTimeout(done, 16));
    made.check();
    scene = made;
    m.canvas.addEventListener('webglcontextlost', () => { scene = null; report('failed'); });
    fit();
    if (way) made.garden(way);
    // The title may be baking already
    if (playing) baking += (performance.now() - uncovered) / 1000;
    Object.assign(light, scene.stroll(1));
    hand.x = light.x;
    hand.y = light.y;
    paint(0);
    report('ready');
    last = performance.now();
    run();
  };

  return {
    post(m: Message) {
      switch (m.type) {
        case 'start':
          start(m).catch((e) => { console.warn('[Journey] keeping the plain page:', e); report('failed'); });
          break;
        case 'layout':
          layout = m.layout;
          fit();
          if (!frame) paint(0);
          break;
        case 'scroll': {
          const gap = m.at - told;
          if (gap > 4) {
            pace = gap < 120 ? pace * 0.4 + clamp(((m.y - scroll) / gap) * 1000, -6000, 6000) * 0.6 : 0;
            beat = gap < 120 ? beat * 0.7 + Math.min(gap, 50) * 0.3 : 16;
          }
          scroll = m.y;
          told = m.at;
          if (still) paint(0);
          break;
        }
        case 'play':
          playing = true;
          if (m.baked) baking = DONE;
          last = uncovered = performance.now();
          run();
          break;
        case 'garden':
          way = m.way;
          scene?.garden(way);
          break;
        case 'pointer':
          if (t - seen < 0.2) scene?.sweep(hand.x, hand.y, m.x, m.y);
          hand.x = m.x;
          hand.y = m.y;
          seen = t;
          break;
        case 'tap':
          scene?.tap(m.x, m.y, t);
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
