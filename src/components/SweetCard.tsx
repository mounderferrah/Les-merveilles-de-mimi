'use client';

import type { CSSProperties } from 'react';
import arch from '@/assets/dome/arch.webp';
import ProductPhoto from '@/components/ProductPhoto';
import { orderLink } from '@/data/contact';
import type { Product } from '@/data/products';
import { useT } from '@/i18n';

/** One sweet in its tiled arch. The photo opens the window where it can be looked at closely. */
export default function SweetCard({ product, index, onLook }: { product: Product; index: number; onLook: (photo: DOMRect) => void }) {
  const t = useT();

  return (
    <article data-sweet className="sweet group" style={{ '--i': index } as CSSProperties}>
      <button
        type="button"
        className="sweet-photo"
        aria-label={`${t('window.open')} : ${product.name}`}
        onClick={(e) => onLook(e.currentTarget.getBoundingClientRect())}
      >
        <span className="absolute inset-[2.2%] overflow-hidden rounded-[6%/4.5%]">
          <ProductPhoto product={product} sizes="(max-width: 640px) 80vw, (max-width: 1024px) 38vw, 24vw" className="transition-transform duration-[1100ms] ease-out group-hover:scale-[1.06]" />
        </span>
        <span className="absolute inset-0 bg-[length:100%_100%]" style={{ backgroundImage: `url(${arch.src})` }} aria-hidden="true" />
        <span className="sweet-loupe" aria-hidden="true">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L21 21M10.5 7.8v5.4M7.8 10.5h5.4" /></svg>
        </span>
      </button>

      <div className="flex flex-1 flex-col items-center px-3 pb-3 text-center">
        <p className="sweet-price" dir="ltr">{product.price}</p>
        <h3 className="mt-3 font-serif text-[1.45rem] leading-tight text-[#2E2118]">{product.name}</h3>
        <p className="mt-2 mb-5 flex-1 font-sans text-[13px] leading-[1.7] text-[#2E2118]/75">{t(`product.${product.key}.desc`)}</p>
        <a href={orderLink(t('product.order_prefix'), product.name)} target="_blank" rel="noopener noreferrer" className="gold-button w-full">
          <WhatsAppIcon />
          {t('product.order_cta')}
        </a>
      </div>
    </article>
  );
}

export function WhatsAppIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="shrink-0">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}
