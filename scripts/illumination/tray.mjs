// The engraving of the bronze tray, as a height map: white stands out, black is cut in.
// The tray is the same slice, 1/12 of a turn mirrored in itself, all the way round.
//
//   node scripts/illumination/tray.mjs src/assets/tray
import { almondFlower, blossom, bud, dot, fill, framed, leaf, leaves, lobes, lotus, path, reseed, rnd, scroll, spline, sprig, tf, vine } from './motifs.mjs';
import { sharp } from './finish.mjs';

const OUT = process.argv[2];
const R = 500; // radius of the drawing
const N = 12;
const RAD = Math.PI / 180;

// How high each colour of the painted motifs stands once it is hammered into metal
const HEIGHT = {
  ink: 0, night: 74, night2: 60, teal: 88, teal2: 74, tealLt: 96, gold: 236, goldDk: 180, goldLt: 255,
  cream: 214, creamDk: 176, creamLt: 232, amber: 160, rust: 118, rustDk: 90, peach: 200, peachDk: 160, sky: 190, skyDk: 150, skyLt: 210,
  almond: 220, almondDk: 168, pist: 190, pistDk: 140, plum: 176, leaf: 188, leafDk: 140, sage: 176, sageDk: 132, paper: 100,
};
const metal = (svg) => svg.replace(/@(\w+)/g, (_, k) => { const v = HEIGHT[k]; return `rgb(${v},${v},${v})`; });

const both = (f) => f(1) + f(-1);
const at = (deg, r, s) => `<g transform="rotate(${deg}) translate(0 ${-r})">${s}</g>`;
/** A closed ring of lobes around the centre. */
const ring = (r, n, h, turn = 0) => {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = (turn + (i * 360) / n) * RAD, b = (turn + ((i + 1) * 360) / n) * RAD, p = (t, k) => `${(Math.sin(t) * k).toFixed(2)} ${(-Math.cos(t) * k).toFixed(2)}`, m = (a + b) / 2, w = (b - a) * 0.24;
    d += `${i ? '' : `M${p(a, r)}`}C${p(m - w, r + h * 1.33)} ${p(m + w, r + h * 1.33)} ${p(b, r)}`;
  }
  return d + 'Z';
};
const circle = (r, w = 2.4) => `<circle r="${r}" fill="none" stroke="@ink" stroke-width="${w + 2.4}"/><circle r="${r}" fill="none" stroke="@gold" stroke-width="${w}"/>`;
const beads = (r, n, size) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) * 2 * Math.PI) / n; return dot(Math.sin(a) * r, -Math.cos(a) * r, size, 'goldLt', 'ink', 1.6); }).join('');
/** Fine punched ground, as engravers fill the space behind the flowers. */
const punched = (r0, r1, step) => { let s = ''; for (let r = r0; r < r1; r += step) { const n = Math.round((2 * Math.PI * r) / step / N) * N; for (let i = 0; i < n; i++) { const a = ((i + (Math.round(r / step) % 2) / 2) * 2 * Math.PI) / n; if (Math.cos(a) < 0.8) continue; s += `<circle cx="${(Math.sin(a) * r).toFixed(1)}" cy="${(-Math.cos(a) * r).toFixed(1)}" r="${(step * 0.24).toFixed(2)}" fill="@ink" opacity=".55"/>`; } } return s; };

/** Cartouche of the outer band: a lotus between two scrolls. */
function cartouche() {
  const d = `M0 -40${lobes([0, -40], [58, 0], 3, 7)}${lobes([58, 0], [0, 40], 3, 7)}${lobes([0, 40], [-58, 0], 3, 7)}${lobes([-58, 0], [0, -40], 3, 7)}Z`;
  const taken = [[0, 2, 19]];
  let s = both((g) => { const a = scroll(0, 26, g * 62, 66, -g * 0.4, -g * 5.6); taken.push(...a.filter((_, i) => i % 2 === 0).map(([x, y]) => [x, y, 3]), [...a.at(-1), 8]); return vine(spline(a), 1.6) + leaves(a, [0.3, 0.55, 0.8], 11, { side: g, open: 44 }) + blossom(...a.at(-1), 7.5, { tone: 'cream' }); });
  s += lotus(0, 6, 20, { tone: 'white' });
  s += fill(d, taken, (x, y, r, k, m) => sprig(x, y, r, k, m), { border: 6, min: 1.8, max: 6, gap: 1.4 });
  return path(d, 'night') + s + framed(d, 'ink', 3, 2).replace(/^<path[^>]*>/, '');
}
/** Between two cartouches: an almond flower with leaves above and below. */
const between = () => both((g) => leaf(0, g * 15, g > 0 ? 180 : 0, 26, { fat: 0.8 }) + leaf(3, g * 13, (g > 0 ? 180 : 0) - g * 36, 22, { flip: 1 }) + leaf(-3, g * 13, (g > 0 ? 180 : 0) + g * 36, 22, { flip: -1 })) + almondFlower(0, 0, 17, { n: 8 });

/** The field inside: a star of pointed arches, each with its own bouquet. */
function field() {
  const arch = `M0 0C26 -14 52 -46 54 -86C55 -122 26 -138 0 -172C-26 -138 -55 -122 -54 -86C-52 -46 -26 -14 0 0Z`;
  const taken = [[0, -88, 23], [0, -132, 9]];
  let s = both((g) => { const a = scroll(0, -18, g * 40, 74, g * 0.6, -g * 5.8), b = scroll(0, -112, g * 46, 44, 0, g * 7); taken.push(...a.filter((_, i) => i % 2 === 0).map(([x, y]) => [x, y, 3]), ...b.filter((_, i) => i % 2 === 0).map(([x, y]) => [x, y, 3]), [...a.at(-1), 8]); return vine(spline(a), 1.6) + vine(spline(b), 1.4) + leaves(a, [0.28, 0.5, 0.75], 12, { side: g, open: 44 }) + leaves(b, [0.4, 0.75], 9, { side: -g, open: 40 }) + blossom(...a.at(-1), 8, { tone: 'peach' }); });
  s += lotus(0, -82, 24, { tone: 'white' }) + bud(0, -128, 0, 13);
  s += fill(arch, taken, (x, y, r, k, m) => sprig(x, y, r, k, m), { border: 7, min: 2, max: 7, gap: 1.6 });
  return path(arch, 'teal') + s + framed(arch, 'ink', 3, 2).replace(/^<path[^>]*>/, '');
}

reseed(9);
rnd();
let s = `<circle r="${R * 1.1}" fill="@paper"/>`;
s += punched(120, 352, 7) + punched(372, 470, 6);
const flower = field(), gem = between(), panel = cartouche();
for (const k of [-1, 0, 1]) {
  s += at(k * 30 + 15, 168, `<g transform="scale(.92)">${leaf(0, -2, 0, 46, { fat: 0.7 }) + leaf(3, 0, 28, 38) + leaf(-3, 0, -28, 38, { flip: -1 })}</g>`) + at(k * 30 + 15, 300, `<g transform="scale(1.25)">${almondFlower(0, 0, 21, { n: 6 })}</g>`);
  s += at(k * 30, 168, flower);
  s += at(k * 30, 421, `<g transform="scale(1.06)">${panel}</g>`) + at(k * 30 + 15, 421, gem);
}
// The middle, mostly under the small stand
s += path(ring(150, 24, 14), 'night') + path(ring(150, 24, 14), null, 'ink', 5) + path(ring(150, 24, 14), null, 'gold', 2.6);
for (let i = -2; i <= 2; i++) s += at(i * 15, 96, path(tf('M0 0 C.3 -.16 .36 -.62 0 -1 C-.36 -.62 -.3 -.16 0 0Z', 0, 0, 0, 40, 48), i % 2 ? 'leaf' : 'cream', 'ink', 1.6));
s += circle(92, 3) + almondFlower(0, 0, 84, { n: 12, w: 1.4 });
s += circle(360, 3) + beads(366.5, 180, 2.2) + circle(373, 2) + circle(469, 2) + beads(476, 228, 2.4) + circle(483, 3);

// Folded onto one half slice, along the x axis: the shader mirrors it back
const W = 1024, H = Math.ceil((W * R * Math.sin((180 / N) * RAD)) / R) + 6;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * 2}" height="${H * 2}" viewBox="0 0 ${R} ${(R * H) / W}"><g transform="rotate(90)" stroke-linecap="round">${metal(s)}</g></svg>`;
const flat = await sharp(Buffer.from(svg), { unlimited: true }).removeAlpha().greyscale().resize(W, H, { kernel: 'lanczos3' }).blur(0.6).raw().toBuffer({ resolveWithObject: true });
const image = sharp(flat.data, { raw: { width: W, height: H, channels: flat.info.channels } }).toColourspace('b-w');
if (process.env.PNG) await image.clone().png().toFile(`${OUT}/engraving.png`);
const { size } = await image.webp({ quality: 78, effort: 6 }).toFile(`${OUT}/engraving.webp`);
console.log(`${OUT}/engraving.webp  ${W}×${H}  ${(size / 1024).toFixed(0)} kB`);
if (process.env.PNG) await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="500" viewBox="-190 -505 380 135.7">${metal(s)}</svg>`), { unlimited: true }).png().toFile(`${OUT}/engraving-look.png`);
