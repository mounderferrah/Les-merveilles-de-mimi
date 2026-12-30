// One length of the garland that everything flowing is made of: half a wave of the main stem, and a
// tendril that curls into its hollow and ends in a flower. Laid out on circles it fills the star of
// the dome, end to end along a path it is a river, and at the foot of the page it makes the medallion.
// Lengths are in design units, as in scripts/illumination/dome.mjs.

/** Length of one piece along the garland. */
export const LENGTH = 58;
/** Half the width of the garland, with its ground. */
export const HALF = 33;

export interface Point { x: number; n: number; order: number } // along, across, and its turn to set off
export interface Chain { from: number; count: number; width: number; kind: 'vine' | 'water' }
/** Something that grows on a chain: at point `at`, turned by `turn`, reaching `side` ways from the stem. */
export interface Growth { frame: string; at: number; turn: number; size: number; side: number; big: boolean }

const points: Point[] = [];
const chains: Chain[] = [];
const growths: Growth[] = [];
const chain = (kind: Chain['kind'], width: number, count: number, at: (f: number) => [number, number], order = (f: number) => f) => {
  const from = points.length;
  for (let i = 0; i < count; i++) {
    const f = i / (count - 1), [x, n] = at(f);
    points.push({ x, n, order: order(f) });
  }
  chains.push({ from, count, width, kind });
  return from;
};

const WAVE = 26;
const hump = (f: number) => WAVE * Math.sin(Math.PI * f);
const stem = chain('vine', 1.9, 12, (f) => [f * LENGTH, hump(f)], (f) => f * 0.5);
// The tendril leaves the stem and winds inwards around the hollow of the wave
const HOLLOW: [number, number] = [LENGTH * 0.52, -6];
const START: [number, number] = [LENGTH * 0.07, hump(0.07)];
const reach = Math.hypot(START[0] - HOLLOW[0], START[1] - HOLLOW[1]);
const first = Math.atan2(START[1] - HOLLOW[1], START[0] - HOLLOW[0]);
const TENDRIL = 20;
const tendril = chain('vine', 1.6, TENDRIL, (f) => {
  const a = first - f * Math.PI * 2.15, r = reach + (9 - reach) * f ** 0.9;
  return [HOLLOW[0] + Math.cos(a) * r, HOLLOW[1] + Math.sin(a) * r * (1 - 0.12 * f)];
}, (f) => 0.15 + f * 0.85);
// Fine lines along both banks, the way old painters drew running water
const banks: number[] = [];
for (const side of [1, -1]) {
  chain('water', 0.9, 8, (f) => [f * LENGTH, side * (28.5 + 1.6 * Math.sin(Math.PI * 2 * f))], (f) => 0.2 + f * 0.6);
  banks.push(chain('water', 0.6, 8, (f) => [f * LENGTH, side * (24.5 - 1.8 * Math.sin(Math.PI * 2 * f))], (f) => 0.3 + f * 0.6));
}
/** Spots on either bank beside a crossing, for the smallest flowers. */
export const BANKS: readonly number[] = banks;
/** Where the blue ground wells up around the garland. */
export const GROUND = { from: points.length, count: 4 };
for (let i = 0; i < GROUND.count; i++) {
  const f = (i + 0.5) / GROUND.count;
  points.push({ x: f * LENGTH, n: 3 * Math.sin(Math.PI * f), order: 0.1 + f * 0.5 });
}
/** The flower at the end of the tendril. */
export const HEART = points.length;
points.push({ x: HOLLOW[0], n: HOLLOW[1], order: 0.95 });

const grow = (frame: string, at: number, turn: number, size: number, side = 1, big = false) => growths.push({ frame, at, turn, size, side, big });
for (const [i, side, size] of [[2, 1, 0.7], [4, -1, 0.56], [5, 1, 0.8], [7, -1, 0.56], [8, 1, 0.76], [10, 1, 0.64]]) grow(i % 3 ? 'leaf' : 'sage', stem + i, side * 0.85, size, side);
for (const [i, side, size] of [[4, 1, 0.6], [7, 1, 0.78], [9, -1, 0.56], [11, 1, 0.8], [13, 1, 0.68], [15, 1, 0.74], [17, 1, 0.6]]) grow(i % 4 === 3 ? 'frond' : i % 4 === 1 ? 'sage' : 'leaf', tendril + i, side * 0.95, size, side);

export const POINTS: readonly Point[] = points;
export const CHAINS: readonly Chain[] = chains;
export const GROWTHS: readonly Growth[] = growths;
/** Index of the first point of the stem, where a small flower sits on every crossing. */
export const JOINT = stem;
