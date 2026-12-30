// Draws the two grounds of the travelling wheel (src/lib/journey): both repeat without a seam in
// both directions, because the wheel lays them around itself in ever larger rings.
//
//   node scripts/illumination/grounds.mjs src/assets/journey      (about 5 s; PNG=1 also writes PNGs)
//
// ground.webp   gold ground, dense with scrolls and blossoms: what lies between the cartouches
// halkar.webp   the same art in gold ink alone, transparent: the quiet field behind the title
import { blossom, bud, dot, leaf, leaves, path, reseed, rnd, scroll, spline, vine } from './motifs.mjs';
import { finish, save } from './finish.mjs';

const OUT = process.argv[2];
const T = 160; // the tile, in design pixels

/** Circles packed on a torus, the largest first, so that the pattern closes on itself. */
function pack(sizes, gap) {
  const put = [];
  const free = (x, y, r) => put.every(([a, b, s]) => { const dx = Math.abs(x - a), dy = Math.abs(y - b); return Math.hypot(Math.min(dx, T - dx), Math.min(dy, T - dy)) > r + s + gap; });
  for (const [r, tries] of sizes) for (let i = 0; i < tries; i++) { const x = rnd(0, T), y = rnd(0, T); if (free(x, y, r)) put.push([x, y, r]); }
  return put;
}
/** Draws it again wherever it crosses the edge of the tile. */
const wrapped = (x, y, reach, draw) => { let s = ''; for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const X = x + i * T, Y = y + j * T; if (X > -reach && X < T + reach && Y > -reach && Y < T + reach) s += `<use xlink:href="#@@" transform="translate(${i * T} ${j * T})"/>`; } const id = `w${wrapped.n = (wrapped.n ?? 0) + 1}`; return `<defs><g id="${id}">${draw(x, y)}</g></defs>${s.replaceAll('@@', id)}`; };

/** A spiral that ends in a flower, with leaves on its back. */
function curl(x, y, r, k, { line, tone, leafTone, flower }) {
  const side = k % 2 ? 1 : -1, a = rnd(0, 360), rad = (a * Math.PI) / 180;
  const p = scroll(x + Math.sin(rad) * r, y - Math.cos(rad) * r, a + side * 100, r * 5.2, (side * 52) / r, (side * 150) / r, 44);
  return line(spline(p)) + leaves(p, [0.1, 0.24, 0.38, 0.53, 0.68], r * 0.5, { side: -side, open: 46, tone: leafTone, w: 0.5 }) + leaves(p, [0.17, 0.33, 0.5], r * 0.36, { side, open: 40, tone: leafTone, w: 0.45 }) + flower(x, y, r * 0.42, tone, a);
}

// Under it all, scrolls in darker gold
reseed(23);
const under = pack([[15, 600], [9, 900], [5, 1500]], -2.5).map(([x, y, r], k) => wrapped(x, y, r * 1.6, (a, b) => {
  const side = k % 2 ? 1 : -1, t = rnd(0, 360), p = scroll(a + Math.sin((t * Math.PI) / 180) * r, b - Math.cos((t * Math.PI) / 180) * r, t + side * 100, r * 6, (side * 50) / r, (side * 210) / r, 40);
  return path(spline(p), null, 'goldDk', 0.9) + leaves(p, [0.08, 0.2, 0.32, 0.45, 0.6], r * 0.46, { side: -side, open: 50 }).replace(/fill="@leaf" stroke="@ink"/g, 'fill="@goldDk"').replace(/@leafDk/g, '@goldDk');
}));
reseed(41);
const gold = [];
pack([[21, 500], [14.5, 900], [8.2, 1600], [5, 2600], [2.7, 4000]], -0.4).forEach(([x, y, r], k) => {
  gold.push(wrapped(x, y, r * 1.7, (a, b) => {
    if (r > 14) return curl(a, b, r, k, { line: (d) => vine(d, 1.1, 1), tone: ['white', 'peach', 'sky', 'cream'][k % 4], leafTone: 'sage', flower: (c, d, s, tone, rot) => blossom(c, d, s, { tone, rot, n: k % 2 ? 6 : 5 }) });
    if (r > 8) return blossom(a, b, r * 0.92, { tone: ['peach', 'white', 'sky'][k % 3], rot: rnd(0, 72) });
    if (r > 5) return k % 2 ? bud(a, b + r * 0.4, rnd(0, 360), r * 1.2, k % 4 ? 'peach' : 'white') : [-40, 0, 40].map((o) => leaf(a, b + r * 0.6, rnd(0, 9) + o, r * 1.5, { flip: o < 0 ? -1 : 1, tone: 'sage', w: 0.5 })).join('');
    return dot(a, b, r * 0.5, k % 3 ? 'creamLt' : 'rust', 'ink', 0.45);
  }));
});

// The same flowers and scrolls, but only their outlines, in gold
reseed(57);
const outlined = (svg) => svg.replace(/fill="@\w+"/g, 'fill="none"').replace(/stroke="@\w+"/g, 'stroke="@gold"').replace(/opacity="[^"]*"/g, 'opacity="0"');
const ink = [];
pack([[22, 700], [13.5, 1400], [7.5, 2400], [3.6, 3000]], -0.6).forEach(([x, y, r], k) => {
  ink.push(wrapped(x, y, r * 1.8, (a, b) => {
    if (r < 5) return dot(a, b, r * 0.42, 'gold');
    const flower = outlined(blossom(a, b, r > 10 ? r * 0.36 : r * 0.8, { n: k % 2 ? 6 : 5, rot: rnd(0, 72), w: 0.9 })) + dot(a, b, r * (r > 10 ? 0.08 : 0.17), 'gold');
    if (r < 10) return flower;
    const side = k % 2 ? 1 : -1, t = rnd(0, 360), p = scroll(a + Math.sin((t * Math.PI) / 180) * r * 1.02, b - Math.cos((t * Math.PI) / 180) * r * 1.02, t + side * 96, r * 7.4, (side * 50) / r, (side * 112) / r, 60);
    const spots = Array.from({ length: 13 }, (_, i) => 0.05 + i * 0.066);
    return path(spline(p), null, 'gold', 1.25) + leaves(p, spots, r * 0.3, { open: 42, fat: 0.95 }).replace(/fill="@leaf" stroke="@ink"/g, 'fill="@goldLt" stroke="@gold"').replace(/@leafDk/g, '@gold') + flower;
  }));
});

const [g, h] = await Promise.all([
  finish(under.join('') + gold.join(''), [0, 0, T, T], 3.2, { bg: 'honeyGold', wrap: true }),
  finish(ink.join(''), [0, 0, T, T], 2.4, { wrap: true }),
]);
await Promise.all([save(g, `${OUT}/ground.webp`, { quality: 76, opaque: true }), save(h, `${OUT}/halkar.webp`, { quality: 70 })]);
