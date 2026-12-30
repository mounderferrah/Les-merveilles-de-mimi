// Illumination motifs in the manner of old Persian and Ottoman frontispieces, drawn from
// scratch as SVG. Colours are written as @names and filled in at the end, so the same
// drawing can be rendered once in colour and once as a mask of its gold.

export const COLOURS = {
  ink: '#26291D', night: '#143A30', night2: '#0E2C25', teal: '#6FA799', teal2: '#528B7F', tealLt: '#9CC7B8',
  gold: '#D9BA66', goldDk: '#A67C2E', goldLt: '#F2DD9C',
  cream: '#F6E6BB', creamDk: '#E3BC74', creamLt: '#FFF7E0', amber: '#C9762B', rust: '#8C3420', rustDk: '#5E1F14',
  peach: '#EFA98A', peachDk: '#D67B5C', sky: '#8DB9B7', skyDk: '#5C908F', skyLt: '#D3E6DF',
  almond: '#EED3A0', almondDk: '#C08A4A', pist: '#A9B45C', pistDk: '#6F7D31', plum: '#7E4A5C',
  leaf: '#C8B56A', leafDk: '#8A7430', sage: '#7FA58A', sageDk: '#4E7A64', paper: '#EFE3CF',
  lapis: '#133B4C', lapis2: '#0C2C3A', azure: '#4F87A0', azureDk: '#2B5F78', azureLt: '#A9CFDB',
  honey: '#B27C44', honeyLt: '#DDB480', honeyDk: '#734720', umber: '#4A2A12', honeyGold: '#D3A552',
};
const GOLDS = new Set(['gold', 'goldDk', 'goldLt']);
const CARVED = new Set([...GOLDS, 'honey', 'honeyLt', 'honeyDk']); // what stands out of the ground in the dome's panels
export const paint = (svg) => svg.replace(/@(\w+)/g, (_, k) => { if (!COLOURS[k]) throw new Error('colour ' + k); return COLOURS[k]; });
const only = (set) => (svg) => svg.replace(/@(\w+)/g, (_, k) => (set.has(k) ? '#fff' : '#000'));
export const goldOnly = only(GOLDS);
export const carvedOnly = only(CARVED);

let seed = 11;
export const reseed = (n) => { seed = n; };
export const rnd = (a = 0, b = 1) => { seed = (seed * 48271) % 2147483647; return a + (seed / 2147483647) * (b - a); };
const n2 = (v) => +v.toFixed(2);
const RAD = Math.PI / 180;

/** Moves a path drawn around the origin (pointing up, −y) into place. */
export function tf(d, x = 0, y = 0, rot = 0, sx = 1, sy = sx) {
  const c = Math.cos(rot * RAD), s = Math.sin(rot * RAD); let i = 0;
  const t = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g); let out = '';
  while (i < t.length) { if (/[a-zA-Z]/.test(t[i])) { out += t[i++]; continue; } const px = t[i++] * sx, py = t[i++] * sy; out += n2(px * c - py * s + x) + ' ' + n2(px * s + py * c + y) + ' '; }
  return out;
}
export const path = (d, fill, stroke, w = 0.7, extra = '') => `<path d="${d}" fill="${fill ? '@' + fill : 'none'}"${stroke ? ` stroke="@${stroke}" stroke-width="${n2(w)}" stroke-linejoin="round" stroke-linecap="round"` : ''} ${extra}/>`;
export const dot = (x, y, r, fill, stroke, w = 0.5) => `<circle cx="${n2(x)}" cy="${n2(y)}" r="${n2(r)}" fill="@${fill}"${stroke ? ` stroke="@${stroke}" stroke-width="${w}"` : ''}/>`;

// ── Petals and leaves (unit size, base at the origin, tip at 0,−1) ────────────
const ROUND = 'M0 0 C.42 -.12 .66 -.62 .42 -.92 C.3 -1.05 .12 -1.02 0 -.9 C-.12 -1.02 -.3 -1.05 -.42 -.92 C-.66 -.62 -.42 -.12 0 0Z';
const FLAME = 'M0 -.05 C.16 -.2 .2 -.5 .1 -.72 C.05 -.6 -.05 -.6 -.1 -.72 C-.2 -.5 -.16 -.2 0 -.05Z';
const ALMOND = 'M0 0 C.3 -.16 .36 -.62 0 -1 C-.36 -.62 -.3 -.16 0 0Z';
const LEAF = 'M0 0 C.34 -.22 .34 -.66 .06 -1 C-.1 -.72 -.3 -.34 0 0Z';
const HALF = 'M0 0 C.34 -.22 .34 -.66 .06 -1 C.08 -.66 .06 -.3 0 0Z';

const TONES = {
  cream: ['cream', 'creamDk', 'amber', 'rust'], sky: ['sky', 'skyDk', 'skyLt', 'cream'], peach: ['peach', 'peachDk', 'cream', 'rust'],
  white: ['creamLt', 'cream', 'creamDk', 'amber'], gold: ['leaf', 'leafDk', 'cream', 'rust'],
};
/** Five- or six-petalled blossom. */
export function blossom(x, y, r, { n = 5, rot = 0, tone = 'cream', w = 0.65 } = {}) {
  const [tip, mid, , heart] = TONES[tone]; let s = '';
  for (let i = 0; i < n; i++) { const a = rot + (360 / n) * i + rnd(-3, 3), k = r * rnd(0.95, 1.05); s += path(tf(ROUND, x, y, a, k), tip, 'ink', w); if (r > 5) s += path(tf(FLAME, x, y, a, k), mid); if (r > 11) s += path(tf('M0 -.2 L0 -.8 M.02 -.2 L.2 -.72 M-.02 -.2 L-.2 -.72', x, y, a, k), null, mid, w * 0.7); }
  s += dot(x, y, r * 0.24, heart, 'ink', w * 0.8);
  if (r > 7) for (let i = 0; i < n * 2; i++) { const a = (rot + (180 / n) * i) * RAD; s += dot(x + Math.sin(a) * r * 0.34, y - Math.cos(a) * r * 0.34, Math.max(0.35, r * 0.045), 'goldLt', r > 14 ? 'ink' : null, 0.3); }
  if (r > 5) s += dot(x, y, r * 0.1, 'goldLt');
  return s;
}
/** The atelier's own flower: almonds, with slivers of pistachio between them. */
export function almondFlower(x, y, r, { n = 6, rot = 0, w = 0.65, slivers = true } = {}) {
  let s = '';
  if (slivers) for (let i = 0; i < n; i++) { const a = rot + (360 / n) * (i + 0.5); s += path(tf(ALMOND, x, y, a, r * 0.62, r * 0.86), i % 2 ? 'pist' : 'plum', 'ink', w * 0.9) + path(tf('M0 -.35 L0 -.8', x, y, a, r * 0.86), null, i % 2 ? 'pistDk' : 'peach', w * 0.8); }
  for (let i = 0; i < n; i++) { const a = rot + (360 / n) * i; s += path(tf(ALMOND, x, y, a, r * 0.86, r), 'almond', 'ink', w) + path(tf('M0 0 C.3 -.16 .36 -.62 0 -1 C.12 -.62 .1 -.2 0 0Z', x, y, a, r * 0.86, r), 'almondDk', null, 0, 'opacity=".55"') + path(tf('M-.03 -.25 C-.1 -.45 -.1 -.62 -.03 -.82', x, y, a, r * 0.86, r), null, 'creamLt', w * 0.9); }
  s += dot(x, y, r * 0.2, 'rust', 'ink', w * 0.8); for (let i = 0; i < 7; i++) { const a = i * 51.4 * RAD; s += dot(x + Math.sin(a) * r * 0.12, y - Math.cos(a) * r * 0.12, r * 0.04, 'goldLt'); }
  return s;
}
/** Lotus in profile. */
export function lotus(x, y, r, { rot = 0, tone = 'cream', w = 0.65 } = {}) {
  const [tip, mid, , heart] = TONES[tone]; const p = (a, l, k, c) => path(tf(ALMOND, x, y, rot + a, l * k * 1.25, l), c, 'ink', w) + path(tf(FLAME, x, y, rot + a, l * k * 1.5, l), c === tip ? mid : tip, null);
  let s = ''; for (const a of [78, 54]) for (const g of [1, -1]) s += p(a * g, r * (a > 60 ? 0.72 : 0.88), 0.95, tip);
  for (const a of [30]) for (const g of [1, -1]) s += p(a * g, r, 0.9, tip);
  s += p(0, r * 1.08, 0.95, tip) + path(tf('M-.34 .02 C-.28 -.3 -.1 -.42 0 -.44 C.1 -.42 .28 -.3 .34 .02 C.16 .2 -.16 .2 -.34 .02Z', x, y, rot, r), heart, 'ink', w);
  for (const [a, b] of [[-0.14, -0.06], [0, -0.2], [0.14, -0.06], [0, 0]]) { const c = Math.cos(rot * RAD), q = Math.sin(rot * RAD); s += dot(x + (a * c - b * q) * r, y + (a * q + b * c) * r, r * 0.045, 'goldLt'); }
  return s;
}
export function leaf(x, y, rot, len, { fat = 1, tone = 'leaf', w = 0.6, flip = 1 } = {}) {
  return path(tf(LEAF, x, y, rot, len * fat * flip, len), tone, 'ink', w) + path(tf(HALF, x, y, rot, len * fat * flip, len), tone + 'Dk', null, 0, 'opacity=".7"');
}
export function bud(x, y, rot, r, tone = 'peach', w = 0.6) {
  const [tip, mid] = TONES[tone];
  return path(tf(ALMOND, x, y, rot - 16, r * 0.8, r), tip, 'ink', w) + path(tf(ALMOND, x, y, rot + 16, r * 0.8, r), tip, 'ink', w) + path(tf(ALMOND, x, y, rot, r * 0.7, r * 1.08), mid, 'ink', w) + path(tf('M-.24 .1 C-.26 -.2 -.1 -.34 0 -.42 C.1 -.34 .26 -.2 .24 .1 C.1 .2 -.1 .2 -.24 .1Z', x, y, rot, r), 'sage', 'ink', w);
}

// ── Lines ─────────────────────────────────────────────────────────────────────
/** Smooth curve through points. */
export function spline(p, closed = false) {
  const n = p.length, at = (i) => (closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]); let d = `M${n2(p[0][0])} ${n2(p[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) { const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; d += `C${n2(b[0] + (c[0] - a[0]) / 6)} ${n2(b[1] + (c[1] - a[1]) / 6)} ${n2(c[0] - (e[0] - b[0]) / 6)} ${n2(c[1] - (e[1] - b[1]) / 6)} ${n2(c[0])} ${n2(c[1])}`; }
  return d + (closed ? 'Z' : '');
}
/** Gilded line with an ink edge. */
export const vine = (d, w = 1.2, edge = 0.9) => path(d, null, 'ink', w + edge) + path(d, null, 'gold', w);
/** A curve whose bend changes steadily: the spiral every scroll is made of. Heading 0 = up. */
export function scroll(x, y, heading, len, k0, k1, steps = 26) { const p = [[x, y]]; let a = heading * RAD; const h = len / steps; for (let i = 0; i < steps; i++) { a += (k0 + (k1 - k0) * ((i + 0.5) / steps)) * h * RAD; x += Math.sin(a) * h; y -= Math.cos(a) * h; p.push([x, y]); } p.heading = a / RAD; return p; }
export const headingAt = (p, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)]; return Math.atan2(b[0] - a[0], -(b[1] - a[1])) / RAD; };
/** Leaves along a scroll, alternating or on its outer side. */
export function leaves(p, spots, len, o = {}) { return spots.map((f, j) => { const i = Math.round(f * (p.length - 1)), side = o.side ?? (j % 2 ? 1 : -1); return leaf(p[i][0], p[i][1], headingAt(p, i) + side * (o.open ?? 48), len * (o.grow ? 1 - 0.35 * f : 1), { fat: 1.05, flip: side, ...o }); }).join(''); }

/** Path between two points in n lobes that swell to the left of the direction of travel. */
export function lobes([x0, y0], [x1, y1], n, h, ease = 0) { let d = ''; const nx = (y1 - y0), ny = -(x1 - x0), l = Math.hypot(nx, ny); for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, e = (t) => t + ease * Math.sin(t * Math.PI) * 0.12; const p = (t, k) => [x0 + (x1 - x0) * e(t) + (nx / l) * h * k, y0 + (y1 - y0) * e(t) + (ny / l) * h * k]; const c1 = p(a + 0.12 / n, 1.25), c2 = p(b - 0.12 / n, 1.25), q = p(b, 0); d += `C${n2(c1[0])} ${n2(c1[1])} ${n2(c2[0])} ${n2(c2[1])} ${n2(q[0])} ${n2(q[1])}`; } return d; }
/** Ground, ink, gold, ink: the border of every cartouche. */
export const framed = (d, ground, w = 2.2, edge = 1.2) => path(d, ground) + path(d, null, 'ink', w + edge) + path(d, null, 'gold', w) + path(d, null, 'goldLt', w * 0.28);

/** A tapering acanthus arm that ends in a curl, with little crockets on its back. */
export function arm(x, y, heading, len, k0, k1, w0, w1, side, ground = 'teal') {
  const p = scroll(x, y, heading, len, k0 * side, k1 * side, 40), n = p.length - 1; const L = [], Rr = [];
  p.forEach(([a, b], i) => { const h = headingAt(p, i) * RAD, f = i / n, w = (w0 + (w1 - w0) * f ** 0.8) / 2; L.push([a - Math.cos(h) * w, b - Math.sin(h) * w]); Rr.push([a + Math.cos(h) * w, b + Math.sin(h) * w]); });
  const out = side > 0 ? L : Rr, inn = side > 0 ? Rr : L; let s = '';
  for (const [f, k] of [[0.16, 1], [0.34, 1.15], [0.52, 1.1], [0.7, 0.9]]) { const i = Math.round(f * n), h = headingAt(p, i); s += leaf(out[i][0], out[i][1], h - side * 30, w0 * k * 1.15, { fat: 1.2, flip: -side, tone: 'leaf', w: 0.5 }) + leaf(out[i][0], out[i][1], h - side * 72, w0 * k * 0.8, { fat: 1.2, flip: -side, tone: 'leaf', w: 0.5 }); }
  for (const f of [0.3, 0.55]) { const i = Math.round(f * n); s += leaf(inn[i][0], inn[i][1], headingAt(p, i) + side * 34, w0 * 0.85, { fat: 1.1, flip: side, tone: 'sage', w: 0.5 }); }
  const e = p[n], d = spline([...L, ...Rr.reverse()], true); s += framed(d, ground, 1.15, 0.95);
  for (const f of [0.14, 0.3, 0.46, 0.62]) { const i = Math.round(f * n); s += dot(p[i][0], p[i][1], w0 * 0.13, 'cream'); }
  return s + blossom(e[0], e[1], w0 * 0.62, { tone: 'cream', rot: 20 * side, w: 0.5 });
}

// ── Filling ───────────────────────────────────────────────────────────────────
/** Outline of an absolute M/C/L/Z path as points. */
export function outline(d) { const t = d.match(/[MCLZ]|-?\d*\.?\d+(?:e-?\d+)?/g); const p = []; let i = 0, c = 'M', x = 0, y = 0; while (i < t.length) { if (/[MCLZ]/.test(t[i])) { c = t[i++]; if (c === 'Z') continue; } if (c === 'C') { const [a, b, e, f, g, h] = t.slice(i, i + 6).map(Number); i += 6; for (let s = 1; s <= 8; s++) { const u = s / 8, v = 1 - u; p.push([v ** 3 * x + 3 * v * v * u * a + 3 * v * u * u * e + u ** 3 * g, v ** 3 * y + 3 * v * v * u * b + 3 * v * u * u * f + u ** 3 * h]); } x = g; y = h; } else { x = +t[i++]; y = +t[i++]; p.push([x, y]); if (c === 'M') c = 'L'; } } return p; }
const inside = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const segDist = (p, x, y) => { let m = 1e9; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [ax, ay] = p[j], bx = p[i][0] - ax, by = p[i][1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1))); m = Math.min(m, Math.hypot(x - ax - bx * t, y - ay - by * t)); } return m; };
/** Keeps placing the largest motif that still fits, mirrored left and right, until no gap is left. */
export function fill(d, taken, draw, { border = 4, min = 2.6, max = 6.5, gap = 1, step = 1.5, mirror = true } = {}) {
  const p = outline(d), xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), pts = [];
  for (let y = Math.min(...ys); y <= Math.max(...ys); y += step) for (let x = mirror ? 0 : Math.min(...xs); x <= Math.max(...xs); x += step) if (inside(p, x, y)) { let r = segDist(p, x, y) - border; for (const [a, b, c] of taken) r = Math.min(r, Math.hypot(x - a, y - b) - c); if (mirror && x > 0.5) r = Math.min(r, x); if (r > min) pts.push([x, y, r]); }
  let s = '', k = 0; const put = [];
  while (k < 400) { let b = null; for (const q of pts) if (q[2] > min && (!b || q[2] > b[2])) b = q; if (!b) break; const [x, y] = b, r = Math.min(max, b[2]) - gap * 0.5; s += draw(x, y, r, k) + (mirror && x > 0.5 ? draw(-x, y, r, k, true) : ''); put.push([x, y, r]); for (const q of pts) { q[2] = Math.min(q[2], Math.hypot(q[0] - x, q[1] - y) - r - gap); if (mirror && x > 0.5) q[2] = Math.min(q[2], Math.hypot(q[0] + x, q[1] - y) - r - gap); } k++; }
  return s;
}
/** Stand-ins for a line, so the filling keeps clear of it. */
export const along = (p, r = 1.6) => p.filter((_, i) => i % 2 === 0).map(([x, y]) => [x, y, r]);
/** Small things that fill the ground: blossoms, sprigs of three leaves, buds, dots. */
export function sprig(x, y, r, k, mirrored, tones = ['cream', 'white', 'peach']) {
  const m = mirrored ? -1 : 1, a = ((k * 137.5) % 360) * m;
  if (r < 2.3) return dot(x, y, Math.max(0.8, r * 0.62), k % 3 ? 'cream' : 'leaf', 'ink', 0.45);
  if (k % 5 === 2) return [-46, 0, 46].map((o) => leaf(x - Math.sin((a * Math.PI) / 180) * r * 0.75, y + Math.cos((a * Math.PI) / 180) * r * 0.75, a + o, r * (o ? 1.35 : 1.7), { flip: o < 0 ? -1 : 1, fat: 1.15, w: 0.5 })).join('');
  if (k % 5 === 4) return [-32, 32].map((o) => leaf(x - Math.sin((a * Math.PI) / 180) * r * 0.7, y + Math.cos((a * Math.PI) / 180) * r * 0.7, a + o, r * 1.55, { flip: Math.sign(o), fat: 1.15, w: 0.5, tone: 'sage' })).join('') + dot(x + Math.sin((a * Math.PI) / 180) * r * 0.55, y - Math.cos((a * Math.PI) / 180) * r * 0.55, r * 0.28, 'cream', 'ink', 0.45);
  return blossom(x, y, r, { rot: a, tone: tones[k % tones.length], w: 0.55 });
}
