import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Skill aliases measured on the VietJobs dataset (s41, OBJ-09/10). Additive only, with a down.
 *
 * VietJobs lists skills as Vietnamese phrases ("Kỹ năng giao tiếp tốt", "Đọc hiểu bản vẽ kỹ thuật", "Google Sheets"):
 * only 16.4% of the 329,591 items matched the dictionary and 48% of postings matched no skill at all.
 *  - SHARED_ALIASES: clear, multi-word or product names. Shared with CV/JD text scanning, so nothing short or general
 *    is here ("AI", "PR", "Word", "kinh doanh" stay importer-only: modules/market/domain/skill-phrases.ts).
 *  - NEW_SKILLS: teachable skills that recur in thousands of postings and had no dictionary entry.
 *  - job_field_sectors: the imported field "Sản xuất - Cơ khí" belongs to the Kỹ thuật - Xây dựng sector.
 * Rows are written with source CURATED_AI and reviewed_at NULL: used at once and listed for Admin review (ADR 0031).
 */
export const SHARED_ALIASES: Record<string, string[]> = {
  'Communication': ['giao tiếp tốt', 'khả năng giao tiếp', 'giao tiếp hiệu quả', 'kỹ năng giao tiếp', 'communication skills',
    'excellent communication', 'interpersonal skills', 'giao tiếp với khách hàng', 'kỹ năng lắng nghe', 'giao tiếp lưu loát'],
  'Teamwork': ['làm việc theo nhóm', 'làm việc nhóm tốt', 'kỹ năng làm việc nhóm', 'tinh thần đồng đội', 'teamwork skills', 'collaboration'],
  'Problem Solving': ['xử lý tình huống', 'xử lý vấn đề', 'giải quyết tình huống', 'xử lý tình huống linh hoạt', 'problem-solving',
    'kỹ năng giải quyết vấn đề'],
  'Time Management': ['sắp xếp thời gian', 'quản lý thời gian hiệu quả', 'kỹ năng quản lý thời gian'],
  'Presentation': ['kỹ năng thuyết trình', 'thuyết trình trước đám đông'],
  'Leadership': ['quản lý đội nhóm', 'quản lý nhóm', 'dẫn dắt đội nhóm', 'kỹ năng lãnh đạo', 'lãnh đạo đội nhóm'],
  'Critical Thinking': ['tư duy logic', 'tư duy phân tích', 'kỹ năng phân tích', 'analytical skills', 'analytical thinking', 'tư duy hệ thống'],
  'Đàm phán': ['thuyết phục', 'kỹ năng thuyết phục', 'thuyết phục khách hàng', 'kỹ năng thuyết phục khách hàng'],
  'Excel': ['google sheet', 'google sheets', 'excel nâng cao'],
  'Tin học văn phòng': ['vi tính văn phòng', 'tin học văn phòng cơ bản', 'kỹ năng tin học văn phòng', 'sử dụng máy tính'],
  'Premiere Pro': ['adobe premiere pro'],
  'After Effects': ['after effect', 'adobe after effect'],
  'Dựng video': ['final cut pro', 'final cut', 'davinci resolve', 'capcut pro', 'chỉnh sửa video', 'edit video', 'quay dựng video',
    'dựng phim', 'quay video', 'quay phim'],
  'Nhiếp ảnh': ['lightroom', 'adobe lightroom'],
  'Thiết kế đồ họa': ['coreldraw', 'corel draw'],
  'AutoCAD': ['autocad 2d', 'autocad 3d', 'auto cad'],
  'Revit': ['revit mep', 'revit architecture', 'revit structure'],
  'SolidWorks': ['autodesk inventor'],
  'Đọc bản vẽ kỹ thuật': ['đọc hiểu bản vẽ kỹ thuật', 'đọc và hiểu bản vẽ kỹ thuật', 'đọc hiểu bản vẽ', 'đọc bản vẽ kĩ thuật'],
  'Kế toán tổng hợp': ['kiến thức kế toán tổng hợp', 'nghiệp vụ kế toán tổng hợp'],
  'Kế toán thuế': ['lập báo cáo thuế', 'báo cáo thuế'],
  'Hệ thống điện công nghiệp': ['điện dân dụng'],
  'Quản lý sản xuất': ['lập kế hoạch sản xuất', 'kế hoạch sản xuất'],
  'Quality Control': ['kiểm tra chất lượng sản phẩm', 'kiểm tra chất lượng', 'quản lý chất lượng', 'kiểm soát chất lượng'],
  'Quản lý tồn kho': ['kiểm kê hàng hóa', 'kiểm đếm hàng hóa', 'nhập xuất hàng hóa'],
  'Social Media Marketing': ['quản lý mạng xã hội', 'tiktok marketing content'],
  'Quảng cáo trực tuyến': ['tiktok ads', 'zalo ads', 'chạy ads'],
  'Content Marketing': ['sáng tạo nội dung', 'viết nội dung', 'xây dựng nội dung', 'sản xuất nội dung', 'kỹ năng viết lách',
    'biên tập nội dung', 'tối ưu nội dung chuẩn seo'],
  'Digital Marketing': ['marketing digital'],
  'SEO': ['seo/sem', 'google search console', 'ahrefs', 'semrush', 'seo onpage', 'seo offpage', 'seo website'],
  'Marketing Analytics': ['phân tích dữ liệu marketing'],
  'Nghiên cứu thị trường': ['phân tích thị trường'],
  'Data Analysis': ['phân tích dữ liệu', 'phân tích số liệu', 'xử lý số liệu', 'kỹ năng phân tích dữ liệu'],
  'Sales': ['tư vấn bán hàng'],
  'Customer Service': ['kỹ năng chăm sóc khách hàng', 'hỗ trợ khách hàng'],
  'Human Resources': ['quản lý nhân sự', 'quản trị nguồn nhân lực'],
  'Recruitment': ['phỏng vấn tuyển dụng', 'sàng lọc hồ sơ', 'kỹ năng phỏng vấn'],
  'English': ['tiếng anh giao tiếp', 'tiếng anh cơ bản', 'đọc hiểu tiếng anh', 'tiếng anh chuyên ngành'],
  'Mua hàng': ['đàm phán giá'],
  'Lập ngân sách': ['kiểm soát chi phí', 'quản lý chi phí'],
  'Phát triển kinh doanh': ['lập kế hoạch kinh doanh', 'phát triển thị trường', 'tìm kiếm khách hàng'],
  'Lean Manufacturing': ['kaizen'],
  'Pha chế': ['pha cà phê'],
  'Chinese': ['tiếng trung giao tiếp', 'tiếng hoa'],
  'Japanese': ['tiếng nhật giao tiếp'],
  'Korean': ['tiếng hàn giao tiếp'],
};

/** name -> [category, aliases]. No sector: these are cross-industry. */
export const NEW_SKILLS: Record<string, [string, string[]]> = {
  'Lập kế hoạch': ['Soft skill', ['kỹ năng lập kế hoạch', 'lên kế hoạch', 'lập kế hoạch công việc', 'xây dựng kế hoạch']],
  'Tổ chức công việc': ['Soft skill', ['kỹ năng tổ chức', 'sắp xếp công việc', 'quản lý công việc', 'điều phối công việc']],
  'Làm việc độc lập': ['Soft skill', ['khả năng làm việc độc lập', 'kỹ năng làm việc độc lập', 'ability to work independently', 'independent work']],
  'Tư duy sáng tạo': ['Soft skill', ['khả năng sáng tạo', 'creative thinking', 'creativity']],
  'Tư vấn khách hàng': ['Domain', ['kỹ năng tư vấn', 'tư vấn sản phẩm', 'tư vấn dịch vụ', 'tư vấn khách hàng qua điện thoại']],
  'Tư duy chiến lược': ['Soft skill', ['strategic thinking', 'hoạch định chiến lược']],
  'Lập báo cáo': ['Soft skill', ['kỹ năng báo cáo', 'viết báo cáo', 'kỹ năng tổng hợp', 'tổng hợp thông tin', 'reporting']],
  'ERP': ['Tool', ['hệ thống erp', 'phần mềm erp', 'sap erp', 'oracle erp']],
};

const FIELD_SECTORS: [string, string][] = [['Sản xuất - Cơ khí', 'Kỹ thuật - Xây dựng']];

export class DatasetSkillAliases1794000000041 implements MigrationInterface {
  name = 'DatasetSkillAliases1794000000041';

  async up(q: QueryRunner): Promise<void> {
    for (const [name, [category]] of Object.entries(NEW_SKILLS)) {
      await q.query(`INSERT IGNORE INTO skills (canonical_name, category, is_active, sector, source, reviewed_at)
        VALUES (?, ?, TRUE, NULL, 'CURATED_AI', NULL)`, [name, category]);
    }
    const all: [string, string[]][] = [...Object.entries(SHARED_ALIASES), ...Object.entries(NEW_SKILLS).map(([n, [, a]]) => [n, a] as [string, string[]])];
    for (const [skill, aliases] of all) {
      const [row] = await q.query('SELECT id FROM skills WHERE canonical_name = ?', [skill]);
      if (!row) continue; // a dictionary without this skill (fresh test DB): nothing to alias
      for (const alias of aliases) {
        // INSERT IGNORE: an alias already registered (for this or another skill) keeps its owner.
        await q.query(`INSERT IGNORE INTO skill_aliases (skill_id, alias, source, reviewed_at) VALUES (?, ?, 'CURATED_AI', NULL)`, [row.id, alias]);
      }
    }
    for (const [field, sector] of FIELD_SECTORS) {
      await q.query(`INSERT IGNORE INTO job_field_sectors (field, sector)
        SELECT ?, name FROM industries WHERE name = ?`, [field, sector]);
    }
  }

  async down(q: QueryRunner): Promise<void> {
    for (const [field, sector] of FIELD_SECTORS) await q.query('DELETE FROM job_field_sectors WHERE field = ? AND sector = ?', [field, sector]);
    for (const [skill, aliases] of Object.entries(SHARED_ALIASES)) {
      for (const alias of aliases) {
        await q.query(`DELETE a FROM skill_aliases a JOIN skills s ON s.id = a.skill_id
          WHERE a.alias = ? AND s.canonical_name = ? AND a.source = 'CURATED_AI' AND a.reviewed_at IS NULL`, [alias, skill]);
      }
    }
    for (const name of Object.keys(NEW_SKILLS)) {
      const [row] = await q.query(`SELECT id FROM skills WHERE canonical_name = ? AND source = 'CURATED_AI'`, [name]);
      if (!row) continue;
      // Links made by the dataset import (job_skills of DATASET postings, market statistics) go with the skill.
      await q.query(`DELETE js FROM job_skills js JOIN job_postings j ON j.id = js.job_id WHERE js.skill_id = ? AND j.origin = 'DATASET'`, [row.id]);
      await q.query('UPDATE market_posting_skills SET skill_id = NULL WHERE skill_id = ?', [row.id]);
      await q.query('DELETE FROM skill_aliases WHERE skill_id = ?', [row.id]);
      try {
        await q.query('DELETE FROM skills WHERE id = ?', [row.id]);
      } catch {
        // Still used by a CV, a platform job or a plan: keep the row, switched off, instead of deleting user data.
        await q.query('UPDATE skills SET is_active = FALSE WHERE id = ?', [row.id]);
      }
    }
  }
}
