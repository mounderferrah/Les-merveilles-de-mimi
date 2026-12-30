// The room of the Eid table: the lantern photo, with more wall above and more table in front.
//
//   node scripts/illumination/room.mjs public/ramadan.png src/assets/tray
import { sharp } from './finish.mjs';

const [, , PHOTO, OUT] = process.argv;
const ABOVE = 460; // rows of wall to add
const BELOW = 420; // rows of table to add
const CALM = 880; // left of this, wall and table are empty
const TABLE = 818; // where the table begins

const { data, info } = await sharp(PHOTO).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
const T = ABOVE + H + BELOW;
const px = (x, y, c) => data[(y * W + x) * 3 + c];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const zigzag = (v, n) => { const m = ((v % (2 * n)) + 2 * n) % (2 * n); return m < n ? m : 2 * n - 1 - m; };

/** Mean of a line of pixels around x, `s` pixels to each side. */
function blurRow(row, s) {
  const out = new Float32Array(W * 3), sum = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    let n = 0;
    sum[c] = 0;
    for (let x = 0; x <= s; x++) { sum[c] += row[Math.min(W - 1, x) * 3 + c]; n++; }
    for (let x = 0; x < W; x++) {
      out[x * 3 + c] = sum[c] / n;
      if (x + s + 1 < W) { sum[c] += row[(x + s + 1) * 3 + c]; n++; }
      if (x - s >= 0) { sum[c] -= row[(x - s) * 3 + c]; n--; }
    }
  }
  return out;
}
const meanRow = (y0, y1) => { const r = new Float32Array(W * 3); for (let y = y0; y < y1; y++) for (let i = 0; i < W * 3; i++) r[i] += data[y * W * 3 + i] / (y1 - y0); return r; };

// The flat little stars on the wall go: they would show through the words
for (const [cx, cy, r] of [[92, 333, 30], [522, 394, 27], [238, 463, 16], [980, 486, 14], [874, 585, 28], [509, 746, 16]]) {
  const side = (x, y, c) => { let v = 0; for (let i = -4; i <= 4; i++) for (let j = -2; j <= 2; j++) v += px(x + j, y + i, c) / 45; return v; };
  for (let y = cy - r; y <= cy + r; y++) {
    const ends = [0, 1, 2].map((c) => [side(cx - r - 3, y, c), side(cx + r + 3, y, c)]);
    for (let x = cx - r; x <= cx + r; x++) {
      const k = smooth(r, r - 5, Math.hypot(x - cx, y - cy)), f = (x - cx + r) / (2 * r);
      for (let c = 0; c < 3; c++) { const i = (y * W + x) * 3 + c; data[i] += (ends[c][0] + (ends[c][1] - ends[c][0]) * f - data[i]) * k; }
    }
  }
}

// Fine grain of the table, without its light: what is left when the blurred photo is taken away
const soft = await sharp(PHOTO).removeAlpha().blur(22).raw().toBuffer();
const grain = (x, y, c) => px(x, y, c) - soft[(y * W + x) * 3 + c];

const out = Buffer.alloc(W * T * 3);
data.copy(out, ABOVE * W * 3);
const put = (x, y, c, v) => { out[(y * W + x) * 3 + c] = clamp(Math.round(v), 0, 255); };

// Wall: the photo's first rows, ever more blurred. They slide to the right on the way up, in
// the direction of the palm leaves, so that their shadow runs on and dissolves
const EDGE = 5; // the photo's very first rows are darker
const top = meanRow(EDGE, EDGE + 3);
let far = blurRow(blurRow(top, 170), 170);
for (let k = 1 - EDGE; k <= ABOVE; k++) {
  const y = ABOVE - k, w = Math.max(0, Math.round(k * 0.42)), near = w ? blurRow(blurRow(top, w), w) : top, m = smooth(10, 190, k), g = smooth(0, 14, k), slide = Math.round(Math.max(0, k) * 1.7);
  for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) {
    const i = x * 3 + c, j = (EDGE + zigzag(k, 60)) * W + zigzag(x, CALM);
    put(x, y, c, near[Math.max(0, x - slide) * 3 + c] * (1 - m) + far[i] * m + (data[j * 3 + c] - soft[j * 3 + c]) * g);
  }
}
// Table: the light of the last rows carries on, and the grain of the empty side, larger as it comes nearer
const last = blurRow(meanRow(H - 5, H), 6);
far = blurRow(blurRow(last, 320), 320);
for (let k = 1; k <= BELOW; k++) {
  const y = ABOVE + H + k - 1, w = Math.round(6 + k * 1.1), near = blurRow(blurRow(last, w), w), m = smooth(0, 260, k), zoom = 1.12 + k / 700;
  for (let x = 0; x < W; x++) {
    const gx = zigzag(Math.round((x + 40) / zoom), CALM), gy = H - 1 - zigzag(Math.round(k / (zoom * 1.1)), H - TABLE - 14);
    for (let c = 0; c < 3; c++) { const i = x * 3 + c; put(x, y, c, (near[i] * (1 - m) + far[i] * m) * (1 - 0.05 * m) + grain(gx, gy, c) * 1.25); }
  }
}
const image = sharp(out, { raw: { width: W, height: T, channels: 3 } });
if (process.env.PNG) await image.clone().jpeg({ quality: 90 }).toFile(`${OUT}/room.jpg`);
const { size } = await image.webp({ quality: 84, effort: 6, smartSubsample: true }).toFile(`${OUT}/room.webp`);
console.log(`${OUT}/room.webp  ${W}×${T}  ${(size / 1024).toFixed(0)} kB  (photo from row ${ABOVE}, ${H} high)`);
