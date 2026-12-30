// Draws the garden that carries the photos of RibbonGallery.tsx.
//
//   node scripts/illumination/ribbon.mjs src/assets/ribbon      (about 15 s; PNG=1 also writes PNGs)
//
// garden.webp    one period of an ogee lattice, three rows deep: it repeats sideways without a seam,
//                and the photos show through its openings; its top has no crown
// crest.webp     the same drawing as far as the crown reaches, with the crown on it: the travelling
//                wheel (src/lib/journey) brings it, and the page then lays this over the garden
// rosette.webp   the medallion that turns at every crossing
// lattice.json   the measures the component needs to put photos and rosettes in the right place
import { writeFileSync } from 'node:fs';
import { almondFlower, along, blossom, fill, leaf, reseed, spline, sprig, vine } from './motifs.mjs';
import { crest, palmette, rosette } from './cells.mjs';
import { finish, save } from './finish.mjs';

// Period, half-height of an opening, width of a channel, radius of a crossing, bend of the
// curves, room above the centre of the first row
const P = 360, Q = 190, G = 32, BITE = 40, C = 0.58, TOP = 300; // period, row height, channel, rosette hole, curve, room above the first row's centre
const H = TOP * 2 + 2 * Q;
const bez = (t) => { const u = 1 - t; return [u ** 3 * (P / 2) + 3 * u * u * t * (P / 2), 3 * u * u * t * C * Q + 3 * u * t * t * (1 - C) * Q + t ** 3 * Q]; };
const K = Array.from({ length: 241 }, (_, i) => bez(i / 240)); const arc = [0]; for (let i = 1; i < K.length; i++) arc.push(arc[i - 1] + Math.hypot(K[i][0] - K[i - 1][0], K[i][1] - K[i - 1][1])); const L = arc.at(-1);
/** Point and heading at distance s along the channel, n to its side. */
const frame = (s, n = 0) => { let i = arc.findIndex((a) => a >= s); i = Math.max(1, i); const f = (s - arc[i - 1]) / (arc[i] - arc[i - 1]), a = K[i - 1], b = K[i], x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, h = Math.atan2(b[1] - a[1], b[0] - a[0]); return [x - Math.sin(h) * n, y + Math.cos(h) * n, (h * 180) / Math.PI]; };
const KD = `M${P / 2} 0C${P / 2} ${C * Q} 0 ${(1 - C) * Q} 0 ${Q}`;

/** What grows in one channel, in the curve's own coordinates. */
function garland() {
  const a = BITE + 1, b = L - BITE - 1, m = L / 2, w = (s) => 5.2 * Math.sin(((s - m) / (b - a)) * Math.PI * 3), r = G / 2 - 5; const pts = []; for (let s = a - 6; s <= b + 6; s += 4) pts.push([s, w(s)]);
  const on = (s, n) => frame(s, n); let v = vine(spline(pts.map(([s, n]) => on(s, n).slice(0, 2))), 1, 0.85), taken = along(pts, 1.6);
  const put = (s, n, rad, f) => { const [x, y, h] = on(s, n); taken.push([s, n, rad]); v += f(x, y, h); };
  for (const g of [1, -1]) {
    for (const [d, side, l] of [[20, 1, 10], [27, -1, 9], [44, 1, 9.5], [50, -1, 9], [66, 1, 8.5], [73, -1, 8], [86, 1, 7.5]]) { const s = m + g * d; if (s < a + 2 || s > b - 2) continue; const [x, y, h] = on(s, w(s)); v += leaf(x, y, h + 90 + (g > 0 ? 0 : 180) + side * 50, l, { flip: side, fat: 1.05, w: 0.5, tone: d % 2 ? 'sage' : 'leaf' }); const [ex, en] = [s + g * l * 0.5, w(s) + side * g * l * 0.5]; taken.push([ex, en, 2.6]); }
  }
  for (const g of [1, -1]) { put(m + g * 36, w(m + g * 36), 7, (x, y, h) => blossom(x, y, 6.9, { tone: 'sky', rot: h, w: 0.55 })); put(m + g * 60, w(m + g * 60), 6, (x, y, h) => blossom(x, y, 5.9, { tone: 'peach', rot: h + 20, w: 0.55 })); put(m + g * 81, w(m + g * 81), 5, (x, y, h) => blossom(x, y, 5, { tone: 'white', rot: h, w: 0.5 })); }
  put(m, 0, 12, (x, y, h) => almondFlower(x, y, 11.6, { n: 6, rot: h, w: 0.55 }));
  const strip = `M${a} ${-r}L${b} ${-r}L${b} ${r}L${a} ${r}Z`;
  return v + fill(strip, taken, (s, n, rad, k) => { const [x, y] = on(s, n); return sprig(x, y, rad, k, false, ['cream', 'white', 'cream']); }, { border: 0.4, min: 1.2, max: 3.6, gap: 1, step: 1.2, mirror: false });
}
reseed(5);
const G1 = garland(), pal = palmette({ spireHeight: 56, low: false }), pin = crest(64);
// The crown: height above the first row's centre, and scale
const PAL = { y: BITE - 6, s: 0.92 }, PIN = { y: Q - 2, s: 0.94 }, CREST = TOP - 30;
const stamp = (id, x, y, sx = 1, sy = 1) => `<use xlink:href="#${id}" transform="translate(${x} ${y}) scale(${sx} ${sy})"/>`;
/** Everything for one period; drawn three times so that nothing is cut at the seam. */
function drawing(crowned) {
  const cols = [-1, 0, 1, 2]; const curves = [], nodes = []; let crown = '', tips = '';
  for (const i of cols) for (let r = 0; r < 3; r++) { const cx = i * P + (r % 2) * (P / 2), cy = r * Q; nodes.push([cx + P / 2, cy]); for (const sx of [1, -1]) { curves.push([cx, cy, sx, 1]); if (r === 0) curves.push([cx, cy, sx, -1]); } }
  for (const i of cols) for (const [y, f] of crowned ? [[0, 1], [2 * Q, -1]] : [[2 * Q, -1]]) { crown += stamp('pal', i * P + P / 2, y - f * PAL.y, PAL.s, PAL.s * f); tips += stamp('pin', i * P, y - f * PIN.y, PIN.s, PIN.s * f); }
  const pass = (c, w, rad) => curves.map(([x, y, sx, sy]) => `<use xlink:href="#k" transform="translate(${x} ${y}) scale(${sx} ${sy})" stroke="@${c}" stroke-width="${w}"/>`).join('') + nodes.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${rad}" fill="@${c}"/>`).join('');
  let s = `<defs><path id="k" d="${KD}" fill="none" stroke-linecap="round"/><g id="g">${G1}</g><g id="pal">${pal}</g><g id="pin">${pin}</g></defs>` + crown;
  s += pass('ink', G + 1.5, BITE + 0.75) + pass('gold', G, BITE) + pass('ink', G - 4.4, BITE - 2.2) + pass('night', G - 5.6, BITE - 2.8) + pass('goldDk', G - 8.6, BITE - 4.3) + pass('night', G - 9.8, BITE - 4.9);
  s += curves.map(([x, y, sx, sy]) => stamp('g', x, y, sx, sy)).join('');
  s += tips;
  return s;
}
/** The photo's opening, as a path around its centre. */
function opening(grow = 0) {
  const g = G / 2 - grow, bite = BITE - grow, half = []; for (let i = 0; i <= 160; i++) { const a = bez(Math.max(0, i / 160 - 1e-3)), b = bez(Math.min(1, i / 160 + 1e-3)); const nx = -(b[1] - a[1]), ny = b[0] - a[0], l = Math.hypot(nx, ny), p = bez(i / 160), q = [p[0] + (nx / l) * g, p[1] + (ny / l) * g]; if (q[0] >= 0 && Math.hypot(q[0] - P / 2, q[1]) >= bite) half.push(q); }
  const s = half[0], a0 = Math.atan2(s[1], s[0] - P / 2), arcs = []; for (let i = 0; i <= 14; i++) { const a = Math.PI + (a0 - Math.PI) * (i / 14); arcs.push([P / 2 + Math.cos(a) * bite, Math.sin(a) * bite]); }
  const e = half.at(-1); const h = [...arcs, ...half.slice(1), [0, e[1] + e[0] * 0.9]];
  return [...h, ...h.slice(0, -1).reverse().map(([x, y]) => [-x, y]), ...h.slice(1).map(([x, y]) => [-x, -y]), ...h.slice(1, -1).reverse().map(([x, y]) => [x, -y])];
}

const OUT = process.argv[2];
const R = 37;
reseed(5);
const medallion = rosette(35.5);
const [garden, crown, wheel] = await Promise.all([
  finish(drawing(false), [0, -TOP, P, H], 2, { wrap: true }),
  finish(drawing(true), [0, -TOP, P, CREST], 2, { wrap: true }),
  finish(medallion, [-R, -R, R * 2, R * 2], 2),
]);
await Promise.all([save(garden, `${OUT}/garden.webp`, { quality: 80 }), save(crown, `${OUT}/crest.webp`, { quality: 80 }), save(wheel, `${OUT}/rosette.webp`)]);
// The photo runs a little under the drawing, so no gap can show between them
const shape = opening(3).filter((_, i, all) => i % 5 === 0 || i === all.length - 1);
const percent = (v) => `${+(v * 100).toFixed(2)}%`;
writeFileSync(`${OUT}/lattice.json`, JSON.stringify({ period: P, row: Q, top: TOP, height: H, crest: CREST, pal: PAL, pin: PIN, rosette: R, opening: `polygon(${shape.map(([x, y]) => `${percent((x + P / 2) / P)} ${percent((y + Q) / (2 * Q))}`).join(',')})` }) + '\n');
