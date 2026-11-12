import { resolveSkillLevel } from './skill-level';

const assessed = { level: 0, confidence: 0.7, gradedAt: new Date('2026-11-12T00:00:00Z'), attemptId: 'a1' };

describe('resolveSkillLevel', () => {
  it('a skill found in the CV without a level is NOT_ASSESSED with no value (never 0)', () => {
    expect(resolveSkillLevel({ proficiency: null, proficiencySource: null, fromCv: true }, undefined))
      .toMatchObject({ status: 'NOT_ASSESSED', source: 'CV_DETECTED', value: null });
  });

  it('a skill absent from the profile is NOT_ASSESSED from no source', () => {
    expect(resolveSkillLevel(undefined, undefined)).toMatchObject({ status: 'NOT_ASSESSED', source: 'NONE', value: null });
  });

  it('a declared level is SELF_REPORTED, labelled LEGACY when its origin is unknown', () => {
    expect(resolveSkillLevel({ proficiency: 3, proficiencySource: 'SELF_REPORTED', fromCv: false }, undefined))
      .toMatchObject({ status: 'SELF_REPORTED', source: 'SELF_REPORTED', value: 3 });
    expect(resolveSkillLevel({ proficiency: 4, proficiencySource: null, fromCv: true }, undefined))
      .toMatchObject({ status: 'SELF_REPORTED', source: 'LEGACY', value: 4 });
  });

  it('an assessment wins over a declared level, and level 0 stays 0 with its confidence', () => {
    expect(resolveSkillLevel({ proficiency: 5, proficiencySource: 'SELF_REPORTED', fromCv: true }, assessed))
      .toMatchObject({ status: 'ASSESSED', source: 'ASSESSMENT', value: 0, confidence: 0.7, attemptId: 'a1' });
  });
});
