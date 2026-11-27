import {
  buildTree, createsCycle, findDuplicates, foldKey, parseCsv, splitList, suggestForTerm, termSimilarity, toCsv, validParent,
} from './knowledge-rules';

const dict = [
  { skillId: 1, name: 'Kế toán công nợ', aliases: ['quản lý công nợ'] },
  { skillId: 2, name: 'Công nợ phải thu', aliases: ['accounts receivable'] },
  { skillId: 3, name: 'Quản lý kho', aliases: ['warehouse management'] },
  { skillId: 4, name: 'Excel', aliases: ['microsoft excel'] },
];

describe('knowledge rules', () => {
  it('folds Vietnamese accents like the AI normalizer', () => {
    expect(foldKey('Kế Toán Công Nợ')).toBe('ke toan cong no');
    expect(foldKey('Đào tạo')).toBe('dao tao');
    expect(foldKey('Node.js.')).toBe('node.js');
    expect(foldKey('C#')).toBe('c#');
  });

  it('recognises a known term with or without accents and never proposes it again', () => {
    expect(suggestForTerm('ke toan cong no', dict)).toBe('KNOWN');
    expect(suggestForTerm('Accounts Receivable', dict)).toBe('KNOWN');
  });

  it('proposes a near-identical spelling as an alias, a loosely related one as a new skill, nothing for noise', () => {
    const alias = suggestForTerm('quản lí kho', dict);
    expect(alias).toMatchObject({ skillId: 3, kind: 'ALIAS' });
    const related = suggestForTerm('quản lý kho lạnh', dict);
    expect(related).toMatchObject({ skillId: 3, kind: 'SKILL' });
    expect(suggestForTerm('xyz', dict)).toBeNull();
    expect(suggestForTerm('Nông nghiệp hữu cơ', [...dict, { skillId: 9, name: 'Kiểm soát nhiễm khuẩn', aliases: [] }])).toBeNull();
  });

  it('flags shared keys and near-identical names as possible duplicates, never the same skill with itself', () => {
    const dups = findDuplicates([
      ...dict,
      { skillId: 5, name: 'Quan ly kho', aliases: [] },
      { skillId: 6, name: 'Microsoft Exel', aliases: [] },
    ]);
    expect(dups.find((d) => d.reason === 'SAME_KEY' && d.a.id === 3 && d.b.id === 5)).toBeTruthy();
    expect(dups.find((d) => d.reason === 'SIMILAR_NAME' && [d.a.id, d.b.id].includes(6))).toBeFalsy();
    expect(dups.every((d) => d.a.id !== d.b.id)).toBe(true);
  });

  it('keeps the tree order DOMAIN > SPECIALIZATION > JOB_FAMILY > JOB_ROLE and refuses loops', () => {
    expect(validParent('DOMAIN', null)).toBe(true);
    expect(validParent('SPECIALIZATION', null)).toBe(false);
    expect(validParent('JOB_ROLE', 'DOMAIN')).toBe(true);
    expect(validParent('DOMAIN', 'JOB_ROLE')).toBe(false);
    const parentOf = new Map<number, number | null>([[1, null], [2, 1], [3, 2]]);
    expect(createsCycle(1, 3, parentOf)).toBe(true);
    expect(createsCycle(3, 1, parentOf)).toBe(false);
  });

  it('builds a nested tree and keeps orphans visible as roots', () => {
    const tree = buildTree([
      { id: 1, parentId: null, kind: 'DOMAIN' as const, name: 'B' },
      { id: 2, parentId: 1, kind: 'SPECIALIZATION' as const, name: 'S' },
      { id: 3, parentId: 99, kind: 'JOB_ROLE' as const, name: 'Orphan' },
    ]);
    expect(tree.map((n) => n.id)).toEqual([1, 3]);
    expect(tree[0].children[0].id).toBe(2);
  });

  it('round-trips CSV with quotes, commas, new lines and lists, and neutralises formulas', () => {
    const csv = toCsv(['name', 'aliases', 'note'], [
      { name: 'Kế toán, thuế', aliases: ['a', 'b'], note: 'say "hi"\nok' },
      { name: '=HYPERLINK("x")', aliases: [], note: null },
    ]);
    const rows = parseCsv(csv);
    expect(rows[0]).toEqual({ name: 'Kế toán, thuế', aliases: 'a|b', note: 'say "hi"\nok' });
    expect(rows[1].name.startsWith("'=")).toBe(true);
    expect(splitList(' a | A | b ||')).toEqual(['a', 'b']);
  });

  it('scores word overlap even when spelling differs', () => {
    expect(termSimilarity('Quản lý tồn kho', 'quan ly kho')).toBeGreaterThan(0.6);
    expect(termSimilarity('SEO', 'Python')).toBeLessThan(0.3);
  });
});
