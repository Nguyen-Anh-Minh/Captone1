import {
  DEFAULT_TARGET_LEVEL, estimatedHours, findGaps, guidanceFor, HOURS_PER_LEVEL, orderGaps, priorityOf,
  SkillRequirement, weekPlan,
} from './skill-gap';

const req = (over: Partial<SkillRequirement>): SkillRequirement => ({
  jobId: 'j1', jobTitle: 'IT Support', skillId: 1, skillName: 'Docker', requirement: 'REQUIRED', minProficiency: null, ...over,
});

describe('findGaps', () => {
  it('keeps missing skills and skills below the highest level asked, drops skills already good enough', () => {
    const gaps = findGaps(
      [
        req({ skillId: 1, skillName: 'Docker', minProficiency: 2 }),
        req({ jobId: 'j2', jobTitle: 'DevOps', skillId: 1, skillName: 'Docker', minProficiency: 4 }),
        req({ skillId: 2, skillName: 'Linux' }),
        req({ skillId: 3, skillName: 'Git', minProficiency: 2 }),
      ],
      new Map([[1, 3], [3, 2]]),
    );
    expect(gaps.map((g) => g.skillName)).toEqual(['Docker', 'Linux']);
    expect(gaps[0]).toMatchObject({ currentLevel: 3, targetLevel: 4, demandCount: 2, requiredCount: 2, jobTitles: ['IT Support', 'DevOps'] });
    expect(gaps[1]).toMatchObject({ currentLevel: null, targetLevel: DEFAULT_TARGET_LEVEL });
  });

  it('keeps a profile skill whose level is unknown as a gap, without turning null into 0', () => {
    const [gap] = findGaps([req({ minProficiency: 2 })], new Map([[1, null]]));
    expect(gap).toMatchObject({ currentLevel: null, targetLevel: 2 });
  });

  it('keeps an assessed level 0 as a gap with currentLevel 0', () => {
    const [gap] = findGaps([req({})], new Map([[1, 0]]));
    expect(gap.currentLevel).toBe(0);
  });

  it('labels the target: job requirement when a job sets the highest level, estimate otherwise', () => {
    const fromJob = findGaps([req({ minProficiency: 4 }), req({ jobId: 'j2' })], new Map());
    expect(fromJob[0]).toMatchObject({ targetLevel: 4, targetLevelSource: 'JOB_REQUIREMENT' });
    const estimated = findGaps([req({ minProficiency: 2 }), req({ jobId: 'j2' })], new Map());
    expect(estimated[0]).toMatchObject({ targetLevel: DEFAULT_TARGET_LEVEL, targetLevelSource: 'ESTIMATED_DEFAULT' });
  });

  it('counts a job once even if it lists the skill twice', () => {
    const [gap] = findGaps([req({}), req({}), req({ requirement: 'PREFERRED' })], new Map());
    expect(gap.demandCount).toBe(1);
    expect(gap.requiredCount).toBe(1);
  });
});

describe('priority and order', () => {
  const gap = (requiredCount: number, demandCount: number) =>
    ({ skillId: 1, skillName: 'X', currentLevel: null, targetLevel: 3, targetLevelSource: 'ESTIMATED_DEFAULT' as const, requiredCount, demandCount, jobTitles: [] });

  it('ranks required and widely wanted skills first', () => {
    expect(priorityOf(gap(2, 5))).toBe(1);
    expect(priorityOf(gap(1, 1))).toBe(2);
    expect(priorityOf(gap(0, 4))).toBe(3);
    expect(priorityOf(gap(0, 1))).toBe(4);
  });

  it('numbers items from 1 in priority, then demand, then effort order', () => {
    const items = orderGaps([
      { ...gap(0, 1), skillName: 'Figma' },
      { ...gap(1, 3), skillName: 'Linux' },
      { ...gap(1, 3), skillName: 'Docker', currentLevel: 2 },
    ]);
    expect(items.map((i) => [i.displayOrder, i.skillName])).toEqual([[1, 'Linux'], [2, 'Docker'], [3, 'Figma']]);
  });

  it('estimates effort from the level gap', () => {
    expect(estimatedHours({ currentLevel: null, targetLevel: 3 })).toBe(3 * HOURS_PER_LEVEL);
    expect(estimatedHours({ currentLevel: 2, targetLevel: 3 })).toBe(HOURS_PER_LEVEL);
  });
});

describe('weekPlan', () => {
  it('lays items out back to back at 10 h per week', () => {
    expect(weekPlan([30, 10, 15])).toEqual([
      { weekFrom: 1, weekTo: 3 }, { weekFrom: 4, weekTo: 4 }, { weekFrom: 5, weekTo: 6 },
    ]);
  });
});

describe('guidanceFor', () => {
  it('lists up to three jobs', () => {
    const g = {
      skillId: 1, skillName: 'X', currentLevel: null, targetLevel: 3, targetLevelSource: 'ESTIMATED_DEFAULT' as const,
      requiredCount: 1, demandCount: 4, jobTitles: ['A', 'B', 'C', 'D'],
    };
    expect(guidanceFor(g)).toBe('Cần cho: A, B, C và 1 việc khác');
  });

  it('the week plan follows the weekly study time the student chose (audit item 8)', () => {
    expect(weekPlan([20, 20], 20)).toEqual([{ weekFrom: 1, weekTo: 1 }, { weekFrom: 2, weekTo: 2 }]);
    expect(weekPlan([20, 20], 5)).toEqual([{ weekFrom: 1, weekTo: 4 }, { weekFrom: 5, weekTo: 8 }]);
  });
});
