import { SECTOR_LIST_ID, SECTORS } from '@/config/sectors';

/** Suggestions for a "Ngành / Lĩnh vực" input (ADR-0008): pick a sector group, or type another field. */
export function SectorOptions() {
  return (
    <datalist id={SECTOR_LIST_ID}>
      {SECTORS.map((s) => <option key={s} value={s} />)}
    </datalist>
  );
}
