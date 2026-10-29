/** CV upload rules (BUSINESS_RULES §2). Pure: no Nest or TypeORM imports. */
export const MAX_CV_BYTES = 5 * 1024 * 1024; // [TO BE CONFIRMED]

const SIGNATURES: Record<string, (b: Buffer) => boolean> = {
  'application/pdf': (b) => b.subarray(0, 4).toString() === '%PDF',
  // DOCX is a ZIP container
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': (b) => b[0] === 0x50 && b[1] === 0x4b,
};

export type CvFileProblem = 'TOO_LARGE' | 'UNSUPPORTED_TYPE';

/** The declared MIME type must be allowed AND match the file's magic bytes. */
export function cvFileProblem(file: { size: number; mimetype: string; buffer: Buffer }): CvFileProblem | null {
  if (file.size > MAX_CV_BYTES) return 'TOO_LARGE';
  const matches = SIGNATURES[file.mimetype];
  if (!matches || !matches(file.buffer)) return 'UNSUPPORTED_TYPE';
  return null;
}
