// Text as outlines, shaped by HarfBuzz.   npm i --no-save harfbuzzjs
import { readFileSync } from 'node:fs';
import * as hb from 'harfbuzzjs';

/** Loads a font; `weight` picks a weight of a variable font. Returns a function that draws a line of text. */
export function writer(file, weight) {
  const b = readFileSync(file);
  const face = new hb.Face(new hb.Blob(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)));
  const font = new hb.Font(face);
  if (weight) font.setVariations([new hb.Variation('wght', weight)]);
  /** One path per glyph, `size` units to the em, on a baseline at y = 0 (y points down); `spacing` in em. */
  return (text, size = 1, spacing = 0) => {
    const k = size / face.upem, buffer = new hb.Buffer();
    buffer.addText(text);
    buffer.guessSegmentProperties();
    hb.shape(font, buffer);
    const at = buffer.getGlyphPositions(), glyphs = [];
    const digits = size > 1 ? 1 : 4;
    let x = 0;
    buffer.getGlyphInfos().forEach(({ codepoint }, i) => {
      const ox = x + at[i].xOffset, oy = at[i].yOffset;
      x += at[i].xAdvance + spacing * face.upem;
      const t = font.glyphToPath(codepoint).match(/[MLQCZ]|-?[\d.]+/g) ?? [];
      const box = [Infinity, Infinity, -Infinity, -Infinity];
      let d = '', j = 0;
      while (j < t.length) {
        if (/[A-Z]/.test(t[j])) { d += t[j++]; continue; }
        const px = (Number(t[j++]) + ox) * k, py = -(Number(t[j++]) + oy) * k;
        box[0] = Math.min(box[0], px); box[1] = Math.min(box[1], py); box[2] = Math.max(box[2], px); box[3] = Math.max(box[3], py);
        d += `${+px.toFixed(digits)} ${+py.toFixed(digits)} `;
      }
      if (d) glyphs.push({ d: d.replace(/ (?=[A-Z]|$)/g, ''), box: box.map((v) => +v.toFixed(2)) });
    });
    return { glyphs, width: x * k };
  };
}
