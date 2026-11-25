'use client';

import { useState } from 'react';
import { cn } from '@/utils/cn';

/** Share of opaque pixels that are near-white from which a logo is treated as "made for dark backgrounds". */
const LIGHT_LOGO_SHARE = 0.4;

/**
 * Company logo from companies.logo_url, fitted inside its box (wide wordmarks are not cropped).
 * Many brands publish a white logo for their coloured header (CellphoneS, GEARVN): on a white card it would be
 * invisible, so after loading the image is sampled and a light logo gets a dark plate (sc-primary).
 * Sampling only works for same-origin images; any other logo keeps the white plate.
 */
export function CompanyLogoImg({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [dark, setDark] = useState(false);

  function inspect(img: HTMLImageElement) {
    try {
      const w = Math.min(img.naturalWidth || 200, 200);
      const h = Math.max(1, Math.round((w * (img.naturalHeight || 100)) / (img.naturalWidth || 200)));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, w, h);
      const data = ctx.getImageData(0, 0, w, h).data;
      let opaque = 0;
      let white = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 128) continue;
        opaque += 1;
        if (data[i] > 235 && data[i + 1] > 235 && data[i + 2] > 235) white += 1;
      }
      setDark(opaque > 0 && white / opaque >= LIGHT_LOGO_SHARE);
    } catch {
      // Cross-origin image (tainted canvas): keep the white plate.
    }
  }

  return (
    <span className={cn('flex items-center justify-center overflow-hidden rounded-xl border p-1', dark ? 'border-sc-primary bg-sc-primary' : 'border-sc-line bg-white', className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- company logo URL (companies.logo_url), any size */}
      <img src={src} alt={alt} className="max-h-full max-w-full object-contain" onLoad={(e) => inspect(e.currentTarget)} />
    </span>
  );
}
