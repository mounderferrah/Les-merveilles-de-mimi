// Everything that travels with the visitor, on one transparent canvas over the window: the
// illuminated wheel, the petals around it and the ones it loses on its way, and its bees.
import { clamp, type GL, pictureTexture, smooth, spriteBatch } from '../gl';
import { type GardenWay, now, offset } from './garden';
import { BASE, OUTER } from './measures';
import { type Course, type Layout, plan, type Pose } from './path';
import { createWheel, type Crown, type Look } from './wheel';
import lattice from '@/assets/ribbon/lattice.json';

export type { Layout };
export interface Atlas { size: number[]; frames: Record<string, number[]> }
export interface Pictures { atlas: TexImageSource; bands: TexImageSource; ground: TexImageSource; halkar: TexImageSource }
interface Petal { frame: number[]; x: number; y: number; vx: number; vy: number; s: number; a: number; w: number; sway: number; depth: number }
interface Loose { frame: number[]; x: number; y: number; vx: number; vy: number; s: number; a: number; w: number; age: number }
interface Bee { x: number; y: number; vx: number; vy: number; a: number; seed: number; born: number }

const TAU = Math.PI * 2;
const KINDS = ['cream', 'almond', 'peach', 'petal', 'sky', 'leaf', 'white', 'petal', 'sage', 'almond', 'petal'];
const LIFE = 2.6; // seconds a lost petal is seen
const LOOSE = 18;
const CATCH = 7.5; // how quickly the wheel follows the scrolling…
const CALM = 4.6; // …and while it turns into the garden's crown, which is worth a moment
const HANDOVER = 0.3; // seconds the page takes to show its own crown in place of the drawn one

export function createScene(canvas: HTMLCanvasElement | OffscreenCanvas, atlas: Atlas, pictures: Pictures, options: { petals: number; bees: number; still: boolean }) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }) as GL | null;
  if (!gl) return null;
  const F = atlas.frames;
  const wheel = createWheel(gl, F, pictures);
  const batch = spriteBatch(gl, pictureTexture(gl, pictures.atlas), atlas.size, wheel.pieces + options.petals + LOOSE + options.bees * 6);

  let seed = 7;
  const rnd = (a = 0, b = 1) => { seed = (seed * 48271) % 2147483647; return a + (seed / 2147483647) * (b - a); };
  const petals: Petal[] = Array.from({ length: options.petals }, (_, i) => { const depth = rnd(0.45, 1.15); return { frame: F[KINDS[i % KINDS.length]], x: rnd(), y: rnd(-0.1, 1.05), vx: 0, vy: 0, s: depth * rnd(0.75, 1.05), a: rnd(0, TAU), w: rnd(-0.5, 0.5), sway: rnd(0, TAU), depth }; });
  const loose: Loose[] = Array.from({ length: LOOSE }, (_, i) => ({ frame: F[KINDS[i % KINDS.length]], x: 0, y: 0, vx: 0, vy: 0, s: 1, a: 0, w: 0, age: LIFE }));
  const bees: Bee[] = Array.from({ length: options.bees }, (_, i) => ({ x: i % 2 ? 1.08 : -0.08, y: 0.3 + 0.25 * i, vx: 0, vy: 0, a: 0, seed: 3.7 * i, born: 2.6 + i * 1.3 }));

  let view: Layout, course: Course;
  let glow = [0, 0, 0, 1, 1], words = [0, 0, 1, 1];
  let way: GardenWay = { from: 0, speed: 0, rest: 0, settle: 1, begun: 0 };
  let touched = -1e3;
  let eased = 0, before = 0, last: Pose | null = null, shed = 0, next = 0;
  let crowned = 0; // seconds since the crown came to rest on the garden

  /** What the wheel needs to know to be drawn in a pose, on a page scrolled to `scroll`. */
  const look = (pose: Pose, scroll: number, light: number[], baking: number): Look => {
    const { width: w, height: h, dpr: D } = view, x = pose.x, y = pose.y - scroll;
    const far = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) / pose.k;
    const crown: Crown = { x: offset(way, now()) * D, period: lattice.period * view.garden.u * D, y: (view.garden.first - scroll) * D, u: view.garden.u * D };
    return {
      ...pose, x: x * D, y: y * D, k: pose.k * D, far, light, crown,
      glow: [smooth(1.1, 1.8, baking) * (1 - smooth(2.4, 4.2, baking)), glow[1] * D, (glow[2] - scroll) * D, glow[3] * D, glow[4] * D],
      words: [words[0] * D, (words[1] - scroll) * D, words[2] * D, words[3] * D],
    };
  };

  return {
    compiled: () => wheel.compiled() && batch.compiled(),
    check() { wheel.check(); batch.check(); },
    layout(to: Layout, scroll: number) {
      view = to;
      course = plan(to);
      const W = Math.round(to.width * to.dpr), H = Math.round(to.height * to.dpr);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      gl.viewport(0, 0, W, H);
      const { title, words: box } = to;
      glow = [0, title.x + title.width / 2, title.y + title.height / 2, title.width * 0.58, title.height * 0.62];
      words = [box.x + box.width / 2, box.y + box.height / 2, box.width * 0.5, box.height * 0.5];
      if (!last) { eased = before = scroll; }
      last = null;
    },
    garden(next: GardenWay) { way = next; },
    /** The hand sweeps from one point to another. */
    sweep(ax: number, ay: number, bx: number, by: number) {
      if (!last || last.flat > 0) return;
      const x = last.x, y = last.y - before;
      if (Math.hypot(bx - x, by - y) > last.k * OUTER * 0.4) wheel.push(clamp(Math.atan2((ax - x) * (by - y) - (ay - y) * (bx - x), (ax - x) * (bx - x) + (ay - y) * (by - y)), -0.2, 0.2) * 1.6);
    },
    tap(x: number, y: number, t: number) {
      touched = t;
      wheel.ripple(x * view.dpr, y * view.dpr);
      for (const p of petals) { const dx = p.x * view.width - x, dy = p.y * view.height - y, l = Math.hypot(dx, dy) + 40; p.vx += (dx / l) * (26000 / l); p.vy += (dy / l) * (26000 / l); }
    },
    /** Where the light likes to be when nobody holds it: around the wheel. */
    stroll(t: number) {
      const { width: w, height: h } = view, at = last ?? course.places[0], y = clamp(at.y - before, h * 0.2, h * 0.8), r = at.k * OUTER * 1.1;
      return { x: at.x + Math.sin(t * 0.33) * Math.min(w * 0.46, r), y: y - Math.cos(t * 0.33) * Math.min(h * 0.44, r) };
    },
    /** The wheel resting at every one of its places. */
    rest(scroll: number, t: number, x: number, y: number) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const { dpr: D, height: h, opening, ending } = view, light = [x * D, y * D];
      const stand = (place: Pose) => {
        const seen = look(place, scroll, light, t);
        wheel.draw(seen, t, 0, batch);
        batch.flush([seen.x, seen.y], seen.k, light);
      };
      // The open wheels first, each on its own section only
      for (const [place, from, to] of [[course.places[0], 0, opening], [course.places[3], ending, view.length]] as const) {
        const a = clamp(from - scroll, 0, h), b = clamp(to - scroll, 0, h);
        if (b <= a) continue;
        stand(place);
        gl.enable(gl.SCISSOR_TEST);
        for (const [y0, y1] of [[0, a], [b, h]]) { gl.scissor(0, Math.round((h - y1) * D), canvas.width, Math.round((y1 - y0) * D)); gl.clear(gl.COLOR_BUFFER_BIT); }
        gl.disable(gl.SCISSOR_TEST);
      }
      for (const place of course.places.slice(1, 3)) if (Math.abs(place.y - scroll - h / 2) < h / 2 + place.k * OUTER * 1.4) stand(place);
    },
    /** `t`: seconds since the hero was uncovered. `baking`: the title's own clock. `x`, `y`: the light, in the window. Returns whether the crown rests on the garden. */
    draw(t: number, baking: number, dt: number, scroll: number, x: number, y: number) {
      const { width: w, height: h, dpr: D } = view, light = [x * D, y * D];
      // After a jump to somewhere else it only comes the last part of the way
      const gap = scroll - eased, jump = Math.abs(gap) > h * 2.2;
      if (jump) { eased = scroll - Math.sign(gap) * h * 0.9; last = null; }
      const merging = course.crown(eased);
      eased += (scroll - eased) * (1 - Math.exp(-dt * (merging > 0 && merging < 1 ? CALM : CATCH)));
      const moved = scroll - before, pose = course.at(eased, scroll), top = pose.y - scroll;
      before = scroll;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      // It rolls: along the wall it leans on, or simply the way it goes
      let rolled = 0;
      if (last) {
        const dx = pose.x - last.x, dy = pose.y - last.y, wall = clamp((w / 2 - pose.x) / (w * 0.2), -1, 1);
        rolled = Math.hypot(dx, dy);
        wheel.roll(clamp(((dx + dy * wall) / (OUTER * pose.k)) * (1 - pose.flat) ** 2, -0.14, 0.14));
      }
      last = pose;
      crowned = course.crown(eased) >= 1 ? crowned + dt : 0;

      const k = pose.k * D, centre = [pose.x * D, top * D], reach = pose.open > 0 || pose.flat > 0 ? 1e4 : OUTER * 1.4 * pose.k;
      const away = course.away(eased);
      if ((!away || crowned < HANDOVER) && top > -reach && top < h + reach && pose.x > -reach && pose.x < w + reach) wheel.draw(look(pose, scroll, light, baking), t, dt, batch);

      // Petals drift over the open wheel
      const airy = smooth(0.3, 0.85, pose.open) * smooth(0.6, 1.8, t);
      if (airy > 0) for (const p of petals) {
        const dx = p.x * w - x, dy = p.y * h - y, l2 = dx * dx + dy * dy, l = Math.sqrt(l2) + 30, f = 1080 * Math.exp(-l2 / 14000) * dt;
        p.vx += (dx / l) * f - p.vx * dt * 1.6;
        p.vy += (dy / l) * f - p.vy * dt * 1.6;
        p.sway += dt * 0.55;
        p.x += ((Math.sin(p.sway) * 13 * p.depth + p.vx) * dt) / w;
        p.y += ((17 + 15 * p.depth + p.vy) * dt - moved * (0.6 + 0.4 * p.depth)) / h;
        p.a += (p.w * 0.7 + p.vx * 0.012) * dt;
        if (p.y > 1.08) { p.y = -0.08; p.x = (p.x * 7.31 + 0.137) % 1; } else if (p.y < -0.1) p.y = 1.06;
        if (p.x > 1.06) p.x = -0.05; else if (p.x < -0.06) p.x = 1.05;
        // They fade away behind the words
        const ox = (p.x * w - words[0]) / words[2], oy = (p.y * h + scroll - words[1]) / words[3], clear = smooth(0.85, 1.2, Math.max(Math.abs(ox), Math.abs(oy)));
        batch.put(p.frame, p.x * w * D, p.y * h * D, p.s * Math.max(0.72 * D, k), p.a, 1.02, airy * (p.depth < 0.7 ? 0.8 : 1) * clear, 0.86 + 0.14 * Math.cos(p.sway * 1.7));
      }

      // Where it rolls, the folded wheel loses a petal now and then
      shed += Math.min(rolled, 60) * (1 - pose.open) * (pose.flat > 0 ? 0 : 1);
      if (shed > 85 && t > 2) {
        shed = 0;
        const p = loose[next++ % LOOSE], a = rnd(0, TAU), r = OUTER * 1.12 * pose.k;
        Object.assign(p, { x: pose.x + Math.sin(a) * r, y: top - Math.cos(a) * r, vx: Math.sin(a) * 34 + rnd(-14, 14), vy: -Math.cos(a) * 26 - 12, s: rnd(0.55, 0.95), a: rnd(0, TAU), w: rnd(-1.6, 1.6), age: 0 });
      }
      for (const p of loose) {
        if (p.age >= LIFE) continue;
        p.age += dt;
        p.vx -= p.vx * dt * 0.9;
        p.vy += (30 - p.vy) * dt * 1.1;
        p.x += (p.vx + Math.sin(p.age * 3 + p.w * 4) * 16) * dt;
        p.y += p.vy * dt - moved;
        p.a += p.w * dt;
        batch.put(p.frame, p.x * D, p.y * D, p.s * D, p.a, 1.02, smooth(0, 0.25, p.age) * (1 - smooth(LIFE * 0.5, LIFE, p.age)), 0.86 + 0.14 * Math.cos(p.age * 4));
      }

      // The bees keep to the wheel; while it is hidden in the garden, to the garden's crown
      const flat = pose.flat, rim = OUTER * pose.k * (1.12 - 0.3 * pose.open), gone = away;
      const hx = gone ? w / 2 : pose.x + (w / 2 - pose.x) * flat, hy = gone ? clamp(view.garden.first - BASE.pin.y * view.garden.u - scroll, 90, h * 0.9) : top;
      const wide = Math.min(w * 0.44, rim + (w * 0.4 - rim) * (gone ? 1 : flat)), high = Math.min(h * 0.4, gone ? 60 : rim * (1 - flat) + 60 * flat);
      bees.forEach((b, i) => {
        if (t < b.born) return;
        // They wander along a loose figure around it, and come to see what the hand is doing
        const s = t * 0.42 + b.seed, near = Math.exp(-((t - touched) ** 2) / 3) * 0.6;
        const gx = clamp(hx + Math.cos(s) * wide * (1.02 + 0.2 * Math.sin(s * 1.7)), -30, w + 30), gy = clamp(hy + Math.sin(s * 1.31 + b.seed) * high, 50, h - 20);
        const tx = gx + (x - gx) * near + Math.sin(t * 2.3 + b.seed) * 16, ty = gy + (y - gy) * near + Math.cos(t * 2.9 + b.seed * 2) * 14;
        const px = b.x * w, py = b.y * h;
        b.vx += ((tx - px) * 1.5 - b.vx * 1.9) * dt; b.vy += ((ty - py) * 1.5 - b.vy * 1.9) * dt;
        b.x += (b.vx * dt) / w; b.y += (b.vy * dt - clamp(moved * 0.5, -40, 40)) / h;
        const heading = Math.atan2(b.vx, -b.vy); let turn = heading - b.a; turn -= TAU * Math.round(turn / TAU); b.a += turn * Math.min(1, dt * 5);
        const size = 0.92 * D * (0.74 + 0.1 * (i % 2)), X = b.x * w * D, Y = b.y * h * D, flap = Math.sin(t * 74 + i * 2), c = Math.cos(b.a), n = Math.sin(b.a);
        const on = (lx: number, ly: number) => [X + (lx * c - ly * n) * size, Y + (lx * n + ly * c) * size] as const;
        for (const side of [-1, 1]) {
          const [ax, ay] = on(side * 3.4, -2.5), [fx, fy] = on(side * 3.8, -6);
          batch.put(F.wing, ax, ay, size * 0.72, b.a + side * (2.05 + flap * 0.16), 1.05, 0.72);
          batch.put(F.wing, fx, fy, size, b.a + side * (1.22 + flap * 0.24), 1.08, 0.8);
        }
        batch.put(F.bee, X, Y, size, b.a, 1.03);
      });
      batch.flush(centre, k, light);
      return crowned > 0;
    },
    dispose() { wheel.dispose(); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
export type Scene = NonNullable<ReturnType<typeof createScene>>;
