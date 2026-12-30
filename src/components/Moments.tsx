'use client';

import { useEffect, useRef, useState, type MouseEvent, type RefObject } from 'react';
import Image from 'next/image';
import { useInView, useReducedMotion } from 'framer-motion';
import rosette from '@/assets/ribbon/rosette.webp';
import { INSTAGRAM } from '@/data/contact';
import { useT } from '@/i18n';

const POSTS: { photo: string; link: string; video?: boolean }[] = [
  { photo: '/assets/upper left.jpg', link: 'https://www.instagram.com/p/DIWhsuKInDN/' },
  { photo: '/assets/lower right.jpg', link: 'https://www.instagram.com/reel/DWgGGm-iMdQ/', video: true },
  { photo: '/assets/upper right.jpg', link: 'https://www.instagram.com/reel/DGNdA07IgS9/', video: true },
  { photo: '/assets/lower left center.jpg', link: 'https://www.instagram.com/reel/DGpRNzLI5uU/', video: true },
  { photo: '/assets/upper center.jpg', link: 'https://www.instagram.com/p/DH5YhCxoh9d/' },
];

// Reviews kept in French — authentic customer voices
const REVIEWS = [
  { name: 'Amira B.', town: 'Alger', text: 'Les pâtisseries sont absolument divines. La qualité et le soin apportés à chaque pièce sont incomparables. C’est un vrai art.' },
  { name: 'Yasmine K.', town: 'Oran', text: 'J’ai commandé pour mon mariage et tous mes invités étaient émerveillés. Les gâteaux étaient aussi beaux que délicieux.' },
  { name: 'Nadia M.', town: 'Constantine', text: 'Un savoir-faire exceptionnel, des saveurs authentiques. Les Merveilles de Mimi est ma référence pour toutes les occasions.' },
  { name: 'Soraya T.', town: 'Annaba', text: 'La présentation est somptueuse et le goût est à la hauteur. Des pâtisseries qui honorent notre tradition avec raffinement.' },
  { name: 'Fatima R.', town: 'Tlemcen', text: 'Chaque bouchée est un voyage dans le temps. Un travail artisanal magnifique qui perpétue notre héritage culinaire.' },
];

/** Goes through `count` things one by one while they are on screen and nobody is busy with them. */
function useTurns(ref: RefObject<HTMLElement | null>, count: number, seconds: number, first = 0) {
  const [current, setCurrent] = useState(first);
  const [busy, setBusy] = useState(false);
  const onScreen = useInView(ref, { amount: 0.5 });
  const still = useReducedMotion();
  useEffect(() => {
    if (!onScreen || busy || still) return;
    // Started again after every change, so that a choice by hand stays for its full time
    const id = setTimeout(() => setCurrent((i) => (i + 1) % count), seconds * 1000);
    return () => clearTimeout(id);
  }, [onScreen, busy, still, count, seconds, current]);
  return {
    current,
    choose: setCurrent,
    hands: {
      onPointerEnter: () => setBusy(true),
      onPointerLeave: () => setBusy(false),
      onFocus: () => setBusy(true),
      onBlur: () => setBusy(false),
    },
  };
}

/** The latest posts as an arcade: one arch stands open, the others wait beside it. */
function Arcade() {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const { current, choose, hands } = useTurns(ref, POSTS.length, 4.2, 2);

  // A finger first opens an arch; the second tap follows the link
  const visit = (e: MouseEvent, i: number) => {
    if (i === current || matchMedia('(hover: hover)').matches) return;
    e.preventDefault();
    choose(i);
  };

  return (
    <div ref={ref} className="arcade" {...hands}>
      {POSTS.map(({ photo, link, video }, i) => (
        <a
          key={link}
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className="arch"
          data-open={i === current || undefined}
          aria-label={`${t(video ? 'instagram.watch' : 'instagram.see')} (${i + 1})`}
          onPointerEnter={(e) => { if (e.pointerType === 'mouse') choose(i); }}
          // From the keyboard; a tap also gives focus, just before its click
          onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) choose(i); }}
          onClick={(e) => visit(e, i)}
        >
          <span className="arch-line">
            <span className="arch-view">
              <Image src={photo} alt="" fill sizes="(max-width: 1024px) 60vw, 330px" loading="eager" className="object-cover" />
              <span className="arch-shade" />
              {video && (
                <span className="arch-play" style={{ backgroundImage: `url(${rosette.src})` }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="#FFFDF7" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
                </span>
              )}
              <span className="arch-word font-sans">{t(video ? 'instagram.watch' : 'instagram.see')}</span>
            </span>
          </span>
        </a>
      ))}
    </div>
  );
}

/** What customers say, one voice at a time, in a medallion. */
function Voices() {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const { current, choose, hands } = useTurns(ref, REVIEWS.length, 5.5);
  const review = REVIEWS[current];

  return (
    <div ref={ref} data-stop="voices" className="medallion medallion-ivory voices" {...hands}>
      <h2 className="font-serif text-[1.35rem] leading-none text-[#2E2118]">
        {t('testimonials.heading.main')} <span className="italic text-[#A36B08]">{t('testimonials.heading.italic')}</span>
      </h2>
      <p className="mt-2.5 text-[13px] tracking-[0.18em] text-[#D99A06]" aria-label="5 / 5">★★★★★</p>
      {/* A new element for every voice: a browser's translation takes the text out of React's hands */}
      <figure key={current} className="voice" lang="fr" dir="ltr">
        <blockquote className="font-serif italic text-[#2E2118]">“{review.text}”</blockquote>
        <figcaption className="mt-3 font-sans text-[12px] tracking-[0.1em] text-[#2E2118]/75">
          <span className="font-medium text-[#2E2118]">{review.name}</span> · {review.town}
        </figcaption>
      </figure>
      <div className="mt-3 flex justify-center">
        {REVIEWS.map(({ name }, i) => (
          <button key={name} type="button" className="voice-dot" aria-label={`${t('testimonials.dot')} ${i + 1}`} aria-current={i === current || undefined} onClick={() => choose(i)} />
        ))}
      </div>
    </div>
  );
}

/** Latest creations and customers' voices, side by side: one screen on a computer. */
export default function Moments() {
  const t = useT();
  return (
    <section className="moments">
      <div className="moments-posts">
        <div className="flex items-center gap-4 mb-3">
          <div className="w-8 h-px bg-[#FDC921]" />
          <span className="font-sans text-[10px] tracking-[0.5em] text-[#2E2118]/65 uppercase">{t('instagram.label')}</span>
        </div>
        <h2 className="font-serif font-light leading-[1.05] mb-6" style={{ fontSize: 'clamp(2.3rem, 4.4vw, 4.2rem)' }}>
          {t('instagram.title.before')} <span className="italic text-[#FDC921]">{t('instagram.title.italic')}</span> {t('instagram.title.after')}
        </h2>
        <Arcade />
        <a href={INSTAGRAM} target="_blank" rel="noopener noreferrer" className="line-button mt-6 px-7">
          {t('instagram.cta')}
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="5.5" /><circle cx="12" cy="12" r="4.4" /><circle cx="17.4" cy="6.6" r=".9" fill="currentColor" stroke="none" /></svg>
        </a>
      </div>
      <Voices />
    </section>
  );
}
