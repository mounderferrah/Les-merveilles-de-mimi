// Draws src/assets/hero/calligraphy.svg — the hero's sheet of Arabic calligraphy.
// Only needed to change the words or the layout; the site just uses the SVG.
//
//   npm i --no-save harfbuzzjs polygon-clipping
//   (download Gulzar-Regular.ttf from https://fonts.google.com/specimen/Gulzar — OFL)
//   node scripts/build-calligraphy.mjs Gulzar-Regular.ttf src/assets/hero/calligraphy.svg [seed]
//
// Another seed gives another layout. Takes about 20 s.
import { readFileSync, writeFileSync } from 'node:fs';
import * as hb from 'harfbuzzjs';
import polygonClipping from 'polygon-clipping';

const [fontPath, outPath, seedArg = '11'] = process.argv.slice(2);

// honey, almond, pistachio, walnut, hazelnut, rose, jasmine, date, sugar, blossom, sesame,
// cinnamon, baklawa, makrout, ktayef, kaak, sweets, passion, love, hospitality, joy, gift,
// affection, Mimi, heritage, taste, art
const WORDS = [
  'عسل', 'لوز', 'فستق', 'جوز', 'بندق', 'ورد', 'ياسمين', 'تمر', 'سكر', 'زهر', 'سمسم',
  'قرفة', 'بقلاوة', 'مقروط', 'قطايف', 'كعك', 'حلوى', 'شغف', 'عشق', 'ضيافة', 'فرح', 'هدية',
  'حب', 'ميمي', 'تراث', 'ذوق', 'فن',
];

const FRAME = [36, 20]; // what the hero shows; calligraphyScene.ts relies on this size
const FIELD = [44, 27]; // the sheet runs past the frame so tilting never shows an edge
const RES = 11; // grid cells per unit while packing
const GAP = 0.18; // clear paper between strokes
const FAR = 1e9;

let seed = Number(seedArg);
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

// ── From text to outlines ─────────────────────────────────────────────────────

const file = readFileSync(fontPath);
const face = new hb.Face(new hb.Blob(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)));
const font = new hb.Font(face);
const SCALE = 1000 / face.upem;

/** Glyph path → rings of points (y down, 1000 units per em). */
function flatten(d, ox, oy) {
  const tokens = d.match(/[MLQCZ]|-?[\d.]+/g) ?? [];
  const rings = [];
  let i = 0;
  let ring;
  let x = 0;
  let y = 0;
  const num = () => parseFloat(tokens[i++]);
  const put = (a, b) => {
    ring.push([(a + ox) * SCALE, -(b + oy) * SCALE]);
    x = a;
    y = b;
  };
  while (i < tokens.length) {
    const c = tokens[i++];
    if (c === 'M') {
      ring = [];
      rings.push(ring);
      put(num(), num());
    } else if (c === 'L') {
      put(num(), num());
    } else if (c === 'Q') {
      const [x0, y0, x1, y1, x2, y2] = [x, y, num(), num(), num(), num()];
      for (let s = 1; s <= 10; s++) {
        const u = s / 10;
        const v = 1 - u;
        put(v * v * x0 + 2 * v * u * x1 + u * u * x2, v * v * y0 + 2 * v * u * y1 + u * u * y2);
      }
    } else if (c === 'C') {
      const [x0, y0, x1, y1, x2, y2, x3, y3] = [x, y, num(), num(), num(), num(), num(), num()];
      for (let s = 1; s <= 14; s++) {
        const u = s / 14;
        const v = 1 - u;
        put(
          v ** 3 * x0 + 3 * v * v * u * x1 + 3 * v * u * u * x2 + u ** 3 * x3,
          v ** 3 * y0 + 3 * v * v * u * y1 + 3 * v * u * u * y2 + u ** 3 * y3,
        );
      }
    }
  }
  return rings.filter((r) => r.length > 2);
}

const next = (ring, i) => ring[(i + 1) % ring.length];
const area = (ring) => ring.reduce((sum, p, i) => sum + p[0] * next(ring, i)[1] - next(ring, i)[0] * p[1], 0) / 2;
const perimeter = (ring) => ring.reduce((sum, p, i) => sum + Math.hypot(p[0] - next(ring, i)[0], p[1] - next(ring, i)[1]), 0);

/** Shapes a word and fuses its joined letters into continuous strokes. */
function shape(text) {
  const buffer = new hb.Buffer();
  buffer.addText(text);
  buffer.guessSegmentProperties();
  hb.shape(font, buffer);
  const positions = buffer.getGlyphPositions();
  const glyphs = [];
  let x = 0;
  let y = 0;
  buffer.getGlyphInfos().forEach((info, i) => {
    const p = positions[i];
    const rings = flatten(font.glyphToPath(info.codepoint), x + p.xOffset, y + p.yOffset);
    x += p.xAdvance;
    y += p.yAdvance;
    if (!rings.length) return;
    const largest = rings.reduce((a, r) => (Math.abs(area(r)) > Math.abs(area(a)) ? r : a));
    const isSolid = (r) => Math.sign(area(r)) === Math.sign(area(largest));
    const holes = rings.filter((r) => !isSolid(r)).map((r) => [[r]]);
    let glyph = polygonClipping.union(...rings.filter(isSolid).map((r) => [[r]]));
    if (holes.length) glyph = polygonClipping.difference(glyph, ...holes);
    glyphs.push(glyph);
  });
  return polygonClipping.union(...glyphs);
}

/** Douglas–Peucker on a closed ring. */
function simplify(ring, tolerance) {
  const last = ring[ring.length - 1];
  const r = ring[0][0] === last[0] && ring[0][1] === last[1] ? ring.slice(0, -1) : ring;
  const from = (p) => Math.hypot(p[0] - r[0][0], p[1] - r[0][1]);
  const far = r.reduce((best, p, i) => (from(p) > from(r[best]) ? i : best), 0);
  const reduce = (a) => {
    if (a.length < 3) return a;
    const p = a[0];
    const q = a[a.length - 1];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1e-9;
    let max = 0;
    let at = 0;
    for (let i = 1; i < a.length - 1; i++) {
      const d = Math.abs((q[0] - p[0]) * (p[1] - a[i][1]) - (p[0] - a[i][0]) * (q[1] - p[1])) / length;
      if (d > max) {
        max = d;
        at = i;
      }
    }
    return max <= tolerance ? [p, q] : [...reduce(a.slice(0, at + 1)).slice(0, -1), ...reduce(a.slice(at))];
  };
  return [...reduce(r.slice(0, far + 1)).slice(0, -1), ...reduce([...r.slice(far), r[0]]).slice(0, -1)];
}

const clean = (polygons) =>
  polygons
    .map((rings) => rings.map((r) => simplify(r, 1.6)).filter((r) => r.length > 2 && Math.abs(area(r)) > 60))
    .filter((rings) => rings.length);

function centre(polygons) {
  const points = polygons.flat(2);
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  return polygons.map((rings) => rings.map((r) => r.map(([x, y]) => [Math.round(x - cx), Math.round(y - cy)])));
}

/** The diamond dots: small and compact. They become the gold accents. */
const isDot = (rings) => {
  const a = Math.abs(area(rings[0]));
  return rings.length === 1 && a < 42000 && perimeter(rings[0]) ** 2 / a < 33;
};

const words = WORDS.map((word) => {
  const polygons = centre(clean(shape(word)));
  return { ink: polygons.filter((p) => !isDot(p)), dots: polygons.filter(isDot) };
});

// Fillers: the vowel marks scribes tuck between words, and one, two or three dots.
const marks = ['اَ', 'اُ', 'اّ', 'اْ']
  .map((text) => {
    const bySize = clean(shape(text)).sort((a, b) => Math.abs(area(b[0])) - Math.abs(area(a[0])));
    return { ink: centre(bySize.slice(1)), dots: [] }; // without the letter that carried it
  })
  .filter((mark) => mark.ink.length);
const DOT = 62;
const dot = (x, y) => [[[x, y - DOT], [x + DOT * 0.92, y], [x, y + DOT], [x - DOT * 0.92, y]]];
const dots = [
  [dot(0, 0)],
  [dot(-68, 0), dot(68, 0)],
  [dot(-68, 48), dot(68, 48), dot(0, -62)],
].map((d) => ({ ink: [], dots: d }));

const shapes = [...words, ...marks, ...dots];

// ── Packing: put each word where it nests closest to its neighbours ───────────

const W = FIELD[0] * RES;
const H = FIELD[1] * RES;
const occupied = new Uint8Array(W * H);
const clearance = new Float32Array(W * H).fill(60); // distance to the nearest ink, in cells

/** Exact Euclidean distance transform (Felzenszwalb & Huttenlocher). */
function measureClearance() {
  const size = Math.max(W, H);
  const f = new Float32Array(size);
  const v = new Int32Array(size);
  const z = new Float32Array(size + 1);
  const columns = new Float32Array(W * H);
  const pass = (n, get, set) => {
    for (let q = 0; q < n; q++) f[q] = get(q);
    let k = 0;
    v[0] = 0;
    z[0] = -FAR;
    z[1] = FAR;
    for (let q = 1; q < n; q++) {
      const meet = () => (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      let s = meet();
      while (s <= z[k]) {
        k--;
        s = meet();
      }
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = FAR;
    }
    k = 0;
    for (let q = 0; q < n; q++) {
      while (z[k + 1] < q) k++;
      set(q, (q - v[k]) ** 2 + f[v[k]]);
    }
  };
  for (let x = 0; x < W; x++) {
    pass(H, (y) => (occupied[y * W + x] ? 0 : 1e6), (y, d) => { columns[y * W + x] = d; });
  }
  for (let y = 0; y < H; y++) {
    const row = columns.slice(y * W, y * W + W);
    pass(W, (x) => row[x], (x, d) => { clearance[y * W + x] = Math.sqrt(d); });
  }
}

const transformed = (s, size, angle) => {
  const c = (Math.cos(angle) * size) / 1000;
  const n = (Math.sin(angle) * size) / 1000;
  return [...s.ink, ...s.dots].map((rings) => rings.map((r) => r.map(([x, y]) => [x * c - y * n, x * n + y * c])));
};

function outlineSamples(polygons) {
  const out = [];
  for (const ring of polygons.flat()) {
    ring.forEach((a, i) => {
      const b = next(ring, i);
      const steps = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.16));
      for (let j = 0; j < steps; j++) {
        out.push([a[0] + ((b[0] - a[0]) * j) / steps, a[1] + ((b[1] - a[1]) * j) / steps]);
      }
    });
  }
  return out;
}

function fill(polygons, ox, oy) {
  for (const rings of polygons) {
    const ys = rings.flat().map((p) => p[1] + oy);
    const bottom = Math.min(H - 1, Math.ceil(Math.max(...ys) * RES));
    for (let y = Math.max(0, Math.floor(Math.min(...ys) * RES)); y <= bottom; y++) {
      const line = (y + 0.5) / RES - oy;
      const crossings = [];
      for (const r of rings) {
        r.forEach((a, i) => {
          const b = next(r, i);
          if (a[1] > line !== b[1] > line) {
            crossings.push(a[0] + ((line - a[1]) / (b[1] - a[1])) * (b[0] - a[0]) + ox);
          }
        });
      }
      crossings.sort((a, b) => a - b);
      for (let i = 0; i + 1 < crossings.length; i += 2) {
        const end = Math.min(W - 1, Math.ceil(crossings[i + 1] * RES));
        for (let x = Math.max(0, Math.floor(crossings[i] * RES)); x <= end; x++) occupied[y * W + x] = 1;
      }
    }
  }
}

const placed = [];

function nest(candidates, size, angles, gap, step) {
  let best = null;
  for (const id of candidates) {
    for (const angle of angles) {
      const polygons = transformed(shapes[id], size, angle);
      const samples = outlineSamples(polygons);
      // Outermost points first: they collide soonest.
      const order = [...samples.keys()].sort((p, q) => Math.hypot(...samples[q]) - Math.hypot(...samples[p]));
      const ox = order.map((i) => Math.round(samples[i][0] * RES));
      const oy = order.map((i) => Math.round(samples[i][1] * RES));
      const n = order.length;
      for (let y = 0; y < H; y += step) {
        spot: for (let x = 0; x < W; x += step) {
          if (clearance[y * W + x] < 1) continue;
          const limit = best ? best.score * n : FAR;
          let sum = 0;
          for (let i = 0; i < n; i++) {
            const px = x + ox[i];
            const py = y + oy[i];
            if (px < 0 || py < 0 || px >= W || py >= H) {
              sum += 9;
            } else {
              const d = clearance[py * W + px];
              if (d < gap * RES) continue spot;
              sum += Math.min(d, 28);
            }
            if (sum > limit) continue spot;
          }
          best = { score: sum / n, id, angle, x: x / RES, y: y / RES, polygons };
        }
      }
    }
  }
  if (!best) return false;
  fill(best.polygons, best.x, best.y);
  measureClearance();
  placed.push({ id: best.id, size, angle: best.angle, x: best.x - FIELD[0] / 2, y: best.y - FIELD[1] / 2 });
  return true;
}

const uses = new Map(words.map((_, i) => [i, 0]));
const count = (id) => uses.set(id, uses.get(id) + 1);
const leastUsed = (n) => [...uses.keys()].sort((a, b) => uses.get(a) - uses.get(b) || random() - 0.5).slice(0, n);
const angles = (n, max) => Array.from({ length: n }, () => ((random() * 2 - 1) * max * Math.PI) / 180);

// Six large words spread over the sheet, for the rest to gather around.
for (const [x, y] of [[-13, -6], [-2, -7.5], [11, -5], [-15, 6], [0, 7.5], [13, 7]]) {
  const [id] = leastUsed(1);
  const [angle] = angles(1, 22);
  count(id);
  fill(transformed(shapes[id], 5, angle), x + FIELD[0] / 2, y + FIELD[1] / 2);
  placed.push({ id, size: 5, angle, x, y });
}
measureClearance();

// Then ever smaller words, until none fits. [size, at most, words to try, angles to try, tilt°, step]
const TIERS = [[4.8, 14, 4, 4, 26, 5], [4, 26, 4, 4, 30, 4], [3.3, 34, 4, 4, 36, 4], [2.7, 40, 4, 3, 44, 3], [2.1, 44, 4, 3, 50, 3], [1.6, 50, 3, 3, 60, 3]];
for (const [size, most, tries, turns, tilt, step] of TIERS) {
  for (let n = 0; n < most && nest(leastUsed(tries), size, angles(turns, tilt), GAP, step); n++) {
    count(placed[placed.length - 1].id);
  }
}
const ids = (list) => list.map((s) => shapes.indexOf(s));
for (const [pool, size, most] of [[ids(dots), 2.8, 26], [ids(marks), 3, 40], [ids(dots), 2, 40]]) {
  for (let n = 0; n < most && nest([pool[Math.floor(random() * pool.length)]], size, angles(2, 30), 0.14, 3); n++);
}

// ── Output ────────────────────────────────────────────────────────────────────

const path = (polygons) =>
  polygons
    .flat()
    .map((ring) => {
      let [x, y] = ring[0];
      const steps = ring.slice(1).map(([a, b]) => {
        const step = `${a - x} ${b - y}`;
        x = a;
        y = b;
        return step;
      });
      return `M${ring[0].join(' ')}l${steps.join(' ')}z`;
    })
    .join('');
const round = (v) => Number(v.toFixed(3));
const defs = shapes.map((s, i) => {
  const ink = s.ink.length ? `<path class="i" d="${path(s.ink)}"/>` : '';
  const accents = s.dots.length ? `<path class="d" d="${path(s.dots)}"/>` : '';
  return `<g id="w${i}">${ink}${accents}</g>`;
});
const placements = placed.map(
  (p) =>
    `<use href="#w${p.id}" transform="translate(${round(p.x)} ${round(p.y)})rotate(${round((p.angle * 180) / Math.PI)})scale(${round(p.size / 1000)})"/>`,
);
writeFileSync(
  outPath,
  `<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="1000" viewBox="${-FRAME[0] / 2} ${-FRAME[1] / 2} ${FRAME.join(' ')}">` +
    `<style>.i{fill:#8b6a54}.d{fill:#6b3510}</style><defs>${defs.join('')}</defs>${placements.join('')}</svg>`,
);
console.log(`${placed.length} pieces → ${outPath}`);
