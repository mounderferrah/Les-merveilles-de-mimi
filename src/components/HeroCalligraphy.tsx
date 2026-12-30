'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import Image from 'next/image';
import calligraphy from '@/assets/hero/calligraphy.svg';
import type { CalligraphyScene } from '@/lib/calligraphyScene';

/**
 * The hero's sheet of calligraphy. The flat ink drawing is server-rendered and shows at
 * once; three.js then loads in the background and, on `revealed`, raises the same drawing
 * off the page. Without WebGL the flat drawing simply stays.
 */
export default function HeroCalligraphy({
  revealed,
  contentRef,
}: {
  revealed: boolean;
  contentRef: RefObject<HTMLDivElement | null>;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<CalligraphyScene | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const section = canvas?.closest('section');
    const content = contentRef.current;
    if (!canvas || !section || !content) return;

    const abort = new AbortController();
    const onLost = () => setReady(false);
    canvas.addEventListener('webglcontextlost', onLost);

    Promise.all([
      import('@/lib/calligraphyScene'),
      fetch(calligraphy.src).then((r) => r.text()),
    ])
      .then(async ([{ prepareSheet, createCalligraphyScene }, svg]) => {
        const sheet = await prepareSheet(svg);
        if (abort.signal.aborted) return;
        const scene = await createCalligraphyScene(section, canvas, content, sheet, abort.signal);
        if (abort.signal.aborted) {
          scene.dispose();
          return;
        }
        sceneRef.current = scene;
        setReady(true);
      })
      .catch((e) => console.warn('[Hero] 3D unavailable, keeping the flat drawing:', e));

    return () => {
      abort.abort();
      canvas.removeEventListener('webglcontextlost', onLost);
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, [contentRef]);

  useEffect(() => {
    if (ready && revealed) sceneRef.current?.reveal();
  }, [ready, revealed]);

  return (
    <div className="hero-sheet absolute inset-0" data-live={ready && revealed} aria-hidden="true" dir="ltr">
      <Image
        src={calligraphy}
        alt=""
        fill
        unoptimized
        loading="eager"
        draggable={false}
        className="hero-ink object-cover select-none"
      />
      <canvas ref={canvasRef} className="hero-canvas absolute inset-0 w-full h-full" />
    </div>
  );
}
