// The way the water takes between the sweets: one river for each column of cards. It runs down beside
// a card, crosses through the gap under it and goes on along the other side of the next one.
export interface Box { x: number; y: number; w: number; h: number }
export interface River {
  /** Position and direction every STEP px along the way: x, y, dx, dy. */
  way: Float32Array;
  length: number;
  /** How far along it is when it first reaches a height on the page. */
  at(y: number): number;
}
const STEP = 6;
type Spot = [number, number];

/** Cards that stand below each other belong to one column, however they are staggered. */
export function columns(cards: Box[]): Box[][] {
  const found: Box[][] = [];
  for (const card of [...cards].sort((a, b) => a.y - b.y)) {
    const home = found.find((column) => column.some((c) => Math.min(c.x + c.w, card.x + card.w) - Math.max(c.x, card.x) > Math.min(c.w, card.w) * 0.5));
    if (home) home.push(card);
    else found.push([card]);
  }
  return found.sort((a, b) => a[0].x - b[0].x);
}

/** Straight runs between the spots, with every corner rounded as far as its neighbours allow. */
function round(spots: Spot[], radius: number): Spot[] {
  const line: Spot[] = [spots[0]];
  const towards = (a: Spot, b: Spot, d: number): Spot => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = Math.min(0.5, d / l); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
  for (let i = 1; i < spots.length - 1; i++) {
    const a = towards(spots[i], spots[i - 1], radius), b = towards(spots[i], spots[i + 1], radius);
    for (let j = 0; j <= 10; j++) { const t = j / 10, u = 1 - t; line.push([u * u * a[0] + 2 * u * t * spots[i][0] + t * t * b[0], u * u * a[1] + 2 * u * t * spots[i][1] + t * t * b[1]]); }
  }
  line.push(spots[spots.length - 1]);
  return line;
}

/** A swing from one spot to another that leaves and arrives straight down. */
const bend = (a: Spot, b: Spot): Spot[] => Array.from({ length: 24 }, (_, i) => { const t = i / 23; return [a[0] + (b[0] - a[0]) * t * t * (3 - 2 * t), a[1] + (b[1] - a[1]) * t]; });

function measure(line: Spot[]): River {
  const far = [0];
  for (let i = 1; i < line.length; i++) far.push(far[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const length = far[far.length - 1], count = Math.max(2, Math.ceil(length / STEP) + 1), way = new Float32Array(count * 4);
  for (let i = 0, j = 1; i < count; i++) {
    const s = Math.min(length, i * STEP);
    while (j < far.length - 1 && far[j] < s) j++;
    const k = (s - far[j - 1]) / (far[j] - far[j - 1] || 1);
    way[i * 4] = line[j - 1][0] + (line[j][0] - line[j - 1][0]) * k;
    way[i * 4 + 1] = line[j - 1][1] + (line[j][1] - line[j - 1][1]) * k;
  }
  // Even out the bends, then read the directions off the smooth line
  for (let pass = 0; pass < 14; pass++) for (let i = 1; i < count - 1; i++) for (const c of [0, 1]) way[i * 4 + c] += (way[i * 4 - 4 + c] + way[i * 4 + 4 + c] - 2 * way[i * 4 + c]) * 0.32;
  for (let i = 0; i < count; i++) {
    const a = Math.max(0, i - 1) * 4, b = Math.min(count - 1, i + 1) * 4, dx = way[b] - way[a], dy = way[b + 1] - way[a + 1], l = Math.hypot(dx, dy) || 1;
    way[i * 4 + 2] = dx / l;
    way[i * 4 + 3] = dy / l;
  }
  return {
    way, length,
    at(y) {
      let a = 0, b = count - 1;
      while (a < b) { const m = (a + b) >> 1; if (way[m * 4 + 1] < y) a = m + 1; else b = m; }
      return a * STEP;
    },
  };
}

/**
 * `from` is the spring in the middle of the dome, `to` the top of the medallion; `half` is half the
 * width of a river and `width` the width of the page.
 */
export function rivers(cards: Box[], width: number, half: number, from: Spot, to: Spot): River[] {
  const all = columns(cards);
  if (!all.length) return [measure([from, to])];
  // One lonely column on a wide page gets water on both sides
  const beds = all.length === 1 && all[0][0].w < width * 0.4 ? [[all[0], 0], [all[0], 1]] as const : all.map((column) => [column, 0] as const);
  return beds.map(([column, other], k) => {
    const left = Math.max(0, ...all.slice(0, k).flat().map((c) => c.x + c.w)), right = Math.min(width, ...all.slice(k + 1).flat().map((c) => c.x));
    const single = all.length === 1;
    const spots: Spot[] = [];
    let side = other;
    for (const [j, c] of column.entries()) {
      const roomL = c.x - (single ? 0 : left), roomR = (single ? width : right) - c.x - c.w;
      // Take the wider side; where both are alike, change sides at every card
      if (single && Math.abs(roomL - roomR) > 8) side = roomR > roomL ? 1 : 0;
      else side = (j + other) % 2;
      const room = side ? roomR : roomL;
      const x = side ? c.x + c.w + Math.min(room / 2, half * 1.5) : c.x - Math.min(room / 2, half * 1.5);
      const above = column[j - 1], below = column[j + 1];
      const top = above ? (above.y + above.h + c.y) / 2 : c.y - half * 1.4, foot = below ? (c.y + c.h + below.y) / 2 : c.y + c.h + half * 1.4;
      const tilt = half * 0.3;
      spots.push([x, top + tilt], [x, foot - tilt]);
    }
    const head = spots[0], tail = spots[spots.length - 1];
    // Side by side at the spring and where they meet again
    const lane = beds.length > 1 ? (k / (beds.length - 1) - 0.5) * half * 1.6 : 0;
    return measure([...bend([from[0] + lane, from[1]], head), ...round(spots, half * 2.1), ...bend(tail, [to[0] + lane, to[1]])]);
  });
}
