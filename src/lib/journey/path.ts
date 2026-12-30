// The itinerary of the wheel: where it is, how large and how far open, for every scroll position.
import { clamp, smooth } from '../gl';
import { BASE, LINE, OUTER, PETALS, RIM } from './measures';

/** A round field of the page that the wheel settles around: centre and radius, in CSS pixels on the page. */
export interface Field { x: number; y: number; r: number }
/** What the page looks like, in CSS pixels from its top left corner. */
export interface Layout {
  width: number; height: number; dpr: number;
  /** Height of the page, and of the menu that covers the top of the window. */
  length: number; bar: number;
  /** The hero's words and its title. */
  words: { x: number; y: number; width: number; height: number };
  title: { x: number; y: number; width: number; height: number };
  numbers: Field; voices: Field; finale: Field;
  /** Where the hero ends and the last section begins. */
  opening: number; ending: number;
  /** The garden: centre lines of its first and last row, and the size of one unit of its drawing. */
  garden: { first: number; last: number; u: number };
  eid: { top: number; bottom: number };
}
export interface Pose {
  /** Centre on the page. */
  x: number; y: number;
  /** CSS pixels per unit of the drawing. */
  k: number;
  /** 0: folded to a small flower. 1: every ring spread out, the screen full. */
  open: number;
  /** The parchment in the middle. */
  core: number;
  /** 0: a wheel. 1: unrolled into the crown of the garden. */
  flat: number;
}
type Station = Omit<Pose, 'y'> & { y: (scroll: number) => number };
type Ease = (u: number) => number;
interface Leg { from: number; to: number; a: Station; b: Station; ease: Record<keyof Pose, Ease> }

const EVEN: Ease = (u) => smooth(0, 1, u);
const EARLY: Ease = (u) => 1 - (1 - u) ** 2.4;
const FOLD: Ease = (u) => 1 - (1 - u) ** 3;
const AHEAD: Ease = (u) => 1 - (1 - u) ** 3.6;
const span = (a: number, b: number): Ease => (u) => smooth(a, b, u);
const ease = (own: Partial<Record<keyof Pose, Ease>> = {}): Record<keyof Pose, Ease> => ({ x: EVEN, y: EVEN, k: EVEN, open: EVEN, core: EVEN, flat: EVEN, ...own });

/** The hero's wheel: around the words; on a phone, as large as fits under the menu. */
export function heroWheel({ width, height, bar, words }: Layout): Field {
  if (width < 768) {
    const outer = (height - bar - 6) / 2;
    return { x: width / 2, y: bar + 6 + outer, r: (outer * RIM) / OUTER };
  }
  return { x: width / 2, y: words.y + words.height / 2, r: Math.max(width * 0.3, Math.hypot(words.width * 0.42, words.height / 2) + 26) };
}

export interface Course {
  at(eased: number, scroll: number): Pose;
  /** How far the crown has come: 0 a wheel, 1 in its place on the garden. */
  crown(eased: number): number;
  /** Between the garden's crown and its lower edge there is no wheel to be seen. */
  away(eased: number): boolean;
  /** The wheel at rest at each of its places, for visitors who prefer no motion. */
  places: Pose[];
}

export function plan(l: Layout): Course {
  const { width: W, height: H, bar, garden } = l, middle = bar + (H - bar) / 2, last = Math.max(1, l.length - H);
  const around = (f: Field, own: Partial<Omit<Station, 'y'>> = {}): Station => ({ x: f.x, y: () => f.y, k: f.r / RIM, open: 0, core: 0, flat: 0, ...own });
  const hero = around(heroWheel(l), { open: 1, core: 1 }), numbers = around(l.numbers), voices = around(l.voices), finale = around(l.finale, { open: 1 });

  // Beside a full page the wheel rolls along the edge of the window, half hidden
  const beside = (side: -1 | 1, radius: number, out: number): Station => ({ x: side < 0 ? -radius * out : W + radius * out, y: (scroll) => scroll + middle, k: radius / PETALS, open: 0, core: 0, flat: 0 });
  const narrow = Math.abs(l.numbers.x - W / 2) < W * 0.12;
  const small = beside(1, 48, 0.6), aside = beside(-1, 48, 0.6), left = beside(-1, clamp(W * 0.125, 54, 190), 0.12);

  // Behind the arches of the garden it lies down into a straight ribbon, and sinks behind the photos
  const k = clamp(l.numbers.r * 0.72, 90, 260) / RIM, petals = k * PETALS;
  const line = (at: number) => () => garden.first + at * garden.u + LINE * k;
  const dawn: Station = { x: narrow ? W * 0.62 : l.numbers.x > W / 2 ? W - petals * 0.86 : petals * 0.86, y: line(-205), k, open: 0, core: 0, flat: 0 };
  const crown: Station = { x: W / 2, y: line(BASE.line), k, open: 0, core: 0, flat: 1 };
  const under: Station = { ...left, y: () => garden.last - 20 };

  // [scroll position, station, how it gets there from the one before]
  const stops: [number, Station, Partial<Record<keyof Pose, Ease>>?][] = [[0, hero]];
  const arrive = (f: Field) => f.y - H * (f === l.voices ? 1 : 0.9), leave = (f: Field) => f.y - bar - f.r * 0.3;
  // The first row of photos stands about here in the window when the crown comes to rest: its heading is still above it
  const settled = clamp(430, H * 0.5, H * 0.66), landed = garden.first - settled, setOut = landed - H * (narrow ? 0.26 : 0.38);

  if (narrow) stops.push([H * 0.5, small, { open: FOLD, x: EARLY, k: EARLY }], [arrive(l.numbers) - H * 0.2, small]);
  stops.push([arrive(l.numbers), numbers, narrow ? { x: span(0.35, 1), y: EARLY, k: span(0.3, 1) } : { x: span(0.04, 0.8), y: span(0.34, 1), k: EARLY, open: FOLD, core: span(0.2, 0.72) }]);
  stops.push([Math.min(leave(l.numbers), setOut - H * (narrow ? 0.26 : 0.42)), numbers]);
  if (narrow) stops.push([setOut - H * 0.08, small, { x: EARLY, k: EARLY }]);
  stops.push([setOut, dawn, narrow ? { x: span(0.4, 1), y: EARLY, k: span(0.4, 1) } : { x: EARLY, k: EARLY }]);
  stops.push([landed, crown, { x: span(0, 0.85), y: span(0.55, 1), flat: span(0, 0.94) }]);
  const landing = stops.length - 2;
  stops.push([garden.last - H * 0.86, under]);
  stops.push([l.eid.top - middle + 40, left]);
  stops.push([Math.min(l.eid.bottom - H * 0.98, arrive(l.voices) - H * 0.55), left]);
  if (narrow) stops.push([l.eid.bottom - middle, aside], [arrive(l.voices) - H * 0.3, aside]);
  stops.push([arrive(l.voices), voices, { x: span(0.3, 1), y: EARLY, k: span(0.2, 1) }], [Math.min(leave(l.voices), last - H * 0.55), voices]);
  stops.push([last - 4, finale, { x: AHEAD, y: AHEAD, k: AHEAD, open: span(0.4, 1) }]);
  // Always in order, however short or tall the window is
  for (let i = 1; i < stops.length; i++) stops[i][0] = Math.max(stops[i][0], stops[i - 1][0] + 30);
  const beyond = stops[stops.length - 1][0] / (last - 4);
  if (beyond > 1) for (const stop of stops) stop[0] /= beyond;

  const legs: Leg[] = stops.slice(1).map(([to, b, own], i) => ({ from: stops[i][0], to, a: stops[i][1], b, ease: ease(own) }));
  const part = (leg: Leg, s: number) => clamp((s - leg.from) / (leg.to - leg.from));
  const down = legs[landing], hidden = legs[landing + 1];

  const pose = (s: Station, scroll: number): Pose => ({ ...s, y: s.y(scroll) });
  return {
    at(eased, scroll) {
      const leg = legs.find((one) => eased < one.to) ?? legs[legs.length - 1], u = part(leg, eased);
      const a = pose(leg.a, scroll), b = pose(leg.b, scroll);
      if (leg === hidden) return u < 0.5 ? a : b;
      const mix = (key: keyof Pose) => a[key] + (b[key] - a[key]) * leg.ease[key](u);
      return { x: mix('x'), y: mix('y'), k: mix('k'), open: mix('open'), core: mix('core'), flat: mix('flat') };
    },
    crown: (eased) => part(down, eased),
    away: (eased) => eased >= hidden.from && eased < hidden.from + (hidden.to - hidden.from) * 0.5,
    places: [hero, numbers, voices, finale].map((s) => pose(s, 0)),
  };
}
