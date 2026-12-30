// The dome of the collection page. At the top of the page it is whole: a star full of golden
// scrolls, turning in a vault of carved panels. As the page scrolls the vault opens and stays at the
// sides, and the star runs out between the sweets as rivers; at the foot of the page the rivers
// gather again into a medallion. Every piece of garland belongs to all three places at once, and
// `leave` and `gather` say how far it is on its way from one to the next.
import { clamp, type GL, pictureTexture, smooth, spriteBatch } from '../gl';
import { BANKS, CHAINS, GROUND, GROWTHS, HALF, HEART, JOINT, LENGTH, POINTS } from './garland';
import { createLines, createWater } from './paint';
import { type Box, type River, rivers } from './river';

/** What the drawing needs to know about the page. All lengths in CSS px, y from the top of the page. */
export interface Layout {
  width: number; height: number; dpr: number;
  /** Height of the bar that covers the top of the window. */
  bar: number;
  /** Height of the opening, where the dome is whole. */
  hero: number;
  cards: Box[];
  /** Middle of the last section, and how much room its words need around it. */
  end: { x: number; y: number; room: number };
}
export interface Sheets { sides: number; step: number; radius: number; centre: number; panels: Sheet; flora: Sheet }
interface Sheet { size: number[]; frames: Record<string, number[]> }

const TAU = Math.PI * 2;
// Circles of garland in the star, from the inside: radius, number of pieces, speed in rad/s
const STAR = [[62, 6, 0.05], [125, 14, -0.034], [188, 20, 0.027], [251, 28, -0.022], [313, 32, 0.016]] as const;
const WHOLE = STAR.reduce((sum, [, count]) => sum + count, 0);
const BAND = 25; // width of the band around the star
const VAULT = 0.012; // the vault's own speed
const FLOW = 34; // px per second the rivers run by themselves
const MARGIN = 170; // px the rivers go on above and below the window
const LAYERS = [['porcelain', 'porcelain'], ['night', 'honey'], ['teal', 'teal'], ['porcelain', 'porcelain'], ['honey', 'night'], ['teal', 'teal'], ['night', 'night']];
const PETALS = 16; // of the medallion
const LOOSE = PETALS * 3; // petals and almonds that drift along by themselves

const hash = (i: number) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (x: number) => x * x * (3 - 2 * x);

/** A circle of garland around a point: `count` pieces, turned by `turn`. */
interface Circle { x: number; y: number; r: number; count: number; turn: number; k: number }

export function createScene(canvas: HTMLCanvasElement | OffscreenCanvas, sheets: Sheets, pictures: { panels: ImageBitmap; flora: ImageBitmap }, still: boolean) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }) as GL | null;
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null;
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const pieces = 200; // more than any page needs
  const water = createWater(gl, pieces * GROUND.count + 20);
  const lines = createLines(gl, pieces * 24);
  const panels = spriteBatch(gl, pictureTexture(gl, pictures.panels), sheets.panels.size, sheets.sides * (LAYERS.length + 1));
  const flora = spriteBatch(gl, pictureTexture(gl, pictures.flora), sheets.flora.size, pieces * (GROWTHS.length + 4) + LOOSE + PETALS);

  let page: Layout | null = null;
  let D = 1; // canvas px per CSS px
  let ways: River[] = [], before: River[] = [], turned = 1; // the rivers, and those they change from
  let slots: { way: number; index: number }[] = [], counts: number[] = [];
  let total = WHOLE;
  // Sizes: px per design unit in the star, in the rivers and in the medallion
  let kStar = 1, kRiver = 1, kMedal = 1, closed = 1, open = 1;
  let circles: Omit<Circle, 'turn'>[] = [], pendant = { x: 0, y: 0, rim: 0 }, rim = 0, parting = 0;
  // Where each piece belongs in the star and in the medallion: which circle, which place on it
  const inStar = STAR.flatMap(([, count], c) => Array.from({ length: count }, (_, i) => [c, i]));
  let inMedal: number[][] = [];

  const left = new Float32Array(pieces), gathered = new Float32Array(pieces);
  let settled = false; // the first picture shows the page as it is, without a journey
  const spin = STAR.map(() => 0), medalSpin = [0, 0, 0];
  let vault = 0, run = 0, lastScroll = 0;
  const px = new Float32Array(POINTS.length), py = new Float32Array(POINTS.length);
  const out = new Float32Array(4);
  // The hand stirs the water: a pull that springs back
  const stir = { x: 0, y: 0, vx: 0, vy: 0 };

  /** A point of the garland on a circle. */
  const onCircle = (c: Circle, index: number, x: number, n: number, up: number, back = 0) => {
    const a = c.turn + back + ((index + x / LENGTH) / c.count) * TAU, r = c.r + n * up * c.k;
    out[0] = c.x + Math.sin(a) * r;
    out[1] = c.y - Math.cos(a) * r;
  };
  const along = (river: River, s: number, n: number) => {
    const last = river.way.length / 4 - 2, i = clamp(s / 6, 0, last), a = Math.floor(i), f = i - a, o = a * 4, w = river.way;
    const dx = w[o + 2] + (w[o + 6] - w[o + 2]) * f, dy = w[o + 3] + (w[o + 7] - w[o + 3]) * f;
    out[0] = w[o] + (w[o + 4] - w[o]) * f - dy * n;
    out[1] = w[o + 1] + (w[o + 5] - w[o + 1]) * f + dx * n;
  };

  const layout = (next: Layout) => {
    const same = page && page.width === next.width && page.height === next.height;
    page = next;
    D = next.dpr;
    const { width: W, height: H, cards, end } = next, diagonal = Math.hypot(W, H) / 2;
    if (canvas.width !== Math.round(W * D) || canvas.height !== Math.round(H * D) || !same) {
      canvas.width = Math.round(W * D);
      canvas.height = Math.round(H * D);
      water.resize(canvas.width, canvas.height);
    }
    const wide = W > H;
    const outer = sheets.radius * sheets.step;
    kStar = Math.max(W * 0.345, H * (wide ? 0.6 : 0.33)) / outer;
    closed = kStar;
    open = Math.max((W * 0.46) / outer, (diagonal * 0.85) / outer);
    // A river fills four fifths of the gap between two columns
    const gap = cards.reduce((least, c) => { const next = cards.filter((o) => o.x > c.x + c.w - 1 && Math.abs(o.y - c.y) < c.h); return next.length ? Math.min(least, Math.min(...next.map((o) => o.x)) - c.x - c.w) : least; }, 1e3);
    const single = gap === 1e3, bay = single && cards[0] ? Math.max(cards[0].x, W - cards[0].x - cards[0].w) : gap;
    kRiver = clamp((Math.min(bay, W < 700 ? 74 : 104) * 0.8) / (HALF * 2), 0.5, 1.2);
    const half = HALF * kRiver;

    // The medallion: two circles of garland around the words, and a pendant on either side
    const tall = H - next.bar, room = Math.min(end.room, wide ? tall * 0.33 : W * 0.44);
    kMedal = clamp((wide ? (tall * 0.5 - 8 - room) : (W * 0.5 + 62 - room)) / (HALF * 3.3), 0.42, 1.15);
    const ring = (r: number) => Math.max(4, Math.round((r * TAU) / (LENGTH * kMedal) / 2) * 2);
    const r1 = room + HALF * kMedal * 0.96, r2 = r1 + HALF * kMedal * 1.72;
    rim = r2 + HALF * kMedal * 1.5;
    parting = (r1 + r2) / 2;
    // The pendants take what the vault leaves free beside it
    const free = Math.min(open * (sheets.radius - BAND), (wide ? W * 0.5 : tall * 0.5) - 8) - rim - 26 * kMedal, size = Math.min(93 * kMedal, free / 2);
    const small = size * 0.56, away = rim + 14 * kMedal + size;
    pendant = size > 34 ? { x: wide ? away : 0, y: wide ? 0 : away, rim: size } : { x: 0, y: 0, rim: 0 };
    circles = [{ x: 0, y: 0, r: r1, count: ring(r1), k: kMedal }, { x: 0, y: 0, r: r2, count: ring(r2), k: kMedal }, ...(pendant.rim ? [1, -1] : []).map((s) => ({ x: pendant.x * s, y: pendant.y * s, r: small, count: 6, k: (small / 52) * 0.92 }))];

    before = ways.length ? ways : [];
    ways = rivers(cards, W, half, [W / 2, next.hero * 0.5], [end.x, end.y - rim + half]);
    turned = settled && !still && before.length ? 0 : 1;
    counts = ways.map((way) => {
      let longest = 0;
      for (let y = 0; y < end.y; y += 90) longest = Math.max(longest, way.at(y + H + MARGIN * 2) - way.at(y));
      return Math.ceil(longest / (LENGTH * kRiver) / 2) * 2 + 2; // even, so that the waves close
    });
    slots = [];
    for (let i = 0; i < Math.max(...counts); i++) counts.forEach((count, way) => { if (i < count) slots.push({ way, index: i }); });
    slots.length = Math.min(slots.length, pieces);

    inMedal = circles.flatMap((c, i) => Array.from({ length: c.count }, (_, j) => [i, j]));
    total = Math.min(pieces, Math.max(WHOLE, slots.length, inMedal.length));
  };

  const draw = (t: number, dt: number, scroll: number, light: { x: number; y: number }, pull: { x: number; y: number }) => {
    if (!page) return;
    const { width: W, height: H, hero, end } = page;
    const unit = clamp(Math.min(W, H * 1.6) / 1100, 0.8, 1.7) * D;
    const cx = W / 2, cy = H / 2;

    // How far the page is on the way down
    let down = clamp((scroll - 6) / (hero * 0.72));
    const last = end.y - scroll - cy; // how far the heart of the medallion is below the middle of the window
    let home = 1 - clamp((last - H * 0.02) / (H * 0.62)), veil = 1;
    if (still) {
      // Nothing travels: what belongs to one place fades out before the next one fades in
      veil = Math.min(down < 1 ? Math.abs(down * 2 - 1) : 1, home > 0 ? Math.abs(home * 2 - 1) : 1);
      down = down < 0.5 ? 0 : 1;
      home = home < 0.5 ? 0 : 1;
    }
    turned = Math.min(1, turned + dt / 1.1);
    const speed = dt > 0 ? (scroll - lastScroll) / dt : 0;
    lastScroll = scroll;
    if (!still) {
      run += (FLOW + Math.min(260, Math.abs(speed) * 0.16)) * dt;
      vault += VAULT * dt;
      STAR.forEach(([, , v], i) => { spin[i] += v * dt; });
      [0.03, -0.022, 0.05].forEach((v, i) => { medalSpin[i] += v * dt; });
      stir.vx += ((pull.x - stir.x) * 60 - stir.vx * 9) * dt;
      stir.vy += ((pull.y - stir.y) * 60 - stir.vy * 9) * dt;
      stir.x += stir.vx * dt;
      stir.y += stir.vy * dt;
    }
    const opening = still ? 1 : settle(t / 1.7);

    // The vault opens, stays at the sides, and draws a little closer around the medallion
    const kVault = mix(closed, open, ease(down)) * (1.12 - 0.12 * opening);
    const turnVault = vault - (1 - opening) * 0.5;

    const star: Circle[] = STAR.map(([r, count], i) => ({ x: cx, y: cy, r: r * kStar, count, turn: spin[i] + (1 - opening) * (i % 2 ? -0.9 : 0.9), k: kStar }));
    const medal: Circle[] = circles.map((c, i) => ({ ...c, x: end.x + c.x, y: end.y - scroll + c.y, turn: medalSpin[Math.min(i, 2)] * (i === 3 ? -1 : 1) }));

    // The part of each river that is near the window. It waits below until the star has begun to run out
    const piece = LENGTH * kRiver;
    const from = ways.map((way, k) => {
      const reach = counts[k] * piece, top = way.at(Math.max(scroll, hero * 0.5) - MARGIN);
      return Math.max(-piece, Math.min(top, way.length - reach + piece));
    });

    const reach2 = (Math.min(W, H) * 0.24) ** 2;
    let there = 0;
    for (let i = 0; i < total; i++) {
      const h = hash(i), g = hash(i + 500);
      const a = inStar[i], b = slots.length ? slots[i % slots.length] : null, c = inMedal[i];
      const spare = i >= slots.length; // more pieces than the rivers can carry: these melt into them
      // The lower half of the star runs out first
      let late = h * 0.35;
      if (a) { const at = star[a[0]].turn + ((a[1] + 0.5) / star[a[0]].count) * TAU; late = 0.42 * (1 + Math.cos(at)) * 0.5 + h * 0.2; }
      let up = 1, s0 = 0, mouth = 1, back = g; // `back`: how far up the river it is, from 0 to 1
      const way = b ? ways[b.way] : null, old = b ? before[Math.min(b.way, before.length - 1)] : null;
      if (b && way) {
        const reach = counts[b.way] * piece, raw = b.index * piece + run;
        const lap = Math.floor((raw - from[b.way]) / reach);
        s0 = raw - lap * reach;
        if (!spare) back = 1 - (s0 - from[b.way]) / reach;
        // Springs up in the middle of the dome, and melts into the medallion
        mouth = smooth(-piece * 0.6, piece * 1.5, s0) * smooth(way.length, way.length - piece * 3, s0);
        // Half a lap more or less does not matter: every river holds an even number of pieces
        up = b.index % 2 ? -1 : 1;
      }
      const wantLeft = clamp(down * 1.62 - late), wantHome = clamp(home * 1.6 - 0.6 * back); // the nearest to the medallion goes first
      const moving = settled && !still, follow = moving ? 1 - Math.exp(-dt * (3.4 + 2.6 * g)) : 1, homing = moving ? 1 - Math.exp(-dt * 4) : 1;
      left[i] += (wantLeft - left[i]) * follow;
      gathered[i] += (wantHome - gathered[i]) * homing;
      const away = left[i], near = gathered[i];
      if (c) there += near / inMedal.length;

      // On land it is as large as its circle asks for, and it only shows where it has a place
      const inside = 1 - near, showA = a ? 1 : 0, showB = b && !spare ? 1 : 0, showC = c ? 1 : 0;
      let show = mix(mix(showA, showB, smooth(0.25, 0.8, away)), showC, smooth(0.2, 0.75, near));
      const stretchA = a ? (STAR[a[0]][0] * TAU) / (STAR[a[0]][1] * LENGTH) : 1;
      const k = mix(mix(kStar * Math.min(1, stretchA), kRiver, ease(away)), c ? circles[c[0]].k : kMedal, ease(near));
      const upA = a ? (a[1] % 2 ? -1 : 1) : up, upC = c ? (c[1] % 2 ? -1 : 1) : up;
      show *= veil;
      if (away > 0.5) show *= mix(1, mouth, smooth(0.6, 1, away) * smooth(0.12, 0, near));
      if (show < 0.02) continue;
      // Far up or down the river, out of sight
      if (away === 1 && near === 0 && way && turned === 1) { along(way, s0 + piece / 2, 0); if (out[1] - scroll < -piece * 1.5 || out[1] - scroll > H + piece * 1.5) continue; }

      const drift = Math.sin(Math.PI * away) * (h - 0.5) * 210 + Math.sin(Math.PI * near) * (g - 0.5) * 60;
      let seen = false;
      for (let p = 0; p < POINTS.length; p++) {
        const { x, n, order } = POINTS[p];
        // The front end sets off first and draws the rest after it
        const w1 = clamp(away * 1.22 - 0.22 * (1 - order)), w2 = clamp(near * 1.06 - 0.06 * order);
        let X = 0, Y = 0;
        if (w2 < 1) {
          if (w1 < 1 && a) { onCircle(star[a[0]], a[1], x, n, upA); X = out[0]; Y = out[1]; }
          if ((w1 > 0 || !a) && way) {
            // On its way home it runs down the rest of the river first
            const s = s0 + x * kRiver + Math.max(0, way.length - s0) * ease(clamp(w2 / 0.6)), m = n * up * kRiver;
            along(way, s, m);
            let bx = out[0], by = out[1];
            if (turned < 1 && old) { along(old, s, m); const e = ease(turned); bx = mix(out[0], bx, e); by = mix(out[1], by, e); }
            by -= scroll;
            if (a) { const e = ease(w1); X = mix(X, bx, ease(clamp(w1 * 1.25))); Y = mix(Y, by, e * mix(w1, 1, 0.4)); } else { X = bx; Y = by; }
          }
        }
        if (w2 > 0) {
          // It comes in at the top and runs around the circle to its place, half to the left and half to the right
          const circle = medal[c ? c[0] : 0], place = c ? c[1] : i, rest = 1 - ease(clamp((w2 - 0.42) / 0.58));
          const angle = circle.turn + ((place + 0.5) / circle.count) * TAU, off = angle - Math.round(angle / TAU) * TAU;
          onCircle(circle, place, x, n, upC, -off * rest);
          const e = ease(clamp((w2 - 0.38) / 0.34));
          X = mix(X, out[0], e);
          Y = mix(Y, out[1], e);
        }
        X += drift * (1 - Math.abs(2 * order - 1) * 0.3);
        const ox = X - light.x, oy = Y - light.y, q = 1 - (ox * ox + oy * oy) / reach2;
        if (q > 0) { X += stir.x * q * q; Y += stir.y * q * q; }
        px[p] = X * D;
        py[p] = Y * D;
        if (!seen && X > -90 && X < W + 90 && Y > -90 && Y < H + 90) seen = true;
      }
      if (!seen) continue;

      const S = k * D;
      const calm = away * inside * (1 - Math.sin(Math.PI * away)) * smooth(0.6, 1, show) * smooth(0.3, 0, near); // the fine lines belong to the rivers
      const swell = 1 + 0.35 * Math.sin(Math.PI * away) * inside; // drops grow as they come loose
      for (let p = GROUND.from; p < GROUND.from + GROUND.count; p++) water.put(px[p], py[p], 50 * S * swell, show);
      for (const chain of CHAINS) {
        const vine = chain.kind === 'vine';
        if (vine || calm > 0.05) for (let p = chain.from; p < chain.from + chain.count - 1; p++) {
          const long = Math.hypot(px[p + 1] - px[p], py[p + 1] - py[p]);
          // A thread drawn out too far grows thin
          const thin = clamp(1.5 - long / (15 * S));
          if (thin > 0) (vine ? lines : ripples).put(px[p], py[p], px[p + 1], py[p + 1], Math.max(0.9, chain.width * S * (0.6 + 0.4 * thin)), show * thin * (vine ? 1 : 0.6 * calm));
        }
      }
      const sway = still ? 0 : Math.sin(t * 1.3 + i * 1.7) * 0.07;
      const flipped = near > 0.5 ? upC : away > 0.5 ? up : upA;
      for (const o of GROWTHS) {
        const heading = Math.atan2(py[o.at + 1] - py[o.at], px[o.at + 1] - px[o.at]);
        flora.put(sheets.flora.frames[o.frame], px[o.at], py[o.at], o.size * S * show, heading + Math.PI / 2 + o.turn * flipped + sway, 1, Math.min(1, show * 1.6));
      }
      const joint = i % 4, turn = i * 2.4 + (still ? 0 : t * (i % 2 ? 0.12 : -0.12));
      flora.put(sheets.flora.frames[joint === 0 ? 'small' : joint === 1 ? 'azure' : joint === 2 ? 'jasmine' : 'coral'], px[JOINT], py[JOINT], 0.6 * S * show, turn, 1, Math.min(1, show * 1.6));
      for (const side of [0, 1]) flora.put(sheets.flora.frames[(i + side) % 3 ? 'jasmine' : 'azure'], px[BANKS[side]], py[BANKS[side]], (away > 0.5 && near < 0.5 ? 0.3 : 0.42) * S * show, -turn, 1, Math.min(1, show * 1.6));
      const fx = px[HEART], fy = py[HEART], glow = Math.exp(-((fx / D - light.x) ** 2 + (fy / D - light.y) ** 2) / 9000);
      flora.put(sheets.flora.frames[i % 5 === 0 ? 'hatayi' : i % 2 ? 'rose' : 'peony'], fx, fy, (i % 5 === 0 ? 0.92 : 0.84) * S * show * (1 + glow * 0.16), i % 5 === 0 ? Math.atan2(py[JOINT + 6] - fy, px[JOINT + 6] - fx) + Math.PI / 2 : turn, 1 + glow * 0.16, Math.min(1, show * 1.6));
    }
    settled = true;

    // Petals and almonds ride on the water, a little faster than it runs. In the end they crown the medallion
    const bloom = ease(clamp(there * 2.2 - 1.1)) * (home > 0 ? veil : 1), front = clamp((there - 0.42) / 0.55) * Math.PI * 1.06, heart = { x: end.x, y: end.y - scroll };
    if (ways.length) for (let i = 0; i < LOOSE; i++) {
      const w = i % ways.length, way = ways[w], reach = counts[w] * piece, raw = hash(i + 40) * reach + run * (1.25 + hash(i) * 0.7);
      const s = raw - Math.floor((raw - from[w]) / reach) * reach, side = (hash(i + 90) - 0.5) * 1.7 * HALF * kRiver + Math.sin(t * 0.8 + i) * 4;
      along(way, s, side);
      const kind = i % 3, home1 = ease(clamp(there * 2.2 - 0.75 - 0.45 * hash(i + 3)));
      const angle = (Math.floor(i / 3) + (kind === 1 ? 0 : 0.5)) * (TAU / PETALS) - medalSpin[1], r = rim + kMedal * [11, -40, 27][kind];
      const x = mix(out[0], heart.x + Math.sin(angle) * r, home1), y = mix(out[1] - scroll, heart.y - Math.cos(angle) * r, home1);
      const shown = mix(smooth(0.7, 1, down) * smooth(-piece * 0.6, piece * 2, s) * turned, 1, home1);
      if (shown < 0.05 || y < -30 || y > H + 30) continue;
      const wander = still ? i : i + t * (hash(i + 7) - 0.5) * 1.4;
      flora.put(sheets.flora.frames[['almond', 'petal', 'bead'][kind]], x * D, y * D, [0.6, 0.62, 0.75][kind] * mix(kRiver, kMedal * 1.15, home1) * D * shown, mix(wander % TAU, angle, home1), 1.05, shown, kind === 1 && !still ? mix(0.75 + 0.25 * Math.sin(t * 1.7 + i), 1, home1) : 1);
    }
    if (bloom > 0.02) for (let j = 0; j < PETALS; j++) {
      // A large flower opens in the tip of every petal
      const angle = (j + 0.5) * (TAU / PETALS) - medalSpin[1], r = rim - 25 * kMedal, open = settle(clamp(bloom * 1.6 - 0.6 * hash(j + 20)));
      flora.put(sheets.flora.frames.hatayi, (heart.x + Math.sin(angle) * r) * D, (heart.y - Math.cos(angle) * r) * D, 0.86 * kMedal * D * open, angle + (1 - open), 1, open);
    }
    // …and one in the heart of each pendant
    if (bloom > 0.5 && pendant.rim) for (const side of [1, -1]) flora.put(sheets.flora.frames.peony, (heart.x + pendant.x * side) * D, (heart.y + pendant.y * side) * D, (pendant.rim / 62) * D * (bloom * 2 - 1), medalSpin[2] * -side, 1.05, bloom * 2 - 1);
    // Until it runs out, the water reaches into every point of the star
    const brim = 1 - smooth(0, 0.3, down);
    if (brim > 0) for (let j = 0; j < sheets.sides; j++) {
      const angle = turnVault + ((j + 0.5) / sheets.sides) * TAU, r = (outerOf(sheets) - 46) * kVault;
      water.put((cx + Math.sin(angle) * r) * D, (cy - Math.cos(angle) * r) * D, 86 * kVault * D, brim * 3);
    }

    const at = [light.x * D, light.y * D], middle = [cx * D, cy * D];
    water.draw({
      t, unit, scroll: scroll * D, light: at,
      dome: { x: middle[0], y: middle[1], k: kVault * D, turn: turnVault, notch: sheets.radius - BAND * 0.8, point: outerOf(sheets) - BAND * 0.95 },
      medal: { x: end.x * D, y: (end.y - scroll) * D, hole: (circles[0].r - HALF * kMedal * 0.98) * D, rim: rim * D * mix(0.8, 1, bloom), petals: 16, turn: medalSpin[1], on: front > 0.01 && Math.abs(last) < H * 1.5, side: bloom > 0.5 ? [pendant.x * D, pendant.y * D] : [0, 0], sideRim: pendant.rim * D * clamp(bloom * 2 - 1), parting: parting * D, bloom, front },
    });
    ripples.flush([0, 0.62, 0.83, 0.88, 0.62]);
    lines.flush([1.1 * unit * 0.8, 0.10, 0.09, 0.05, 0.95], [0, 0.86, 0.70, 0.36, 1]);
    flora.flush(middle, unit, at);

    // The vault itself, drawn last: the water runs out from under it
    const half = Math.PI / sheets.sides, far = Math.hypot(W, H) / 2 / kVault;
    for (let layer = 0; layer < LAYERS.length; layer++) {
      const size = sheets.step ** layer;
      if (sheets.radius * size > far + 4) break;
      for (let j = 0; j < sheets.sides; j++) {
        const turn = turnVault + (j * 2 + (layer % 2)) * half, r = sheets.centre * size * kVault;
        const x = cx + Math.sin(turn) * r, y = cy - Math.cos(turn) * r, reach = 100 * size * kVault;
        if (x < -reach || x > W + reach || y < -reach || y > H + reach) continue;
        panels.put(sheets.panels.frames[LAYERS[layer][j % 2]], x * D, y * D, size * kVault * D * 1.003, turn, 1 - layer * 0.03);
      }
    }
    for (let j = 0; j < sheets.sides; j++) {
      const turn = turnVault + j * 2 * half, r = sheets.radius * kVault;
      panels.put(sheets.panels.frames.band, (cx + Math.sin(turn) * r) * D, (cy - Math.cos(turn) * r) * D, kVault * D, turn);
    }
    panels.flush(middle, kVault * D * 1.4, at);
  };
  const ripples = createLines(gl, pieces * 30);

  return {
    layout, draw,
    compiled: () => [water, lines, ripples, panels, flora].every((part) => part.compiled()),
    check() { for (const part of [water, lines, ripples, panels, flora]) part.check(); },
    dispose() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
export type Scene = NonNullable<ReturnType<typeof createScene>>;

const settle = (x: number) => { const k = clamp(x) - 1; return 1 + k * k * k; };
const outerOf = (sheets: Sheets) => sheets.radius * sheets.step;
