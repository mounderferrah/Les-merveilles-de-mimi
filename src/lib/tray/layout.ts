// Where the room and its table lie in the section. Lengths on the table: see scene.ts.

/** Where things are, in CSS pixels of the section. */
export interface Layout {
  width: number; height: number; dpr: number;
  /** The room photo: its top left corner, and its scale. */
  photo: { x: number; y: number; s: number };
  /** The middle of the tray, and how many pixels a unit measures there. */
  tray: { x: number; y: number; s: number };
  /** Glasses and nuts on the table: [x, z]. */
  glasses: [number, number][];
  nuts: [number, number];
}

// The photo (scripts/illumination/room.mjs)
export const ROOM = { width: 1625, height: 1848, flame: [1303.5, 1144], table: 1275 };

/** Where the table is set, for a section of this size and a photo placed there. */
export function setTable(width: number, height: number, dpr: number, photo: Layout['photo']): Layout {
  const table = photo.y + ROOM.table * photo.s;
  return width < 640
    ? { width, height, dpr, photo, tray: { x: width * 0.5, y: table + width * 0.23, s: width * 0.0616 }, glasses: [[-5.6, -8.2], [-2.6, -9.4]], nuts: [60, 0] }
    : { width, height, dpr, photo, tray: { x: width * 0.36, y: table + width * 0.083, s: width * 0.0294 }, glasses: [[10.7, 1.9], [13, 4.2]], nuts: [-11.1, 2.6] };
}
