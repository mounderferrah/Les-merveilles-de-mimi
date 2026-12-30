'use client';

import { useRef } from 'react';
import { motion, useInView } from 'framer-motion';
import { useT } from '@/i18n';
import EidTable from './EidTable';

export default function Signature() {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-15%' });

  return (
    <section ref={ref} className="eid">
      <EidTable />

      <div className="eid-words">
        <motion.p
          className="font-serif italic text-[#2E2118] leading-[1.3]"
          style={{ fontSize: 'clamp(1.7rem, 4.6vw, 4rem)' }}
          initial={{ opacity: 0, y: 30 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 1, delay: 0.3 }}
        >
          {t('signature.text')}
          <br />
          <span className="text-[#8A5A2B]">{t('signature.accent')}</span>
        </motion.p>

        <motion.div
          className="flex items-center gap-4 justify-center mt-4 md:mt-[2.4vw]"
          initial={{ opacity: 0 }}
          animate={inView ? { opacity: 1 } : {}}
          transition={{ duration: 0.8, delay: 0.6 }}
        >
          <div className="w-6 md:w-12 h-px bg-[#C4956A]/60" />
          <span className="font-sans text-[10px] tracking-[0.35em] md:tracking-[0.5em] text-[#2E2118]/60 uppercase whitespace-nowrap">
            Les Merveilles de Mimi
          </span>
          <div className="w-6 md:w-12 h-px bg-[#C4956A]/60" />
        </motion.div>
      </div>
    </section>
  );
}
