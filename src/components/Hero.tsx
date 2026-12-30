'use client';

import { useRef, useState, type CSSProperties } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import Link from 'next/link';
import HeroIllumination from '@/components/HeroIllumination';
import Wordmark from '@/components/Wordmark';
import { useT, useLocale } from '@/i18n';

// The words enter with CSS (`.hero-rise` in globals.css), timed from the moment the
// intro starts to leave, so they never depend on JS having loaded.
// `delay` leaves time for the intro's honey to run past.
export default function Hero({ revealed, delay }: { revealed: boolean; delay: number }) {
  const riseAfter = (seconds: number) => ({ '--rise-delay': `${delay + seconds}s` }) as CSSProperties;
  const t = useT();
  const locale = useLocale();
  const isAr = locale === 'ar'; // Arabic script needs larger sizes than tiny Latin labels
  const contentRef = useRef<HTMLDivElement>(null);
  // The words make way as soon as the wheel sets out (Journey.tsx): it leaves across their place
  const { scrollY } = useScroll();
  const opacity = useTransform(scrollY, [20, 170], [1, 0]);
  const [live, setLive] = useState(false); // the drawing is ready, and has taken over the title

  return (
    <section
      className="hero relative h-svh min-h-[38rem] flex items-center justify-center touch-pan-y"
      data-live={live}
      style={{ '--plain-delay': `${delay + 1.5}s` } as CSSProperties}
    >
      <motion.div className="hero-stage absolute inset-0 z-[2] flex items-center justify-center" style={{ '--words': opacity } as object}>
        <HeroIllumination contentRef={contentRef} revealed={revealed} delay={delay} live={live} onChange={setLive} />

        {/* The travelling wheel (Journey.tsx) stands open around these words */}
        <div ref={contentRef} data-stop="hero" className="relative z-10 text-center px-5 mt-20 md:mt-14 select-none text-[#2E2118]">
          <div className="hero-rise flex items-center justify-center gap-4 mb-7 md:mb-6" style={riseAfter(0.35)}>
            <div className="w-10 h-px bg-[#C98A1B]" />
            <span className={`font-sans font-medium tracking-[0.5em] uppercase ${isAr ? 'text-[15px]' : 'text-[10px]'}`}>
              {t('hero.badge')}
            </span>
            <div className="w-10 h-px bg-[#C98A1B]" />
          </div>

          <h1>
            <Wordmark className="hero-title mb-8 md:mb-10" />
          </h1>

          <p
            className={`hero-rise font-sans font-medium tracking-[0.22em] uppercase mb-1 ${isAr ? 'text-xl md:text-2xl' : 'text-xs md:text-sm'}`}
            style={riseAfter(1.5)}
          >
            {t('hero.subtitle')}
          </p>
          <p
            className={`hero-rise font-sans text-[#5C3D2E] tracking-[0.18em] uppercase mb-8 ${isAr ? 'text-base md:text-lg' : 'text-[11px] md:text-xs'}`}
            style={riseAfter(1.6)}
          >
            {t('hero.tagline')}
          </p>

          <div
            className="hero-rise flex flex-col sm:flex-row items-center justify-center gap-4"
            style={riseAfter(0.9)}
          >
            <Link
              href={`/${locale}/collection`}
              className={`group relative inline-flex items-center justify-center px-10 py-[15px] bg-[#FDC921] font-sans font-medium ${isAr ? 'text-[15px]' : 'text-[11px]'} tracking-[0.35em] uppercase overflow-hidden shadow-[0_12px_34px_rgba(138,90,18,0.28)]`}
            >
              <span className="relative z-10 group-hover:text-[#FDC921] transition-colors duration-500">
                {t('hero.discover')}
              </span>
              <span className="absolute inset-0 bg-[#2E2118] scale-x-0 group-hover:scale-x-100 transition-transform duration-500 origin-left" />
            </Link>

            <Link
              href={`/${locale}#contact`}
              className={`inline-flex items-center justify-center px-10 py-[14px] border border-[#2E2118]/35 bg-[#FBF4E8]/85 font-sans font-medium ${isAr ? 'text-[15px]' : 'text-[11px]'} tracking-[0.35em] uppercase hover:border-[#2E2118] hover:bg-[#FBF4E8] transition-colors duration-500`}
            >
              {t('hero.contact')}
            </Link>
          </div>
        </div>

        <div
          className="hero-rise absolute bottom-3 inset-x-0 z-10 grid justify-items-center pointer-events-none"
          style={riseAfter(2.4)}
        >
          <span className="more-below" title={t('hero.scroll')}><svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2.5 5l4.5 4.5L11.5 5" /></svg></span>
        </div>
      </motion.div>
    </section>
  );
}
