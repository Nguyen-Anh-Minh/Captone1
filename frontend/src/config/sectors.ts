/**
 * The 10 sector groups (ADR-0008). Same list as Core `jobs/domain/sectors.ts` and migration 0028; used as suggestions
 * for the job "Ngành nghề" and the profile "Lĩnh vực", so jobs and CVs land in a sector the matching understands.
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
