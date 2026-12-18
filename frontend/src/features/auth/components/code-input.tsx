'use client';

/** One field for the 6-digit code: digits only, large letter-spaced text, autofill from the SMS/e-mail on phones. */
export function CodeInput({ id, value, onChange, invalid, describedBy }: {
  id: string; value: string; onChange: (v: string) => void; invalid?: boolean; describedBy?: string;
}) {
  return (
    <input
      id={id} value={value} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="••••••"
      onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
      aria-invalid={invalid} aria-describedby={describedBy}
      className="h-14 w-full rounded-[10px] border border-sc-input-line/60 text-center font-mono text-[26px] font-bold tracking-[0.5em] text-sc-primary outline-none placeholder:text-sc-placeholder focus:border-sc-primary focus:ring-2 focus:ring-sc-primary/15"
    />
  );
}
