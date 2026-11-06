import { cvFileProblem, MAX_CV_BYTES } from './cv-file-policy';

const PDF = 'application/pdf';
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const file = (mimetype: string, head: string | number[], size = 1000) =>
  ({ mimetype, size, buffer: typeof head === 'string' ? Buffer.from(head) : Buffer.from(head) });

describe('cvFileProblem', () => {
  it('accepts a real PDF and a real DOCX', () => {
    expect(cvFileProblem(file(PDF, '%PDF-1.7'))).toBeNull();
    expect(cvFileProblem(file(DOCX, [0x50, 0x4b, 0x03, 0x04]))).toBeNull();
  });

  it('rejects files over 5 MB', () => {
    expect(cvFileProblem(file(PDF, '%PDF-1.7', MAX_CV_BYTES + 1))).toBe('TOO_LARGE');
    expect(cvFileProblem(file(PDF, '%PDF-1.7', MAX_CV_BYTES))).toBeNull();
  });

  it('rejects other MIME types', () => {
    expect(cvFileProblem(file('image/png', '%PDF'))).toBe('UNSUPPORTED_TYPE');
  });

  it('rejects a file whose content does not match its declared type', () => {
    expect(cvFileProblem(file(PDF, 'MZ executable'))).toBe('UNSUPPORTED_TYPE');
    expect(cvFileProblem(file(DOCX, '%PDF'))).toBe('UNSUPPORTED_TYPE');
  });
});
