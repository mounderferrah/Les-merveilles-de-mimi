// The gâteaux of the tray, sculpted after the photos of the collection.
//
// Each is one mesh: positions, normals, colours, and for every point how rough it is and how
// grainy (sugar, crumbs). A piece is about one unit in radius and stands on y = 0.

type V3 = [number, number, number];
/** A point of a surface: where, which colour, roughness 0–1, grain 0–1. */
type Point = [x: number, y: number, z: number, colour: V3, rough: number, grain: number];
export interface Model { position: Float32Array; normal: Float32Array; color: Float32Array; surface: Float32Array; index: Uint32Array }

const TAU = Math.PI * 2;
const { sin, cos, abs, hypot, max, min, PI, exp, sqrt } = Math;
const clamp = (x: number, a = 0, b = 1) => min(b, max(a, x));
const smooth = (a: number, b: number, x: number) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const mix = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const shade = (c: V3, k: number): V3 => [c[0] * k, c[1] * k, c[2] * k];
/** A colour as painters write it, in linear light. */
const hex = (n: number): V3 => [n >> 16, (n >> 8) & 255, n & 255].map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as V3;

function dice(seed: number) {
  let s = seed;
  return (a = 0, b = 1) => { s = (s * 48271) % 2147483647; return a + (s / 2147483647) * (b - a); };
}
const hash = (x: number, y: number, z: number) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise(x: number, y: number, z: number) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = x - X, g = y - Y, h = z - Z, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h);
  const at = (i: number, j: number, k: number) => hash(X + i, Y + j, Z + k), m = (a: number, b: number, k: number) => a + (b - a) * k;
  return m(m(m(at(0, 0, 0), at(1, 0, 0), u), m(at(0, 1, 0), at(1, 1, 0), u), v), m(m(at(0, 0, 1), at(1, 0, 1), u), m(at(0, 1, 1), at(1, 1, 1), u), v), w);
}

class Clay {
  private p: number[] = [];
  private n: number[] = [];
  private c: number[] = [];
  private s: number[] = [];
  private i: number[] = [];

  /** A sheet of (nu × nv) cells; `round` closes it in u. */
  sheet(nu: number, nv: number, round: boolean, at: (u: number, v: number) => Point) {
    const base = this.p.length / 3, columns = round ? nu : nu + 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i < columns; i++) {
      const [x, y, z, colour, rough, grain] = at(i / nu, j / nv);
      this.p.push(x, y, z);
      this.c.push(...colour);
      this.s.push(rough, grain);
      this.n.push(0, 0, 0);
    }
    const start = this.i.length;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * columns + i, b = base + j * columns + ((i + 1) % columns), c = a + columns, d = b + columns;
      this.i.push(a, c, b, b, c, d);
    }
    this.smooth(start);
  }

  /** A crumb: a small stone with flat faces. */
  crumb([x, y, z]: V3, [nx, ny, nz]: V3, size: number, colour: V3, rnd: () => number, long = 1, rough = 0.7) {
    // Two directions across the surface it lies on
    const t: V3 = abs(ny) < 0.9 ? [nz, 0, -nx] : [0, -nz, ny], l = hypot(...t), a: V3 = [t[0] / l, t[1] / l, t[2] / l], b: V3 = [ny * a[2] - nz * a[1], nz * a[0] - nx * a[2], nx * a[1] - ny * a[0]];
    const turn = rnd() * TAU, c = cos(turn), s = sin(turn), corner: V3[] = [];
    const put = (u: number, v: number, w: number) => { const p = u * c - v * s, q = u * s + v * c; corner.push([x + a[0] * p + b[0] * q + nx * w, y + a[1] * p + b[1] * q + ny * w, z + a[2] * p + b[2] * q + nz * w]); };
    const k = () => size * (0.72 + 0.56 * rnd());
    put(k() * long, 0, k() * 0.25); put(0, k(), k() * 0.25); put(-k() * long, 0, k() * 0.25); put(0, -k(), k() * 0.25); put(k() * 0.7 - size * 0.35, k() * 0.7 - size * 0.35, k() * 0.62); put(0, 0, -size * 0.5);
    for (const [i, j, m] of [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4], [1, 0, 5], [2, 1, 5], [3, 2, 5], [0, 3, 5]]) {
      const base = this.p.length / 3, start = this.i.length, light = 0.88 + 0.24 * rnd();
      for (const q of [i, j, m]) { this.p.push(...corner[q]); this.c.push(...shade(colour, light)); this.s.push(rough, 0.15); this.n.push(0, 0, 0); }
      this.i.push(base, base + 1, base + 2);
      this.smooth(start);
    }
  }

  /** An ellipsoid lying along `dir`; `form` may carve it. */
  bean([x, y, z]: V3, dir: V3, up: V3, [length, width, height]: V3, nu: number, nv: number, form: (u: number, v: number) => { r: number; colour: V3; rough: number; grain: number }) {
    const l = hypot(...dir), a: V3 = [dir[0] / l, dir[1] / l, dir[2] / l], d = up[0] * a[0] + up[1] * a[1] + up[2] * a[2];
    const w0: V3 = [up[0] - a[0] * d, up[1] - a[1] * d, up[2] - a[2] * d], m = hypot(...w0), w: V3 = [w0[0] / m, w0[1] / m, w0[2] / m], s: V3 = [a[1] * w[2] - a[2] * w[1], a[2] * w[0] - a[0] * w[2], a[0] * w[1] - a[1] * w[0]];
    this.sheet(nu, nv, true, (u, v) => {
      const t = v * PI, f = u * TAU, { r, colour, rough, grain } = form(u, v), p = -cos(t) * length * r, q = sin(t) * cos(f) * width * r, o = sin(t) * sin(f) * height * r;
      return [x + a[0] * p + s[0] * q + w[0] * o, y + a[1] * p + s[1] * q + w[1] * o, z + a[2] * p + s[2] * q + w[2] * o, colour, rough, grain];
    });
  }

  private smooth(from: number) {
    const { p, n, i } = this, seen = new Set<number>();
    for (let k = from; k < i.length; k += 3) {
      const [a, b, c] = [i[k] * 3, i[k + 1] * 3, i[k + 2] * 3];
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const q of [a, b, c]) { n[q] += nx; n[q + 1] += ny; n[q + 2] += nz; seen.add(q); }
    }
    for (const q of seen) { const l = hypot(n[q], n[q + 1], n[q + 2]) || 1; n[q] /= l; n[q + 1] /= l; n[q + 2] /= l; }
  }

  done(): Model { return { position: new Float32Array(this.p), normal: new Float32Array(this.n), color: new Float32Array(this.c), surface: new Float32Array(this.s), index: new Uint32Array(this.i) }; }
}

// ── What they are made of ─────────────────────────────────────────────────────

const SUGAR = hex(0xfbf8f2), IVORY = hex(0xf6efd9), CREAM = hex(0xf2e2b0), PASTRY = hex(0xdba964), CARAMEL = hex(0xb4621c);
const GREENS = [0x8f9a2c, 0x748022, 0xb3b04a, 0x9ba53a, 0x5f6b1c, 0xc2b866].map(hex);
const TOASTED = [0xe3b26c, 0xd59a4e, 0xf0d3a0, 0xc98740, 0xecc78a].map(hex);

/** A pleated paper case. */
function paper(clay: Clay, colour: V3, r0: number, r1: number, height: number, pleats = 30) {
  clay.sheet(pleats * 4, 4, true, (u, v) => {
    const f = u * TAU, fold = abs(((u * pleats) % 1) * 2 - 1) - 0.5, r = r0 + (r1 - r0) * v + fold * (0.035 + 0.075 * v);
    return [cos(f) * r, 0.01 + height * v + 0.03 * v * sin(f * 3 + 1), sin(f) * r, shade(colour, 0.62 + 0.38 * v + fold * 0.22), 0.8, 0];
  });
  clay.sheet(24, 1, true, (u, v) => [cos(u * TAU) * r0 * v, 0.012, -sin(u * TAU) * r0 * v, shade(colour, 0.5), 0.9, 0]);
}
/** A ruffled sheet of white organza under a piece; `outline` gives its shape. */
function organza(clay: Clay, outline: (f: number) => [number, number], seed: number) {
  clay.sheet(72, 5, true, (u, v) => {
    const f = u * TAU, [x, z] = outline(f), k = 0.6 + 0.66 * v, wave = sin(f * 11 + seed) * 0.5 + sin(f * 17 + seed * 2.3) * 0.5;
    return [x * k * (1 + wave * 0.05 * v), 0.01 + (0.34 + 0.13 * wave) * v ** 4, z * k * (1 + wave * 0.05 * v), shade(SUGAR, 0.74 + 0.24 * v + wave * 0.07), 0.55, 0];
  });
}
/** Ground pistachio under the crumbs, where `k` is 1; the bare surface where it is 0. */
function coat(k: number, [x, y, z]: V3, bare: V3, rough: number, grain: number): [V3, number, number] {
  return [mix(bare, mix(GREENS[4], GREENS[0], noise(x, y, z)), k), rough + (0.85 - rough) * k, grain + (1 - grain) * k];
}
const WHITE_PAPER = hex(0xf8efdc), DARK_PAPER = hex(0x3a1c10);

/** Scatters crumbs over a surface given as point and normal. */
function crumbs(clay: Clay, count: number, size: number, colours: V3[], rnd: () => number, on: () => { p: V3; n: V3 } | null, long = 1.2) {
  for (let i = 0; i < count; i++) { const at = on(); if (at) clay.crumb(at.p, at.n, size * (0.7 + 0.6 * rnd()), colours[Math.floor(rnd() * colours.length)], rnd, long); }
}

// ── The pieces ────────────────────────────────────────────────────────────────

/** Baklawa: a lozenge of thin leaves around a layer of almonds, glazed, an almond on top. */
function baklawa() {
  const clay = new Clay(), A = 1.40, B = 0.80, H = 0.62;
  const outline = (f: number): [number, number] => { const c = cos(f), s = sin(f), r = 1 / (abs(c) ** 1.12 / A + abs(s) ** 1.12 / B) ** (1 / 1.02); return [c * min(r, A * 0.985), s * r]; };
  organza(clay, (f) => { const [x, z] = outline(f); return [x * 1.02, z * 1.06]; }, 2);
  const honey = hex(0xc27a2c), edge = hex(0x8a4210), leaf = hex(0xd69c50), nut = hex(0x6b3a17);
  clay.sheet(96, 22, true, (u, v) => {
    const f = u * TAU, [x, z] = outline(f), side = clamp(v / 0.55), top = clamp((v - 0.55) / 0.45), y = 0.05 + H * side;
    if (top <= 0) {
      const fill = smooth(0.24, 0.30, side) * (1 - smooth(0.62, 0.68, side)), stripe = 0.5 + 0.5 * sin(side * 74 + noise(x * 5, side * 4, z * 5) * 2.4), out = 1 + 0.018 * stripe * (1 - fill) + 0.03 * (noise(x * 8, y * 14, z * 8) - 0.5) * fill;
      return [x * out, y, z * out, mix(mix(shade(leaf, 0.72), leaf, stripe), nut, fill * (0.7 + 0.3 * noise(x * 12, y * 12, z * 12))), 0.42, 0.35 + fill * 0.6];
    }
    const k = 1 - top, bulge = 0.055 * (1 - k ** 6), blister = 0.6 * noise(x * k * 2.3 + 9, 1, z * k * 2.3) + 0.4 * noise(x * k * 7, 5, z * k * 7);
    return [x * k, y + bulge, z * k, mix(edge, mix(honey, hex(0xe2ab55), blister), smooth(0, 0.30, top) * (0.55 + 0.45 * smooth(0.25, 0.6, blister))), 0.10 + 0.10 * blister, 0.10];
  });
  clay.bean([0, H + 0.13, 0], [1, 0, 0.12], [0, 1, 0], [0.30, 0.16, 0.10], 18, 12, (u, v) => { const g = 0.5 + 0.5 * sin(u * TAU * 9 + sin(v * 9)); return { r: 1 - 0.03 * g - 0.18 * (v > 0.5 ? (v - 0.5) ** 2 * 2 : 0), colour: mix(hex(0x8a4a1f), hex(0xb97535), g), rough: 0.35, grain: 0.15 }; });
  return clay.done();
}

/** Mchawek amande: a ball rolled in chopped almonds, crowned with a glossy cherry. */
function mchawek() {
  const clay = new Clay(), rnd = dice(7), R = 0.86, cy = 0.80;
  paper(clay, DARK_PAPER, 0.66, 1.0, 0.62);
  clay.bean([0, cy, 0], [0, 1, 0], [1, 0, 0], [R * 0.86, R, R], 28, 16, () => ({ r: 1, colour: hex(0xc88a45), rough: 0.7, grain: 0.6 }));
  crumbs(clay, 330, 0.082, TOASTED, rnd, () => { const y = rnd(-0.5, 1), f = rnd() * TAU, s = sqrt(1 - y * y); return { p: [cos(f) * s * R, cy + y * R * 0.86, sin(f) * s * R], n: [cos(f) * s, y, sin(f) * s] }; }, 1.35);
  clay.bean([0.02, cy + R * 0.86 + 0.16, 0], [0, 1, 0], [1, 0, 0], [0.27, 0.34, 0.34], 28, 18, (u, v) => ({ r: 1 - 0.13 * exp(-(((1 - v) * 9) ** 2)), colour: mix(hex(0xd0101a), hex(0x8a0410), smooth(0.62, 0.05, v)), rough: 0.05, grain: 0 }));
  return clay.done();
}

/** Pistachios: a rosette of pistachio paste piped in a twist, with a fleck of gold leaf. */
function pistachios() {
  const clay = new Clay(), rnd = dice(3);
  paper(clay, WHITE_PAPER, 0.72, 1.06, 0.5, 34);
  const pale = hex(0x9a9130), deep = hex(0x4a470f);
  clay.sheet(132, 34, true, (u, v) => {
    const t = v * PI * 0.5, f = u * TAU, ridge = abs(sin(f * 4.5 + v * v * 4.6)) ** 0.7, lift = (0.55 + 0.45 * sin(PI * clamp(v * 1.08))) * (1 - 0.65 * v ** 6);
    const r = cos(t) ** 0.72 * (0.90 + 0.17 * (ridge - 0.45) * lift), y = 0.16 + 0.95 * sin(t) ** 1.05 + 0.10 * ridge * lift * v;
    const grain = noise(cos(f) * r * 9, y * 9, sin(f) * r * 9);
    return [cos(f) * r, y, sin(f) * r, mix(deep, mix(pale, hex(0xb0a548), grain), smooth(0.05, 0.95, ridge * 0.86 + 0.18 * grain)), 0.62, 0.7];
  });
  for (let i = 0; i < 4; i++) clay.crumb([rnd(-0.09, 0.09), 1.14, rnd(-0.09, 0.09)], [rnd(-0.4, 0.4), 1, rnd(-0.4, 0.4)], 0.06, hex(0xffd45e), rnd, 1.6, 0.12);
  return clay.done();
}

/** Framboisier: a white fluted ring around a well of raspberry jam. */
function framboisier() {
  const clay = new Clay();
  paper(clay, WHITE_PAPER, 0.70, 1.08, 0.42, 34);
  const N = 26, white = hex(0xf5f3e6);
  clay.sheet(N * 6, 24, true, (u, v) => {
    const t = -0.5 * PI + v * PI * 1.42, f = u * TAU, flute = abs(sin(f * N * 0.5 + v * 1.1)) ** 0.6, a = 0.40 + 0.05 * (flute - 0.6), r = 0.55 + cos(t) * a, y = 0.54 + sin(t) * a * 1.12;
    return [cos(f) * r, y, sin(f) * r, mix(shade(white, 0.70), white, smooth(0.1, 0.8, flute)), 0.30, 0.05];
  });
  clay.sheet(36, 6, true, (u, v) => { const f = -u * TAU, r = 0.24 * v; return [cos(f) * r, 0.80 - 0.05 * v * v, sin(f) * r, mix(hex(0x7a0a1c), hex(0x3c0410), v * 0.6), 0.05, 0]; });
  return clay.done();
}

/** Mchakla: a fluted almond tartlet with a crimped cream crown and half a walnut. */
function mchakla() {
  const clay = new Clay(), N = 24;
  paper(clay, WHITE_PAPER, 0.72, 1.10, 0.4, 34);
  clay.sheet(N * 6, 26, true, (u, v) => {
    const f = u * TAU, flute = 0.5 + 0.5 * cos(f * N), side = clamp(v / 0.35), top = clamp((v - 0.35) / 0.65);
    if (top <= 0) { const r = 0.70 + 0.20 * side + 0.045 * flute; return [cos(f) * r, 0.05 + 0.42 * side, sin(f) * r, mix(hex(0xa8702f), PASTRY, flute * 0.7 + 0.3 * side), 0.6, 0.6]; }
    // Ridges pinched all around, in short steps towards the middle
    const pinch = 0.5 + 0.5 * cos(top * 30), k = 1 - top * 0.86, r = (0.90 + 0.045 * flute) * k, ridge = flute ** 0.8;
    return [cos(f) * r, 0.47 + 0.20 * sin(min(1, top * 1.5) * PI * 0.5) + 0.085 * ridge * (0.6 + 0.4 * pinch) * (1 - top * 0.6), sin(f) * r, mix(hex(0xc9a35a), CREAM, smooth(0.12, 0.7, ridge * (0.72 + 0.28 * pinch))), 0.5, 0.35];
  });
  // Half a walnut: two lobes with a furrow between them, folded all over
  clay.bean([0, 0.76, 0], [1, 0, 0.2], [0, 1, 0], [0.47, 0.37, 0.27], 84, 44, (u, v) => {
    const t = v * PI, f = u * TAU, x = -cos(t), y = sin(t) * sin(f), z = sin(t) * cos(f);
    const warp = noise(x * 3 + 5, y * 3, z * 3 + 2) * 1.6, fold = 1 - abs(2 * noise(x * 4.4 + warp, y * 3.4 + 7, abs(z) * 4.4 - warp) - 1), furrow = exp(-((z / 0.13) ** 2)), waist = exp(-((x / 0.16) ** 2)), ridge = smooth(0.38, 0.92, fold) * (1 - 0.6 * furrow);
    return { r: 0.80 + 0.27 * ridge - 0.17 * furrow - 0.08 * waist, colour: mix(hex(0x4a220a), mix(hex(0x9a5a22), hex(0xc88b45), fold), smooth(0.05, 0.8, ridge)), rough: 0.34, grain: 0.35 };
  });
  return clay.done();
}

/** Nougatine pignons: a round tartlet under caramel and pine nuts. */
function pignons() {
  const clay = new Clay(), rnd = dice(19);
  paper(clay, WHITE_PAPER, 0.74, 1.08, 0.36, 34);
  clay.sheet(56, 14, true, (u, v) => {
    const f = u * TAU, side = clamp(v / 0.6), top = clamp((v - 0.6) / 0.4), r = (0.82 + 0.05 * side) * (1 - top), y = 0.04 + 0.52 * side + 0.16 * sin(top * PI * 0.5);
    const crust = smooth(0.70, 0.86, side);
    return [cos(f) * r, y, sin(f) * r, mix(mix(hex(0xe2c38c), hex(0xf0dcb0), noise(cos(f) * 4, y * 6, sin(f) * 4)), CARAMEL, crust), 0.62 - 0.4 * crust, 0.4 * (1 - top)];
  });
  const N = 46;
  for (let i = 0; i < N; i++) {
    const k = sqrt((i + 0.5) / N), f = i * 2.39996, r = k * 0.80, a = rnd() * TAU, tilt = rnd(-0.35, 0.35), y = 0.70 + 0.20 * sqrt(max(0, 1 - k * k * 0.92)) + rnd(-0.02, 0.05), tone = mix(hex(0xf4e2b6), hex(0xe3bd78), rnd() ** 2);
    clay.bean([cos(f) * r, y, sin(f) * r], [cos(a), tilt, sin(a)], [0, 1, 0], [0.165, 0.076, 0.076], 9, 8, (_, v) => ({ r: 1 - 0.22 * v * v, colour: mix(tone, hex(0xc98f45), smooth(0.86, 1, v) * 0.7), rough: 0.24, grain: 0.05 }));
  }
  return clay.done();
}

/** Bracelets pistaches: a ribbed white ring, half of it dipped in crushed pistachio. */
function bracelet() {
  const clay = new Clay(), rnd = dice(23), R = 0.56, r = 0.345, cy = 0.44;
  paper(clay, WHITE_PAPER, 0.74, 1.08, 0.40, 34);
  clay.sheet(150, 18, true, (u, v) => { const f = u * TAU, t = v * TAU, rib = abs(sin(f * 9)) ** 0.45, k = r * (0.90 + 0.12 * rib); return [cos(f) * (R + cos(t) * k), cy + sin(t) * k, -sin(f) * (R + cos(t) * k), ...coat(f > PI ? smooth(-0.05, 0.05, sin(t) + 0.75) : 0, [cos(f) * 9, sin(t) * 5, sin(f) * 9], mix(shade(IVORY, 0.72), IVORY, smooth(0.15, 0.85, rib)), 0.42, 0.1)]; });
  crumbs(clay, 520, 0.054, GREENS, rnd, () => { const f = rnd(-0.05, 1.06) * PI, t = rnd(-0.2, 1.15) * PI, k = r * 1.0; return { p: [cos(f) * (R + cos(t) * k), cy + sin(t) * k, sin(f) * (R + cos(t) * k)], n: [cos(f) * cos(t), sin(t), sin(f) * cos(t)] }; });
  return clay.done();
}

/** Coque pistaches: an egg, one side bare white, the other in crushed pistachio. */
function coque() {
  const clay = new Clay(), rnd = dice(31), size: V3 = [0.90, 0.66, 0.60], cy = 0.62;
  paper(clay, WHITE_PAPER, 0.70, 1.05, 0.42, 34);
  // The dipping line runs aslant across the egg
  const dipped = (n: V3) => n[2] + n[0] * 0.55 - 0.10;
  clay.bean([0, cy, 0], [1, 0, 0], [0, 1, 0], size, 60, 34, (u, v) => {
    const t = v * PI, n: V3 = [-cos(t), sin(t) * sin(u * TAU), sin(t) * cos(u * TAU)], [colour, rough, grain] = coat(smooth(-0.02, 0.02, dipped(n)), [n[0] * 9, n[1] * 9, n[2] * 9], IVORY, 0.26, 0.03);
    return { r: 1 - 0.08 * v, colour, rough, grain };
  });
  crumbs(clay, 900, 0.05, GREENS, rnd, () => {
    const a = rnd(-1, 1), f = rnd(-0.15, 1.15) * PI, s = sqrt(1 - a * a), n: V3 = [a, sin(f) * s, cos(f) * s];
    if (dipped(n) < 0) return null;
    const k = 1 - 0.08 * (1 - Math.acos(clamp(a, -1, 1)) / PI);
    return { p: [n[0] * size[0] * k, cy + n[1] * size[2] * k, n[2] * size[1] * k], n };
  });
  return clay.done();
}

/** Any convex block with soft edges: the smooth meeting of its planes [nx, ny, nz, distance]. */
function block(clay: Clay, planes: number[][], cy: number, soft: number, nu: number, nv: number, paint: (p: V3) => [V3, number, number]) {
  clay.sheet(nu, nv, true, (u, v) => {
    const t = v * PI, f = u * TAU, x = sin(t) * cos(f), y = -cos(t), z = sin(t) * sin(f);
    let s = 0;
    for (const [a, b, c, d] of planes) s += max(0, (x * a + y * b + z * c) / d) ** soft;
    const r = 1 / s ** (1 / soft), p: V3 = [x * r, cy + y * r, z * r], [colour, rough, grain] = paint(p);
    return [...p, colour, rough, grain];
  });
}

/** Samsa: a three-cornered pastry covered in ground pistachio. */
function samsa() {
  const clay = new Clay(), rnd = dice(41), S = 1.18, H = 0.74, turn = 0.5;
  paper(clay, DARK_PAPER, 0.62, 0.92, 0.2, 30);
  // A triangle with rounded corners, folded up to a blunt ridge
  const edge = (f: number) => { let s = 0; for (let i = 0; i < 3; i++) s += max(0, cos(f - turn - (i / 3) * TAU)) ** 7; return (0.60 / s ** (1 / 7)); };
  const at = (f: number, v: number): V3 => {
    const side = clamp(v / 0.28), top = clamp((v - 0.28) / 0.72), k = (0.90 + 0.10 * sin(side * PI * 0.5)) * (1 - top), r = min(edge(f), 1.02) * S * k;
    return [cos(f) * r, 0.06 + 0.24 * side + H * 0.72 * (1 - (1 - top) ** 1.25) * (1 - 0.12 * top ** 4), sin(f) * r];
  };
  clay.sheet(96, 26, true, (u, v) => {
    const [x, y, z] = at(u * TAU, v), g = noise(x * 13, y * 13, z * 13), big = noise(x * 5 + 3, y * 5, z * 5);
    return [x, y + (g - 0.5) * 0.03, z, mix(shade(GREENS[4], 0.8), mix(GREENS[3], GREENS[5], g), smooth(0.2, 0.8, big * 0.5 + g * 0.5)), 0.9, 1];
  });
  crumbs(clay, 620, 0.036, GREENS, rnd, () => {
    const f = rnd() * TAU, v = 1 - sqrt(rnd(0, 0.97)), p = at(f, v), q = at(f + 0.02, v), o = at(f, v + 0.02), a = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], b = [o[0] - p[0], o[1] - p[1], o[2] - p[2]];
    const n: V3 = [b[1] * a[2] - b[2] * a[1], b[2] * a[0] - b[0] * a[2], b[0] * a[1] - b[1] * a[0]], l = hypot(...n) || 1;
    return { p, n: [n[0] / l, n[1] / l, n[2] / l] };
  });
  // A few rose petals
  for (let i = 0; i < 6; i++) { const f = rnd() * TAU, p = at(f, rnd(0.8, 0.95)); clay.crumb([p[0], p[1] + 0.02, p[2]], [cos(f) * 0.4, 0.9, sin(f) * 0.4], 0.06, hex(0xa8385a), rnd, 1.7); }
  return clay.done();
}

/** Makroud lawz: a slanted block of almond paste under a thick coat of sugar. */
function makroud() {
  const clay = new Clay(), slant = 0.52;
  organza(clay, (f) => { const c = cos(f), s = sin(f), r = 1 / (abs(c / 0.94) ** 4 + abs(s / 0.60) ** 4) ** 0.25; return [c * r + s * r * slant, s * r]; }, 5);
  const l = hypot(1, slant), planes = [[1 / l, 0, -slant / l, 0.76 / l], [-1 / l, 0, slant / l, 0.76 / l], [0, 0, 1, 0.47], [0, 0, -1, 0.47], [0, 1, 0, 0.32], [0, -1, 0, 0.32]];
  block(clay, planes, 0.38, 9, 72, 40, ([x, y, z]) => { const n = noise(x * 6, y * 6, z * 6); return [mix(hex(0xe6dfd0), SUGAR, 0.35 + 0.65 * n), 0.95, 1]; });
  return clay.done();
}

/** Tcherek msaker: a crescent closed into a ring, buried in icing sugar. */
function tcherek() {
  const clay = new Clay(), R = 0.62;
  clay.sheet(72, 20, false, (u, v) => {
    const f = (0.055 + u * 0.89) * TAU, t = v * TAU, k = 0.36 * sqrt(max(0.0001, 1 - (abs(u * 2 - 1)) ** 9)) * (0.80 + 0.26 * sin(u * PI)), rough = 1 + 0.05 * (noise(cos(f) * 5, v * 7, sin(f) * 5) - 0.5), cx = R + cos(t) * k * rough;
    return [cos(f) * cx, 0.33 + sin(t) * k * 0.94 * rough, sin(f) * cx, mix(hex(0xe9e4da), SUGAR, 0.4 + 0.6 * noise(cos(f) * 7, v * 9, sin(f) * 7)), 0.97, 1];
  });
  return clay.done();
}

// ── The table ─────────────────────────────────────────────────────────────────

/** Turns a profile [radius, height] around the vertical axis. `edge` pushes the outer part into small lobes. */
function turned(clay: Clay, profile: [number, number][], sides: number, paint: (r: number, y: number) => [V3, number, number], edge?: (f: number, r: number) => number) {
  clay.sheet(sides, profile.length - 1, true, (u, v) => {
    const [r0, y] = profile[Math.round(v * (profile.length - 1))], f = u * TAU, r = r0 * (edge ? edge(f, r0) : 1);
    return [cos(f) * r, y, sin(f) * r, ...paint(r0, y)];
  });
}
const bronze = (): [V3, number, number] => [[1, 1, 1], 0.3, 0];

export const TRAY = { radius: 8.6, floor: 0.17, stand: 3.45, top: 1.72 };
/** The tray: a flat floor, a low flaring side and a thin rolled edge in lobes. */
export function tray(): Model {
  const clay = new Clay(), R = TRAY.radius, y = TRAY.floor, floor: [number, number][] = [0, 0.2, 0.4, 0.6, 0.72, 0.8, 0.84].map((k) => [R * k, y]);
  const side: [number, number][] = [[0.865, 0.012], [0.89, 0.05], [0.915, 0.115], [0.94, 0.20], [0.965, 0.30], [0.985, 0.375], [0.993, 0.405], [0.999, 0.415], [1.004, 0.40], [1.004, 0.37], [0.997, 0.35], [0.985, 0.335], [0.96, 0.24], [0.92, 0.07], [0.88, -0.08], [0.85, -0.15], [0.83, -0.165]].map(([k, h]) => [R * k, y + h]);
  turned(clay, [...floor, ...side], 288, bronze, (f, r) => 1 + 0.011 * smooth(R * 0.93, R, r) * (abs(cos(f * 18)) * 2 - 1));
  return clay.done();
}
/** The small footed dish in its middle. */
export function stand(): Model {
  const clay = new Clay(), y = TRAY.floor, R = TRAY.stand, H = TRAY.top - TRAY.floor;
  turned(clay, [[0, H], [0.5, H], [0.82, H], [0.88, H + 0.02], [0.94, H + 0.07], [0.98, H + 0.13], [1, H + 0.15], [1.006, H + 0.13], [1, H + 0.10], [0.95, H + 0.02], [0.86, H - 0.06], [0.6, H - 0.12], [0.3, H - 0.2], [0.17, H - 0.34], [0.13, H - 0.52], [0.19, H - 0.62], [0.2, H - 0.70], [0.13, H - 0.80], [0.13, H - 0.98], [0.2, H - 1.16], [0.36, H - 1.34], [0.44, H - 1.44], [0.46, 0.04], [0.46, 0]].map(([r, h]) => [r * R, y + h]), 144, bronze, (f, r) => 1 + 0.018 * smooth(R * 0.88, R, r) * (abs(cos(f * 12)) * 2 - 1));
  return clay.done();
}

const GLASS: [number, number][] = [[0.78, 0.0], [0.80, 0.10], [0.76, 0.45], [0.72, 0.9], [0.74, 1.4], [0.82, 1.95], [0.92, 2.5], [0.98, 2.9]];
export function glass(): Model {
  const clay = new Clay();
  turned(clay, GLASS, 48, () => [[1, 1, 1], 0.04, 0]);
  return clay.done();
}
/** Mint tea, with a few leaves. Negative grain: light shines through it. */
export function tea(): Model {
  const clay = new Clay(), amber = hex(0xb4a08a), deep = hex(0x8a7a68), leafy = hex(0x4f6d22), dark = hex(0x26400f);
  clay.sheet(40, 9, true, (u, v) => {
    const f = u * TAU, k = clamp(v / 0.8), top = clamp((v - 0.8) / 0.2), y = 0.16 + k * 2.2, i = GLASS.findIndex((q) => q[1] >= y), [a, b] = [GLASS[max(0, i - 1)], GLASS[i]], r = (a[0] + (b[0] - a[0]) * ((y - a[1]) / (b[1] - a[1] || 1)) - 0.06) * (1 - top);
    return [cos(f) * r, y, sin(f) * r, top > 0 ? amber : mix(deep, amber, k), 0.06, -0.55];
  });
  for (let i = 0; i < 7; i++) {
    const a = i * 0.95 + 0.4, long = 0.56 - i * 0.05, lift = 0.22 + 0.10 * i;
    clay.sheet(8, 12, false, (u, v) => {
      const w = (u * 2 - 1) * sin(PI * v ** 0.8) * 0.19 * (1 + 0.12 * sin(v * 40)), along = v * long, up = 2.42 + lift * sin(v * PI * 0.55) * 0.9 + abs(u * 2 - 1) * 0.07 * sin(PI * v), c = cos(a), s = sin(a), o = 0.12;
      return [c * (along + o) - s * w, up, s * (along + o) + c * w, mix(leafy, dark, smooth(0.14, 0, abs(u * 2 - 1)) * 0.6 + 0.3 * abs(sin(v * 20 + abs(u * 2 - 1) * 3))), 0.4, 0.2];
    });
  }
  return clay.done();
}
/** Almonds and pistachios that rolled off. */
export function scattered(): Model {
  const clay = new Clay();
  for (const [x, z, a] of [[0, 0, 0.5], [1.05, 0.55, 2.2], [0.35, 1.25, 1.2]]) clay.bean([x, 0.17, z], [cos(a), 0, sin(a)], [0, 1, 0], [0.42, 0.25, 0.17], 20, 14, (u, v) => { const g = 0.5 + 0.5 * sin(u * TAU * 8 + sin(v * 9)); return { r: 1 - 0.03 * g - 0.2 * max(0, v - 0.5), colour: mix(hex(0x84461c), hex(0xb67236), g), rough: 0.55, grain: 0.3 }; });
  for (const [x, z, a] of [[-0.8, 0.75, 0.2], [1.75, 1.35, 2.6], [-0.35, 1.75, 1.9], [0.95, -0.55, 0.9]]) clay.bean([x, 0.12, z], [cos(a), 0, sin(a)], [0, 1, 0], [0.24, 0.13, 0.12], 14, 10, (u, v) => ({ r: 1, colour: mix(GREENS[0], hex(0x6b3a3c), smooth(0.45, 0.7, noise(u * 7, v * 5, x * 9)) * 0.7), rough: 0.6, grain: 0.4 }));
  return clay.done();
}

/** By product key (src/data/products.ts). */
export const MODELS = { baklawa, 'mchawek-amande': mchawek, pistachios, framboisier, mchakla, 'nougatine-pignons': pignons, 'bracelets-pistaches': bracelet, 'coque-pistaches': coque, samsa, 'makroud-lawz': makroud, 'tcherek-msaker': tcherek } satisfies Record<string, () => Model>;
export type Piece = keyof typeof MODELS;
