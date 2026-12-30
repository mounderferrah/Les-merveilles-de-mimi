'use client';

import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { useRouter } from 'next/navigation';
import { motion, useInView } from 'framer-motion';
import Image from 'next/image';
import Link from 'next/link';
import crest from '@/assets/ribbon/crest.webp';
import garden from '@/assets/ribbon/garden.webp';
import rosette from '@/assets/ribbon/rosette.webp';
import lattice from '@/assets/ribbon/lattice.json';
import { PRODUCTS, EXTS, type Product } from '@/data/products';
import { useT, useLocale } from '@/i18n';
import { tellWay } from '@/lib/journey/garden';

// The 21 products, seven to a row
const COLUMNS = 7;
const ROWS = [PRODUCTS.slice(0, COLUMNS), PRODUCTS.slice(COLUMNS, COLUMNS * 2), PRODUCTS.slice(COLUMNS * 2)];
const COPIES = [0, 1]; // the whole garden twice, so that it can loop

/** A length of the drawing (scripts/illumination/ribbon.mjs) at the size it is shown; `--u` is in globals.css. */
const u = (units: number) => `calc(${units} * var(--u))`;
/** Every other row sits half a photo further along, so the rows lock into each other. */
const centreX = (row: number, column: number) => (column + (row % 2) / 2) * lattice.period;
const centreY = (row: number) => lattice.top + row * lattice.row;

// ── One photo, seen through an opening of the drawing ──────────────────────────

interface OpeningProps {
  product: Product;
  row: number;
  column: number;
  first: boolean; // the copy that screen readers and search engines get
  near: boolean;
  onOpen: () => void;
}

function Opening({ product, row, column, first, near, onOpen }: OpeningProps) {
  const [extIdx, setExtIdx] = useState(0);

  return (
    <div
      className="garden-opening group absolute cursor-pointer"
      style={{ left: u(centreX(row, column) - lattice.period / 2), top: u(centreY(row) - lattice.row) }}
      onClick={onOpen}
    >
      {extIdx < EXTS.length && (
        <Image
          src={`/${product.image}.${EXTS[extIdx]}`}
          alt={first ? product.name : ''}
          fill
          draggable={false}
          // Lazy, so they never compete with the intro; then all at once, so none appears late
          loading={near ? 'eager' : 'lazy'}
          sizes="calc(290px + 9vw)"
          className="object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.07]"
          onError={() => setExtIdx((i) => i + 1)}
        />
      )}
      <div className="garden-name absolute inset-0 text-center text-white">
        <h3 className="font-serif text-[15px] md:text-[17px] leading-tight mb-0.5">{product.name}</h3>
        <p className="font-serif italic text-[#FDD85D] text-[13px] md:text-[14px]">{product.price}</p>
      </div>
    </div>
  );
}

// ── Movement: one garden, one hand, one momentum ───────────────────────────────

const DRIFT = -30; // px per second it moves by itself
const GLIDE = -300; // …and as it first comes into view, before it settles down
const SETTLE = 0.9; // seconds it takes to come back to its own pace
const CLICK = 8; // px the pointer may move and still count as a click
const TURN = 0.42; // degrees a rosette turns per px, like a wheel that rolls along

/**
 * Only a hand on the garden moves it frame by frame. Once it is let go, its whole way is known —
 * it glides out, settles and drifts on — and the browser animates that away from the page's
 * main thread, so nothing that happens on the page can make it stutter.
 */
function useGarden(viewportRef: RefObject<HTMLDivElement | null>, trackRef: RefObject<HTMLDivElement | null>) {
  const dragged = useRef(false); // a drag must not open a photo

  useEffect(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track) return;

    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const wheels = [...track.querySelectorAll<HTMLElement>('.garden-rosette')].map((el) => ({ el, way: Number(el.dataset.way), left: 0 }));
    let loop = 0, seen = 0; // width of one copy, and of the window onto it
    let far = 0, v = still ? 0 : GLIDE; // how far it has moved in all, and how fast it goes
    let pace = 1, visible = false;
    let running: Animation[] = [], begun = 0, from = 0, speed = 0; // since it was let go
    let frame = 0, last = 0, pointer = -1, start = 0, hand = 0, at = 0;

    const rest = () => (still ? 0 : DRIFT * pace);
    /** t seconds after it was let go */
    const way = (t: number) => from + rest() * t + (speed - rest()) * SETTLE * (1 - Math.exp(-t / SETTLE));
    /** Always between one copy to the left and none */
    const wrap = (d: number) => d - loop * Math.ceil(d / loop);
    const shift = (x: number) => `translate3d(${x}px, 0, 0)`;
    const turn = (d: number, w: number) => `rotate(${d * w * TURN}deg)`;
    /** The travelling wheel lays its crown on the garden (src/lib/journey), and has to know where that is. */
    const tell = (at: number) => tellWay({ from, speed, rest: rest(), settle: SETTLE, begun: performance.timeOrigin + at });

    const place = () => {
      const x = wrap(far);
      track.style.transform = shift(x);
      for (const { el, way: w, left } of wheels) {
        if (left + x > -100 && left + x < seen + 100) el.style.transform = turn(far, w);
      }
    };
    /** Takes it in hand, wherever it is by now. */
    const hold = () => {
      if (!running.length) return;
      const t = (performance.now() - begun) / 1000;
      far = way(t);
      v = rest() + (speed - rest()) * Math.exp(-t / SETTLE);
      place();
      for (const animation of running) animation.cancel();
      running = [];
    };
    const letGo = () => {
      if (!visible || !loop || pointer >= 0) return;
      hold();
      from = far;
      speed = v;
      begun = performance.now();
      const time = SETTLE * 5, steps = 40, points = Array.from({ length: steps + 1 }, (_, i) => way((i / steps) * time));
      // The way it settles. Where one copy ends, it goes on at the start of the other.
      const course: Keyframe[] = [];
      points.forEach((d, i) => {
        const x = wrap(d), before = i ? wrap(points[i - 1]) : x;
        if (Math.abs(x - before) > loop / 2) {
          const left = x > before, k = left ? (before + loop) / (before + loop - x) : before / (before - loop - x), offset = (i - 1 + k) / steps;
          course.push({ transform: shift(left ? -loop : 0), offset }, { transform: shift(left ? 0 : -loop), offset });
        }
        course.push({ transform: shift(x), offset: i / steps });
      });
      const settle = { duration: time * 1000 };
      running = [track.animate(course, settle), ...wheels.map(({ el, way: w }) => el.animate(points.map((d) => ({ transform: turn(d, w) })), settle))];
      tell(begun);
      // The browser starts it with the next picture
      running[0].ready.then(({ startTime }) => { if (typeof startTime === 'number' && running.length) { begun = startTime; tell(begun); } }, () => {});
      if (still) return;
      // From there on it drifts, for ever
      const drift = (el: HTMLElement, a: string, b: string, distance: number, phase = 0) => el.animate([{ transform: a }, { transform: b }], { duration: (distance / -rest()) * 1000, iterations: Infinity, iterationStart: phase, delay: time * 1000 });
      const end = points[steps];
      running.push(drift(track, shift(0), shift(-loop), loop, -wrap(end) / loop), ...wheels.map(({ el, way: w }) => drift(el, turn(end, w), turn(end - 360 / TURN, w), 360 / TURN)));
    };
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (dt > 0) {
        // Remember how fast the hand is going, for when it lets go
        v += ((at - hand) / dt - v) * Math.min(1, dt * 14);
        far += at - hand;
        hand = at;
        place();
        tellWay({ from: far, speed: 0, rest: 0, settle: SETTLE, begun: 0 });
      }
      frame = requestAnimationFrame(step);
    };

    const watch = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) letGo();
      else hold();
    });
    const resize = new ResizeObserver(() => {
      hold();
      loop = track.offsetWidth / COPIES.length;
      seen = viewport.offsetWidth;
      for (const w of wheels) w.left = w.el.offsetLeft;
      place();
      letGo();
    });
    watch.observe(viewport);
    resize.observe(track);

    const down = (e: PointerEvent) => {
      if (e.button !== 0 || pointer >= 0) return;
      hold();
      pointer = e.pointerId;
      start = hand = at = e.clientX;
      dragged.current = false;
      last = performance.now();
      frame = requestAnimationFrame(step);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return;
      at = e.clientX;
      if (Math.abs(at - start) > CLICK) dragged.current = true;
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return;
      cancelAnimationFrame(frame);
      pointer = -1;
      letGo();
    };
    // It slows down under the mouse, so a photo can be looked at and clicked
    const slow = (to: number) => { hold(); pace = to; letGo(); };
    const over = (e: PointerEvent) => { if (e.pointerType === 'mouse') slow(0.3); };
    const out = (e: PointerEvent) => { if (e.pointerType === 'mouse') slow(1); };
    viewport.addEventListener('pointerdown', down);
    viewport.addEventListener('pointerenter', over);
    viewport.addEventListener('pointerleave', out);
    // On the window, so that a drag goes on when the pointer leaves the garden
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);

    return () => {
      cancelAnimationFrame(frame);
      hold();
      watch.disconnect();
      resize.disconnect();
      viewport.removeEventListener('pointerdown', down);
      viewport.removeEventListener('pointerenter', over);
      viewport.removeEventListener('pointerleave', out);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [viewportRef, trackRef]);

  return dragged;
}

// ── Section ────────────────────────────────────────────────────────────────────

export default function RibbonGallery() {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const collectionHref = `/${locale}/collection`;

  const ref = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-10%' });
  const near = useInView(ref, { once: true, margin: '1200px 0px' });
  const dragged = useGarden(viewportRef, trackRef);
  // Show it once the drawing is there, never the bare photos
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    if (!near) return;
    Promise.all([garden, crest].map(({ src }) => {
      const picture = new window.Image();
      picture.src = src;
      return picture.decode().catch(() => {});
    })).then(() => setDrawn(true));
  }, [near]);
  const open = () => { if (!dragged.current) router.push(collectionHref); };

  return (
    <section ref={ref} className="garden-section">
      <div className="relative z-[2] px-6 max-w-6xl mx-auto">
        <motion.div
          className="flex items-center gap-4 mb-8"
          initial={{ opacity: 0, y: 20 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8 }}
        >
          <div className="w-8 h-px bg-[#FDC921]" />
          <span className="font-sans text-[10px] tracking-[0.5em] text-[#2E2118]/40 uppercase">
            {t('ribbon.label')}
          </span>
        </motion.div>

        <div className="flex items-end justify-between flex-wrap gap-6">
          <motion.h2
            className="font-serif font-light"
            style={{ fontSize: 'clamp(2.5rem, 7vw, 7rem)' }}
            initial={{ opacity: 0, y: 40 }}
            animate={inView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 1, delay: 0.1 }}
          >
            {t('ribbon.title.before')}{' '}
            <span className="italic text-[#FDC921]">{t('ribbon.title.italic')}</span>
          </motion.h2>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={inView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.8, delay: 0.3 }}
          >
            <Link
              href={collectionHref}
              className="group inline-flex items-center gap-3 border border-[#2E2118]/20 bg-[#FFFDF7] px-8 py-3.5 font-sans text-[10px] tracking-[0.35em] text-[#2E2118] uppercase hover:border-[#FDC921] hover:bg-[#FDC921] transition-all duration-500"
            >
              {t('ribbon.cta')}
              <span className="group-hover:translate-x-1 transition-transform duration-300">→</span>
            </Link>
          </motion.div>
        </div>
      </div>

      {/* An illuminated garden with the 21 photos in its openings. The three rows, the
          drawing and its rosettes are one track: they can only move together. */}
      <div
        ref={viewportRef}
        dir="ltr"
        className="garden relative z-[2] overflow-hidden select-none cursor-grab active:cursor-grabbing touch-pan-y"
        style={{
          '--opening': lattice.opening,
          '--period': lattice.period,
          '--row': lattice.row,
          '--rosette': lattice.rosette,
          '--crest': lattice.crest,
          '--crown': near ? `url(${crest.src})` : 'none',
          '--drawing': near ? `url(${garden.src})` : 'none',
          '--medallion': near ? `url(${rosette.src})` : 'none',
          height: u(lattice.height),
        } as CSSProperties}
      >
        <div
          ref={trackRef}
          className={`absolute inset-y-0 left-0 will-change-transform transition-opacity duration-1000 ${inView && drawn ? 'opacity-100' : 'opacity-0'}`}
          style={{ width: u(lattice.period * COLUMNS * COPIES.length) }}
        >
          {COPIES.map((copy) => (
            <div key={copy} className="contents" aria-hidden={copy > 0}>
              {ROWS.map((products, row) => products.map((product, i) => (
                <Opening key={product.key} product={product} row={row} column={copy * COLUMNS + i} first={copy === 0} near={near} onOpen={open} />
              )))}
            </div>
          ))}
          <div className="garden-drawing absolute inset-0 pointer-events-none" aria-hidden="true">
            {/* Its crown: while the wheel travels, it stays hidden until the wheel has unrolled into it */}
            <div className="garden-crest absolute inset-x-0 top-0" />
            {ROWS.map((_, row) => Array.from({ length: COLUMNS * COPIES.length }, (_, i) => (
              // Neighbouring rows turn opposite ways, like wheels that touch
              <span
                key={`${row}-${i}`}
                data-way={row % 2 ? 1 : -1}
                className="garden-rosette absolute"
                style={{ left: u(centreX(row, i) + lattice.period / 2 - lattice.rosette), top: u(centreY(row) - lattice.rosette) }}
              />
            )))}
          </div>
        </div>
      </div>
    </section>
  );
}
