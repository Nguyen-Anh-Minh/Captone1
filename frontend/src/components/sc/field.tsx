import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { cn } from '@/utils/cn';

/**
 * FE-1 — Input theo UI Design Document v1.2, mục 2.1.20d.1:
 * nền trắng, viền 0.5px #31318A, radius 4px, placeholder #A2A0A0.
 * Gồm ScField (label + control), ScInput, ScSelect, ScTextarea.
 */
const CONTROL =
  'w-full min-h-11 rounded-[10px] border border-sc-input-line/50 bg-white px-4 py-2.5 text-[14px] text-sc-ink outline-none transition-colors placeholder:text-sc-placeholder focus:border-sc-primary focus:ring-2 focus:ring-sc-primary/15';

export function ScField({
  label,
  htmlFor,
  hint,
  className,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={htmlFor} className="block text-[14px] font-medium text-sc-primary">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-sc-muted">{hint}</p>}
    </div>
  );
}

export function ScInput({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(CONTROL, className)} {...rest} />;
}

export function ScSelect({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(CONTROL, 'cursor-pointer appearance-none bg-[url("data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%236F779C%22%20stroke-width%3D%222.5%22%3E%3Cpath%20d%3D%22m6%209%206%206%206-6%22%2F%3E%3C%2Fsvg%3E")] bg-[length:12px] bg-[right_1rem_center] bg-no-repeat pr-9', className)} {...rest}>
      {children}
    </select>
  );
}

export function ScTextarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(CONTROL, 'min-h-[88px] resize-y', className)} {...rest} />;
}
