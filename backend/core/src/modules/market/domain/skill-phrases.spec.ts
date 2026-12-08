import { DATASET_ALIASES, foldPhrase, isPersonalTrait, phraseCandidates, resolveSkillItem } from './skill-phrases';
import { skillKey } from './market-import';
import { NEW_SKILLS, SHARED_ALIASES } from '../../../migrations/0041-dataset-skill-aliases';

const DICT: Record<string, number> = {
  communication: 19, giaotiep: 19, excel: 22, microsoftword: 79, tinhocvanphong: 162, powerpoint: 78, illustrator: 74,
  docbanvekythuat: 229, damphan: 163, word: 79, ai: 74,
};
const lookup = (p: string) => DICT[skillKey(p)];

describe('skill phrases of a dataset skills column (s41)', () => {
  it('folds accents and spaces', () => {
    expect(foldPhrase('  Kỹ  năng Giao tiếp ')).toBe('ky nang giao tiep');
  });

  it('removes lead-in and trailing words and keeps the items inside brackets', () => {
    const c = phraseCandidates('Sử dụng thành thạo tin học văn phòng (Word, Excel, PowerPoint)');
    expect(c.whole).toContain('tin hoc van phong');
    expect(c.parts).toEqual(['word', 'excel', 'powerpoint']);
    expect(phraseCandidates('Kỹ năng giao tiếp tốt').whole).toContain('giao tiep');
  });

  it('resolves the whole phrase first, else each listed part', () => {
    expect(resolveSkillItem('Thành thạo tin học văn phòng (Word, Excel)', lookup)).toEqual({ ids: [162], trait: false });
    expect(resolveSkillItem('Word, Excel', lookup)).toEqual({ ids: [79, 22], trait: false });
    expect(resolveSkillItem('Kỹ năng giao tiếp và đàm phán', lookup)).toEqual({ ids: [19, 163], trait: false });
    expect(resolveSkillItem('Đọc bản vẽ kỹ thuật', lookup)).toEqual({ ids: [229], trait: false });
    expect(resolveSkillItem('Tư duy thẩm mỹ', lookup)).toEqual({ ids: [], trait: false });
  });

  it('does not read "AI" or "PR" as Adobe tools (AI tools, public relations)', () => {
    const flat = Object.values(DATASET_ALIASES).flat();
    expect(flat).not.toContain('ai');
    expect(flat).not.toContain('pr');
  });

  it('counts personal traits apart and never turns them into skills', () => {
    for (const t of ['Trung thực', 'Cẩn thận, tỉ mỉ', 'Có tinh thần trách nhiệm cao', 'Chịu được áp lực công việc', 'Proactive']) {
      expect(isPersonalTrait(t)).toBe(true);
      expect(resolveSkillItem(t, lookup)).toEqual({ ids: [], trait: true });
    }
    expect(isPersonalTrait('Kỹ năng giao tiếp')).toBe(false);
  });

  it('keeps short or general aliases out of the shared dictionary (they would misread CV text)', () => {
    const shared = Object.values(SHARED_ALIASES).flat().concat(Object.values(NEW_SKILLS).flatMap(([, a]) => a));
    const datasetOnly = new Set(Object.values(DATASET_ALIASES).flat().map(skillKey));
    for (const a of shared) {
      expect(datasetOnly.has(skillKey(a))).toBe(false);
      // one word of 4 letters or fewer is too easy to meet in prose ("AI", "PR", "Word", "điện") -> importer-only
      if (!/\s/.test(a.trim())) expect(skillKey(a).length).toBeGreaterThan(4);
    }
    expect(new Set(shared.map(foldPhrase)).size).toBe(shared.length);
  });
});
