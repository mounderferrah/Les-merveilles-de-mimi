'use client';

import { useRef } from 'react';
import { motion, useInView } from 'framer-motion';
import Numbers from '@/components/Numbers';
import { useT } from '@/i18n';

const rise = (inView: boolean, delay: number) => ({
  initial: { opacity: 0, y: 30 },
  animate: inView ? { opacity: 1, y: 0 } : {},
  transition: { duration: 0.9, delay, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] },
});

/** The house's story and its figures, side by side: one screen on a computer. */
export default function Story() {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.25 });

  return (
    <section id="histoire" className="story">
      <div ref={ref} className="story-fields relative z-[2] w-full max-w-[max(75rem,72vw)] mx-auto grid gap-[8.5rem] lg:gap-6 items-center">
        <div>
          <motion.div className="flex items-center gap-4 mb-5" {...rise(inView, 0)}>
            <div className="w-8 h-px bg-[#FDC921]" />
            <span className="font-sans text-[10px] tracking-[0.5em] text-[#2E2118]/55 uppercase">
              {t('story.label')}
            </span>
          </motion.div>

          <motion.h2
            className="font-serif font-light lining-nums leading-none mb-7"
            style={{ fontSize: 'clamp(2.7rem, 5.2vw, 4.75rem)' }}
            {...rise(inView, 0.08)}
          >
            {t('story.title_prefix')}{' '}
            <span className="italic text-[#FDC921]">{t('story.title_italic')}</span>{' '}
            {t('story.title_suffix')}
          </motion.h2>

          <motion.div
            className="font-sans text-[15px] md:text-base leading-[1.8] text-[#2E2118]/70 space-y-3"
            {...rise(inView, 0.16)}
          >
            <p>{t('story.body1')}</p>
            <p>{t('story.body2')}</p>
          </motion.div>

          {/* rtl-border-flip moves the line to the right-hand side for Arabic */}
          <motion.blockquote className="mt-7 border-l-2 border-[#FDC921] pl-6 rtl-border-flip" {...rise(inView, 0.24)}>
            <p className="font-serif italic text-xl md:text-2xl text-[#2E2118] leading-snug">
              &ldquo;{t('story.quote')}&rdquo;
            </p>
            <footer className="mt-2 font-serif italic text-base text-[#2E2118]/65">{t('story.founded')}</footer>
          </motion.blockquote>
        </div>

        <Numbers />
      </div>
    </section>
  );
}
