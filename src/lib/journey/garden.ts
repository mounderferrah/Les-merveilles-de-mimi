// How the garden of RibbonGallery.tsx moves sideways. The travelling wheel lays its crown on the
// garden while it glides by, from another thread: so the garden tells its way as a formula.
export interface GardenWay {
  /** Offset in px when it was let go, its speed then, and the speed it settles down to (px per second). */
  from: number; speed: number; rest: number;
  /** Seconds the settling takes. */
  settle: number;
  /** When it was let go, in milliseconds since 1970: a clock that page and worker share. */
  begun: number;
}
export const now = () => performance.timeOrigin + performance.now();
export const offset = ({ from, speed, rest, settle, begun }: GardenWay, at: number) => {
  const t = Math.max(0, (at - begun) / 1000);
  return from + rest * t + (speed - rest) * settle * (1 - Math.exp(-t / settle));
};

let latest: GardenWay | null = null;
let ear: ((way: GardenWay) => void) | null = null;
export const tellWay = (way: GardenWay) => { latest = way; ear?.(way); };
/** One listener at a time; null stops listening. */
export const hearWay = (listener: ((way: GardenWay) => void) | null) => { ear = listener; if (listener && latest) listener(latest); };
