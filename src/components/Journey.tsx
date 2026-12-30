'use client';

import { useEffect, useRef } from 'react';
import atlas from '@/assets/journey/atlas.webp';
import bands from '@/assets/journey/bands.webp';
import ground from '@/assets/journey/ground.webp';
import halkar from '@/assets/journey/halkar.webp';
import lattice from '@/assets/ribbon/lattice.json';
import type { Message, Report } from '@/lib/journey/engine';
import { hearWay, now } from '@/lib/journey/garden';
import type { Field, Layout } from '@/lib/journey/path';
import { startDrawing } from '@/lib/offscreen';
import { place } from '@/lib/place';

/** Where everything lies that the wheel visits. `[data-stop]` marks its resting places. */
function measure(page: HTMLElement, holder: HTMLElement): Layout | null {
  const find = (selector: string) => { const el = page.querySelector<HTMLElement>(selector); return el && place(el); };
  const words = find('[data-stop="hero"]'), title = find('.hero-title'), garden = find('.garden'), eid = find('.eid'), hero = find('.hero'), end = find('.finale');
  const [numbers, voices, finale] = ['numbers', 'voices', 'finale'].map((name): Field | null => { const at = find(`[data-stop="${name}"]`); return at && { x: at.x + at.w / 2, y: at.y + at.h / 2, r: at.w / 2 }; });
  if (!words || !title || !garden || !eid || !hero || !end || !numbers || !voices || !finale) return null;
  const u = garden.h / lattice.height;
  return {
    width: holder.clientWidth,
    height: holder.clientHeight,
    dpr: Math.min(window.devicePixelRatio, 2),
    length: page.offsetHeight,
    bar: document.querySelector('nav')?.offsetHeight ?? 0,
    words: { x: words.x, y: words.y, width: words.w, height: words.h },
    title: { x: title.x, y: title.y, width: title.w, height: title.h },
    numbers, voices, finale,
    opening: hero.y + hero.h,
    ending: end.y,
    garden: { first: garden.y + lattice.top * u, last: garden.y + (lattice.top + 2 * lattice.row) * u, u },
    eid: { top: eid.y, bottom: eid.y + eid.h },
  };
}

/**
 * The illuminated wheel that travels through the home page with the visitor (src/lib/journey): it
 * stands open around the title, folds up and rolls to the numbers, unrolls into the crown of the
 * garden, rolls on past the Eid table to the voices, and opens again at the end. It lies between
 * the grounds of the sections and their words. Without it the page is complete as it is.
 */
export default function Journey({ revealed, delay }: {
  revealed: boolean;
  delay: number; // seconds between `revealed` and the first ball of dough
}) {
  const holderRef = useRef<HTMLDivElement>(null);
  const postRef = useRef<((message: Message) => void) | null>(null);
  const uncovered = useRef(0);

  useEffect(() => {
    const holder = holderRef.current;
    const page = holder?.closest('main');
    if (!holder || !page) return;
    const layout = measure(page, holder);
    if (!layout) return;

    const abort = new AbortController();
    const { signal } = abort;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const absolute = (src: string) => new URL(src, location.href).href;
    const send = (message: Message) => postRef.current?.(message);
    const begin = () => {
      const wait = uncovered.current - performance.now();
      const id = setTimeout(() => send({ type: 'play', baked: wait < -1500 }), Math.max(0, wait));
      signal.addEventListener('abort', () => clearTimeout(id));
    };
    startDrawing<Message, Report>({
      holder, signal,
      report: (state) => {
        if (typeof state === 'object') page.toggleAttribute('data-crowned', state.crowned);
        // The garden keeps its own crown when nothing travels
        else page.dataset.journey = state === 'failed' ? 'off' : still ? 'still' : 'on';
      },
      worker: () => new Worker(new URL('../lib/journey/worker.ts', import.meta.url), { type: 'module' }),
      engine: async () => (await import('@/lib/journey/engine')).createEngine,
      start: (canvas) => ({
        type: 'start',
        canvas,
        pictures: { atlas: absolute(atlas.src), bands: absolute(bands.src), ground: absolute(ground.src), halkar: absolute(halkar.src) },
        layout, still,
        scroll: window.scrollY,
      }),
    }).then((drawing) => {
      if (!drawing) return;
      postRef.current = drawing.post;
      if (uncovered.current) begin();
      hearWay((way) => drawing.post({ type: 'garden', way }));
    });
    holder.addEventListener('journey', begin, { signal });

    const resize = new ResizeObserver(() => { const next = measure(page, holder); if (next) send({ type: 'layout', layout: next }); });
    resize.observe(page);
    resize.observe(holder);
    window.addEventListener('scroll', () => send({ type: 'scroll', y: Math.max(0, window.scrollY), at: now() }), { signal, passive: true });
    window.addEventListener('pointermove', (e) => send({ type: 'pointer', x: e.clientX, y: e.clientY }), { signal, passive: true });
    window.addEventListener('pointerdown', (e) => send({ type: 'tap', x: e.clientX, y: e.clientY }), { signal, passive: true });

    return () => {
      abort.abort();
      resize.disconnect();
      hearWay(null);
      postRef.current = null;
      delete page.dataset.journey;
      page.removeAttribute('data-crowned');
    };
  }, []);

  // It opens when the intro uncovers the page
  useEffect(() => {
    if (!revealed) return;
    uncovered.current = performance.now() + delay * 1000;
    if (postRef.current) holderRef.current?.dispatchEvent(new Event('journey'));
  }, [revealed, delay]);

  return <div ref={holderRef} className="journey" aria-hidden="true" dir="ltr" />;
}
