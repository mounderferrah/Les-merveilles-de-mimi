'use client';

import { useEffect, useRef, type RefObject } from 'react';
import atlas from '@/assets/journey/atlas.webp';
import type { Message, Report } from '@/lib/hero/engine';
import type { Layout } from '@/lib/hero/scene';
import { startDrawing } from '@/lib/offscreen';
import { WORDMARK } from '@/lib/wordmark';

/** What the drawing needs to know about the page. */
function measure(section: HTMLElement, content: HTMLElement): Layout {
  const page = section.getBoundingClientRect();
  const letters = [...content.querySelectorAll('.wordmark svg')].flatMap((svg, i) => {
    const at = svg.getBoundingClientRect(), { left, top, width, glyphs } = WORDMARK[i], s = at.width / width;
    return glyphs.map(({ box }) => ({ x: at.left - page.left + ((box[0] + box[2]) / 2 - left) * s, y: at.top - page.top + ((box[1] + box[3]) / 2 - top) * s, s }));
  });
  return {
    width: page.width,
    height: page.height,
    dpr: Math.min(window.devicePixelRatio, 2),
    letters,
  };
}

/**
 * The hero's title (src/lib/hero), baked from balls of dough. Until it is ready, and wherever WebGL is
 * missing, the page keeps the plain title that is already in the HTML.
 */
export default function HeroIllumination({ contentRef, revealed, delay, live, onChange }: {
  contentRef: RefObject<HTMLElement | null>;
  revealed: boolean;
  delay: number; // seconds between `revealed` and the first ball of dough
  live: boolean;
  onChange: (live: boolean) => void;
}) {
  const holderRef = useRef<HTMLDivElement>(null);
  const postRef = useRef<((message: Message) => void) | null>(null);

  useEffect(() => {
    const holder = holderRef.current;
    const section = holder?.closest('section');
    const content = contentRef.current;
    if (!holder || !section || !content) return;

    const abort = new AbortController();
    const { signal } = abort;
    startDrawing<Message, Report>({
      holder, signal,
      report: (state) => onChange(state === 'ready'),
      worker: () => new Worker(new URL('../lib/hero/worker.ts', import.meta.url), { type: 'module' }),
      engine: async () => (await import('@/lib/hero/engine')).createEngine,
      start: (canvas) => ({
        type: 'start',
        canvas,
        glyphs: WORDMARK.flatMap((word) => word.glyphs),
        pieces: new URL(atlas.src, location.href).href,
        layout: measure(section, content),
        still: matchMedia('(prefers-reduced-motion: reduce)').matches,
      }),
    }).then((drawing) => { postRef.current = drawing?.post ?? null; });

    const send = (message: Message) => postRef.current?.(message);
    const resize = new ResizeObserver(() => send({ type: 'layout', layout: measure(section, content) }));
    resize.observe(section);
    resize.observe(content);
    const watch = new IntersectionObserver(([entry]) => send({ type: 'show', on: entry.isIntersecting }));
    watch.observe(section);

    section.addEventListener('pointermove', (e) => {
      const page = section.getBoundingClientRect();
      send({ type: 'pointer', x: e.clientX - page.left, y: e.clientY - page.top });
    }, { signal, passive: true });

    return () => {
      abort.abort();
      resize.disconnect();
      watch.disconnect();
      postRef.current = null;
      onChange(false);
    };
  }, [contentRef, onChange]);

  // Bake the title when the intro uncovers it — unless the drawing comes so late that the
  // plain title is already showing
  const uncovered = useRef(0);
  useEffect(() => {
    if (revealed) uncovered.current = performance.now() + delay * 1000;
  }, [revealed, delay]);
  useEffect(() => {
    if (!live || !revealed) return;
    const wait = uncovered.current - performance.now();
    const id = setTimeout(() => postRef.current?.({ type: 'play', baked: wait < -1500 }), Math.max(0, wait));
    return () => clearTimeout(id);
  }, [live, revealed]);

  return <div ref={holderRef} className="hero-drawing absolute inset-0" aria-hidden="true" dir="ltr" />;
}
