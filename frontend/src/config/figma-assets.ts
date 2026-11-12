/**
 * Static images exported from the team's Figma file (CareerIgnite copy), served from `public/figma/`.
 * Figma crops most raster images inside their frame; `crop` repeats that crop
 * (size and offset of the image inside an overflow-hidden box, in %), so the result matches the design.
 */
export interface FigmaImage {
  src: string;
  /** Box size in px, as drawn in Figma. */
  width: number;
  height: number;
  crop?: { width: string; height: string; left: string; top: string };
}

export const FIGMA = {
  hero: '/figma/home-hero.png',
  searchIcon: '/figma/icon-search.png',
  locationIcon: '/figma/icon-location.png',
  topRibbon: '/figma/top-ribbon.svg',
  robot: '/figma/icon-robot.png',
  /** City + people illustration (Figma Hồ sơ CV, Tuyển dụng, đăng nhập). */
  illustration: '/figma/illustration-city.png',
} as const;

/** Brand mark inside the white circle of the logo. */
export const LOGO_MARK: FigmaImage = {
  src: '/figma/logo-mark.png', width: 45, height: 37,
  crop: { width: '145.45%', height: '179.78%', left: '-22.73%', top: '-38.2%' },
};

/** Icons of the "Top ngành nghề nổi bật" cards, matched against the field name entered by employers. */
export const FIELD_ICONS: { match: RegExp; image: FigmaImage }[] = [
  { match: /kinh doanh|bán hàng|sales/i, image: { src: '/figma/field-business.png', width: 69, height: 67, crop: { width: '137.57%', height: '141.81%', left: '-19.63%', top: '-20.42%' } } },
  { match: /marketing|truyền thông|quảng cáo|pr\b/i, image: { src: '/figma/field-marketing.png', width: 69, height: 69 } },
  { match: /chăm sóc khách hàng|cskh|customer/i, image: { src: '/figma/field-customer-care.png', width: 71, height: 71, crop: { width: '153.37%', height: '152.91%', left: '-26.69%', top: '-26.91%' } } },
  { match: /nhân sự|hành chính|hr\b/i, image: { src: '/figma/field-hr.png', width: 74, height: 70, crop: { width: '173.91%', height: '184.62%', left: '-35.36%', top: '-41.85%' } } },
  { match: /công nghệ|cntt|phần mềm|\bit\b/i, image: { src: '/figma/field-it.png', width: 80, height: 67, crop: { width: '145.19%', height: '174.69%', left: '-24.74%', top: '-36.36%' } } },
  { match: /tài chính|ngân hàng|fintech/i, image: { src: '/figma/field-finance.png', width: 70, height: 67, crop: { width: '117.5%', height: '122.08%', left: '-8.75%', top: '-11.69%' } } },
  { match: /bất động sản/i, image: { src: '/figma/field-real-estate.png', width: 60, height: 68, crop: { width: '173.42%', height: '152.79%', left: '-36.29%', top: '-26.39%' } } },
  { match: /kế toán|kiểm toán/i, image: { src: '/figma/field-accounting.png', width: 42, height: 62, crop: { width: '238.19%', height: '161.76%', left: '-68.93%', top: '-31.65%' } } },
];

/**
 * Logos from the Figma file, used only for a company whose name matches. Other companies show their own
 * `logo_url` (or initials), so a logo never appears next to a company it does not belong to.
 */
export const COMPANY_LOGOS: { match: RegExp; image: FigmaImage }[] = [
  { match: /\bfpt\b/i, image: { src: '/figma/logo-fpt.png', width: 120, height: 101, crop: { width: '130.72%', height: '122.81%', left: '-13.56%', top: '-13.26%' } } },
  { match: /\bshb\b/i, image: { src: '/figma/logo-shb.png', width: 161, height: 59, crop: { width: '100%', height: '272.73%', left: '0%', top: '-91.82%' } } },
  { match: /\blg\b/i, image: { src: '/figma/logo-lg.png', width: 137, height: 63 } },
  { match: /\bmb\b|mbbank/i, image: { src: '/figma/logo-mb.png', width: 154, height: 69 } },
  { match: /green ?sm/i, image: { src: '/figma/logo-greensm.png', width: 199, height: 58 } },
  { match: /\bvng\b/i, image: { src: '/figma/logo-vng.png', width: 95, height: 41, crop: { width: '100%', height: '232.24%', left: '0%', top: '-65.49%' } } },
  { match: /\btma\b/i, image: { src: '/figma/logo-tma.png', width: 74, height: 45, crop: { width: '100%', height: '164.29%', left: '0%', top: '-32.14%' } } },
  { match: /nash ?tech/i, image: { src: '/figma/logo-nashtech.png', width: 70, height: 50, crop: { width: '116.71%', height: '164.34%', left: '-10.7%', top: '-31.62%' } } },
];

export const fieldIcon = (field: string) => FIELD_ICONS.find((f) => f.match.test(field))?.image ?? null;
export const companyLogo = (name: string) => COMPANY_LOGOS.find((c) => c.match.test(name))?.image ?? null;

/** Scale that fits a Figma image inside a `maxW` x `maxH` box without growing it. */
export const fitScale = (image: FigmaImage, maxW: number, maxH: number) => Math.min(1, maxW / image.width, maxH / image.height);
