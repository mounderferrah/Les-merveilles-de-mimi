// Finished pieces built from the motifs. Sizes are in design pixels.
import { almondFlower, along, arm, blossom, bud, dot, fill, framed, leaf, leaves, lobes, lotus, path, rnd, scroll, spline, sprig, tf, vine } from './motifs.mjs';
const n2 = (v) => +v.toFixed(2);
let clipId = 0;
const clipTo = (d, s) => { const id = 'k' + clipId++; return `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${s}</g>`; };
const both = (f) => f(1) + f(-1);
/** Fine curls that give the painted grounds their depth. */
const curls = (x0, y0, x1, y1, step, colour, r = 3.2, o = 0.5) => { let s = ''; for (let y = y0; y < y1; y += step) for (let x = x0; x < x1; x += step) { const a = rnd(0, 360), px = x + rnd(-2, 2), py = y + rnd(-2, 2); s += path(tf('M0 0 C.9 -.1 1.1 -1.1 .3 -1.25 C-.4 -1.3 -.5 -.6 0 -.55 M0 0 C-.6 .5 -1.3 .3 -1.4 -.3', px, py, a, r), null, colour, 0.55); } return `<g opacity="${o}">${s}</g>`; };

/** Spade-shaped cartouche, point up. About 104 wide, 150 high, centred on its body. */
export function spade(ground = 'night') {
  const R = [52, 6], B = [0, 60], S = [19, -43];
  const right = lobes(R, B, 3, 5.4);
  // clockwise from the point of the head
  const head = 'C4 -76 17 -70 17.5 -60 C17.8 -54 12 -52 11 -47.5 C13 -44 16 -44.5 19 -43';
  const d = `M0 -88${head}${lobes(S, R, 3, 5.2)}${right}` + `${lobes(B, [-52, 6], 3, 5.4)}${lobes([-52, 6], [-19, -43], 3, 5.2)}C-16 -44.5 -13 -44 -11 -47.5 C-12 -52 -17.8 -54 -17.5 -60 C-17 -70 -4 -76 0 -88Z`;
  const dark = ground === 'night'; let s = curls(-52, -70, 54, 62, dark ? 11 : 8, dark ? 'night2' : 'teal2', dark ? 3.6 : 3, dark ? 0.9 : 0.6);
  const taken = [];
  if (dark) {
    s += both((g) => { const a = scroll(0, 2, g * 40, 66, g * 0.4, g * 5.4), b = scroll(0, 8, g * 124, 60, -g * 0.8, -g * 5.6); taken.push(...along(a, 3.4), ...along(b, 3.4), [...a.at(-1), 6.6], [...b.at(-1), 6.2]); return vine(spline(a), 0.9) + vine(spline(b), 0.9) + leaves(a, [0.36, 0.56, 0.78], 8.5, { side: -g, open: 42 }) + leaves(b, [0.36, 0.58, 0.8], 8, { side: g, open: 42 }) + blossom(...a.at(-1), 6, { tone: 'cream', rot: 20 }) + blossom(...b.at(-1), 5.6, { tone: 'peach', rot: 8 }); });
    s += vine('M0 4 L0 48', 0.9) + both((g) => leaf(0, 36, g * 138, 9, { flip: g }) + leaf(0, 45, g * 150, 7, { flip: g })) + bud(0, 46, 180, 8, 'cream') + vine('M0 -8 L0 -54', 0.9);
    s += both((g) => leaf(g * 1, -30, g * 50, 17, { fat: 0.9, flip: -g }) + leaf(g * 1, -45, g * 36, 11, { fat: 1, flip: g }));
    s += both((g) => blossom(g * 14.5, -11.5, 9.6, { tone: 'sky', rot: g * 14 })) + blossom(0, 18.5, 9.8, { tone: 'sky', rot: 36 }) + blossom(0, -63, 6.4, { tone: 'cream' }) + blossom(0, 0, 15, { tone: 'cream', n: 6 });
    taken.push([0, 0, 16], [14.5, -11.5, 10.5], [-14.5, -11.5, 10.5], [0, 18.5, 10.6], [0, -63, 7], [0, 44, 8], [0, 30, 5], [8, -38, 6], [-8, -38, 6], [0, -28, 3], [0, -52, 3]);
  } else {
    s += both((g) => { const a = scroll(0, 46, g * 34, 88, g * 0.8, g * 4.2), b = scroll(0, 30, g * 6, 72, g * 1.4, -g * 5.8), c = scroll(g * 2, 50, g * 66, 40, -g * 1.4, -g * 6.4); taken.push(...along(a, 4), ...along(b, 4), ...along(c, 3), [...a.at(-1), 8.4], [...b.at(-1), 7.2], [...c.at(-1), 5.4]); return vine(spline(a), 1.2) + vine(spline(b), 1.1) + vine(spline(c), 0.9) + leaves(a, [0.22, 0.42, 0.6, 0.8], 10.5, { side: g, open: 44, fat: 1.1 }) + leaves(b, [0.32, 0.52, 0.76], 9, { side: g, open: 40 }) + blossom(...a.at(-1), 7.8, { tone: 'cream', rot: 20 }) + blossom(...b.at(-1), 6.6, { tone: 'peach', rot: 30 }) + blossom(...c.at(-1), 5, { tone: 'white', rot: 10 }); });
    s += vine('M0 53 L0 -52', 1.1) + both((g) => leaf(0, 34, g * 42, 15, { fat: 1.05, flip: g }) + leaf(0, 46, g * 64, 11, { flip: g }) + leaf(g * 1, -41, g * 34, 12, { flip: g }));
    s += lotus(0, 13, 17, { tone: 'white' }) + almondFlower(0, -21, 11, { n: 6 }) + blossom(0, -62, 6.4, { tone: 'peach' });
    taken.push([0, 6, 15], [0, -21, 12], [0, -62, 7], [0, 38, 7], [7, 28, 5], [-7, 28, 5], [0, -45, 6], [0, 50, 5]);
  }
  s += fill(d, taken, (x, y, r, k, m) => sprig(x, y, r, k, m, dark ? ['cream', 'white', 'cream'] : ['cream', 'white', 'peach']), { border: 4.4, min: 1.5, max: dark ? 5.2 : 5, gap: 1.3 });
  s = s.replace(/^/, '');
  return path(d, ground) + clipTo(d, s) + path(d, null, 'ink', 3.8) + path(d, null, 'gold', 2.6) + path(d, null, 'goldLt', 0.6) + both((g) => leaf(g * 52, 6, g * 90, 8, { fat: 1, flip: g }) ) + dot(0, 62, 2.6, 'gold', 'ink');
}

/** Round rosette for the crossings. */
export function rosette(r = 38) {
  const ring = (rad, n, h) => { let d = ''; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI, b = ((i + 1) / n) * 2 * Math.PI, m = (a + b) / 2, p = (t, k) => [Math.sin(t) * k, -Math.cos(t) * k]; const A = p(a, rad), C = p(m - 0.22 * (b - a), rad + h * 1.3), D = p(m + 0.22 * (b - a), rad + h * 1.3), B = p(b, rad); d += `${i ? '' : `M${n2(A[0])} ${n2(A[1])}`}C${n2(C[0])} ${n2(C[1])} ${n2(D[0])} ${n2(D[1])} ${n2(B[0])} ${n2(B[1])}`; } return d + 'Z'; };
  let s = framed(ring(r * 0.9, 16, r * 0.1), 'teal', 2, 1.3); s += clipTo(ring(r * 0.9, 16, r * 0.1), curls(-r, -r, r, r, 7, 'teal2', 2.6, 0.55));
  for (let i = 0; i < 8; i++) { const a = i * 45, x = Math.sin((a * Math.PI) / 180), y = -Math.cos((a * Math.PI) / 180); s += leaf(x * r * 0.5, y * r * 0.5, a + 38, r * 0.34, { flip: 1 }) + leaf(x * r * 0.5, y * r * 0.5, a - 38, r * 0.34, { flip: -1 }) + blossom(x * r * 0.75, y * r * 0.75, r * 0.135, { tone: i % 2 ? 'cream' : 'peach', rot: a }); }
  s += framed(ring(r * 0.5, 8, r * 0.08), 'rust', 1.6, 1.2) + almondFlower(0, 0, r * 0.46, { n: 8, w: 0.6 });
  return s;
}

/** Diamond knot that joins points. */
export const knot = (s = 1) => framed(tf('M0 -9 C2 -4 4 -2 9 0 C4 2 2 4 0 9 C-2 4 -4 2 -9 0 C-4 -2 -2 -4 0 -9Z', 0, 0, 0, s), 'teal', 1.4, 1.1) + dot(0, 0, 2 * s, 'goldLt', 'ink', 0.5);

/** Ink spire with fleurons, base at the origin, rising `h`. */
export function spire(h = 92) {
  const L = (d) => path(d, null, 'ink', 0.85), F = (d) => path(d, 'ink'); let s = L(`M0 0 L0 ${-h}`);
  s += both((g) => L(tf('M0 0 C.5 -.1 .9 -.5 .8 -.9 C.7 -1.2 .3 -1.1 .35 -.8 M0 -.2 C.3 -.5 .4 -.9 .1 -1.2', 0, -h * 0.26, 0, g * 9, 9)) + L(tf('M0 0 C.6 -.2 .8 -.8 .3 -1.1 M0 0 C.8 .1 1.2 -.3 1.1 -.8', 0, -h * 0.5, 0, g * 6.5, 7)));
  return s + F(tf('M0 0 L.35 -.6 L0 -1.2 L-.35 -.6Z', 0, -h * 0.68, 0, 7)) + F(tf('M0 0 C.3 -.3 .2 -.7 0 -1.1 C-.2 -.7 -.3 -.3 0 0Z', 0, -h * 0.86, 0, 8)) + dot(0, -h * 0.42, 1.5, 'gold', 'ink', 0.5) + dot(0, -h * 0.13, 1.7, 'gold', 'ink', 0.5);
}

/** Flaming palmette for the outer edge: a teal body, acanthus arms, a small diamond and a spire. Base at the origin. */
export function palmette({ spireHeight = 74, low = true } = {}) {
  const B = [0, 0], R = [40, -46];
  const d = `M0 0${lobes(R, B, 0, 0)}` + `C10 -6 17 -8 24 -8 C38 -9 44 -24 40 -38 C47 -46 46 -58 38 -64 C38 -78 28 -88 15 -90 C9 -92 6 -97 0 -106 C-6 -97 -9 -92 -15 -90 C-28 -88 -38 -78 -38 -64 C-46 -58 -47 -46 -40 -38 C-44 -24 -38 -9 -24 -8 C-17 -8 -10 -6 0 0Z`;
  let s = both((g) => arm(g * 34, -76, g * 62, 82, -2.4, 7.6, 9, 4.2, g) + (low ? arm(g * 38, -28, g * 96, 60, -0.6, 8.6, 8.5, 4, g) : '') + arm(g * 9, -100, g * 34, 62, 0.8, 8.2, 7.5, 3.4, g));
  const tk = []; let t = curls(-48, -108, 48, 2, 8, 'teal2', 3, 0.6);
  t += vine('M0 -2 L0 -96', 1.3) + both((g) => { const a = scroll(0, -10, g * 34, 70, g * 1.4, -g * 6.4), b = scroll(0, -52, g * 40, 46, g * 0.4, g * 7); tk.push(...along(a, 3.6), ...along(b, 3.4), [...a.at(-1), 7], [...b.at(-1), 6], [28, -20, 5.4], [8, -20, 5]); return vine(spline(a), 1.2) + vine(spline(b), 1.1) + leaves(a, [0.3, 0.52, 0.76], 9, { side: g, open: 42 }) + leaves(b, [0.36, 0.7], 8, { side: -g, open: 42 }) + blossom(...a.at(-1), 6.4, { tone: 'peach', rot: 12 }) + blossom(...b.at(-1), 5.4, { tone: 'cream', rot: 30 }) + blossom(g * 28, -20, 4.8, { tone: 'cream' }) + leaf(0, -14, g * 46, 13, { flip: g }); });
  t += lotus(0, -42, 17, { tone: 'white' }) + blossom(0, -80, 7.4, { tone: 'cream' });
  t += fill(d, [[0, -42, 17], [0, -80, 8.4], [0, -60, 5], [0, -14, 7], [0, -98, 3], ...tk], (x, y, r, k, m) => sprig(x, y, r, k, m), { border: 4.2, min: 1.5, max: 5, gap: 1.3 });
  s += path(d, 'teal') + clipTo(d, t) + path(d, null, 'ink', 3.6) + path(d, null, 'gold', 2.4) + path(d, null, 'goldLt', 0.6);
  const gem = tf('M0 -20 C3 -12 8 -10 15 -9 C12 -3 11 2 0 15 C-11 2 -12 -3 -15 -9 C-8 -10 -3 -12 0 -20Z', 0, -134, 0, 1.12);
  s += framed(gem, 'night', 2.2, 1.3) + blossom(0, -137, 6.6, { tone: 'cream' }) + bud(0, -146, 0, 5, 'cream') + dot(0, -112, 2.4, 'gold', 'ink');
  return `<g transform="translate(0 -154)">${spire(spireHeight)}</g>` + s;
}
/** Small dark gem and a tall spire, for the points between palmettes. */
export const pinnacle = (h = 84) => `<g transform="translate(0 -30)">${spire(h)}</g>` + framed(tf('M0 -22 C3 -13 8 -11 14 -10 C11 -4 10 2 0 14 C-10 2 -11 -4 -14 -10 C-8 -11 -3 -13 0 -22Z', 0, -14, 0, 1), 'night', 2, 1.3) + blossom(0, -18, 5.6, { tone: 'cream' }) + dot(0, 1, 2.2, 'gold', 'ink');

/** Crest that closes the top of a dome: a pointed, lobed head with a lotus. Sits on the origin. */
export function crest(h = 70) {
  const d = `M0 34C-9 30 -20 26 -24 14C-31 10 -33 0 -27 -7C-29 -17 -22 -25 -13 -26C-9 -33 -4 -40 0 -52C4 -40 9 -33 13 -26C22 -25 29 -17 27 -7C33 0 31 10 24 14C20 26 9 30 0 34Z`;
  let s = vine('M0 30 L0 -38', 1) + both((g) => { const a = scroll(0, 22, g * 40, 40, g * 0.6, -g * 7); return vine(spline(a), 0.9) + leaves(a, [0.4, 0.7], 8, { side: g, open: 44 }) + leaf(0, 14, g * 48, 13, { flip: g }) + leaf(0, -20, g * 36, 9, { flip: g }); });
  s += lotus(0, 4, 14, { tone: 'white' }) + blossom(0, -28, 5.4, { tone: 'peach' });
  s += fill(d, [[0, -2, 14], [0, -28, 6], [0, 18, 7], [9, 10, 5], [-9, 10, 5], [0, -16, 5]], (x, y, r, k, m) => sprig(x, y, r, k, m, ['cream', 'white', 'cream']), { border: 4, min: 1.4, max: 4.6, gap: 1.2 });
  return `<g transform="translate(0 -52)">${spire(h)}</g>` + both((g) => arm(g * 25, -8, g * 40, 34, 2.5, 8.5, 5, 2.6, g)) + path(d, 'night') + clipTo(d, s) + path(d, null, 'ink', 3.6) + path(d, null, 'gold', 2.4) + path(d, null, 'goldLt', 0.6);
}
