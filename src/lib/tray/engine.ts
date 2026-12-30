// Loads and runs the Eid table. Talks only in messages, so that it can live in a worker.
import type { Layout } from './layout';
import { createScene, PLACES, type Scene, type State } from './scene';

export type Message =
  | { type: 'start'; canvas: HTMLCanvasElement | OffscreenCanvas; pictures: { room: string; engraving: string }; layout: Layout; still: boolean }
  | { type: 'layout'; layout: Layout }
  /** The guests are here: bring the gâteaux. */
  | { type: 'serve' }
  /** Where the pointer is, or null when it has left. */
  | { type: 'point'; at: { x: number; y: number } | null }
  /** Turning the tray by hand: `by` is in pixels at its front edge. */
  | { type: 'turn'; by: number }
  | { type: 'release' }
  | { type: 'show'; on: boolean };
/** `over`: the gâteau under the pointer (its product key), and the point above it. */
export type Report = 'ready' | 'failed' | { over: { product: string; x: number; y: number } | null };

const SERVICE = 3.6; // seconds until everything is on the tray
const STROLL = 0.085; // how fast the tray turns by itself, in radians per second
const SLOW = 1 / 42; // average frame above which the picture gets coarser

const picture = async (url: string) => createImageBitmap(await (await fetch(url)).blob());

export function createEngine(report: (r: Report) => void) {
  let scene: Scene | null = null;
  let layout: Layout | null = null;
  let still = false, shown = true, serving = false;
  let last = 0, frame = 0, quality = 1, frames = 0, spent = 0;
  let speed = STROLL, held = false, pull = 0;
  let at: { x: number; y: number } | null = null, over = -1, told = '';
  const state: State = { t: 0, turn: 0.35, served: 0, lift: new Float32Array(PLACES.length) };

  const fit = () => { if (layout) scene?.layout({ ...layout, dpr: layout.dpr * quality }); };

  /** Which gâteau is under the pointer, and where its label goes. */
  const look = () => {
    if (!scene) return;
    over = at && !held && state.served > 0.95 ? scene.pick(at.x, at.y, state.turn) : -1;
    const top = over < 0 ? null : scene.above(over, state.turn, state.lift[over]);
    const next = top ? `${over} ${top.x.toFixed(0)} ${top.y.toFixed(0)}` : '';
    if (next === told) return;
    told = next;
    report({ over: top && { product: PLACES[over].piece, x: top.x, y: top.y } });
  };

  const move = (dt: number) => {
    if (held) {
      speed += (pull / Math.max(dt, 0.004) - speed) * 0.35;
      pull = 0;
    } else {
      // Let go, it runs on and calms down; under the pointer it waits
      speed += ((over >= 0 || still ? 0 : STROLL) - speed) * (1 - Math.exp(-dt * (over >= 0 ? 5 : 1.5)));
      state.turn += speed * dt;
    }
    if (serving) state.served = Math.min(1, state.served + dt / SERVICE);
    for (let i = 0; i < PLACES.length; i++) state.lift[i] += ((i === over ? 1 : 0) - state.lift[i]) * (still ? 1 : 1 - Math.exp(-dt * 11));
    look();
  };

  const step = (now: number) => {
    frame = 0;
    if (!scene || !shown) return;
    const real = (now - last) / 1000, dt = Math.min(0.05, Math.max(0, real));
    last = now;
    if (!still) state.t += dt;
    move(dt);
    scene.draw(state);
    // Too slow for this device? Draw fewer pixels.
    if (real < 0.25 && ++frames > 12) spent += real;
    if (frames === 60) {
      if (spent / 48 > SLOW && quality > 0.5) { quality *= 0.78; fit(); }
      frames = spent = 0;
    }
    if (!still || held || Math.abs(speed) > 0.002) run();
  };
  const run = () => {
    if (!scene || !shown || frame) return;
    if (still) last = performance.now() - 16;
    frame = requestAnimationFrame(step);
  };

  const start = async (m: Extract<Message, { type: 'start' }>) => {
    layout = m.layout;
    still = m.still;
    const [room, engraving] = await Promise.all([picture(m.pictures.room), picture(m.pictures.engraving)]);
    const made = createScene(m.canvas, { room, engraving });
    if (!made) throw new Error('WebGL2 is not available');
    room.close();
    engraving.close();
    while (!made.compiled()) await new Promise((done) => setTimeout(done, 16));
    made.check();
    scene = made;
    m.canvas.addEventListener('webglcontextlost', () => { scene = null; report('failed'); });
    if (still) { state.served = 1; state.t = 1; speed = 0; }
    fit();
    // The first picture takes longest: show the canvas only when it is there
    scene.draw(state);
    await scene.drawn();
    report('ready');
    last = performance.now();
    run();
  };

  return {
    post(m: Message) {
      switch (m.type) {
        case 'start':
          start(m).catch((e) => { console.warn('[EidTable] keeping the photo:', e); report('failed'); });
          return;
        case 'layout': layout = m.layout; fit(); break;
        case 'serve': serving = true; break;
        case 'point': at = m.at; break;
        case 'turn': {
          if (!layout) break;
          const by = m.by / (layout.tray.s * 6.1);
          held = true;
          state.turn += by;
          pull += by;
          break;
        }
        case 'release': held = false; speed = Math.max(-5, Math.min(5, speed)); break;
        case 'show': shown = m.on; last = performance.now(); break;
      }
      run();
    },
    stop() {
      cancelAnimationFrame(frame);
      scene?.dispose();
      scene = null;
    },
  };
}
