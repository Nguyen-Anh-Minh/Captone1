/**
 * Structural check of a DOCX upload before it is stored (CV_PIPELINE_PLAN S5). Reads only the ZIP central
 * directory (no decompression, no library): the file must contain `word/document.xml`, have a sane number of
 * entries, and not declare more than MAX_DOCX_EXPANDED_BYTES once unpacked (zip bomb). Pure: no Nest/TypeORM.
 */
export const MAX_DOCX_EXPANDED_BYTES = 50 * 1024 * 1024;
export const MAX_DOCX_ENTRIES = 2000;

export type DocxProblem = 'NOT_A_DOCX' | 'TOO_MANY_ENTRIES' | 'EXPANDS_TOO_MUCH';

const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const EOCD_MIN = 22;

function endOfCentralDirectory(b: Buffer): number {
  const stop = Math.max(0, b.length - EOCD_MIN - 0xffff); // the ZIP comment is at most 65535 bytes
  for (let p = b.length - EOCD_MIN; p >= stop; p--) {
    if (b.readUInt32LE(p) === EOCD_SIGNATURE) return p;
  }
  return -1;
}

export function docxProblem(b: Buffer): DocxProblem | null {
  if (b.length < EOCD_MIN) return 'NOT_A_DOCX';
  const eocd = endOfCentralDirectory(b);
  if (eocd < 0) return 'NOT_A_DOCX';
  const entries = b.readUInt16LE(eocd + 10);
  const size = b.readUInt32LE(eocd + 12);
  const offset = b.readUInt32LE(eocd + 16);
  if (entries === 0xffff || offset === 0xffffffff) return 'NOT_A_DOCX'; // ZIP64: never produced for a CV
  if (entries > MAX_DOCX_ENTRIES) return 'TOO_MANY_ENTRIES';
  if (offset + size > eocd) return 'NOT_A_DOCX';

  let p = offset;
  let expanded = 0;
  let hasDocument = false;
  for (let i = 0; i < entries; i++) {
    if (p + 46 > eocd || b.readUInt32LE(p) !== CENTRAL_SIGNATURE) return 'NOT_A_DOCX';
    const nameLength = b.readUInt16LE(p + 28);
    const next = p + 46 + nameLength + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
    if (next > eocd) return 'NOT_A_DOCX';
    if (b.toString('utf8', p + 46, p + 46 + nameLength) === 'word/document.xml') hasDocument = true;
    expanded += b.readUInt32LE(p + 24);
    if (expanded > MAX_DOCX_EXPANDED_BYTES) return 'EXPANDS_TOO_MUCH';
    p = next;
  }
  return hasDocument ? null : 'NOT_A_DOCX';
}
