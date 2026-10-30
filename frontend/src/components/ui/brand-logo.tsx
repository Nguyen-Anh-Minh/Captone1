import Link from 'next/link';
import { cn } from '@/utils/cn';

interface BrandLogoProps {
  variant?: 'light' | 'dark';
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function BrandLogo({ variant = 'dark', className, size = 'md' }: BrandLogoProps) {
  const isLight = variant === 'light';

  return (
    <Link href="/" className={cn('inline-flex items-center gap-2.5 select-none group', className)}>
      <div
        className={cn(
          'flex items-center justify-center rounded-full shrink-0 shadow-sm transition-transform group-hover:scale-105',
          size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-10 w-10' : 'h-8 w-8',
          isLight ? 'bg-white text-navy-800' : 'bg-navy-800 text-white',
        )}
      >
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          className={size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-5 w-5'}
        >
          <path d="M12 2l2.4 6.9 7.3.3-5.7 4.6 2 7.1-6-4.2-6 4.2 2-7.1-5.7-4.6 7.3-.3z" />
        </svg>
      </div>
      <span
        className={cn(
          'font-extrabold tracking-wide uppercase',
          size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-xl' : 'text-base',
          isLight ? 'text-white' : 'text-navy-900',
        )}
      >
        SMART CAREER
      </span>
    </Link>
  );
}

