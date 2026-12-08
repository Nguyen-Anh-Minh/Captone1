/**
 * Reading one item of a dataset's skills column ("Sử dụng thành thạo tin học văn phòng (Word, Excel)", "Kỹ năng giao
 * tiếp tốt", "Trung thực") as dictionary skills (s41). Pure: the importer passes the dictionary lookup in.
 *
 * Two tiers of aliases (decision 08/12/2026):
 *  - clear aliases live in skill_aliases (migration 0041) and are shared with CV/JD text scanning;
 *  - short or ambiguous ones ("AI", "PR", "Word", "kinh doanh", "điện") are DATASET_ALIASES below. They are used only
 *    here, on a cell that is already a list of skills, never on free CV text where "AI" means artificial intelligence.
 * Personal traits (honest, careful, hard-working) are not teachable skills: they are counted, not attached to a job.
 */

/** Lower-case, no Vietnamese accents, single spaces. */
export function foldPhrase(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Words that wrap a skill in a sentence: "Sử dụng thành thạo Excel", "Có kiến thức về kế toán". */
const LEAD = /^(?:(?:co|biet|su dung|thanh thao|thao|tot|ky nang|kha nang|kien thuc(?: ve)?|am hieu(?: ve)?|hieu biet(?: ve)?|nam vung|kinh nghiem(?: ve)?|uu tien(?: biet)?|nang luc|tinh than|cac|cong cu|phan mem|ung dung|van dung)\s+)+/;
/** Qualifiers after it: "... tốt", "... cơ bản", "... là lợi thế". */
const TRAIL = /(?:\s+(?:tot|cao|co ban|hieu qua|thanh thao|chuyen nghiep|manh|nhanh|trong cong viec|voi cong viec|la loi the|la mot loi the|la diem cong|nang cao))+$/;
const SPLIT = /[,/&;+]|\bva\b|\bhoac\b/;

const strip = (s: string) => s.replace(LEAD, '').replace(TRAIL, '').replace(/^[\s\-:,.]+|[\s\-:,.]+$/g, '').trim();

const TRAITS = new Set([
  'trung thuc', 'that tha', 'chinh truc', 'can than', 'ti mi', 'ti mi can than', 'can than ti mi', 'can trong', 'chinh xac', 'chi tiet',
  'nhanh nhen', 'nhanh nhay', 'cham chi', 'sieng nang', 'can cu', 'nhiet tinh', 'nhiet huyet', 'tam huyet', 'chu dong', 'nang dong',
  'ham hoc hoi', 'hoc hoi', 'cau tien', 'chiu kho', 'chiu kho hoc hoi', 'trach nhiem', 'co trach nhiem', 'tinh than trach nhiem',
  'tinh than trach nhiem cao', 'trach nhiem cao', 'co tinh than trach nhiem', 'co tinh than trach nhiem cao', 'co trach nhiem trong cong viec',
  'co trach nhiem voi cong viec', 'lam viec co trach nhiem', 'chu dong trong cong viec', 'linh hoat', 'hoa dong', 'kien tri', 'kien nhan',
  'nhan nai', 'tu tin', 'hoat bat', 'hoat ngon', 'nhay ben', 'than thien', 'vui ve', 'nang no', 'huong ngoai', 'suc khoe tot',
  'co suc khoe tot', 'co tinh than cau tien', 'tinh than cau tien', 'thai do cau tien', 'co tinh than hoc hoi', 'tinh than hoc hoi',
  'chu dong hoc hoi', 'chiu duoc ap luc', 'chiu duoc ap luc cong viec', 'chiu duoc ap luc cao', 'chiu duoc ap luc cong viec cao',
  'chiu ap luc cong viec', 'chiu ap luc cao', 'chiu ap luc', 'chiu duoc ap luc doanh so', 'kha nang chiu ap luc', 'kha nang chiu duoc ap luc',
  'lam viec duoi ap luc', 'lam viec duoi ap luc cao', 'kha nang lam viec duoi ap luc', 'kha nang lam viec duoi ap luc cao',
  'co kha nang lam viec duoi ap luc cao', 'ky luat', 'ky luat cao', 'tu giac', 'lich su', 'tan tam', 'tan tinh', 'chu dao', 'coi mo',
  'dam me', 'dam me cong viec', 'dam me kinh doanh', 'yeu thich kinh doanh', 'nghiem tuc', 'ngan nap', 'gon gang', 'kheo leo', 'tich cuc',
  'thai do tot', 'thai do tich cuc', 'tu duy tich cuc', 'quyet doan', 'quyet liet', 'thang than', 'cau thi', 'ky tinh', 'ky luong',
  'dang tin cay', 'chuyen nghiep', 'tac phong chuyen nghiep', 'tac phong lam viec chuyen nghiep', 'tac phong nhanh nhen',
  'ngoai hinh', 'ngoai hinh ua nhin', 'giong noi de nghe', 'trung thanh', 'honest', 'careful', 'hard-working', 'hardworking',
  'proactive', 'detail-oriented', 'attention to detail', 'responsible', 'enthusiastic', 'dynamic', 'chu y den chi tiet',
]);

export function isPersonalTrait(raw: string): boolean {
  const s = foldPhrase(raw);
  if (TRAITS.has(s) || TRAITS.has(strip(s))) return true;
  // "Trung thực, cẩn thận": every part is a trait
  const parts = s.split(SPLIT).map((p) => strip(p.trim())).filter(Boolean);
  return parts.length > 1 && parts.every((p) => TRAITS.has(p));
}

/**
 * Phrases to look up, best first: the item as written, without the bracket, without lead-in/trailing words. `parts` are
 * the items inside brackets and the sides of a list ("Word, Excel", "giao tiếp và đàm phán"): used only when the
 * whole phrase is not a skill.
 */
export function phraseCandidates(raw: string): { whole: string[]; parts: string[] } {
  const s = foldPhrase(raw);
  const head = s.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').replace(/^[\s\-:]+|[\s\-:]+$/g, '');
  const whole = [...new Set([s, head, strip(head), strip(strip(head))].filter(Boolean))];
  const parts: string[] = [];
  for (const m of s.matchAll(/\(([^)]*)\)/g)) parts.push(...m[1].split(SPLIT));
  const last = whole[whole.length - 1] ?? '';
  if (SPLIT.test(last)) parts.push(...last.split(SPLIT));
  return { whole, parts: [...new Set(parts.map((p) => strip(p.trim())).filter(Boolean))] };
}

/**
 * Dictionary skill ids for one skills-column item. `lookup(phrase)` answers the skill id of a folded phrase (the caller
 * applies its own key function). Returns the whole-phrase hit when there is one, else every part that is a skill.
 */
export function resolveSkillItem(raw: string, lookup: (phrase: string) => number | undefined): { ids: number[]; trait: boolean } {
  if (isPersonalTrait(raw)) return { ids: [], trait: true };
  const { whole, parts } = phraseCandidates(raw);
  for (const w of whole) { const id = lookup(w); if (id) return { ids: [id], trait: false }; }
  const ids: number[] = [];
  for (const p of parts) { const id = lookup(p); if (id && !ids.includes(id)) ids.push(id); }
  return { ids, trait: false };
}

/**
 * Importer-only aliases (canonical skill -> aliases). Too short or too general to be shared with CV/JD text scanning,
 * but unambiguous inside a dataset's skills column.
 */
export const DATASET_ALIASES: Record<string, string[]> = {
  'Microsoft Word': ['word'],
  // not 'ai': in VietJobs "AI" mostly means AI tools (ChatGPT, Canva AI), not Adobe Illustrator
  'Illustrator': ['adobe ai'],
  // not 'pr': in marketing postings it means public relations
  'Premiere Pro': ['premiere'],
  'After Effects': ['ae'],
  'Photoshop': ['ps'],
  'Tin học văn phòng': ['tin học', 'vi tính', 'máy tính', 'office', 'phần mềm văn phòng', 'outlook', 'internet', 'email', 'laptop', 'google workspace'],
  'Excel': ['bảng tính'],
  'Quản lý dự án': ['project', 'ms project', 'microsoft project'],
  'Phần mềm kế toán': ['fast', 'bravo'],
  'Thiết kế 3D': ['3d', 'corona', 'vray', 'v-ray', 'lumion', 'enscape', 'rhino', '3d max', '3dmax', '3dsmax'],
  'SolidWorks': ['inventor', 'catia', 'creo', 'nx'],
  'Thiết kế đồ họa': ['thiết kế', 'corel'],
  'Đọc bản vẽ kỹ thuật': ['bản vẽ'],
  'AutoCAD': ['cad'],
  'Hệ thống điện công nghiệp': ['điện'],
  'Gia công cơ khí': ['cơ khí'],
  'Kế toán thuế': ['thuế'],
  'Digital Marketing': ['marketing', 'digital'],
  'Content Marketing': ['content', 'viết bài', 'viết lách'],
  'Quảng cáo trực tuyến': ['ads'],
  'Social Media Marketing': ['tiktok', 'zalo', 'facebook', 'fanpage', 'instagram', 'youtube', 'zalo oa', 'tiktok shop'],
  'Sales': ['bán hàng', 'kinh doanh', 'chốt sale', 'chốt đơn'],
  'Human Resources': ['nhân sự'],
  'Recruitment': ['phỏng vấn'],
  'Hành chính văn phòng': ['hành chính', 'văn phòng'],
  'Critical Thinking': ['phân tích', 'logic'],
  'Communication': ['ứng xử', 'lắng nghe', 'biết lắng nghe'],
  'Teamwork': ['phối hợp', 'hợp tác'],
  'Presentation': ['trình bày'],
  'Quản lý tồn kho': ['kiểm kê', 'nhận hàng', 'xuất hàng', 'sắp xếp hàng hóa', 'phân loại hàng hóa'],
  'Bảo trì máy móc': ['bảo trì', 'bảo dưỡng', 'vận hành máy', 'vận hành máy móc'],
  'An toàn lao động': ['an toàn'],
  'Phục vụ nhà hàng': ['phục vụ', 'order'],
  'Nấu ăn chuyên nghiệp': ['nấu ăn', 'bếp', 'chế biến món ăn'],
  'Lễ tân khách sạn': ['tiếp đón khách'],
  'Lập kế hoạch': ['hoạch định', 'planning'],
  'Tổ chức công việc': ['tổ chức', 'sắp xếp'],
  'Tư duy sáng tạo': ['sáng tạo'],
  'Tư vấn khách hàng': ['tư vấn'],
  'Làm việc độc lập': ['độc lập'],
  'Lập báo cáo': ['báo cáo', 'tổng hợp'],
  'CRM': ['quản lý khách hàng'],
  'Phần mềm kế toán MISA': ['misa'],
  'Customer Service': ['cskh'],
  'ERP': ['odoo'],
};
