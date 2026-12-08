/**
 * Pure helpers of the real job-market import (OBJ-09/10, migration 0040). No I/O here: the CLI in
 * src/tools/import-market-data.ts reads the file and writes the rows; everything that decides a value is tested here.
 */
import { createHash } from 'crypto';

/** RFC 4180 CSV: quoted fields, doubled quotes, commas and newlines inside quotes, CRLF or LF, optional BOM. */
export function* parseCsv(text: string): Generator<string[]> {
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  const n = text.length;
  let row: string[] = [];
  let field = '';
  let quoted = false;
  let any = false;
  while (i < n) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
        quoted = false; i++; continue;
      }
      field += c; i++; continue;
    }
    if (c === '"' && field === '') { quoted = true; any = true; i++; continue; }
    if (c === ',') { row.push(field); field = ''; any = true; i++; continue; }
    if (c === '\r' || c === '\n') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      i++;
      if (any || field !== '' || row.length) { row.push(field); yield row; }
      row = []; field = ''; any = false; continue;
    }
    field += c; any = true; i++;
  }
  if (any || field !== '' || row.length) { row.push(field); yield row; }
}

/** Rows as objects keyed by the (trimmed, lower-cased) header. */
export function* csvRecords(text: string): Generator<Record<string, string>> {
  let header: string[] | null = null;
  for (const row of parseCsv(text)) {
    if (!header) { header = row.map((h) => h.trim().toLowerCase()); continue; }
    const rec: Record<string, string> = {};
    header.forEach((h, k) => { rec[h] = (row[k] ?? '').trim(); });
    yield rec;
  }
}

/**
 * A skills cell as a list: JSON array, Python list repr (['React', "C#"]), or a comma / semicolon / pipe / newline
 * separated string. Empty and very long items are dropped; duplicates (case-insensitive) are removed.
 */
export function parseSkillList(cell: string | null | undefined): string[] {
  const raw = (cell ?? '').trim();
  if (!raw || raw === '[]' || raw.toLowerCase() === 'nan' || raw.toLowerCase() === 'none') return [];
  let items: string[];
  if (raw.startsWith('[') && raw.endsWith(']')) {
    const inner = raw.slice(1, -1);
    items = [];
    const re = /\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|([^,]+))\s*,?/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(inner))) items.push((m[1] ?? m[2] ?? m[3] ?? '').replace(/\\(.)/g, '$1'));
  } else {
    items = raw.split(/[,;|\n]/);
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const it of items) {
    const s = it.trim().replace(/^[-•*]\s*/, '').replace(/\s+/g, ' ');
    if (!s || s.length > 80) continue;
    const k = s.toLowerCase();
    if (!seen.has(k)) { seen.add(k); out.push(s); }
  }
  return out;
}

/** Key used to match a raw skill against the dictionary (canonical names and aliases): lower-case, no accents, no spaces. */
export function skillKey(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase()
    .replace(/\s+/g, '').replace(/[._-](?=js$)/, '');
}

/**
 * Salary to VND per month. Datasets give either VND (15000000), millions ("15"), or text ("15 - 25 triệu",
 * "1,000 - 2,000 USD", "Thỏa thuận"). USD uses a fixed rate given by the caller (stated in the dataset note).
 */
export function parseSalary(text: string | null | undefined, usdRate = 25_000): { min: number | null; max: number | null } {
  const t = (text ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
  if (!t || /th[oỏ]a thu[aậ]n|negotiable|c[aạ]nh tranh|competitive/.test(t)) return { min: null, max: null };
  const usd = /usd|\$/.test(t);
  const nums = (t.match(/\d+(?:[.,]\d+)*/g) ?? []).map((x) => {
    // "1,000" / "1.000" thousands vs "1,5" decimal: a group of exactly 3 digits after the separator is thousands.
    if (/^\d{1,3}([.,]\d{3})+$/.test(x)) return Number(x.replace(/[.,]/g, ''));
    return Number(x.replace(',', '.'));
  }).filter((v) => Number.isFinite(v) && v > 0);
  if (!nums.length) return { min: null, max: null };
  const toVnd = (v: number) => {
    if (usd) return Math.round(v * usdRate);
    if (v < 1_000) return Math.round(v * 1_000_000); // millions
    return Math.round(v);
  };
  let [a, b] = [nums[0], nums[1] ?? null];
  let min: number | null = toVnd(a);
  let max: number | null = b != null ? toVnd(b) : null;
  if (/^(t[ớo]i|up to|đến|den)\b/.test(t)) { max = min; min = null; }
  else if (/^(t[ừu]|from|trên|tren)\b/.test(t) && b == null) { max = null; }
  if (min != null && max != null && min > max) [min, max] = [max, min];
  const sane = (v: number | null) => (v != null && v >= 500_000 && v <= 1_000_000_000 ? v : null);
  return { min: sane(min), max: sane(max) };
}

export type JobType = 'INTERNSHIP' | 'FRESHER' | 'PART_TIME' | 'JUNIOR' | 'MIDDLE' | 'SENIOR';

/** Months of experience from "Không yêu cầu", "Dưới 1 năm", "1 - 2 năm", "Trên 5 năm", "2 years". */
export function parseExperienceMonths(text: string | null | undefined): number | null {
  const t = (text ?? '').toLowerCase();
  if (!t.trim()) return null;
  if (/kh[oô]ng y[eê]u c[aầ]u|no experience|ch[uư]a c[oó] kinh nghi[eệ]m/.test(t)) return 0;
  const nums = (t.match(/\d+(?:[.,]\d+)?/g) ?? []).map((x) => Number(x.replace(',', '.')));
  if (!nums.length) return null;
  const months = /th[aá]ng|month/.test(t) && !/n[aă]m|year/.test(t);
  const first = nums[0];
  const value = /d[uư][oớ]i|under|less than/.test(t) ? first / 2 : first;
  return Math.round(months ? value : value * 12);
}

export function jobTypeFrom(title: string, level: string | null | undefined, experienceMonths: number | null): JobType {
  const t = `${title} ${level ?? ''}`.toLowerCase();
  if (/th[uự]c t[aậ]p|intern/.test(t)) return 'INTERNSHIP';
  if (/b[aá]n th[oờ]i gian|part[- ]?time/.test(t)) return 'PART_TIME';
  if (/senior|tr[uư][oở]ng|lead|manager|qu[aả]n l[yý]|head/.test(t)) return 'SENIOR';
  if (/fresher|m[oớ]i t[oố]t nghi[eệ]p/.test(t)) return 'FRESHER';
  if (experienceMonths == null || experienceMonths <= 6) return 'FRESHER';
  if (experienceMonths <= 24) return 'JUNIOR';
  if (experienceMonths <= 60) return 'MIDDLE';
  return 'SENIOR';
}

/**
 * Posting date. Accepts ISO dates, dd/mm/yyyy, and relative Vietnamese/English text ("2 ngày trước", "3 weeks ago",
 * "Posted 5 hours ago", "Hôm nay") measured from the scrape date. Returns YYYY-MM-DD or null.
 */
export function parsePostedDate(text: string | null | undefined, scrapeDate?: string | null): string | null {
  const t = (text ?? '').trim().toLowerCase();
  if (!t) return null;
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  const base = scrapeDate ? parsePostedDate(scrapeDate) : null;
  if (!base) return null;
  const d = new Date(`${base}T00:00:00Z`);
  if (/h[oô]m nay|today|gi[oờ]|hour|ph[uú]t|minute|v[uừ]a/.test(t)) return base;
  if (/h[oô]m qua|yesterday/.test(t)) { d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); }
  m = t.match(/(\d+)\s*(ng[aà]y|day|tu[aầ]n|week|th[aá]ng|month)/);
  if (!m) return null;
  const k = Number(m[1]);
  const unit = m[2];
  if (/ng[aà]y|day/.test(unit)) d.setUTCDate(d.getUTCDate() - k);
  else if (/tu[aầ]n|week/.test(unit)) d.setUTCDate(d.getUTCDate() - 7 * k);
  else d.setUTCMonth(d.getUTCMonth() - k);
  return d.toISOString().slice(0, 10);
}

export const monthOf = (isoDate: string | null): string | null => (isoDate ? `${isoDate.slice(0, 7)}-01` : null);

export const stableRef = (...parts: (string | null | undefined)[]): string =>
  createHash('sha1').update(parts.map((p) => (p ?? '').trim().toLowerCase()).join('\u0001')).digest('hex').slice(0, 32);

/** Maps a dataset category to one of SCIP's job fields (job_field_sectors); unknown categories keep their own name. */
const FIELD_RULES: [RegExp, string][] = [
  [/c[oô]ng ngh[eệ] th[oô]ng tin|\bit\b|ph[aầ]n m[eề]m|software|l[aậ]p tr[iì]nh|developer|data|d[uữ] li[eệ]u/, 'Công nghệ thông tin'],
  [/k[eế] to[aá]n|ki[eể]m to[aá]n|accounting|audit/, 'Kế toán - Kiểm toán'],
  [/t[aà]i ch[ií]nh|ng[aâ]n h[aà]ng|finance|bank|ch[uứ]ng kho[aá]n/, 'Kế toán - Tài chính'],
  [/marketing|truy[eề]n th[oô]ng|qu[aả]ng c[aá]o|pr\b/, 'Marketing - Truyền thông'],
  [/kinh doanh|b[aá]n h[aà]ng|sales|t[uư] v[aấ]n/, 'Kinh doanh - Bán hàng'],
  [/nh[aâ]n s[uự]|hr\b|human resource|tuy[eể]n d[uụ]ng/, 'Nhân sự'],
  [/thi[eế]t k[eế]|design|đ[oồ] h[oọ]a/, 'Thiết kế'],
  [/logistics|v[aậ]n t[aả]i|kho v[aậ]n|xu[aấ]t nh[aậ]p kh[aẩ]u|supply chain/, 'Logistics'],
  [/y t[eế]|d[uư][oợ]c|b[eệ]nh vi[eệ]n|healthcare|nurse|đi[eề]u d[uư][oỡ]ng/, 'Y tế - Dược'],
  [/gi[aá]o d[uụ]c|đ[aà]o t[aạ]o|gi[aá]o vi[eê]n|teacher|education/, 'Giáo dục - Đào tạo'],
  [/x[aâ]y d[uự]ng|ki[eế]n tr[uú]c|construction|architect/, 'Kỹ thuật - Xây dựng'],
  [/lu[aậ]t|ph[aá]p l[yý]|legal|law/, 'Luật - Pháp lý'],
  [/nh[aà] h[aà]ng|kh[aá]ch s[aạ]n|du l[iị]ch|hotel|restaurant|f&b/, 'Du lịch - Nhà hàng - Khách sạn'],
  [/s[aả]n xu[aấ]t|c[oơ] kh[ií]|đi[eệ]n|k[yỹ] thu[aậ]t|manufactur|engineer/, 'Kỹ thuật - Xây dựng'],
];

/** VietJobs' 16 category codes (snake_case) mapped explicitly: keyword rules alone misread several (tư vấn, kỹ thuật). */
const VIETJOBS_FIELDS: Record<string, string> = {
  kinh_doanh_bán_hàng_chăm_sóc_khách_hàng: 'Kinh doanh - Bán hàng',
  sản_xuất_lao_động_phổ_thông_cơ_khí: 'Sản xuất - Cơ khí',
  marketing_truyền_thông_quảng_cáo_nội_dung: 'Marketing - Truyền thông',
  tài_chính_kế_toán_ngân_hàng_bảo_hiểm: 'Kế toán - Kiểm toán',
  du_lịch_nhà_hàng_khách_sạn_dịch_vụ: 'Du lịch - Nhà hàng - Khách sạn',
  thiết_kế_nghệ_thuật_giải_trí_truyền_hình_báo_chí: 'Thiết kế',
  nhân_sự_hành_chính_pháp_chế_tư_vấn: 'Nhân sự',
  xây_dựng_kiến_trúc_bất_động_sản: 'Kỹ thuật - Xây dựng',
  công_nghệ_thông_tin_kỹ_thuật_số: 'Công nghệ thông tin',
  logistics_vận_tải_chuỗi_cung_ứng: 'Logistics',
  kỹ_thuật_điện_điện_tử_viễn_thông: 'Kỹ thuật - Xây dựng',
  giáo_dục_đào_tạo_nghiên_cứu: 'Giáo dục - Đào tạo',
  y_tế_dược_chăm_sóc_sức_khỏe_công_nghệ_sinh_học: 'Y tế - Dược',
  ngôn_ngữ_dịch_thuật: 'Ngôn ngữ - Biên phiên dịch',
  nông_nghiệp_năng_lượng_môi_trường: 'Nông nghiệp - Môi trường',
  nhóm_nghề_khác: 'Khác',
};

export function fieldFor(category: string | null | undefined, title = ''): string {
  const raw = `${category ?? ''}`.trim().toLowerCase().normalize('NFC');
  if (VIETJOBS_FIELDS[raw]) return VIETJOBS_FIELDS[raw];
  const c = raw.replace(/_/g, ' ');
  for (const [re, field] of FIELD_RULES) if (re.test(c)) return field;
  const t = title.toLowerCase();
  for (const [re, field] of FIELD_RULES) if (re.test(t)) return field;
  return raw ? c.replace(/^./, (x) => x.toUpperCase()) : 'Khác';
}

/** Badges a scraped listing page puts on their own line before the real text ("GẤP\nUnity Developer", "Pro\nFPT IS"). */
const BADGES = new Set(['gấp', 'gap', 'pro', 'hot', 'mới', 'moi', 'new', 'top', 'urgent']);
export function cleanScraped(s: string | null | undefined): string {
  return `${s ?? ''}`.split(/\r?\n/).map((x) => x.trim()).filter((x) => x && !BADGES.has(x.toLowerCase())).join(' ').trim();
}

/** Words that look like skills inside titles but are not ("IT Helpdesk", "Upto 40M"); single letters too, except C/R. */
const TITLE_STOP = new Set(['it', 'pro', 'hot', 'up', 'upto', 'to', 'ha', 'noi', 'hn', 'hcm', 'm', 'k', 'vn', 'ai/ml', 'ky', 'laptrinh',
  'laptrinhvien', 'congnghethongtin', 'nhanvienit', 'cntt', 'domain', 'admin', 'data', 'sales', 'kinhdoanh', 'developer', 'engineer']);

/**
 * Dictionary skills named in a job title, for datasets that carry no skills column (TopCV 2026 has title only).
 * Tries the longest word run first (1-4 words): "Business Analyst" beats "Analyst"; each word is used once.
 * `has(key)` answers whether skillKey(phrase) is a dictionary name/alias. Returns the phrases as written.
 */
/** Role phrases in titles -> the skill they stand for (kept under this name when the dictionary lacks it). */
const ROLE_RULES: [RegExp, string][] = [
  [/business analyst|ph[aâ]n t[ií]ch nghi[eệ]p v[uụ]|ph[aâ]n t[ií]ch kinh doanh|(^|[^a-z])ba([^a-z]|$)/i, 'Business Analysis'],
  [/project manager|qu[aả]n l[yý] d[uự] [aá]n|(^|[^a-z])pm([^a-z]|$)/i, 'Project Management'],
  [/tester|ki[eể]m th[uử]|(^|[^a-z])(qa|qc)([^a-z]|$)|quality assurance/i, 'Software Testing'],
  [/\.net|dotnet/i, '.NET'],
  [/(^|[^a-z])sap([^a-z]|$)/i, 'SAP'],
  [/front[- ]?end/i, 'Frontend'],
  [/back[- ]?end/i, 'Backend'],
  [/full[- ]?stack/i, 'Fullstack'],
  [/helpdesk|it support|h[oỗ] tr[oợ] (cntt|k[yỹ] thu[aậ]t|it)/i, 'IT Support'],
  [/qu[aả]n tr[iị] h[eệ] th[oố]ng|system admin|sysadmin/i, 'System Administration'],
  [/product owner|(^|[^a-z])po([^a-z]|$)/i, 'Product Owner'],
  [/presale|pre-sale/i, 'Presales'],
  [/embedded|nh[uú]ng/i, 'Embedded'],
  [/data engineer/i, 'Data Engineering'],
  [/data analyst|ph[aâ]n t[ií]ch d[uữ] li[eệ]u/i, 'Data Analysis'],
  [/devops/i, 'DevOps'],
];

export function titleSkills(title: string, has: (key: string) => boolean): string[] {
  const roles = ROLE_RULES.filter(([re]) => re.test(cleanScraped(title))).map(([, label]) => label);
  const words = cleanScraped(title).split(/[\s,/|()[\]–—:;!?]+|\s-\s/).map((w) => w.replace(/^[-'".]+|[-'".]+$/g, '')).filter(Boolean);
  const used = new Array(words.length).fill(false);
  const out: string[] = [];
  for (let n = Math.min(4, words.length); n >= 1; n--) {
    for (let i = 0; i + n <= words.length; i++) {
      if (used.slice(i, i + n).some(Boolean)) continue;
      const phrase = words.slice(i, i + n).join(' ');
      const key = skillKey(phrase);
      if (TITLE_STOP.has(key) || (key.length < 2 && !['c', 'r'].includes(key))) continue;
      if (/^\d/.test(key) || !has(key)) continue;
      for (let j = i; j < i + n; j++) used[j] = true;
      out.push(phrase);
    }
  }
  // A role label wins over the same thing found as a word ("Backend Developer" -> Backend once).
  const covered = (x: string) => ROLE_RULES.some(([re, label]) => roles.includes(label) && (re.test(x) || skillKey(label) === skillKey(x)));
  return [...new Set([...roles, ...out.filter((x) => !covered(x))])];
}
