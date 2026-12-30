'use client';

import { useEffect, useRef } from 'react';
import flora from '@/assets/dome/flora.webp';
import panels from '@/assets/dome/panels.webp';
import type { Message, Report } from '@/lib/dome/engine';
import type { Layout } from '@/lib/dome/scene';
import { startDrawing } from '@/lib/offscreen';
import { place } from '@/lib/place';

/** What the drawing needs to know about the page: `page` holds the opening, the sweets and the last words. */
function measure(page: HTMLElement, holder: HTMLElement): Layout {
  const opening = page.querySelector<HTMLElement>('[data-opening]'), words = page.querySelector<HTMLElement>('[data-end]');
  const end = words ? place(words) : { x: 0, y: page.offsetHeight, w: page.offsetWidth, h: 0 };
  return {
    width: holder.clientWidth,
    height: holder.clientHeight,
    dpr: Math.min(window.devicePixelRatio, 2),
    bar: document.querySelector('nav')?.offsetHeight ?? 0,
    hero: opening?.offsetHeight ?? holder.clientHeight,
    cards: [...page.querySelectorAll<HTMLElement>('[data-sweet]')].map(place),
    end: { x: end.x + end.w / 2, y: end.y + end.h / 2, room: Math.hypot(end.w, end.h) / 2 },
  };
}

/**
 * The dome behind the collection (src/lib/dome). It fills the window and stays there while the page
 * scrolls over it; the drawing follows the scrolling by itself. Until it is ready, and wherever
 * WebGL is missing, the page keeps the plain grounds of its own.
 */
export default function CollectionDome({ sweets, paused, onChange }: {
  sweets: string; // changes whenever other cards are shown
  paused: boolean;
  onChange: (live: boolean) => void;
}) {
  const holderRef = useRef<HTMLDivElement>(null);
  const postRef = useRef<((message: Message) => void) | null>(null);

  useEffect(() => {
    const holder = holderRef.current;
    const page = holder?.closest('main');
    if (!holder || !page) return;

    const abort = new AbortController();
    const { signal } = abort;
    const absolute = (src: string) => new URL(src, location.href).href;
    startDrawing<Message, Report>({
      holder, signal,
      report: (state) => onChange(state === 'ready'),
      worker: () => new Worker(new URL('../lib/dome/worker.ts', import.meta.url), { type: 'module' }),
      engine: async () => (await import('@/lib/dome/engine')).createEngine,
      start: (canvas) => ({
        type: 'start',
        canvas,
        pictures: { panels: absolute(panels.src), flora: absolute(flora.src) },
        layout: measure(page, holder),
        scroll: window.scrollY,
        still: matchMedia('(prefers-reduced-motion: reduce)').matches,
      }),
    }).then((drawing) => { postRef.current = drawing?.post ?? null; });

    const send = (message: Message) => postRef.current?.(message);
    const resize = new ResizeObserver(() => send({ type: 'layout', layout: measure(page, holder) }));
    resize.observe(page);
    resize.observe(holder);
    window.addEventListener('scroll', () => send({ type: 'scroll', y: Math.max(0, window.scrollY) }), { signal, passive: true });
    window.addEventListener('pointermove', (e) => send({ type: 'pointer', x: e.clientX, y: e.clientY }), { signal, passive: true });

    return () => {
      abort.abort();
      resize.disconnect();
      postRef.current = null;
      onChange(false);
    };
  }, [onChange]);

  // Other sweets, other ways for the water
  useEffect(() => {
    const holder = holderRef.current, page = holder?.closest('main');
    if (holder && page) postRef.current?.({ type: 'layout', layout: measure(page, holder) });
  }, [sweets]);

  useEffect(() => { postRef.current?.({ type: 'show', on: !paused }); }, [paused]);

  return <div ref={holderRef} className="dome-drawing" aria-hidden="true" dir="ltr" />;
}
