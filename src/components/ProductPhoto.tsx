'use client';

import { useState } from 'react';
import Image from 'next/image';
import { EXTS, type Product } from '@/data/products';

/** A product's photo, whichever format it was saved in; a quiet ornament when there is none. */
export default function ProductPhoto({ product, sizes, alt = product.name, original = false, eager = false, className = '', onLoad }: {
  product: Product;
  sizes: string;
  alt?: string;
  original?: boolean; // the untouched file, for looking very closely
  eager?: boolean;
  className?: string;
  onLoad?: () => void;
}) {
  const [extIdx, setExtIdx] = useState(0);

  if (extIdx >= EXTS.length) {
    return original ? null : (
      <span className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-[#EDE0CC] to-[#D9C8AD] font-serif text-6xl text-[#B8895A]/40" aria-hidden="true">✦</span>
    );
  }
  return (
    <Image
      key={extIdx}
      src={`/${product.image}.${EXTS[extIdx]}`}
      alt={alt}
      fill
      draggable={false}
      unoptimized={original}
      loading={eager ? 'eager' : 'lazy'}
      sizes={sizes}
      className={`object-cover ${className}`}
      onLoad={onLoad}
      onError={() => setExtIdx((i) => i + 1)}
    />
  );
}
