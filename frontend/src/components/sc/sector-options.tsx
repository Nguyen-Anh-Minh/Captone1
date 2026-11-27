'use client';

import { useQuery } from '@tanstack/react-query';
import { SECTOR_LIST_ID, SECTORS } from '@/config/sectors';
import { apiClient } from '@/lib/api-client';

/**
 * Suggestions for a "Ngành / Lĩnh vực" input (ADR-0008): the industries Admin manages (GET /industries, migration
 * 0031), or the shipped list while that answer is not there. Typing another field stays possible.
 */
export function SectorOptions() {
  const industries = useQuery({
    queryKey: ['industries'],
    queryFn: () => apiClient<{ name: string; nameEn: string | null }[]>('/industries'),
    staleTime: 10 * 60_000,
  });
  const names = industries.data?.length ? industries.data.map((i) => i.name) : SECTORS;
  return (
    <datalist id={SECTOR_LIST_ID}>
      {names.map((s) => <option key={s} value={s} />)}
    </datalist>
  );
}
