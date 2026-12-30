// Draws what the travelling wheel is made of (src/lib/journey): cartouches, blossoms, bees and bands;
// and the crumbs on the hero's title (src/lib/hero).
//
//   npm i --no-save harfbuzzjs
//   node scripts/illumination/hero.mjs <Amiri-Bold.ttf> src/assets/journey      (about 10 s; PNG=1 also writes PNGs)
//
// atlas.webp, atlas.json   every piece of the wheel, and where to find it: [x, y, width, height, anchorX, anchorY]
// bands.webp               two strips that close into rings: the inscription, and under it the garland
//
// The inscription wishes "bon appétit" and "welcome", and names the maker and what is in the
// cakes: honey, almond, pistachio, orange-blossom water, jasmine. Font: Amiri (SIL OFL),
// github.com/google/fonts → ofl/amiri
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { almondFlower, along, blossom, dot, fill, leaf, leaves, path, reseed, scroll, spline, sprig, vine } from './motifs.mjs';
import { crest, knot, palmette, rosette, spade } from './cells.mjs';
import { finish, save } from './finish.mjs';
import { writer } from './text.mjs';

const [FONT, OUT] = process.argv.slice(2);
const S = 2;

// ── Atlas ─────────────────────────────────────────────────────────────────────
reseed(23);
// name: [drawing, left, top, right, bottom] around its anchor
const PIECES = {
  night: [spade('night'), -64, -94, 64, 68], teal: [spade('teal'), -64, -94, 64, 68],
  // Exactly the crown of the garden (ribbon.mjs), where these two end up
  pal: [palmette({ spireHeight: 56, low: false }), -96, -216, 96, 6], pin: [crest(64), -56, -122, 56, 40],
  rosette: [rosette(38), -43, -43, 43, 43], knot: [knot(1.1), -13, -13, 13, 13],
  cream: [blossom(0, 0, 15, { n: 5 }), -19, -19, 19, 19], sky: [blossom(0, 0, 15, { tone: 'sky' }), -19, -19, 19, 19], peach: [blossom(0, 0, 15, { tone: 'peach' }), -19, -19, 19, 19], white: [blossom(0, 0, 15, { tone: 'white', n: 6 }), -19, -19, 19, 19],
  almond: [almondFlower(0, 0, 16.5), -19, -19, 19, 19], leaf: [leaf(0, 12, 0, 25, { fat: 1.1 }), -11, -17, 11, 17], sage: [leaf(0, 12, 0, 25, { fat: 1.1, tone: 'sage' }), -11, -17, 11, 17],
  petal: [path('M0 13C9 9 12 -4 7 -12C4 -16 1 -14 0 -11C-1 -14 -4 -16 -7 -12C-12 -4 -9 9 0 13Z', 'peach', 'ink', 0.6) + path('M0 11C3 4 3 -3 1 -7C0 -4 0 -4 -1 -7C-3 -3 -3 4 0 11Z', 'peachDk'), -14, -18, 14, 16],
  bee: [
    path('M-1.6 -13.4C-3 -17 -5.4 -18.6 -7.4 -18.8M1.6 -13.4C3 -17 5.4 -18.6 7.4 -18.8', null, 'ink', 0.9) + dot(-7.6, -18.9, 1, 'ink') + dot(7.6, -18.9, 1, 'ink')
    + path('M0 -2C6.4 -2 8 5.4 6 11C4.4 15.2 1.6 17.4 0 18.6C-1.6 17.4 -4.4 15.2 -6 11C-8 5.4 -6.4 -2 0 -2Z', 'gold', 'ink', 1)
    + path('M-7 3.4C-3.4 5.2 3.4 5.2 7 3.4L7 6.8C3.4 8.8 -3.4 8.8 -7 6.8Z', 'ink') + path('M-6.2 9.9C-2.8 11.5 2.8 11.5 6.2 9.9L5.1 13C2 14.4 -2 14.4 -5.1 13Z', 'ink')
    + path('M-3.4 0C-1.4 -.8 1.4 -.8 3.4 0', null, 'goldLt', 0.8)
    + dot(0, -5.4, 5.7, 'amber', 'ink', 1) + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => dot(3.6 * Math.sin(i * 0.785), -5.4 - 3.6 * Math.cos(i * 0.785), 0.75, 'goldLt')).join('') + dot(0, -5.4, 1.5, 'goldLt')
    + path('M-4 -11.4C-4 -14.6 4 -14.6 4 -11.4C4 -9.4 -4 -9.4 -4 -11.4Z', 'ink', 'ink', 0.8) + dot(-2.3, -12, 0.8, 'goldLt') + dot(2.3, -12, 0.8, 'goldLt'), -12, -23, 12, 22],
  wing: [path('M0 1C5.6 -3 8.6 -12 5.6 -18.6C3.6 -22.4 -1 -22 -2.8 -17.6C-5 -11 -3.2 -4 0 1Z', 'creamLt', 'ink', 0.8, 'fill-opacity=".86"') + path('M0 0C1.6 -6 2.4 -12 2 -20M.8 -5C3 -8 5 -11 6 -14M.4 -4C-1 -8 -2.4 -12 -2.6 -15', null, 'skyDk', 0.6) + path('M2.4 -19.6C4 -18.4 5.2 -16 5.4 -13.4', null, 'goldDk', 0.7), -8, -25, 11, 4],
  crumb1: [path('M-8 -3L-3 -9L5 -7L9 1L4 8L-5 7Z', 'pist', 'pistDk', 1.4) + path('M-8 -3L-3 -9L5 -7L1 -1Z', 'leaf', null, 0, 'opacity=".75"') + path('M1 -1L9 1L4 8L-5 7Z', 'pistDk', null, 0, 'opacity=".45"'), -13, -13, 13, 13],
  crumb2: [path('M-6 -7L4 -8L9 -1L5 6L-4 8L-9 1Z', 'pistDk', 'pistDk', 1.4) + path('M-6 -7L4 -8L2 -1L-9 1Z', 'pist') + path('M2 -1L9 -1L5 6L-1 5Z', 'pist', null, 0, 'opacity=".5"'), -13, -13, 13, 13],
  crumb3: [path('M-7 -2L0 -8L8 -3L6 5L-3 7Z', 'almond', 'almondDk', 1.4) + path('M-7 -2L0 -8L8 -3L0 0Z', 'creamLt') + path('M0 0L8 -3L6 5L-3 7Z', 'almondDk', null, 0, 'opacity=".5"'), -13, -13, 13, 13],
  sliver: [path('M0 -13C5 -8 5.4 6 0 13C-4 7 -4 -8 0 -13Z', 'cream', 'almondDk', 1.3) + path('M1 -9C2.6 -4 2.6 4 1 9', null, 'creamDk', 1), -10, -17, 10, 17],
  gold: [path('M-6 -4L1 -8L7 -2L3 3L5 7L-3 6L-8 1Z', 'goldLt', 'goldDk', 0.8), -12, -12, 12, 12],
};
const W = 512; let x = 2, y = 2, row = 0, svg = ''; const frames = {};
for (const [k, [d, l, t, r, b]] of Object.entries(PIECES).sort((a, c) => c[1][4] - c[1][2] - (a[1][4] - a[1][2]))) { const w = r - l, h = b - t; if (x + w + 2 > W) { x = 2; y += row + 4; row = 0; } svg += `<g transform="translate(${x - l} ${y - t})">${d}</g>`; frames[k] = [x, y, w, h, -l, -t]; x += w + 4; row = Math.max(row, h); }
const HH = Math.ceil((y + row + 2) / 8) * 8;
// A soft shade around each piece lifts it off the page
const shaded = async () => { const f = await finish(svg, [0, 0, W, HH], S); const a = Buffer.alloc(f.width * f.height); for (let i = 0; i < a.length; i++) a[i] = f.rgba[i * 4 + 3]; const b = await sharp(a, { raw: { width: f.width, height: f.height, channels: 1 } }).blur(3.4 * S).toColourspace('b-w').raw().toBuffer(); for (let i = 0; i < a.length; i++) { const c = a[i] / 255, s = Math.min(1, (b[i] / 255) * 1.1) * 0.42, o = c + s * (1 - c); if (o > 0) { const m = c / o; f.rgba[i * 4] = f.rgba[i * 4] * m + 46 * (1 - m); f.rgba[i * 4 + 1] = f.rgba[i * 4 + 1] * m + 30 * (1 - m); f.rgba[i * 4 + 2] = f.rgba[i * 4 + 2] * m + 12 * (1 - m); } f.rgba[i * 4 + 3] = Math.round(o * 255); } return f; };

// ── Bands ─────────────────────────────────────────────────────────────────────
const LEN = 1294, TALL = 64, THIN = 24; // half a turn at the radius of the inscription
const write = writer(FONT);
function inscription() {
  reseed(9); const words = ['بالهناء والشفاء', 'روائع ميمي', 'عسل ولوز وفستق', 'أهلاً وسهلاً', 'ماء الزهر والياسمين'].map((w) => write(w)); const kx = 52, ky = 70;
  const total = words.reduce((s, w) => s + w.width * kx, 0), gap = (LEN - total) / words.length; let x0 = gap / 2, back = '', front = '';
  // Scrolls behind the letters
  for (let i = 0; i < 26; i++) { const c = (i + 0.5) * (LEN / 26), up = i % 2 ? 1 : -1; const a = scroll(c - 24 * up, TALL / 2 + 20 * up, up > 0 ? 0 : 180, 108, 1.2, 7.4, 34).map(([p, q]) => [p, q]); back += path(spline(a), null, 'goldDk', 0.9) + leaves(a, [0.2, 0.36, 0.52, 0.68], 7, { open: 46, w: 0.4, tone: 'sage' }) + blossom(...a.at(-1), 5, { tone: i % 3 ? 'sky' : 'peach', w: 0.5 }); }
  for (const w of words) {
    let y0 = 1e9, y1 = -1e9; for (const { d } of w.glyphs) { const n = d.match(/-?\d*\.?\d+/g).map(Number); for (let i = 1; i < n.length; i += 2) { y0 = Math.min(y0, n[i]); y1 = Math.max(y1, n[i]); } }
    const k = Math.min(ky, 50 / (y1 - y0)), kk = kx * (k / ky) ** 0.4, oy = TALL / 2 - ((y0 + y1) / 2) * k, ox = x0 + (w.width * (kx - kk)) / 2; const t = `transform="translate(${ox.toFixed(1)} ${oy.toFixed(1)}) scale(${kk.toFixed(2)} ${k.toFixed(2)})"`;
    front += `<g ${t} fill="@night2" stroke="@night2" stroke-width="${(5.4 / k).toFixed(4)}" stroke-linejoin="round" opacity=".92">${w.glyphs.map(({ d }) => `<path d="${d}"/>`).join('')}</g><g ${t} fill="@goldLt" stroke="@goldLt" stroke-width="${(0.7 / k).toFixed(4)}">${w.glyphs.map(({ d }) => `<path d="${d}"/>`).join('')}</g>`;
    const r = x0 + w.width * kx + gap / 2; front += [0, -LEN, LEN].map((o) => `<g transform="translate(${r + o} ${TALL / 2}) scale(.56)">${rosette(38)}</g>`).join(''); x0 += w.width * kx + gap;
  }
  const edge = (yy, w, c) => `<rect x="-5" y="${yy}" width="${LEN + 10}" height="${w}" fill="@${c}"/>`;
  return `<rect x="-5" y="0" width="${LEN + 10}" height="${TALL}" fill="@night"/>` + [-LEN, 0, LEN].map((o) => `<g transform="translate(${o} 0)">${back}</g>`).join('') + front + edge(0, 0.8, 'ink') + edge(0.8, 2.2, 'gold') + edge(3, 0.7, 'ink') + edge(TALL - 0.8, 0.8, 'ink') + edge(TALL - 3, 2.2, 'gold') + edge(TALL - 3.7, 0.7, 'ink');
}
function garland() {
  reseed(31); const N = 12, w = LEN / N, m = THIN / 2; let one = ''; const f = (p) => m + 3.6 * Math.sin((p / w) * 2 * Math.PI); const pts = []; for (let p = -6; p <= w + 6; p += 4) pts.push([p, f(p)]); const taken = along(pts, 1.4);
  one += vine(spline(pts), 0.9, 0.8); for (const [p, r, t] of [[0, 6.4, 'cream'], [w, 6.4, 'cream'], [w / 2, 6.4, 'peach'], [w / 4, 4.6, 'sky'], [(3 * w) / 4, 4.6, 'sky']]) { taken.push([p, f(p), r + 0.6]); one += blossom(p, f(p), r, { tone: t, w: 0.5, rot: 10 }); }
  for (const p of [0.12, 0.18, 0.33, 0.4, 0.6, 0.67, 0.82, 0.88]) { const a = p * w, up = Math.round(p * 20) % 2 ? 1 : -1; one += leaf(a, f(a), 90 + up * 50, 7.5, { flip: up, w: 0.45, tone: up > 0 ? 'leaf' : 'sage' }); taken.push([a + 3, f(a) + up * 3, 2.4]); }
  one += fill(`M0 4L${w} 4L${w} ${THIN - 4}L0 ${THIN - 4}Z`, taken, (a, b, r, k) => sprig(a, b, r, k, false), { border: 0.6, min: 1.2, max: 3, gap: 1, step: 1.1, mirror: false });
  const edge = (yy, h, c) => `<rect x="-5" y="${yy}" width="${LEN + 10}" height="${h}" fill="@${c}"/>`;
  return `<rect x="-5" y="0" width="${LEN + 10}" height="${THIN}" fill="@teal"/>` + Array.from({ length: N + 2 }, (_, i) => `<g transform="translate(${(i - 1) * w} 0)">${one}</g>`).join('') + edge(0, 0.7, 'ink') + edge(0.7, 1.8, 'gold') + edge(2.5, 0.6, 'ink') + edge(THIN - 0.7, 0.7, 'ink') + edge(THIN - 2.5, 1.8, 'gold') + edge(THIN - 3.1, 0.6, 'ink');
}
const [a, b] = await Promise.all([shaded(), finish(inscription() + `<g transform="translate(0 ${TALL})">${garland()}</g>`, [0, 0, LEN, TALL + THIN], S, { wrap: true })]);
await Promise.all([save(a, `${OUT}/atlas.webp`), save(b, `${OUT}/bands.webp`, { opaque: true })]);
writeFileSync(`${OUT}/atlas.json`, `${JSON.stringify({ size: [W, HH], frames })}\n`);
