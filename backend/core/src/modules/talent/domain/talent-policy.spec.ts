import { canRespond, canRevealIdentity, talentAlias, talentRef } from './talent-policy';

describe('talent policy', () => {
  it('gives a stable ref per job that differs across jobs', () => {
    expect(talentRef('s1', 'j1')).toBe(talentRef('s1', 'j1'));
    expect(talentRef('s1', 'j1')).not.toBe(talentRef('s1', 'j2'));
    expect(talentRef('s1', 'j1')).toHaveLength(12);
    expect(talentAlias('a3f9001122ab')).toBe('Ứng viên #A3F9');
  });

  it('reveals identity only after the student engaged', () => {
    expect(canRevealIdentity(null, false)).toBe(false);
    expect(canRevealIdentity('PENDING', false)).toBe(false);
    expect(canRevealIdentity('DECLINED', false)).toBe(false);
    expect(canRevealIdentity('ACCEPTED', false)).toBe(true);
    expect(canRevealIdentity(null, true)).toBe(true);
  });

  it('answers an invitation once', () => {
    expect(canRespond('PENDING')).toBe(true);
    expect(canRespond('ACCEPTED')).toBe(false);
  });
});
