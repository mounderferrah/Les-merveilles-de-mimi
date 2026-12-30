'use client';

import Link from 'next/link';
import { WhatsAppIcon } from '@/components/SweetCard';
import { FACEBOOK, INSTAGRAM, PHONE, WHATSAPP } from '@/data/contact';
import { useLocale, useT } from '@/i18n';

const SOCIAL = [
  { name: 'Instagram', href: INSTAGRAM, icon: <g fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="2.5" y="2.5" width="19" height="19" rx="5.5" /><circle cx="12" cy="12" r="4.4" /><circle cx="17.4" cy="6.6" r=".6" /></g> },
  { name: 'Facebook', href: FACEBOOK, icon: <path d="M13.6 21.5v-8.2h2.8l.5-3.3h-3.3V7.9c0-1 .4-1.8 1.9-1.8H17V3.2c-.3 0-1.2-.2-2.3-.2-2.4 0-4.1 1.5-4.1 4.2V10H7.8v3.3h2.8v8.2z" fill="currentColor" /> },
] as const;

/** The end of the home page: everything a visitor needs to get in touch, in the heart of the wheel. */
export default function Finale() {
  const t = useT();
  const locale = useLocale();
  const links = [['nav.home', ''], ['nav.collection', '/collection'], ['nav.history', '#histoire']] as const;

  return (
    <footer id="contact" className="finale">
      <div data-stop="finale" className="medallion medallion-night finale-heart">
        <p className="brand-latin font-serif text-[2rem] leading-none text-[#FFF7E0]" translate="no">Les Merveilles</p>
        <p className="brand-latin mt-1 font-serif italic text-[1.15rem] leading-none text-[#F2D27A]" translate="no">de Mimi</p>
        <p className="mt-4 max-w-[19rem] font-sans text-[12.5px] leading-[1.75] text-[#F3E8CF]/85 text-balance">{t('footer.tagline')}</p>

        <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className="gold-button mt-5 px-6 text-[#2E2118]"><WhatsAppIcon />{t('footer.whatsapp.cta')}</a>
        <p className="mt-3.5 font-sans text-[13px] text-[#F3E8CF]">
          <a href={`tel:${PHONE.replace(/\s/g, '')}`} dir="ltr" translate="no" className="hover:text-[#FDC921] transition-colors">{PHONE}</a>
          <span className="mx-2 text-[#D9BA66]" aria-hidden="true">·</span>{t('footer.location.label')}
        </p>

        <div className="mt-3.5 flex gap-2.5">
          {SOCIAL.map(({ name, href, icon }) => (
            <a key={name} href={href} target="_blank" rel="noopener noreferrer" aria-label={name} className="grid h-10 w-10 place-items-center rounded-full border border-[#D9BA66]/50 text-[#F2DD9C] transition-colors hover:border-[#FDC921] hover:text-[#FDC921]">
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">{icon}</svg>
            </a>
          ))}
        </div>

        <nav className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-1" aria-label={t('footer.nav.label')}>
          {links.map(([key, path]) => (
            <Link key={key} href={`/${locale}${path}`} className="font-sans text-[11px] tracking-[0.12em] text-[#F3E8CF]/85 transition-colors hover:text-[#FDC921]">{t(key)}</Link>
          ))}
        </nav>
        <p className="mt-3 max-w-[15rem] font-sans text-[10px] leading-relaxed text-[#F3E8CF]/65">© {new Date().getFullYear()} Les Merveilles de Mimi — {t('footer.copyright')}</p>
      </div>
    </footer>
  );
}
