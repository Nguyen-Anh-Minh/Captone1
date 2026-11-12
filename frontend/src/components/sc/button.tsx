'use client';

import Link from 'next/link';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/utils/cn';

/**
 * Button theo Figma (bản nhóm), cỡ doanh nghiệp: cao 40 px, bo 10 px, chữ 14 px. Trước đó UI Design Document v1.2, mục 2.1.20b:
 * - primary : nền #153178, chữ trắng, không viền, radius 4px
 * - outline : nền trắng, chữ #153178, viền 1px #153178, radius 4px
 * - danger  : nền trắng, chữ #D04848, viền 1px #D04848, radius 4px
 * - disabled: nền #D0E7FF, chữ #153178, opacity .6 (truyền `disabled`)
 * Thư viện này KHÔNG đụng components/ui/button.tsx gốc (auth/admin vẫn dùng bản cũ).
 */
export type ScButtonVariant = 'primary' | 'outline' | 'danger';

export interface ScButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ScButtonVariant;
  fullWidth?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  /** Nếu truyền href → render <Link> (dùng cho Điều hướng). */
  href?: string;
  children: ReactNode;
}

const BASE =
  'inline-flex h-10 items-center justify-center gap-2 px-5 text-[14px] font-semibold transition-colors duration-150 rounded-[10px] cursor-pointer select-none disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sc-primary/40 focus-visible:ring-offset-1';

const VARIANTS: Record<ScButtonVariant, string> = {
  primary: 'bg-sc-primary text-white hover:bg-sc-primary-hover disabled:bg-sc-surface disabled:text-sc-primary disabled:opacity-60',
  outline:
    'bg-white text-sc-primary border border-sc-primary/70 hover:border-sc-primary hover:bg-sc-surface/40 disabled:bg-sc-surface disabled:text-sc-primary disabled:opacity-60 disabled:border-transparent',
  danger:
    'bg-white text-sc-danger-text border border-sc-danger-text hover:bg-sc-danger-border disabled:bg-sc-surface disabled:text-sc-primary disabled:opacity-60 disabled:border-transparent',
};

export function ScButton({
  variant = 'primary',
  fullWidth,
  leftIcon,
  rightIcon,
  href,
  className,
  children,
  ...rest
}: ScButtonProps) {
  const classes = cn(BASE, VARIANTS[variant], fullWidth && 'w-full', className);

  if (href) {
    return (
      <Link href={href} className={classes}>
        {leftIcon}
        {children}
        {rightIcon}
      </Link>
    );
  }

  return (
    <button className={classes} {...rest}>
      {leftIcon}
      {children}
      {rightIcon}
    </button>
  );
}
