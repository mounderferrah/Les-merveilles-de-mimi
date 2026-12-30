'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import { motion, useMotionValue, useSpring } from 'framer-motion';
import Link from 'next/link';
import HeroCalligraphy from '@/components/HeroCalligraphy';
import { useT, useLocale } from '@/i18n';

// The words enter with CSS (`.hero-rise` in globals.css), timed from the moment the
// intro starts to leave, so they never depend on JS having loaded.
const riseAfter = (seconds: number) => ({ '--rise-delay': `${seconds}s` }) as CSSProperties;

export default function Hero({ revealed }: { revealed: boolean }) {
  const t = useT();
  const locale = useLocale();
  const isAr = locale === 'ar'; // Arabic script needs larger sizes than tiny Latin labels
  const contentRef = useRef<HTMLDivElement>(null);
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const springX = useSpring(mouseX, { stiffness: 18, damping: 28 });
  const springY = useSpring(mouseY, { stiffness: 18, damping: 28 });

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      mouseX.set((e.clientX / window.innerWidth - 0.5) * 20);
      mouseY.set((e.clientY / window.innerHeight - 0.5) * 20);
    };
    window.addEventListener('mousemove', onMove);
    return () => window.removeEventListener('mousemove', onMove);
  }, [mouseX, mouseY]);

  return (
    <section className="hero relative h-screen min-h-[700px] overflow-hidden flex items-center justify-center">
      <HeroCalligraphy revealed={revealed} contentRef={contentRef} />
      <div className="hero-veil absolute inset-0 pointer-events-none" aria-hidden="true" />

      <motion.div
        ref={contentRef}
        className="hero-words relative z-10 text-center px-6 select-none text-[#2E2118]"
        style={{ x: springX, y: springY }}
      >
        <div className="hero-rise flex items-center justify-center gap-4 mb-8" style={riseAfter(0.5)}>
          <div className="w-10 h-px bg-[#C98A1B]" />
          <span className={`font-sans font-medium tracking-[0.5em] uppercase ${isAr ? 'text-[15px]' : 'text-[10px]'}`}>
            {t('hero.badge')}
          </span>
          <div className="w-10 h-px bg-[#C98A1B]" />
        </div>

        <h1 className="brand-latin font-serif">
          <span className="block overflow-hidden mb-1">
            <span
              className="hero-line block leading-[0.95] tracking-[0.04em]"
              style={{ fontSize: 'clamp(3.4rem, 11vw, 11.5rem)', ...riseAfter(0.55) }}
            >
              Les Merveilles
            </span>
          </span>
          <span className="block overflow-hidden mb-9">
            <span
              className="hero-line block italic leading-[1.05] tracking-[0.08em] text-[#8A5A12]"
              style={{ fontSize: 'clamp(2.6rem, 7vw, 7.5rem)', ...riseAfter(0.7) }}
            >
              de Mimi
            </span>
          </span>
        </h1>

        <p
          className={`hero-rise font-sans font-medium tracking-[0.22em] uppercase mb-1 ${isAr ? 'text-xl md:text-2xl' : 'text-xs md:text-sm'}`}
          style={riseAfter(0.95)}
        >
          {t('hero.subtitle')}
        </p>
        <p
          className={`hero-rise font-sans text-[#5C3D2E] tracking-[0.18em] uppercase mb-11 ${isAr ? 'text-base md:text-lg' : 'text-[11px] md:text-xs'}`}
          style={riseAfter(1.05)}
        >
          {t('hero.tagline')}
        </p>

        <div
          className="hero-rise flex flex-col sm:flex-row items-center justify-center gap-4"
          style={riseAfter(1.15)}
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
      </motion.div>

      <div
        className="hero-rise absolute bottom-8 inset-x-0 z-10 hidden md:flex flex-col items-center gap-3 pointer-events-none"
        style={riseAfter(1.8)}
      >
        <span className="font-sans text-[9px] font-medium tracking-[0.5em] text-[#2E2118] uppercase px-6 py-2 bg-[radial-gradient(closest-side,#FDF8EF_35%,transparent)]">
          {t('hero.scroll')}
        </span>
        <div className="relative w-px h-10 overflow-hidden bg-[#2E2118]/15">
          <motion.div
            className="absolute inset-x-0 bg-[#2E2118]/70"
            style={{ height: '50%', top: 0 }}
            animate={{ top: ['-50%', '150%'] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut', repeatDelay: 0.4 }}
          />
        </div>
      </div>
    </section>
  );
}
