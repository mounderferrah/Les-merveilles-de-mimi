'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import engraving from '@/assets/tray/engraving.webp';
import room from '@/assets/tray/room.webp';
import { PRODUCTS } from '@/data/products';
import { useLocale } from '@/i18n';
import { startDrawing } from '@/lib/offscreen';
import type { Message, Report } from '@/lib/tray/engine';
import { type Layout, setTable } from '@/lib/tray/layout';

const CLICK = 8; // a press that moves less than this, in pixels, is a click

/**
 * The room of the lantern section. The photo is always there; when the section comes near,
 * the drawing (src/lib/tray) takes its place: the candle burns, and a bronze tray of the
 * atelier's gâteaux turns on the table. It can be turned by hand, and each gâteau tells its name.
 */
export default function EidTable() {
  const holderRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);
  const [product, setProduct] = useState<string | null>(null);
  const router = useRouter();
  const collection = `/${useLocale()}/collection`;
  const shown = PRODUCTS.find((p) => p.key === product);
  const openRef = useRef(() => {});
  useEffect(() => {
    openRef.current = () => router.push(collection);
  }, [router, collection]);

  useEffect(() => {
    const holder = holderRef.current, section = holder?.closest('section'), photo = holder?.querySelector('img'), handle = holder?.querySelector<HTMLElement>('.eid-handle');
    if (!holder || !section || !photo || !handle) return;
    const abort = new AbortController(), { signal } = abort;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let send = (message: Message) => { void message; };
    let over: string | null = null;

    const report = (r: Report) => {
      if (typeof r === 'string') { setLive(r === 'ready'); return; }
      over = r.over?.product ?? null;
      handle.style.cursor = over ? 'pointer' : '';
      setProduct(over);
      if (r.over && labelRef.current) {
        const half = labelRef.current.offsetWidth / 2 + 8, x = Math.min(section.clientWidth - half, Math.max(half, r.over.x));
        labelRef.current.style.transform = `translate(${x}px, ${r.over.y}px) translate(-50%, -100%)`;
      }
    };

    const begin = async () => {
      const measure = (): Layout => {
        const page = section.getBoundingClientRect(), at = photo.getBoundingClientRect();
        const table = setTable(page.width, page.height, Math.min(window.devicePixelRatio, 2), { x: at.left - page.left, y: at.top - page.top, s: at.width / room.width });
        // The part of the page where the tray can be taken hold of
        const { x, y, s } = table.tray;
        Object.assign(handle.style, { left: `${x - s * 8.6}px`, top: `${y - s * 5}px`, width: `${s * 17.2}px`, height: `${s * 8.2}px` });
        return table;
      };
      const absolute = (src: string) => new URL(src, location.href).href;
      const drawing = await startDrawing<Message, Report>({
        holder, signal, report,
        worker: () => new Worker(new URL('../lib/tray/worker.ts', import.meta.url), { type: 'module' }),
        engine: async () => (await import('@/lib/tray/engine')).createEngine,
        start: (canvas) => ({ type: 'start', canvas, pictures: { room: absolute(room.src), engraving: absolute(engraving.src) }, layout: measure(), still }),
      });
      if (!drawing) return;
      send = drawing.post;

      const resize = new ResizeObserver(() => send({ type: 'layout', layout: measure() }));
      resize.observe(section);
      const visible = new IntersectionObserver(([entry]) => send({ type: 'show', on: entry.isIntersecting }), { rootMargin: '10%' });
      visible.observe(section);
      const arrived = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        arrived.disconnect();
        send({ type: 'serve' });
      }, { threshold: 0.55 });
      arrived.observe(handle);
      signal.addEventListener('abort', () => { resize.disconnect(); visible.disconnect(); arrived.disconnect(); });
    };
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      begin();
    }, { rootMargin: '200% 0px' });
    near.observe(section);

    // ── The hand on the tray
    let from = 0, x = 0, moved = false, down = false;
    const point = (e: PointerEvent) => { const page = section.getBoundingClientRect(); send({ type: 'point', at: { x: e.clientX - page.left, y: e.clientY - page.top } }); };
    const release = () => { if (down) send({ type: 'release' }); down = false; };
    handle.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      down = true;
      moved = false;
      from = x = e.clientX;
      if (e.pointerType !== 'mouse') point(e);
    }, { signal });
    handle.addEventListener('pointermove', (e) => {
      if (down && !moved && Math.abs(e.clientX - from) > CLICK) {
        moved = true;
        x = e.clientX;
        handle.setPointerCapture(e.pointerId);
      }
      if (moved && down) { send({ type: 'turn', by: e.clientX - x }); x = e.clientX; }
      point(e);
    }, { signal });
    // A mouse click opens the collection; a finger first asks for the name, and the label is the link
    handle.addEventListener('click', (e) => { if (!moved && over && (e as PointerEvent).pointerType === 'mouse') openRef.current(); }, { signal });
    handle.addEventListener('pointerup', release, { signal });
    handle.addEventListener('pointercancel', release, { signal });
    handle.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { release(); send({ type: 'point', at: null }); } }, { signal });
    document.addEventListener('pointerdown', (e) => { if (e.target !== handle && !labelRef.current?.contains(e.target as Node)) send({ type: 'point', at: null }); }, { signal });

    return () => {
      near.disconnect();
      abort.abort();
      setLive(false);
    };
  }, []);

  return (
    <div ref={holderRef} className="eid-room" data-live={live || undefined} dir="ltr">
      <Image src={room} alt="" unoptimized className="eid-photo" />
      <div className="eid-handle" aria-hidden="true" />
      <div ref={labelRef} className="eid-label" data-on={shown ? true : undefined}>
        {shown && (
          // A new element for each piece: a browser's translation takes the text out of React's
          // hands, and the label would keep the name and price of the piece before
          <Link key={product} href={collection}>
            <span className="font-serif italic">{shown.name}</span>
            <span className="font-sans">{shown.price}</span>
          </Link>
        )}
      </div>
    </div>
  );
}
