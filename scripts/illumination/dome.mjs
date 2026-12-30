// Draws what the dome of the collection page is made of (src/lib/dome).
//
//   node scripts/illumination/dome.mjs src/assets/dome      (about 15 s; PNG=1 also writes PNGs)
//
// panels.webp   four kite-shaped panels and the band of the star, in a row. Every ring of the dome
//               is the one before it, 1.24 times as large and turned by half a panel, so they all fit.
// flora.webp    the gilded flowers and leaves that grow in the star and flow between the sweets
// arch.webp     the tiled arch around the photo of each sweet
// dome.json     where to find every piece: [x, y, width, height, anchorX, anchorY]
import { mkdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { along, blossom, dot, fill, headingAt, leaf, lobes, path, reseed, rnd, scroll, spline, tf, vine } from './motifs.mjs';
import { finish, save } from './finish.mjs';

const OUT = process.argv[2];
mkdirSync(OUT, { recursive: true });
const RAD = Math.PI / 180;
const both = (f) => f(1) + f(-1);
const poly = (p) => `M${p.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L')}Z`;
let ids = 0;
const clipTo = (d, s) => { const id = `c${ids++}`; return `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${s}</g>`; };

// ── Geometry ──────────────────────────────────────────────────────────────────
const STEP = 1.24, R0 = 320, SIDES = 16, HALF = 180 / SIDES;
const polar = (r, a) => [Math.sin(a * RAD) * r, -Math.cos(a * RAD) * r];
const CENTRE = 400; // distance of a panel's anchor from the middle of the dome
const KITE = [polar(R0, 0), polar(R0 * STEP, HALF), polar(R0 * STEP * STEP, 0), polar(R0 * STEP, -HALF)].map(([x, y]) => [x, y + CENTRE]);
/** The same outline, d further in (its corners run counter-clockwise from the bottom, in screen terms). */
function inset(p, d) {
  const n = p.length, lines = p.map((a, i) => { const b = p[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l; return [a[0] + nx * d, a[1] + ny * d, (b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
  return lines.map((m, i) => { const k = lines[(i + n - 1) % n], c = k[2] * m[3] - k[3] * m[2], t = ((m[0] - k[0]) * m[3] - (m[1] - k[1]) * m[2]) / c; return [k[0] + k[2] * t, k[1] + k[3] * t]; });
}

// ── Carving ───────────────────────────────────────────────────────────────────
const RUMI = 'M0 0C.32 -.04 .62 -.3 .6 -.68C.59 -.9 .44 -1.04 .24 -1.04C.36 -.9 .36 -.7 .2 -.58C.04 -.46 -.16 -.5 -.3 -.74C-.42 -.42 -.3 -.08 0 0Z';
const TEAR = 'M0 0C.26 -.2 .3 -.56 .12 -.82C.06 -.92 .02 -.98 0 -1.06C-.02 -.98 -.06 -.92 -.12 -.82C-.3 -.56 -.26 -.2 0 0Z';
const CAP = 'M0 0C.3 -.02 .5 -.2 .52 -.44C.4 -.36 .3 -.38 .24 -.46C.28 -.66 .16 -.88 0 -1.05C-.16 -.88 -.28 -.66 -.24 -.46C-.3 -.38 -.4 -.36 -.52 -.44C-.5 -.2 -.3 -.02 0 0Z';
/** One tone of carving: body, its shaded side, its lit edge, the line around it. */
const WOODS = { honey: ['honey', 'honeyDk', 'honeyLt', 'umber'], gold: ['gold', 'goldDk', 'goldLt', 'umber'], cream: ['cream', 'creamDk', 'creamLt', 'umber'] };
const carve = (d, wood, w = 0.9) => path(d, WOODS[wood][0], WOODS[wood][3], w);
const horn = (x, y, a, r, flip, wood, w = 0.9) => carve(tf(RUMI, x, y, a, r * flip, r), wood, w)
  + path(tf('M.06 -.08C.34 -.18 .5 -.42 .49 -.68C.48 -.82 .42 -.92 .36 -.96', x, y, a, r * flip, r), null, WOODS[wood][2], w * 0.75)
  + path(tf('M-.02 -.1C-.16 -.2 -.25 -.36 -.26 -.52', x, y, a, r * flip, r), null, WOODS[wood][1], w * 0.7);
const cap = (x, y, a, r, wood, w = 0.9) => carve(tf(CAP, x, y, a, r), wood, w) + path(tf('M0 -.12L0 -.8M-.1 -.14C-.24 -.16 -.36 -.24 -.42 -.33M.1 -.14C.24 -.16 .36 -.24 .42 -.33', x, y, a, r), null, WOODS[wood][1], w * 0.7);
const tear = (x, y, a, r, wood, w = 0.8) => carve(tf(TEAR, x, y, a, r), wood, w) + path(tf('M0 -.16L0 -.72', x, y, a, r), null, WOODS[wood][2], w * 0.7);
const stem = (d, wood, w = 2) => path(d, null, WOODS[wood][3], w + 1.5) + path(d, null, WOODS[wood][0], w) + path(d, null, WOODS[wood][2], w * 0.3);

/** The carved scrolls of a kite, the same left and right. Returns the drawing and the room it takes. */
function arabesque(wood, k = 1) {
  const room = []; let lines = '', heads = '';
  heads += both((g) => {
    const a = scroll(0, 47, g * 66, 128, -g * 0.1, -g * 4.4), b = scroll(0, 2, g * 60, 92, -g * 0.7, -g * 5.6), c = scroll(0, -36, g * 46, 46, -g * 1.6, -g * 8);
    lines += stem(spline(a), wood, 1.9 * k) + stem(spline(b), wood, 1.7 * k) + stem(spline(c), wood, 1.5 * k);
    const at = (p, f) => { const i = Math.round(f * (p.length - 1)); return [p[i][0], p[i][1], headingAt(p, i)]; };
    let s = ''; const put = (p, f, da, r, flip, kind = horn) => { const [x, y, h] = at(p, f); s += kind === horn ? horn(x, y, h + da, r, flip, wood) : kind(x, y, h + da, r, wood); room.push([x + Math.sin((h + da) * RAD) * r * 0.5, y - Math.cos((h + da) * RAD) * r * 0.5, r * 0.56]); };
    put(a, 1, 0, 17, -g); put(a, 0.2, g * 38, 12, 1, tear); put(a, 0.34, g * 26, 17, g); put(a, 0.52, g * 40, 11, 1, tear); put(a, 0.4, -g * 44, 13, -g); put(a, 0.66, g * 34, 13, g);
    put(b, 1, 0, 14, -g); put(b, 0.3, g * 34, 13.5, g); put(b, 0.5, g * 42, 10, 1, tear); put(b, 0.62, -g * 40, 9, 1, tear);
    put(c, 1, 0, 9.5, -g); put(c, 0.42, g * 36, 10, g);
    room.push(...along(a, 2.6), ...along(b, 2.4), ...along(c, 2.2));
    return s;
  });
  lines += stem('M0 60L0 -60', wood, 1.9 * k); room.push(...Array.from({ length: 24 }, (_, i) => [0, 60 - i * 5, 3]));
  heads += cap(0, 64, 0, 17, wood) + cap(0, 14, 0, 23, wood, 1) + cap(0, -30, 0, 15, wood) + tear(0, -58, 0, 15, wood);
  room.push([0, 56, 8], [0, 4, 13], [0, -38, 8], [0, -66, 6]);
  return { drawing: lines + heads, room };
}

// ── Grounds ───────────────────────────────────────────────────────────────────
/** Little blue flowers, as on painted porcelain. */
const floret = (x, y, r, k) => {
  const a = k * 137.5;
  if (r < 1.9) return dot(x, y, Math.max(0.55, r * 0.5), k % 2 ? 'azure' : 'azureDk');
  if (k % 4 === 3) return [-38, 0, 38].map((o) => path(tf('M0 0C.34 -.3 .28 -.76 0 -1C-.28 -.76 -.34 -.3 0 0Z', x - Math.sin(a * RAD) * r * 0.6, y + Math.cos(a * RAD) * r * 0.6, a + o, r * 1.35), o ? 'azure' : 'azureDk')).join('');
  let s = ''; for (let i = 0; i < 6; i++) s += path(tf('M0 0C.4 -.24 .42 -.8 0 -1C-.42 -.8 -.4 -.24 0 0Z', x, y, a + i * 60, r * 0.86, r), i % 2 ? 'azure' : 'azureDk', null);
  return s + dot(x, y, r * 0.36, 'creamLt', 'azureDk', 0.5) + dot(x, y, r * 0.14, 'azureDk');
};
const haze = (colour, step, r, o) => { let s = ''; for (let y = -96; y < 84; y += step) for (let x = -80; x < 82; x += step) s += path(tf('M0 0C.9 -.1 1.1 -1.1 .3 -1.25C-.4 -1.3 -.5 -.6 0 -.55M0 0C-.6 .5 -1.3 .3 -1.4 -.3', x + rnd(-2, 2), y + rnd(-2, 2), rnd(0, 360), r), null, colour, 0.6); return `<g opacity="${o}">${s}</g>`; };

/** Golden flower of the star: petals in three rows with engraved veins. */
function peony(x, y, r, { n = 8, rot = 0, heart = 'rust', w = 0.8 } = {}) {
  const P = 'M0 0C.2 -.08 .46 -.44 .42 -.74C.39 -.92 .24 -.98 .13 -.9C.09 -1.03 -.09 -1.03 -.13 -.9C-.24 -.98 -.39 -.92 -.42 -.74C-.46 -.44 -.2 -.08 0 0Z'; let s = '';
  const row = (m, k, off, body, vein) => { for (let i = 0; i < m; i++) { const a = rot + (360 / m) * (i + off); s += path(tf(P, x, y, a, r * k * (7.4 / m) ** 0.6, r * k), body, 'umber', w) + path(tf('M0 -.36L0 -.82M.07 -.38C.14 -.5 .2 -.62 .22 -.74M-.07 -.38C-.14 -.5 -.2 -.62 -.22 -.74', x, y, a, r * k * (7.4 / m) ** 0.6, r * k), null, vein, w * 0.8); } };
  row(n, 1, 0, 'gold', 'goldDk'); row(n, 0.72, 0.5, 'gold', 'goldDk'); row(Math.max(5, n - 2), 0.46, 0.25, 'goldLt', 'goldDk');
  s += dot(x, y, r * 0.17, heart, 'umber', w * 0.8); for (let i = 0; i < 6; i++) s += dot(x + Math.sin(i * 60 * RAD) * r * 0.1, y - Math.cos(i * 60 * RAD) * r * 0.1, r * 0.035, 'goldLt');
  return s;
}
/** Hatayi: the pointed oval flower between two sepals. */
function hatayi(x, y, r, rot = 0, w = 0.8) {
  const p = (d, body, k = w) => path(tf(d, x, y, rot, r), body, 'umber', k), l = (d, c) => path(tf(d, x, y, rot, r), null, c, w * 0.8);
  let s = both((g) => p(`M0 .72C${g * 0.4} .74 ${g * 0.8} .4 ${g * 0.86} -.02C${g * 0.92} -.2 ${g * 0.84} -.36 ${g * 0.66} -.4C${g * 0.68} -.62 ${g * 0.5} -.78 ${g * 0.32} -.76C${g * 0.26} -.96 ${g * 0.1} -1.02 0 -1.16L0 .72Z`, 'gold'));
  s += both((g) => l(`M${g * 0.12} .56C${g * 0.46} .5 ${g * 0.68} .22 ${g * 0.7} -.08M${g * 0.58} -.4C${g * 0.56} -.2 ${g * 0.5} -.08 ${g * 0.42} .04M${g * 0.3} -.7C${g * 0.34} -.5 ${g * 0.32} -.36 ${g * 0.26} -.24`, 'goldDk'));
  s += p('M0 .5C.3 .46 .46 .2 .4 -.08C.36 -.32 .16 -.46 0 -.66C-.16 -.46 -.36 -.32 -.4 -.08C-.46 .2 -.3 .46 0 .5Z', 'goldLt') + l('M0 -.5L0 .1M0 -.1C.12 -.16 .2 -.24 .22 -.34M0 -.1C-.12 -.16 -.2 -.24 -.22 -.34', 'goldDk');
  s += p('M0 .4C.18 .36 .26 .2 .2 .04C.14 -.06 .06 -.1 0 -.2C-.06 -.1 -.14 -.06 -.2 .04C-.26 .2 -.18 .36 0 .4Z', 'rust', w * 0.8);
  return s + both((g) => p(`M0 .7C${g * 0.2} .8 ${g * 0.5} .84 ${g * 0.72} .66C${g * 0.56} .62 ${g * 0.44} .52 ${g * 0.3} .52C${g * 0.18} .52 ${g * 0.06} .6 0 .7Z`, 'goldLt', w * 0.8));
}
const LEAF = 'M0 0C.3 -.2 .42 -.56 .24 -.86C.18 -.96 .06 -1.04 -.12 -1.06C-.02 -.94 -.02 -.82 -.08 -.7C-.2 -.46 -.2 -.18 0 0Z';
const gildedLeaf = (x, y, a, l, flip = 1, w = 0.7) => path(tf(LEAF, x, y, a, l * flip, l), 'gold', 'umber', w) + path(tf('M0 -.08C.1 -.3 .14 -.56 .04 -.86M.09 -.34L.24 -.46M.12 -.54L.25 -.68M.05 -.3L-.08 -.42M.1 -.52L-.04 -.66', x, y, a, l * flip, l), null, 'goldDk', w * 0.8);

// ── The four panels ───────────────────────────────────────────────────────────
function panel(ground, inside) {
  const edge = inset(KITE, 0.4), beam = inset(KITE, 6.4), gold = inset(KITE, 7.6), field = inset(KITE, 9.2);
  let s = path(poly(KITE), 'umber') + path(poly(edge), 'honeyDk') + path(poly(inset(KITE, 1.6)), 'honey') + path(poly(inset(KITE, 3.4)), 'honeyDk') + path(poly(inset(KITE, 4)), 'honeyLt') + path(poly(inset(KITE, 5)), 'honey') + path(poly(beam), 'umber') + path(poly(inset(KITE, 6.9)), 'gold') + path(poly(gold), 'goldDk') + path(poly(inset(KITE, 8.2)), 'umber') + path(poly(field), ground);
  // The beams meet in mitred corners
  s += KITE.map(([x, y], i) => path(`M${x} ${y}L${beam[i][0]} ${beam[i][1]}`, null, 'umber', 0.6)).join('');
  return s + clipTo(poly(field), inside(poly(inset(KITE, 9.6))));
}
const PANELS = {
  /** Porcelain under honey-coloured carving, as in the vaults of Isfahan. */
  porcelain: () => panel('creamLt', (d) => { reseed(17); const a = arabesque('honey'); return fill(d, [...a.room.map(([x, y, r]) => [x, y, r * 0.55])], floret, { border: 1.2, min: 0.9, max: 5, gap: 1, step: 1.2 }) + a.drawing; }),
  /** A night garden: golden flowers on thin scrolling stems. */
  night: () => panel('lapis', (d) => {
    reseed(29); let s = haze('lapis2', 9, 3.4, 0.9), heads = ''; const room = [];
    s += vine('M0 74L0 -78', 1.1, 1) + both((g) => { const a = scroll(0, 50, g * 64, 122, -g * 0.2, -g * 4.9), b = scroll(0, 0, g * 56, 88, -g * 0.8, -g * 6.4), c = scroll(0, -38, g * 44, 44, -g * 1.4, -g * 8); let l = '';
      for (const [p, r, spots, side] of [[a, 11.5, [0.12, 0.22, 0.33, 0.44, 0.55, 0.66, 0.78], g], [b, 9.5, [0.2, 0.34, 0.48, 0.62, 0.78], g], [c, 6.4, [0.3, 0.5, 0.7], g]]) { const e = p.at(-1); room.push(...along(p, 3.2), [e[0], e[1], r + 0.6]); l += vine(spline(p), 1.1, 1); for (const [j, f] of spots.entries()) { const i = Math.round(f * (p.length - 1)); l += gildedLeaf(p[i][0], p[i][1], headingAt(p, i) + (j % 2 ? -side : side) * 46, 10.5, j % 2 ? -side : side); } heads += peony(e[0], e[1], r, { n: 7, rot: 20 * g }); }
      return l; });
    heads += hatayi(0, 28, 15) + peony(0, -8, 14) + hatayi(0, -48, 11.5) + peony(0, 60, 7, { n: 6 }) + peony(0, -72, 5.4, { n: 6 });
    room.push([0, 28, 16], [0, -8, 15], [0, -50, 12], [0, 60, 8], [0, -72, 6]);
    return s + fill(d, room, (x, y, r, k, m) => (r < 2.4 ? dot(x, y, Math.max(0.7, r * 0.5), k % 2 ? 'azure' : 'gold') : k % 3 ? blossom(x, y, r * 0.95, { tone: k % 2 ? 'white' : 'sky', rot: k * 50 * (m ? -1 : 1), w: 0.5 }) : peony(x, y, r, { n: 6, w: 0.5 })), { border: 1.6, min: 1.2, max: 5.4, gap: 1.2 }) + heads;
  }),
  /** Honey ground with cream carving. */
  honey: () => panel('honeyDk', (d) => { reseed(41); const a = arabesque('cream', 0.9); return haze('umber', 8, 3, 0.7) + fill(d, a.room.map(([x, y, r]) => [x, y, r * 0.8]), (x, y, r, k, m) => (r < 2.1 ? dot(x, y, Math.max(0.6, r * 0.5), 'gold') : blossom(x, y, r, { tone: k % 2 ? 'sky' : 'gold', rot: k * 47 * (m ? -1 : 1), w: 0.5 })), { border: 1.4, min: 1.1, max: 5, gap: 1.1 }) + a.drawing; }),
  /** Teal with a gilded carving. */
  teal: () => panel('azureDk', (d) => { reseed(53); const a = arabesque('gold'); return haze('lapis', 8, 3.2, 0.75) + fill(d, a.room.map(([x, y, r]) => [x, y, r * 0.8]), (x, y, r, k, m) => (r < 2.1 ? dot(x, y, Math.max(0.6, r * 0.5), 'azureLt') : blossom(x, y, r, { tone: k % 3 ? 'white' : 'peach', rot: k * 47 * (m ? -1 : 1), w: 0.5 })), { border: 1.4, min: 1.1, max: 5, gap: 1.1 }) + a.drawing; }),
};
/** The band that edges the star: one notch, between two of its points. */
function band() {
  const W = 25, inner = [polar(R0 * STEP, -HALF), polar(R0, 0), polar(R0 * STEP, HALF)].map(([x, y]) => [x, y + R0]);
  // Moving the zigzag towards the middle of the star keeps its corners on the same rays
  const k = (d) => { const [a, b] = inner, l = Math.hypot(b[0] - a[0], b[1] - a[1]), h = Math.abs((b[0] - a[0]) * (0 - (b[1] - R0)) - (b[1] - a[1]) * (0 - b[0])) / l; return (h - d) / h; };
  const line = (d) => inner.map(([x, y]) => { const f = k(d); return [x * f, (y - R0) * f + R0]; });
  const strip = (a, b) => poly([...line(a), ...line(b).reverse()]);
  let s = path(strip(0, W), 'umber') + path(strip(0.5, 5), 'honey') + path(strip(2, 3), 'honeyLt') + path(strip(5.6, 7), 'gold') + path(strip(7.6, 17.4), 'creamLt') + path(strip(18, 19.4), 'gold') + path(strip(20, 24.6), 'honey') + path(strip(21.6, 22.6), 'honeyLt');
  // A garland in honey on cream, mirrored at the corner
  const m = line(12.5), [a, b] = [m[1], m[2]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), h = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const at = (p, n) => [a[0] + Math.cos(h) * p - Math.sin(h) * n, a[1] + Math.sin(h) * p + Math.cos(h) * n]; let g = '';
  const wave = (p) => 2.5 * Math.sin((p / len) * Math.PI * 4), pts = []; for (let p = 0; p <= len; p += 4) pts.push(at(p, wave(p)));
  g += path(spline(pts), null, 'honeyDk', 1.5);
  for (let i = 1; i < 12; i++) { const p = (i / 12) * len, side = i % 2 ? 1 : -1, [x, y] = at(p, wave(p)); g += path(tf(LEAF, x, y, (h / RAD) + 90 - side * 46, 6.4 * -side, 6.4), i % 3 ? 'honey' : 'azureDk', 'umber', 0.4); }
  for (const f of [0.25, 0.5, 0.75]) { const [x, y] = at(f * len, wave(f * len)); g += blossom(x, y, 3.7, { tone: f === 0.5 ? 'sky' : 'peach', w: 0.4 }); }
  s += clipTo(strip(7.8, 17.2), g + `<g transform="scale(-1 1)">${g}</g>`) + blossom(...m[1], 5.6, { tone: 'peach', w: 0.5 }) + both((q) => blossom(m[2][0] * q, m[2][1], 5, { tone: 'sky', w: 0.5 }));
  return s;
}

const box = (pts, pad = 0) => { const x = pts.map((p) => p[0]), y = pts.map((p) => p[1]); return [Math.min(...x) - pad, Math.min(...y) - pad, Math.max(...x) + pad, Math.max(...y) + pad].map((v, i) => (i < 2 ? Math.floor(v) : Math.ceil(v))); };
const kite = box(KITE), notch = [-79, -72, 79, 26];

// ── The flowers ───────────────────────────────────────────────────────────────
const FLORA = {
  peony: [peony(0, 0, 20), -23, -23, 23, 23], rose: [peony(0, 0, 20, { n: 6, rot: 30, heart: 'lapis' }), -23, -23, 23, 23], hatayi: [hatayi(0, 0, 18), -21, -25, 21, 19],
  small: [peony(0, 0, 11, { n: 6, w: 0.7 }), -14, -14, 14, 14], jasmine: [blossom(0, 0, 11, { tone: 'white', n: 5 }), -14, -14, 14, 14], azure: [blossom(0, 0, 11, { tone: 'sky', n: 6 }), -14, -14, 14, 14], coral: [blossom(0, 0, 11, { tone: 'peach', n: 5 }), -14, -14, 14, 14],
  leaf: [gildedLeaf(0, 9, 0, 19), -9, -14, 11, 12], frond: [[-52, 52, 0].map((o) => gildedLeaf(0, 8, o, o ? 13 : 18, Math.sign(o) || 1)).join(''), -14, -14, 14, 12], sage: [leaf(0, 9, 0, 19, { fat: 1.15, tone: 'sage' }), -9, -13, 9, 12],
  petal: [path('M0 11C8 8 10 -3 6 -10C3.4 -13.6 .8 -12 0 -9.4C-.8 -12 -3.4 -13.6 -6 -10C-10 -3 -8 8 0 11Z', 'gold', 'umber', 0.7) + path('M0 8L0 -6M1.6 6C3.6 2 4.4 -3 3.6 -7M-1.6 6C-3.6 2 -4.4 -3 -3.6 -7', null, 'goldDk', 0.6), -12, -15, 12, 13],
  almond: [path('M0 13C8 9 9 -5 0 -14C-9 -5 -8 9 0 13Z', 'almond', 'umber', 0.8) + path('M0 13C8 9 9 -5 0 -14C3 -4 3 6 0 13Z', 'almondDk', null, 0, 'opacity=".5"') + path('M-3 7C-5 1 -4 -5 -1.6 -9', null, 'creamLt', 1), -11, -17, 11, 16],
  bead: [dot(0, 0, 4, 'gold', 'umber', 0.8) + dot(-1.2, -1.2, 1.2, 'goldLt'), -7, -7, 7, 7],
};
// ── The arch ──────────────────────────────────────────────────────────────────
const AW = 300, AH = 400;
/** A lobed arch between two spandrels of night garden. The opening is left clear. */
function arch() {
  const foot = 142, curve = [[11, foot], [20, 92], [52, 53], [100, 33]], last = [150, 11];
  let left = `M11 ${foot}`; for (let i = 0; i < curve.length - 1; i++) left += lobes(curve[i], curve[i + 1], 1, 9); left += `C118 34 134 28 ${last[0]} ${last[1]}`;
  const points = (left.match(/-?\d*\.?\d+/g) || []).map(Number), right = []; for (let i = points.length - 2; i >= 0; i -= 2) right.push([AW - points[i], points[i + 1]]);
  let back = ''; for (let i = 1; i < right.length; i += 3) back += `C${right[i].join(' ')} ${right[i + 1].join(' ')} ${right[i + 2].join(' ')}`;
  const opening = `${left}${back}L${AW - 11} ${AH - 24}C${AW - 11} ${AH - 16} ${AW - 16} ${AH - 11} ${AW - 24} ${AH - 11}L24 ${AH - 11}C16 ${AH - 11} 11 ${AH - 16} 11 ${AH - 24}Z`;
  const plate = `M24 0L${AW - 24} 0C${AW - 10} 0 ${AW} 10 ${AW} 24L${AW} ${AH - 24}C${AW} ${AH - 10} ${AW - 10} ${AH} ${AW - 24} ${AH}L24 ${AH}C10 ${AH} 0 ${AH - 10} 0 ${AH - 24}L0 24C0 10 10 0 24 0Z`;
  const spandrel = `${left}L150 4L24 4C12 4 4 12 4 24L4 ${foot}Z`; reseed(61);
  const a = scroll(8, 128, 2, 118, 0.2, 1.1), b = scroll(20, 62, 20, 74, 1.2, 6.4), c = scroll(66, 24, 82, 66, -0.6, 0.6), room = [];
  let vines = vine(spline(a), 1.1, 1) + vine(spline(b), 1.1, 1) + vine(spline(c), 1, 1), heads = '';
  for (const [p, spots, side] of [[a, [0.1, 0.22, 0.34, 0.5, 0.64, 0.78], 1], [b, [0.24, 0.42, 0.6], 1], [c, [0.25, 0.45, 0.65, 0.85], 1]]) { room.push(...along(p, 2.6)); vines += spots.map((f, i) => { const j = Math.round(f * (p.length - 1)); return gildedLeaf(p[j][0], p[j][1], headingAt(p, j) + (i % 2 ? -side : side) * 46, 9, i % 2 ? -side : side); }).join(''); }
  for (const [x, y, r, n] of [[29, 29, 14, 8], [58, 20, 9, 7], [17, 60, 8, 7], [87, 13, 6.5, 6], [12, 92, 5.6, 6], [113, 11, 5, 6]]) { heads += peony(x, y, r, { n, w: 0.7 }); room.push([x, y, r + 0.8]); }
  const half = clipTo(spandrel, vines + fill(spandrel, room, (x, y, r, k) => (r < 2.2 ? dot(x, y, Math.max(0.7, r * 0.55), k % 2 ? 'azure' : 'gold') : blossom(x, y, r, { tone: ['white', 'sky', 'peach'][k % 3], rot: k * 50, w: 0.5 })), { border: 3, min: 1.1, max: 5, gap: 1.2, mirror: false }) + heads);
  const hollow = `<path d="${plate}${opening}" fill="@lapis" fill-rule="evenodd"/>`, line = (d, w, c) => path(d, null, c, w);
  return hollow + half + `<g transform="translate(${AW} 0) scale(-1 1)">${half}</g>` + line(opening, 4.6, 'umber') + line(opening, 3, 'gold') + line(opening, 0.7, 'goldLt') + `<path d="${tf(plate, AW * 0.007, AH * 0.00525, 0, 0.986, 0.98950)}" fill="none" stroke="@umber" stroke-width="3.4"/>` + `<path d="${tf(plate, AW * 0.007, AH * 0.00525, 0, 0.986, 0.98950)}" fill="none" stroke="@gold" stroke-width="2.2"/>`;
}
/** Lays the pieces out in rows. */
function sheet(pieces, W) {
  let x = 2, y = 2, row = 0, svg = ''; const frames = {};
  for (const [k, [d, l, t, r, b]] of Object.entries(pieces).sort((a, c) => c[1][4] - c[1][2] - (a[1][4] - a[1][2]))) { const w = r - l, h = b - t; if (x + w + 2 > W) { x = 2; y += row + 4; row = 0; } svg += `<g transform="translate(${x - l} ${y - t})">${d}</g>`; frames[k] = [x, y, w, h, -l, -t]; x += w + 4; row = Math.max(row, h); }
  return { svg, frames, size: [W, Math.ceil((y + row + 2) / 4) * 4] };
}
/** A soft shade around each piece lifts it off the ground. */
async function shaded(f, scale) {
  const n = f.width * f.height, a = Buffer.alloc(n); for (let i = 0; i < n; i++) a[i] = f.rgba[i * 4 + 3];
  const b = await sharp(a, { raw: { width: f.width, height: f.height, channels: 1 } }).blur(1.7 * scale).toColourspace('b-w').raw().toBuffer(), o = Math.round(scale);
  for (let y = f.height - 1; y >= 0; y--) for (let x = f.width - 1; x >= 0; x--) { const i = y * f.width + x, c = a[i] / 255, s = Math.min(1, (b[Math.max(0, y - o) * f.width + Math.max(0, x - o)] / 255) * 1.15) * 0.5, t = c + s * (1 - c); if (t > 0) for (const [j, v] of [[0, 6], [1, 18], [2, 26]]) f.rgba[i * 4 + j] = f.rgba[i * 4 + j] * (c / t) + v * (1 - c / t); f.rgba[i * 4 + 3] = Math.round(t * 255); }
  return f;
}
const SP = 3, SF = 3;
const p = sheet({ ...Object.fromEntries(Object.entries(PANELS).map(([k, draw]) => [k, [draw(), ...kite]])), band: [band(), ...notch] }, 4 * (kite[2] - kite[0] + 4) + 4), f = sheet(FLORA, 200);
const [panels, flora, frame] = await Promise.all([finish(p.svg, [0, 0, ...p.size], SP, { carved: true }), finish(f.svg, [0, 0, ...f.size], SF, { carved: true }).then((x) => shaded(x, SF)), finish(arch(), [0, 0, AW, AH], 2.2, { carved: true })]);
await Promise.all([save(panels, `${OUT}/panels.webp`, { quality: 78 }), save(flora, `${OUT}/flora.webp`), save(frame, `${OUT}/arch.webp`, { quality: 80 })]);
writeFileSync(`${OUT}/dome.json`, `${JSON.stringify({ sides: SIDES, step: STEP, radius: R0, centre: CENTRE, panels: { size: p.size, frames: p.frames }, flora: { size: f.size, frames: f.frames } })}\n`);
