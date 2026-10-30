import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { cn } from '@/utils/cn';

const CONTROL_BASE =
  'w-full rounded-control border border-border bg-surface px-3 py-2 text-sm text-main placeholder:text-muted/60 transition-colors duration-150 ' +
  'focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 ' +
  'disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400';

interface FieldProps {
  label: string;
  id: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}

export function Field({ label, id, error, hint, required, children, className }: FieldProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="block text-sm font-medium text-main">
          {label} {required && <span className="text-danger">*</span>}
        </label>
        {hint && <span className="text-xs text-muted">{hint}</span>}
      </div>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-danger font-medium">
          {error}
        </p>
      )}
    </div>
  );
}

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} className={cn(CONTROL_BASE, className)} />;
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...rest} className={cn(CONTROL_BASE, 'cursor-pointer pr-8', className)}>
      {children}
    </select>
  );
}

export function Textarea({ className, rows = 4, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...rest} rows={rows} className={cn(CONTROL_BASE, 'resize-y leading-relaxed', className)} />;
}

export function Checkbox({
  label,
  className,
  id,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode }) {
  return (
    <label htmlFor={id} className={cn('inline-flex items-center gap-2 text-sm text-main select-none cursor-pointer', className)}>
      <input
        {...rest}
        id={id}
        type="checkbox"
        className="h-4 w-4 rounded-[4px] border-border text-primary focus:ring-primary/30 accent-primary cursor-pointer"
      />
      <span>{label}</span>
    </label>
  );
}
