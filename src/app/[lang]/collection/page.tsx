'use client';

import { useCallback, useRef, useState } from 'react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CollectionDome from '@/components/CollectionDome';
import { CreationLightbox } from '@/components/CreationLightbox';
import SweetCard, { WhatsAppIcon } from '@/components/SweetCard';
import { INSTAGRAM, WHATSAPP } from '@/data/contact';
import { PRODUCTS, type FilterCategory } from '@/data/products';
import { useT } from '@/i18n';

/** Outline of the title's cartouche. */
const PLAQUE = 'M70 6H450C454 32 470 44 494 47C488 74 494 96 516 118C494 140 488 162 494 189C470 192 454 204 450 230H70C66 204 50 192 26 189C32 162 26 140 4 118C26 96 32 74 26 47C50 44 66 32 70 6Z';
const FILTERS: FilterCategory[] = ['all', 'traditional', 'pistachio', 'giftbox'];

export default function CollectionPage() {
  const t = useT();
  const [active, setActive] = useState<FilterCategory>('all');
  const [looking, setLooking] = useState<{ index: number; from: DOMRect | null } | null>(null);
  const [live, setLive] = useState(false);
  const sweetsRef = useRef<HTMLElement>(null);
  const shown = active === 'all' ? PRODUCTS : PRODUCTS.filter((p) => p.category === active);

  const choose = (key: FilterCategory, button: HTMLButtonElement) => {
    setActive(key);
    button.scrollIntoView({ block: 'nearest', inline: 'center' });
    // Further down the page, go back to where the chosen sweets begin
    const sweets = sweetsRef.current;
    if (sweets && sweets.getBoundingClientRect().top < 0) sweets.scrollIntoView({ block: 'start', behavior: 'instant' });
  };
  const close = useCallback(() => setLooking(null), []);
  const turn = useCallback((index: number) => setLooking({ index, from: null }), []);

  return (
    <>
      <Navbar />

      {/* The dome is drawn once, behind everything; what lies over it says where it may flow:
          [data-opening], [data-sweet] and [data-end] */}
      <main className="collection relative" data-live={live || undefined}>
        <CollectionDome sweets={active} paused={looking !== null} onChange={setLive} />

        <section data-opening className="collection-opening">
          <div className="plaque">
            <svg className="absolute inset-0 h-full w-full" viewBox="0 0 520 236" preserveAspectRatio="none" aria-hidden="true">
              <path d={PLAQUE} fill="#0C2A38" stroke="#2A1A0C" strokeWidth="6.5" />
              <path d={PLAQUE} fill="none" stroke="#D9BA66" strokeWidth="3.2" />
              <path d="M82 18H438C444 38 458 50 480 55C476 78 482 98 500 118C482 138 476 158 480 181C458 186 444 198 438 218H82C76 198 62 186 40 181C44 158 38 138 20 118C38 98 44 78 40 55C62 50 76 38 82 18Z" fill="none" stroke="#D9BA66" strokeOpacity=".55" strokeWidth="1.2" />
            </svg>
            <div className="relative text-center text-[#F6E3AE]">
              <p className="font-sans text-[10px] uppercase tracking-[0.34em] text-[#F6E3AE]/85 md:text-[11px]">{t('collection.badge')}</p>
              <h1 className="my-1.5 font-serif text-[clamp(3.1rem,7vw,5.6rem)] font-light leading-[1.02] md:my-2">{t('collection.title')}</h1>
              <p className="mx-auto max-w-[17rem] font-sans text-[11px] leading-relaxed tracking-[0.06em] text-balance text-[#F6E3AE]/85 md:text-[12px] lg:max-w-none">{t('collection.subtitle')}</p>
            </div>
          </div>
          <span className="more-below collection-more" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M2.5 5l4.5 4.5L11.5 5" /></svg></span>
        </section>

        {/* The bar goes along with the sweets, and stays behind with them */}
        <div>
          <div className="collection-filters" role="group" aria-label={t('filter.label')}>
            <div className="filters">
              {FILTERS.map((key) => (
                <button key={key} type="button" aria-pressed={active === key} onClick={(e) => choose(key, e.currentTarget)}>
                  {t(`filter.${key}`)}
                </button>
              ))}
            </div>
          </div>

          <section ref={sweetsRef} key={active} className="sweets" aria-label={t(`filter.${active}`)}>
            {shown.map((product, i) => (
              <SweetCard key={product.key} product={product} index={i} onLook={(from) => setLooking({ index: i, from })} />
            ))}
          </section>
        </div>

        <section className="collection-end">
          <div data-end className="collection-words">
            <h2 className="font-serif text-[1.55rem] leading-tight text-[#2E2118] md:text-[1.75rem]">{t('collection.cta.title')}</h2>
            <p className="mt-3 mb-5 font-sans text-[13px] leading-relaxed text-[#2E2118]/75">{t('collection.cta.body')}</p>
            <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className="gold-button w-full"><WhatsAppIcon />{t('collection.cta.wa')}</a>
            <a href={INSTAGRAM} target="_blank" rel="noopener noreferrer" className="line-button mt-2.5 w-full">{t('collection.cta.ig')}</a>
          </div>
        </section>
      </main>

      <Footer />

      {looking && shown[looking.index] && (
        <CreationLightbox products={shown} index={looking.index} from={looking.from} onTurn={turn} onClose={close} />
      )}
    </>
  );
}
