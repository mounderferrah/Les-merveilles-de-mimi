// From flat vector to painted page: gold leaf with a raised edge, uneven pigment, paper grain.
import sharp from 'sharp';
import { carvedOnly, goldOnly, paint } from './motifs.mjs';
export { sharp };
const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const noise = (x, y, wx = 0) => { const X = Math.floor(x), Y = Math.floor(y), f = x - X, g = y - Y, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), m = (a) => (wx ? ((a % wx) + wx) % wx : a); const a = hash(m(X), Y), b = hash(m(X + 1), Y), c = hash(m(X), Y + 1), d = hash(m(X + 1), Y + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
/** Light on what is carved, shade beside it. */
async function relief(raster, W, H, scale) {
  const N = W * H, m = Buffer.alloc(N); for (let i = 0; i < N; i++) m[i] = (raster[i * 4] * raster[i * 4 + 3]) / 255;
  const blur = (r) => sharp(m, { raw: { width: W, height: H, channels: 1 } }).blur(r * scale).toColourspace('b-w').raw().toBuffer();
  const [near, soft] = await Promise.all([blur(0.75), blur(1.5)]); const at = (b, x, y) => b[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))] / 255, o = Math.round(1.5 * scale), d = Math.max(1, Math.round(scale * 0.6)), out = new Float32Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = m[y * W + x] / 255, e = at(near, x + d, y) - at(near, x - d, y) + at(near, x, y + d) - at(near, x, y - d); out[y * W + x] = 1 - k * e * 0.5 - (1 - k) * at(soft, x - o, y - o) * 0.5; }
  return out;
}
/** svg: inner markup using @colours. Returns { rgba, gold, width, height } at `scale`. `carved`: gold and honey wood stand out of the ground and throw a shade on it. */
export async function finish(inner, [x, y, w, h], scale, { bg = null, wrap = false, carved = false } = {}) {
  const W = Math.round(w * scale), H = Math.round(h * scale), head = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="${x} ${y} ${w} ${h}">`;
  const ras = async (s) => (await sharp(Buffer.from(head + s + '</svg>'), { unlimited: true }).ensureAlpha().raw().toBuffer());
  const [C, G] = await Promise.all([ras(paint((bg ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="@${bg}"/>` : '') + inner)), ras(goldOnly(inner))]);
  const N = W * H, gold = new Float32Array(N); for (let i = 0; i < N; i++) gold[i] = (G[i * 4] / 255) * (G[i * 4 + 3] / 255);
  // Height of the gilding, slightly rounded, lit from the upper left
  const B = await sharp(Buffer.from(Uint8Array.from(gold, (v) => Math.round(v * 255))), { raw: { width: W, height: H, channels: 1 } }).blur(Math.max(0.5, scale * 0.55)).toColourspace('b-w').raw().toBuffer(); const out = Buffer.alloc(N * 4), mask = Buffer.alloc(N); const at = (px, py) => B[Math.min(H - 1, Math.max(0, py)) * W + (wrap ? (px + W) % W : Math.min(W - 1, Math.max(0, px)))];
  const lift = carved ? await relief(await ras(carvedOnly(inner)), W, H, scale) : null;
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px, a = C[i * 4 + 3]; const ux = px / scale, uy = py / scale;
    const m = noise(ux * 0.09 + 5, uy * 0.09) * 0.6 + noise(ux * 0.27, uy * 0.27 + 9) * 0.4, grain = noise(ux * 1.9, uy * 1.9 + 3) - 0.5, g = gold[i];
    let r = C[i * 4], gr = C[i * 4 + 1], b = C[i * 4 + 2];
    const p = 1 + (m - 0.5) * 0.17 + grain * 0.08; r *= p; gr *= p * (1 + (m - 0.5) * 0.03); b *= p;
    if (lift) { const l = lift[i]; r *= l; gr *= l * (l < 1 ? 1 - (1 - l) * 0.06 : 1); b *= l; }
    if (g > 0.02) { const e = (at(px + 1, py) - at(px - 1, py) + at(px, py + 1) - at(px, py - 1)) / 255; const l = 1 - e * 0.85 + (m - 0.5) * 0.34 + grain * 0.1; const lr = Math.min(255, 214 * l + 22 * Math.max(0, l - 1)), lg = Math.min(255, 176 * l + 34 * Math.max(0, l - 1)), lb = Math.min(255, 92 * l + 60 * Math.max(0, l - 1)); const k = g * 0.85; r += (lr * (r / 214) ** 0.35 - r) * k; gr += (lg * (gr / 182) ** 0.35 - gr) * k; b += (lb * (b / 98) ** 0.35 - b) * k; }
    out[i * 4] = Math.max(0, Math.min(255, r)); out[i * 4 + 1] = Math.max(0, Math.min(255, gr)); out[i * 4 + 2] = Math.max(0, Math.min(255, b)); out[i * 4 + 3] = a; mask[i] = Math.round(g * 255);
  }
  return { rgba: out, gold: mask, width: W, height: H };
}
/** Writes a finished drawing as WebP (and as PNG too when PNG=1, to look at). */
export async function save(f, file, { quality = 82, opaque = false } = {}) {
  const image = () => { const s = sharp(f.rgba, { raw: { width: f.width, height: f.height, channels: 4 } }); return opaque ? s.removeAlpha() : s; };
  if (process.env.PNG) await image().png().toFile(file.replace('.webp', '.png'));
  const { size } = await image().webp({ quality, alphaQuality: 85, effort: 6, smartSubsample: true }).toFile(file);
  console.log(`${file}  ${f.width}×${f.height}  ${(size / 1024).toFixed(0)} kB`);
}
