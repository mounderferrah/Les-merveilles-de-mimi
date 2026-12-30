// The proportions of the wheel, in units of its drawing.
import lattice from '@/assets/ribbon/lattice.json';

/** Radius of the quiet centre. Everything else is measured from it. */
export const RIM = 360;
/** The two garlands, and the inscription between them. */
export const THIN = 24;
export const TALL = 64;
/** Where the bands end and the cartouches begin. */
export const OUTER = RIM + THIN * 2 + TALL;
/** The line the wheel is unrolled along: the middle of the inscription. */
export const LINE = RIM + THIN + TALL / 2;
/** How far the petals of the folded wheel reach. */
export const PETALS = 588;
/** Cartouches in a ring. */
export const COUNT = 32;
/**
 * The garden's crown, in units of the garden's drawing: how high above the middle of the first row
 * its pieces stand, and their size. `line` is how far below that middle the wheel's own line goes
 * to rest, out of sight behind the photos.
 */
export const BASE = { line: 150, pal: lattice.pal, pin: lattice.pin };
