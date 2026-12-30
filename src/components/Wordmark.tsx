import { WORDMARK } from '@/lib/wordmark';

/** Outlines of the three words, once per page: every `Wordmark` refers to them. */
export function WordmarkShapes() {
  return (
    <svg id="wordmark-shapes" className="absolute w-0 h-0" aria-hidden="true">
      <defs>
        {WORDMARK.map((word, i) => (
          <g key={i} id={`wordmark-${i}`}>
            {word.glyphs.map(({ d }, j) => <path key={j} d={d} />)}
          </g>
        ))}
      </defs>
    </svg>
  );
}

/**
 * "Les Merveilles de Mimi", drawn rather than typed: honey (intro) and dough (hero) take
 * these very shapes, and a browser's translation can't rename the house. One em of the
 * element is one em of the lettering; the words wrap like text (`.wordmark` in globals.css).
 */
export default function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`wordmark ${className}`} dir="ltr" translate="no">
      <span className="sr-only">Les Merveilles de Mimi</span>
      {WORDMARK.map((word, i) => (
        <svg
          key={i}
          viewBox={`${word.left} ${word.top} ${word.width} ${word.height}`}
          style={{ width: `${word.width / 100}em`, height: `${word.height / 100}em` }}
          aria-hidden="true"
        >
          <use href={`#wordmark-${i}`} />
        </svg>
      ))}
    </span>
  );
}
