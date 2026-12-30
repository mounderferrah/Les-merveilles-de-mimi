'use client';

import { useEffect, useRef } from 'react';
import { animate, motion, useInView, useReducedMotion } from 'framer-motion';
import { useT } from '@/i18n';

type StatKey = 'years' | 'clients' | 'boxes' | 'handmade';

const STATS: { value: number; suffix: string; key: StatKey }[] = [
  { value: 16,   suffix: '+', key: 'years'    },
  { value: 1000, suffix: '+', key: 'clients'  },
  { value: 3000, suffix: '+', key: 'boxes'    },
  { value: 100,  suffix: '%', key: 'handmade' },
];

/**
 * A number that counts up. The page always holds its final value; the count is written over it
 * for as long as it runs. A browser's page translation replaces the text that React rendered,
 * so counting with state left the visitor looking at "0+" — hence the direct writing, and no
 * translation here.
 */
function Counter({ to, suffix, play }: { to: number; suffix: string; play: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const still = useReducedMotion();
  const final = `${to}${suffix}`;

  useEffect(() => {
    const element = ref.current;
    if (!element || !play || still) return;
    const count = animate(0, to, {
      duration: 1.8,
      ease: [0.33, 1, 0.68, 1],
      onUpdate: (value) => { element.textContent = `${Math.round(value)}${suffix}`; },
    });
    return () => {
      count.stop();
      element.textContent = final;
    };
  }, [play, still, to, suffix, final]);

  return <span ref={ref} translate="no">{final}</span>;
}

/** Four figures in a medallion, next to the brand's story (Story.tsx). The travelling wheel settles around it. */
export default function Numbers() {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.55 });

  return (
    <motion.div
      ref={ref}
      data-stop="numbers"
      className="medallion medallion-night mx-auto"
      initial={{ opacity: 0, scale: 0.92 }}
      animate={inView ? { opacity: 1, scale: 1 } : {}}
      transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
    >
      <span className="font-sans text-[10px] tracking-[0.36em] text-[#F2DD9C] uppercase text-center">
        {t('numbers.label')}
      </span>

      {/* Two by two, parted by a fine cross */}
      <dl className="relative mt-[4%] grid w-[86%] grid-cols-2">
        <div className="absolute inset-y-3 left-1/2 w-px bg-[#D9BA66]/45" />
        <div className="absolute inset-x-2 top-1/2 h-px bg-[#D9BA66]/45" />
        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#17443A] px-1.5 text-[#FDC921] text-sm leading-none" aria-hidden="true">✦</span>
        {/* On narrow screens a label may take two lines: the figures still line up */}
        {STATS.map(({ key, value, suffix }) => (
          <div key={key} className="flex flex-col-reverse items-center justify-end gap-1.5 px-2 pt-3 pb-4 text-center">
            <dt className="font-sans text-[9.5px] sm:text-[10.5px] tracking-[0.12em] text-[#F3E8CF]/85 uppercase leading-snug">
              {t(`stat.${key}`)}
            </dt>
            <dd className="font-serif font-light lining-nums text-[#FDC921] leading-none" style={{ fontSize: 'clamp(2.5rem, 4.1vw, 4.2rem)' }}>
              <Counter to={value} suffix={suffix} play={inView} />
            </dd>
          </div>
        ))}
      </dl>
    </motion.div>
  );
}
