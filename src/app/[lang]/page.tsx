'use client';

import { useCallback, useState } from 'react';
import { isInitialDocumentLoad } from '@/lib/useInitialLoad';
import Preloader from '@/components/Preloader';
import Navbar from '@/components/Navbar';
import Hero from '@/components/Hero';
import Journey from '@/components/Journey';
import Story from '@/components/Story';
import RibbonGallery from '@/components/RibbonGallery';
import Signature from '@/components/Signature';
import Moments from '@/components/Moments';
import Finale from '@/components/Finale';
import { WordmarkShapes } from '@/components/Wordmark';

export default function Home() {
  // Show the preloader only on a real document load / refresh — not when arriving
  // via in-app navigation (e.g. clicking Accueil from the collection page), which
  // should jump straight to the section.
  const [showIntro, setShowIntro] = useState(isInitialDocumentLoad);

  // Did this visit begin with the intro? The hero then waits for the honey to run past it.
  const [delay] = useState(showIntro ? 0.4 : 0);

  // True from the moment the intro starts to leave: the hero's cue to come alive.
  const [revealed, setRevealed] = useState(!showIntro);

  const handleLeave = useCallback(() => setRevealed(true), []);
  const handleEnter = useCallback(() => setShowIntro(false), []);

  return (
    <>
      <WordmarkShapes />
      {showIntro && <Preloader onLeave={handleLeave} onEnter={handleEnter} />}

      <main className="home">
        <Navbar />
        <Hero revealed={revealed} delay={delay} />
        <Story />
        <RibbonGallery />
        <Signature />
        <Moments />
        <Finale />
        {/* Behind the words, over the grounds: see .home in globals.css */}
        <Journey revealed={revealed} delay={delay} />
      </main>
    </>
  );
}
