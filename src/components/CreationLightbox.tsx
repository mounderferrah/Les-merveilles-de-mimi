'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import ProductPhoto from '@/components/ProductPhoto';
import { WhatsAppIcon } from '@/components/SweetCard';
import { INSTAGRAM, orderLink } from '@/data/contact';
import type { Product } from '@/data/products';
import { useT } from '@/i18n';
import { createZoom, type Zoom } from '@/lib/zoom';

const STEP = 1.5; // one press of + or −
const PAN = 90; // px per press of an arrow key
const Icon = ({ d }: { d: string }) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;

/**
 * A window onto one sweet: its photo, to be looked at as closely as one likes (lib/zoom.ts), its
 * words and the way to order it. `from` is where the photo was on the page; it grows out of there.
 */
export function CreationLightbox({ products, index, from, onTurn, onClose }: {
  products: Product[];
  index: number;
  from: DOMRect | null;
  onTurn: (index: number) => void;
  onClose: () => void;
}) {
  const t = useT();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const product = products[index];
  // The untouched file is only fetched once somebody looks closely
  const [zoomed, setZoomed] = useState(false);
  const [close, setClose] = useState<string | null>(null);
  if (zoomed && close !== product.key) setClose(product.key);

  const turn = useCallback((way: 1 | -1) => {
    if (products.length > 1) onTurn((index + way + products.length) % products.length);
  }, [index, products.length, onTurn]);

  // Each photo starts at its own size
  const zoomRef = useRef<Zoom | null>(null);
  useEffect(() => {
    if (!stageRef.current || !sheetRef.current || !labelRef.current) return;
    const zoom = createZoom({ stage: stageRef.current, sheet: sheetRef.current, label: labelRef.current, onZoomed: setZoomed, onSwipe: turn });
    zoomRef.current = zoom;
    return () => { zoom.stop(); setZoomed(false); };
  }, [turn]);
  const nearer = () => zoomRef.current?.by(STEP), farther = () => zoomRef.current?.by(1 / STEP), reset = () => zoomRef.current?.reset();
  const pan = (x: number, y: number) => zoomRef.current?.pan(x, y);

  useEffect(() => {
    const dialog = dialogRef.current, frame = frameRef.current;
    if (!dialog || !frame) return;
    if (!dialog.open) dialog.showModal();
    const at = frame.getBoundingClientRect();
    if (from && at.width && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const x = from.x + from.width / 2 - at.x - at.width / 2, y = from.y + from.height / 2 - at.y - at.height / 2;
      frame.animate([{ transform: `translate(${x}px, ${y}px) scale(${from.width / at.width})` }, { transform: 'none' }], { duration: 560, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    }
    // Nothing behind the window may scroll. Its own text may, so it is left alone
    const still = (e: Event) => { if (!(e.target as Element).closest('.window-words')) e.preventDefault(); };
    dialog.addEventListener('wheel', still, { passive: false });
    return () => dialog.removeEventListener('wheel', still);
  }, [from]);

  const leave = useCallback(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const done = () => { dialog.close(); onClose(); }; // closing it gives the focus back to the card
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) done();
    else dialog.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-out', fill: 'forwards' }).finished.then(done, done);
  }, [onClose]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const rtl = document.documentElement.dir === 'rtl' ? -1 : 1;
    const act: Record<string, () => unknown> = {
      ArrowRight: () => (zoomed ? pan(-PAN, 0) : turn(rtl > 0 ? 1 : -1)),
      ArrowLeft: () => (zoomed ? pan(PAN, 0) : turn(rtl > 0 ? -1 : 1)),
      ArrowUp: () => pan(0, PAN), ArrowDown: () => pan(0, -PAN),
      '+': nearer, '=': nearer, '-': farther, '0': reset,
      PageUp: nearer, PageDown: farther, Home: reset, End: reset,
    };
    if (e.ctrlKey || e.metaKey || !act[e.key]) return;
    e.preventDefault();
    act[e.key]();
  };

  return (
    <dialog
      ref={dialogRef}
      className="window"
      data-lenis-prevent
      aria-label={product.name}
      onCancel={(e) => { e.preventDefault(); leave(); }}
      onKeyDown={onKeyDown}
    >
      <div ref={stageRef} className={`window-stage ${zoomed ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'}`} dir="ltr">
        <div ref={frameRef} className="window-frame">
          <div ref={sheetRef} className="absolute inset-0 will-change-transform">
            <div key={product.key} className="window-photo">
              <ProductPhoto product={product} eager sizes="(max-width: 900px) 100vw, 60vw" />
              {close === product.key && <ProductPhoto product={product} alt="" original eager sizes="1920px" className="window-sharp" />}
            </div>
          </div>
        </div>
      </div>

      <div className="window-tools" dir="ltr">
        <button type="button" aria-label={t('window.zoom_out')} onClick={farther}><Icon d="M5 12h14" /></button>
        <button type="button" aria-label={t('window.zoom_reset')} onClick={reset} className="!w-14 text-[13px] tabular-nums"><span ref={labelRef} translate="no">100%</span></button>
        <button type="button" aria-label={t('window.zoom_in')} onClick={nearer}><Icon d="M5 12h14M12 5v14" /></button>
      </div>

      {products.length > 1 && (
        <>
          <button type="button" className="window-turn start-3" aria-label={t('window.prev')} onClick={() => turn(-1)}><span className="rtl:-scale-x-100"><Icon d="M15 5l-7 7 7 7" /></span></button>
          <button type="button" className="window-turn window-next" aria-label={t('window.next')} onClick={() => turn(1)}><span className="rtl:-scale-x-100"><Icon d="M9 5l7 7-7 7" /></span></button>
        </>
      )}

      <div className="window-words" data-lenis-prevent>
        <div key={product.key} className="window-text">
          <p className="sweet-price !mt-0" dir="ltr">{product.price}</p>
          <h2 className="mt-4 font-serif text-[2rem] leading-tight text-[#2E2118] lg:text-[2.6rem]">{product.name}</h2>
          <p className="mt-2 font-sans text-[14px] leading-[1.8] text-[#2E2118]/80 lg:mt-4">{t(`product.${product.key}.desc`)}</p>
          <div className="mt-5 flex w-full gap-2.5 lg:mt-8 lg:flex-col">
            <a href={orderLink(t('product.order_prefix'), product.name)} target="_blank" rel="noopener noreferrer" className="gold-button flex-1"><WhatsAppIcon />{t('product.order_cta')}</a>
            <a href={INSTAGRAM} target="_blank" rel="noopener noreferrer" className="line-button flex-1 max-lg:!hidden">{t('collection.cta.ig')}</a>
          </div>
          <p className="mt-6 font-sans text-[12px] leading-relaxed text-[#2E2118]/60 max-lg:hidden">{t('window.hint')}</p>
        </div>
      </div>

      <button type="button" className="window-close" aria-label={t('window.close')} onClick={leave}><Icon d="M6 6l12 12M18 6L6 18" /></button>
    </dialog>
  );
}
