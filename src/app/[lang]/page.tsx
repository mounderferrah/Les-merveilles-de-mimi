'use client';

import { useCallback, useState } from 'react';
import { isInitialDocumentLoad } from '@/lib/useInitialLoad';
import Preloader from '@/components/Preloader';
import Navbar from '@/components/Navbar';
import Hero from '@/components/Hero';
import Story from '@/components/Story';
import Numbers from '@/components/Numbers';
import RibbonGallery from '@/components/RibbonGallery';
import Signature from '@/components/Signature';
import Testimonials from '@/components/Testimonials';
import Instagram from '@/components/Instagram';
import Footer from '@/components/Footer';

export default function Home() {
  // Show the preloader only on a real document load / refresh — not when arriving
  // via in-app navigation (e.g. clicking Accueil from the collection page), which
  // should jump straight to the section.
  const [showIntro, setShowIntro] = useState(isInitialDocumentLoad);

  // True from the moment the intro starts to leave: the hero's cue to come alive.
  const [revealed, setRevealed] = useState(!showIntro);

  const handleLeave = useCallback(() => setRevealed(true), []);
  const handleEnter = useCallback(() => setShowIntro(false), []);

  return (
    <>
      {showIntro && <Preloader onLeave={handleLeave} onEnter={handleEnter} />}

      <main>
        <Navbar />
        <Hero revealed={revealed} />
        <Story />
        <Numbers />
        <RibbonGallery />
        <Signature />
        <Instagram />
        <Testimonials />
        <Footer />
      </main>
    </>
  );
}
