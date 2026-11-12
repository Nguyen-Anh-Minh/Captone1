import type { CSSProperties } from 'react';
import type { FigmaImage as FigmaImageSpec } from '@/config/figma-assets';
import { cn } from '@/utils/cn';

/** A Figma-exported image at its design size, cropped the way the Figma frame crops it. */
export function FigmaImage({ image, alt = '', className, imgClassName, scale = 1 }: {
  image: FigmaImageSpec;
  alt?: string;
  className?: string;
  imgClassName?: string;
  /** Draw smaller (or larger) than the Figma size; the crop is relative, so it still matches. */
  scale?: number;
}) {
  const box: CSSProperties = { width: Math.round(image.width * scale), height: Math.round(image.height * scale) };
  const crop: CSSProperties | undefined = image.crop && {
    width: image.crop.width, height: image.crop.height, left: image.crop.left, top: image.crop.top,
  };
  return (
    <span className={cn('relative block shrink-0 overflow-hidden', className)} style={box}>
      {/* eslint-disable-next-line @next/next/no-img-element -- static asset exported from the Figma file */}
      <img
        src={image.src}
        alt={alt}
        className={cn('absolute max-w-none', crop ? '' : 'inset-0 h-full w-full object-cover', imgClassName)}
        style={crop}
      />
    </span>
  );
}
