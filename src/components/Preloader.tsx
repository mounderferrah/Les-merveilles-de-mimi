'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import Image, { type StaticImageData } from 'next/image';
import Wordmark from '@/components/Wordmark';
import { useT } from '@/i18n';
import almond from '@/assets/intro/almond.webp';
import almondNear from '@/assets/intro/almond-near.webp';
import cinnamon from '@/assets/intro/cinnamon.webp';
import date from '@/assets/intro/date.webp';
import jasmine from '@/assets/intro/jasmine.webp';
import pistachio from '@/assets/intro/pistachio.webp';
import rose from '@/assets/intro/rose.webp';
import rosebud from '@/assets/intro/rosebud.webp';
import starAnise from '@/assets/intro/star-anise.webp';
import starAniseNear from '@/assets/intro/star-anise-near.webp';
import walnut from '@/assets/intro/walnut.webp';
import walnutNear from '@/assets/intro/walnut-near.webp';

// The intro is what visitors look at while the JS downloads, so nothing in it may
// depend on React to appear or move: it is server-rendered, animated by the `.intro-*`
// rules in globals.css, and its honey (public/honey.js) runs in a worker started by the
// inline script below. Don't use Framer Motion or Math.random here — both would hold the
// whole scene back until hydration (~9 s on a slow phone).

// Keep in sync with `intro-window`/`intro-leave` in globals.css and CURTAIN in honey.js.
const EXIT_MS = 1300;

// "Entrer" is tappable long before React hydrates. This starts the exit straight
// away; the mount effect below then finishes the job once React is running.
const EARLY_ENTER_SCRIPT = `document.getElementById('intro').addEventListener('click',function(e){if(e.target.closest('#intro-enter'))this.dataset.leaving=''})`;

// Hands the canvas and the shapes of the title to the honey worker. `data-honey` on #intro
// says that it is pouring; without it the plain title fades in and the exit is a fade.
// Once honey covers every letter it becomes `data-honey="bare"`: the plain title appears
// under it, and the worker, told that it is there, lets the honey drain off.
const HONEY_SCRIPT = `(function(){
var root=document.getElementById('intro'),canvas=document.getElementById('intro-honey'),flags=root.dataset,began=performance.now();
if(!canvas.transferControlToOffscreen||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
function view(){return{w:root.clientWidth,h:root.clientHeight,dpr:Math.min(devicePixelRatio,innerWidth<700?1.75:2)}}
function words(){return Array.from(root.querySelectorAll('.wordmark svg'),function(svg,i){var at=svg.getBoundingClientRect(),box=svg.viewBox.baseVal;
return{paths:Array.from(document.querySelectorAll('#wordmark-'+i+' path'),function(p){return p.getAttribute('d')}),x:at.x,y:at.y,s:at.width/box.width,vx:box.x,vy:box.y,w:box.width,h:box.height}})}
var worker=new Worker('/honey.js'),surface=canvas.transferControlToOffscreen();
worker.onmessage=function(e){
if(e.data==='covered'){flags.honey='bare';requestAnimationFrame(function(){requestAnimationFrame(function(){worker.postMessage({bare:true})})})}
else if(e.data==='ready'&&!('leaving'in flags)&&performance.now()-began<3300)flags.honey='';
else worker.terminate()};
worker.postMessage({canvas:surface,view:view(),words:words()},[surface]);
addEventListener('resize',function(){if(root.isConnected)worker.postMessage({view:view(),words:words()})});
new MutationObserver(function(){worker.postMessage({leave:true})}).observe(root,{attributes:true,attributeFilter:['data-leaving']});
})()`;

/** An inline script that runs as the HTML is parsed and is inert text on the client
    (Next's guide "Preventing flash before hydration"). */
function EarlyScript({ code }: { code: string }) {
  return (
    <script
      type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: code }}
    />
  );
}

interface Piece {
  art: StaticImageData;
  x: number;     // horizontal centre, % of the screen
  size: number;  // px on desktop (scaled down on phones by --intro-scale)
  start: number; // how far through its fall it is on the first frame, 0–1
  fall: number;  // seconds to cross the screen
  spin: number;  // seconds per turn — negative turns the other way
  tilt: number;  // starting angle, deg
  desktopOnly?: boolean;
}

// Three depths: farther pieces are smaller, fainter and slower.
const FAR: Piece[] = [
  { art: jasmine,   x: 12, size: 48, start: 0.5,  fall: 34, spin: 38,  tilt: 20 },
  { art: almond,    x: 22, size: 46, start: 0.1,  fall: 38, spin: -44, tilt: 140, desktopOnly: true },
  { art: starAnise, x: 34, size: 50, start: 0.72, fall: 32, spin: 40,  tilt: 60 },
  { art: rose,      x: 45, size: 44, start: 0.28, fall: 36, spin: -36, tilt: 200 },
  { art: pistachio, x: 58, size: 48, start: 0.88, fall: 33, spin: 42,  tilt: 310 },
  { art: walnut,    x: 68, size: 50, start: 0.06, fall: 37, spin: -40, tilt: 90, desktopOnly: true },
  { art: rosebud,   x: 78, size: 50, start: 0.56, fall: 35, spin: 38,  tilt: 250 },
  { art: jasmine,   x: 91, size: 46, start: 0.24, fall: 34, spin: -42, tilt: 170 },
];

const MIDDLE: Piece[] = [
  { art: rosebud,   x: 4,  size: 92,  start: 0.82, fall: 21, spin: -26, tilt: 330 },
  { art: walnut,    x: 11, size: 106, start: 0.2,  fall: 19, spin: 30,  tilt: 15 },
  { art: date,      x: 19, size: 110, start: 0.6,  fall: 20, spin: -32, tilt: 40 },
  { art: jasmine,   x: 27, size: 82,  start: 0.36, fall: 23, spin: 24,  tilt: 120, desktopOnly: true },
  { art: starAnise, x: 35, size: 98,  start: 0.08, fall: 20, spin: -28, tilt: 75 },
  { art: pistachio, x: 44, size: 82,  start: 0.94, fall: 22, spin: 30,  tilt: 200 },
  { art: rose,      x: 55, size: 84,  start: 0.14, fall: 21, spin: -26, tilt: 10 },
  { art: cinnamon,  x: 65, size: 124, start: 0.8,  fall: 19, spin: 34,  tilt: 290 },
  { art: jasmine,   x: 73, size: 84,  start: 0.05, fall: 23, spin: -24, tilt: 230, desktopOnly: true },
  { art: almond,    x: 81, size: 102, start: 0.34, fall: 20, spin: 30,  tilt: 340 },
  { art: rosebud,   x: 86, size: 90,  start: 0.68, fall: 22, spin: -28, tilt: 60 },
  { art: starAnise, x: 95, size: 102, start: 0.46, fall: 19, spin: 26,  tilt: 160 },
];

// Out-of-focus close-ups that slip past the edges, clear of the title. Their blur
// is baked into the image: a live CSS blur is far too costly on phones.
const NEAR: Piece[] = [
  { art: almondNear,    x: -3,  size: 270, start: 0.42, fall: 14, spin: 34,  tilt: 20 },
  { art: starAniseNear, x: 104, size: 250, start: 0.78, fall: 13, spin: -36, tilt: 80 },
  { art: walnutNear,    x: 88,  size: 240, start: 0.1,  fall: 15, spin: 32,  tilt: 200, desktopOnly: true },
];

function Rain({ pieces, className = '' }: { pieces: Piece[]; className?: string }) {
  return (
    <div className={`intro-rain ${className}`} aria-hidden="true">
      {pieces.map((p, i) => (
        <div
          key={i}
          className={`intro-piece ${p.desktopOnly ? 'max-md:hidden' : ''}`}
          style={{
            '--x': `${p.x}%`,
            '--size': `${p.size}px`,
            '--tilt': `${p.tilt}deg`,
            '--turn': p.spin < 0 ? '-360deg' : '360deg',
            '--fall': `${p.fall}s`,
            '--spin': `${Math.abs(p.spin)}s`,
            // A negative delay starts the piece part-way down.
            '--delay': `${-p.start * p.fall}s`,
          } as CSSProperties}
        >
          <Image src={p.art} alt="" unoptimized loading="eager" fetchPriority="high" draggable={false} />
        </div>
      ))}
    </div>
  );
}

const riseAfter = (seconds: number) => ({ '--rise-delay': `${seconds}s` }) as CSSProperties;

export default function Preloader({
  onLeave,
  onEnter,
}: {
  onLeave: () => void; // the exit animation starts
  onEnter: () => void; // …and has finished
}) {
  const t = useT();
  const rootRef = useRef<HTMLDivElement>(null);

  // The visitor already tapped "Entrer" before hydration.
  useEffect(() => {
    if (rootRef.current?.dataset.leaving === undefined) return;
    onLeave();
    const id = setTimeout(onEnter, EXIT_MS);
    return () => clearTimeout(id);
  }, [onLeave, onEnter]);

  const handleEnter = () => {
    if (rootRef.current) rootRef.current.dataset.leaving = '';
    onLeave();
    setTimeout(onEnter, EXIT_MS);
  };

  return (
    // data-lenis-prevent stops the wheel from scrolling the page behind the intro.
    // suppressHydrationWarning: the inline scripts may have set data-leaving or data-honey.
    <div
      ref={rootRef}
      id="intro"
      className="intro fixed inset-0 z-[9999] overflow-hidden"
      data-lenis-prevent
      suppressHydrationWarning
    >
      {/* Must stay above the button: the parser then can't create the button until this has
          run, so there is never a visible button that ignores taps. */}
      <EarlyScript code={EARLY_ENTER_SCRIPT} />

      {/* The honey curtain slides this window down, and its content back up by as much:
          the scene stays where it is while the hero appears above it. */}
      <div className="intro-window absolute inset-0 overflow-hidden isolate">
        <div className="intro-scene absolute inset-0 flex items-center justify-center">
          <Rain pieces={FAR} className="opacity-45" />
          <Rain pieces={MIDDLE} />
          <div className="intro-sugar" aria-hidden="true" />

          <div className="intro-content relative z-10 px-6 text-center flex flex-col items-center">
            <Wordmark className="intro-title" />

            <div className="intro-rise flex items-center gap-4 mt-12 md:mt-14 mb-5" style={riseAfter(0.1)}>
              <div className="w-14 h-px bg-[#B9771F]/60" />
              <span className="text-[#2E2118] text-[11px] tracking-[0.4em] font-sans uppercase">
                {t('preloader.atelier')}
              </span>
              <div className="w-14 h-px bg-[#B9771F]/60" />
            </div>

            <p
              className="intro-rise font-sans text-[11px] md:text-xs tracking-[0.14em] md:tracking-[0.6em] font-medium text-[#2E2118]/80 uppercase"
              style={riseAfter(0.16)}
            >
              {t('preloader.tagline')}
            </p>

            <div className="intro-rise mt-9" style={riseAfter(0.22)}>
              <button
                id="intro-enter"
                type="button"
                onClick={handleEnter}
                className="px-12 py-4 bg-[#FDC921] text-[#2E2118] font-serif text-sm font-semibold tracking-[0.25em] uppercase cursor-pointer shadow-[0_10px_30px_rgba(138,80,18,0.25)] transition duration-200 hover:scale-[1.03] hover:shadow-[0_0_28px_rgba(253,201,33,0.6)] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2E2118]"
              >
                {t('preloader.enter')}
              </button>
            </div>
          </div>

          <Rain pieces={NEAR} />
        </div>
      </div>

      <canvas id="intro-honey" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true" />
      {/* Last, so that the title is laid out when it measures it */}
      <EarlyScript code={HONEY_SCRIPT} />
    </div>
  );
}
