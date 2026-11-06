/** CV upload rules (BUSINESS_RULES §2). Pure: no Nest or TypeORM imports. */
export const MAX_CV_BYTES = 5 * 1024 * 1024; // [TO BE CONFIRMED]

const SIGNATURES: Record<string, (b: Buffer) => boolean> = {
  'application/pdf': (b) => b.subarray(0, 1024).includes(Buffer.from('%PDF-')),
  // DOCX is a ZIP container.
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': (b) =>
    b[0] === 0x50 && b[1] === 0x4b,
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
  }
  return null;
}

/** MIME metadata can be empty or generic in browsers; the actual file content is authoritative. */
export function cvFileProblem(file: CvUploadFile): CvFileProblem | null {
  if (file.size > MAX_CV_BYTES) return 'TOO_LARGE';
  return detectCvMimeType(file) ? null : 'UNSUPPORTED_TYPE';
}
