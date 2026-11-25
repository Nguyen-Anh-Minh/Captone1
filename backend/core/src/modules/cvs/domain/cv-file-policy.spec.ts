import { cvFileProblem, detectCvMimeType, explainCvFileRejection, MAX_CV_BYTES } from './cv-file-policy';

const PDF = 'application/pdf';
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const file = (mimetype: string, head: string | number[], size = 1000) =>
  ({ mimetype, size, buffer: typeof head === 'string' ? Buffer.from(head) : Buffer.from(head) });

describe('cvFileProblem', () => {
  it('accepts a real PDF and a real DOCX', () => {
    expect(cvFileProblem(file(PDF, '%PDF-1.7'))).toBeNull();
    expect(cvFileProblem(file(DOCX, [0x50, 0x4b, 0x03, 0x04]))).toBeNull();
  });

  it('rejects files over 10 MB', () => {
    expect(cvFileProblem(file(PDF, '%PDF-1.7', MAX_CV_BYTES + 1))).toBe('TOO_LARGE');
    expect(cvFileProblem(file(PDF, '%PDF-1.7', MAX_CV_BYTES))).toBeNull();
  });

  it('rejects other MIME types', () => {
    expect(cvFileProblem(file('image/png', '%PDF'))).toBe('UNSUPPORTED_TYPE');
    expect(cvFileProblem(file('image/gif', 'GIF89a'))).toBe('UNSUPPORTED_TYPE');
  });

  it('accepts a real JPG or PNG photo of a CV (read by OCR, ADR-0007)', () => {
    const named = (mimetype: string, head: number[], originalname: string) => ({ ...file(mimetype, head), originalname });
    expect(detectCvMimeType(named('image/jpeg', [0xff, 0xd8, 0xff, 0xe0], 'cv.jpg'))).toBe('image/jpeg');
    expect(detectCvMimeType(named('image/png', [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 'cv.PNG'))).toBe('image/png');
  });

  it('rejects an image renamed to another type, and a PDF renamed to .png', () => {
    const named = (mimetype: string, head: string | number[], originalname: string) => ({ ...file(mimetype, head), originalname });
    expect(detectCvMimeType(named('application/pdf', [0xff, 0xd8, 0xff, 0xe0], 'cv.pdf'))).toBeNull();
    expect(detectCvMimeType(named('image/png', [0xff, 0xd8, 0xff, 0xe0], 'cv.png'))).toBeNull();
    expect(detectCvMimeType(named('image/png', '%PDF-1.7', 'cv.png'))).toBeNull();
  });

  it('rejects a file whose content does not match its declared type', () => {
    expect(cvFileProblem(file(PDF, 'MZ executable'))).toBe('UNSUPPORTED_TYPE');
    expect(cvFileProblem(file(DOCX, '%PDF'))).toBe('UNSUPPORTED_TYPE');
  });

  it('explains a rejection by what the bytes really are', () => {
    const named = (mimetype: string, head: string | number[], originalname: string) => ({ ...file(mimetype, head), originalname });
    const jpgAsPdf = explainCvFileRejection(named('application/pdf', [0xff, 0xd8, 0xff, 0xe0], 'cv.pdf'));
    expect(jpgAsPdf).toContain('ảnh JPG');
    expect(jpgAsPdf).toContain('".pdf"');
    expect(jpgAsPdf).toContain('".jpg"');
    expect(explainCvFileRejection(named('image/png', '%PDF-1.7', 'cv.png'))).toContain('PDF');
    const webp = [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50];
    expect(explainCvFileRejection(named('application/pdf', webp, 'cv.pdf'))).toContain('ảnh WEBP');
    const avif = [0, 0, 0, 0x1c, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66];
    expect(explainCvFileRejection(named('image/jpeg', avif, 'cv.jpg'))).toContain('ảnh AVIF');
    expect(explainCvFileRejection(named('application/pdf', 'MZ executable', 'cv.pdf'))).toBeNull();
    expect(explainCvFileRejection(named('image/jpeg', [0xff, 0xd8, 0xff, 0xe0], 'cv.jpg'))).toBeNull();
  });
});
