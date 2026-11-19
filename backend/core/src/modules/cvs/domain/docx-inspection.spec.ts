import { docxProblem, MAX_DOCX_EXPANDED_BYTES } from './docx-inspection';

/** Minimal ZIP: central directory entries + end record (local headers are not read by the check). */
function zip(entries: { name: string; size: number }[]): Buffer {
  const central = entries.map(({ name, size }) => {
    const h = Buffer.alloc(46);
    h.writeUInt32LE(0x02014b50, 0);
    h.writeUInt32LE(size, 24);
    h.writeUInt16LE(Buffer.byteLength(name), 28);
    return Buffer.concat([h, Buffer.from(name)]);
  });
  const prefix = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0, 0, 0, 0]);
  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(prefix.length, 16);
  return Buffer.concat([prefix, cd, end]);
}

describe('docxProblem', () => {
  it('accepts a Word document', () => {
    expect(docxProblem(zip([{ name: '[Content_Types].xml', size: 1000 }, { name: 'word/document.xml', size: 40_000 }]))).toBeNull();
  });

  it('rejects a ZIP that is not a Word document (renamed archive)', () => {
    expect(docxProblem(zip([{ name: 'photos/a.jpg', size: 10 }]))).toBe('NOT_A_DOCX');
  });

  it('rejects a file that only starts like a ZIP', () => {
    expect(docxProblem(Buffer.from([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]))).toBe('NOT_A_DOCX');
  });

  it('rejects a zip bomb by its declared unpacked size', () => {
    expect(docxProblem(zip([{ name: 'word/document.xml', size: MAX_DOCX_EXPANDED_BYTES }, { name: 'x', size: 2 }])))
      .toBe('EXPANDS_TOO_MUCH');
  });
});
