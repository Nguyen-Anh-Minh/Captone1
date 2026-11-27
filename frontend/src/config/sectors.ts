/**
 * Fallback list of the sector groups (ADR-0008) — the live list comes from GET /industries (Admin, migration 0031).
 * Used for the job "Ngành nghề" and the profile "Lĩnh vực", so jobs and CVs land in a sector the matching understands.
 */
export const SECTORS = [
  'Công nghệ thông tin',
  'Y tế - Dược',
  'Kinh doanh - Marketing',
  'Kế toán - Tài chính',
  'Giáo dục - Đào tạo',
  'Kỹ thuật - Xây dựng',
  'Thiết kế - Sáng tạo',
  'Nhân sự - Hành chính',
  'Luật - Pháp lý',
  'Du lịch - Nhà hàng - Khách sạn',
] as const;

/** id of the shared <datalist> rendered by <SectorOptions />. */
export const SECTOR_LIST_ID = 'sc-sector-options';
