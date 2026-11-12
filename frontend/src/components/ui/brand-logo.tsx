import Link from 'next/link';
import { LOGO_MARK } from '@/config/figma-assets';
import { cn } from '@/utils/cn';
import { FigmaImage } from './figma-image';

interface BrandLogoProps {
  /** `light` = on a dark background (white text), `dark` = on a white background. */
  variant?: 'light' | 'dark';
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  /** Figma: header writes "SMART CAREER", footer writes "Smart Career". */
  label?: string;
  labelClassName?: string;
}

const MARK: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'h-8 w-8', md: 'h-10 w-10', lg: 'h-[50px] w-[50px]',
};
const TEXT: Record<NonNullable<BrandLogoProps['size']>, string> = { sm: 'text-base', md: 'text-lg', lg: 'text-2xl' };
const MARK_SCALE: Record<NonNullable<BrandLogoProps['size']>, number> = { sm: 0.64, md: 0.8, lg: 1 };

/** Logo as in the Figma file: the people mark in a white circle, then the name in bold. */
export function BrandLogo({ variant = 'dark', className, size = 'md', label = 'SMART CAREER', labelClassName }: BrandLogoProps) {
  return (
    <Link href="/" className={cn('group inline-flex select-none items-center gap-2.5', className)}>
      <span
        className={cn(
          'flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-white transition-transform group-hover:scale-105',
          variant === 'dark' && 'ring-1 ring-sc-line',
          MARK[size],
        )}
      >
        <FigmaImage image={LOGO_MARK} scale={MARK_SCALE[size]} imgClassName="mix-blend-darken" />
      </span>
      <span className={cn('whitespace-nowrap font-bold tracking-tight', TEXT[size], labelClassName, variant === 'light' ? 'text-white' : 'text-sc-primary')}>{label}</span>
    </Link>
  );
}
