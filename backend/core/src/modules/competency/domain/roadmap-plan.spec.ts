import { nextActionOf, planRoadmap, SkillContext, stateOf } from './roadmap-plan';
import { resolveSkillLevel } from './skill-level';
import { SkillRequirement } from './skill-gap';

const unknownInCv = resolveSkillLevel({ proficiency: null, proficiencySource: null, fromCv: true }, undefined);
const assessed = (level: number) => resolveSkillLevel(undefined, { level, confidence: 0.6, gradedAt: new Date(), attemptId: 'a' });
const req = (skillId: number, over: Partial<SkillRequirement> = {}): SkillRequirement =>
  ({ jobId: 'j1', jobTitle: 'Dev', skillId, skillName: `S${skillId}`, requirement: 'REQUIRED', minProficiency: 3, ...over });

describe('stateOf', () => {
  it('only an assessment at or above the target is ACHIEVED; level 0 assessed is TO_LEARN', () => {
    expect(stateOf(assessed(3), true, 3)).toBe('ACHIEVED');
    expect(stateOf(assessed(0), true, 3)).toBe('TO_LEARN');
    expect(stateOf(unknownInCv, true, 3)).toBe('NEEDS_ASSESSMENT');
    expect(stateOf(resolveSkillLevel(undefined, undefined), false, 3)).toBe('TO_LEARN');
  });
});

describe('nextActionOf', () => {
  it('assess first, then learn, then re-assess when the student says learning is done', () => {
    expect(nextActionOf('NEEDS_ASSESSMENT', 'NOT_STARTED', true)).toBe('ASSESS');
    expect(nextActionOf('TO_LEARN', 'NOT_STARTED', true)).toBe('START');
    expect(nextActionOf('TO_LEARN', 'IN_PROGRESS', true)).toBe('CONTINUE');
    expect(nextActionOf('TO_LEARN', 'READY', true)).toBe('REASSESS');
    expect(nextActionOf('ACHIEVED', 'READY', true)).toBe('NONE');
  });
});

describe('planRoadmap', () => {
  it('orders assess -> learn -> achieved and plans weeks only for skills to learn', () => {
    const ctx: Record<number, SkillContext> = {
      1: { level: assessed(4), inCv: true, progress: 'NOT_STARTED', assessable: true },
      2: { level: resolveSkillLevel(undefined, undefined), inCv: false, progress: 'NOT_STARTED', assessable: true },
      3: { level: unknownInCv, inCv: true, progress: 'NOT_STARTED', assessable: true },
    };
    const items = planRoadmap([req(1), req(2), req(3)], (id) => ctx[id]);
    expect(items.map((i) => [i.skillId, i.state])).toEqual([[3, 'NEEDS_ASSESSMENT'], [2, 'TO_LEARN'], [1, 'ACHIEVED']]);
    expect(items[1]).toMatchObject({ weekFrom: 1, weekTo: 3, estimatedHours: 30 });
    expect(items[0].weekFrom).toBeNull();
    expect(items[2].estimatedHours).toBeNull();
  });
});
