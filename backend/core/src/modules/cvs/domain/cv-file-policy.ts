/** CV upload rules (BUSINESS_RULES §2). Pure: no Nest or TypeORM imports. */
export const MAX_CV_BYTES = 10 * 1024 * 1024; // confirmed by the team 2026-11-26 (was 5 MB)

const SIGNATURES: Record<string, (b: Buffer) => boolean> = {
  'application/pdf': (b) => b.subarray(0, 1024).includes(Buffer.from('%PDF-')),
  // DOCX is a ZIP container.
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': (b) =>
    b[0] === 0x50 && b[1] === 0x4b,
  // CV photos / scans, read by OCR in the AI service (ADR-0007).
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
};

const IMAGE_TYPES: Record<string, { extensions: string[]; mimes: string[] }> = {
  'image/jpeg': { extensions: ['.jpg', '.jpeg'], mimes: ['image/jpeg', 'image/jpg', 'image/pjpeg'] },
  'image/png': { extensions: ['.png'], mimes: ['image/png'] },
};

export type CvFileProblem = 'TOO_LARGE' | 'UNSUPPORTED_TYPE';

type CvUploadFile = { size: number; mimetype: string; originalname?: string; buffer: Buffer };

const PDF_MIME_TYPES = new Set(['application/pdf', 'application/x-pdf', 'application/acrobat', 'text/pdf']);
const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const GENERIC_MIME_TYPES = new Set(['', 'application/octet-stream', 'binary/octet-stream', 'application/zip', 'application/x-zip-compressed']);

/** Detect the actual type from content, using the filename only when the browser sends a generic MIME. */
export function detectCvMimeType(file: CvUploadFile): string | null {
  const mime = file.mimetype.trim().toLowerCase();
  const extension = file.originalname?.toLowerCase().match(/\.[^.]+$/)?.[0] ?? '';

  if (SIGNATURES['application/pdf'](file.buffer)) {
    if (extension === '.docx' || mime === DOCX_MIME) return null;
    if (extension === '.pdf' || PDF_MIME_TYPES.has(mime) || (GENERIC_MIME_TYPES.has(mime) && !extension)) {
      return 'application/pdf';
    }
    return null;
  }

  if (SIGNATURES[DOCX_MIME](file.buffer)) {
    if (extension === '.pdf' || PDF_MIME_TYPES.has(mime)) return null;
    if (extension === '.docx' || mime === DOCX_MIME || (GENERIC_MIME_TYPES.has(mime) && !extension)) {
      return DOCX_MIME;
    }
    return null;
  }

  // An image is accepted only when its bytes, its name and its declared type all say the same image type.
  for (const [type, { extensions, mimes }] of Object.entries(IMAGE_TYPES)) {
    if (!SIGNATURES[type](file.buffer)) continue;
    const nameOk = !extension || extensions.includes(extension);
    const mimeOk = mimes.includes(mime) || GENERIC_MIME_TYPES.has(mime);
    return nameOk && mimeOk ? type : null;
  }
  return null;
}

/** Accepted types: what the bytes are called for the user, and the extension the file should carry. */
const ACCEPTED_LABELS: Record<string, { label: string; extension: string; extensions: string[] }> = {
  'application/pdf': { label: 'PDF', extension: '.pdf', extensions: ['.pdf'] },
  [DOCX_MIME]: { label: 'DOCX', extension: '.docx', extensions: ['.docx'] },
  'image/jpeg': { label: 'ảnh JPG', extension: '.jpg', extensions: ['.jpg', '.jpeg'] },
  'image/png': { label: 'ảnh PNG', extension: '.png', extensions: ['.png'] },
};

/** Common image formats that are recognised only to explain the rejection (not accepted: ADR-0007 is JPG/PNG). */
function unsupportedImageLabel(b: Buffer): string | null {
  if (b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return 'WEBP';
  if (b.subarray(0, 4).toString('latin1') === 'GIF8') return 'GIF';
  if (b.subarray(4, 8).toString('latin1') === 'ftyp') {
    const brand = b.subarray(8, 12).toString('latin1');
    if (brand === 'avif' || brand === 'avis') return 'AVIF';
    if (['heic', 'heix', 'mif1', 'msf1', 'hevc'].includes(brand)) return 'HEIC';
  }
  if (b[0] === 0x42 && b[1] === 0x4d) return 'BMP';
  return null;
}

/**
 * A user-facing explanation for a rejected file, based on what its bytes really are.
 * Returns null when nothing more specific than the generic message can be said.
 */
export function explainCvFileRejection(file: CvUploadFile): string | null {
  const extension = file.originalname?.toLowerCase().match(/\.[^.]+$/)?.[0] ?? '';
  for (const [type, info] of Object.entries(ACCEPTED_LABELS)) {
    if (!SIGNATURES[type](file.buffer)) continue;
    if (!extension || info.extensions.includes(extension)) return null;
    return `Tệp này thực chất là ${info.label} nhưng đang đặt đuôi "${extension}". Đổi tên đuôi không đổi được định dạng: ` +
      `hãy để đúng đuôi "${info.extension}" rồi tải lên lại.`;
  }
  const image = unsupportedImageLabel(file.buffer);
  if (image) {
    const named = extension ? ` (đang đặt đuôi "${extension}")` : '';
    return `Tệp này là ảnh ${image}${named}. Hệ thống chỉ đọc được ảnh JPG hoặc PNG: hãy mở ảnh và lưu lại dạng PNG ` +
      `(ví dụ Paint → Lưu thành → PNG) hoặc chụp màn hình CV, rồi tải lên lại.`;
  }
  return null;
}

/** MIME metadata can be empty or generic in browsers; the actual file content is authoritative. */
export function cvFileProblem(file: CvUploadFile): CvFileProblem | null {
  if (file.size > MAX_CV_BYTES) return 'TOO_LARGE';
  return detectCvMimeType(file) ? null : 'UNSUPPORTED_TYPE';
}
