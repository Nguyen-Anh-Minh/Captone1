import { normalisePlace, preferenceFit } from './preference-fit';

describe('preferenceFit', () => {
  const want = { location: 'Đà Nẵng', field: 'Công nghệ thông tin' };

  it('normalises Vietnamese place names and common aliases', () => {
    expect(normalisePlace('TP. Hồ Chí Minh')).toBe('ho chi minh');
    expect(normalisePlace('Sài Gòn')).toBe('ho chi minh');
    expect(normalisePlace('Thành phố Đà Nẵng')).toBe('da nang');
    expect(normalisePlace('Hà Nội')).toBe('ha noi');
  });

  it('location: same city (any spelling) → MATCH, remote → REMOTE, other → OTHER', () => {
    expect(preferenceFit(want, { location: 'TP Đà Nẵng', isRemote: false, field: null }).location).toBe('MATCH');
    expect(preferenceFit(want, { location: 'Hà Nội, Đà Nẵng', isRemote: false, field: null }).location).toBe('MATCH');
    expect(preferenceFit(want, { location: 'Hà Nội', isRemote: true, field: null }).location).toBe('REMOTE');
    expect(preferenceFit(want, { location: 'Hà Nội', isRemote: false, field: null }).location).toBe('OTHER');
    expect(preferenceFit({ ...want, location: 'Hồ Chí Minh' }, { location: 'TP.HCM', isRemote: false, field: null }).location).toBe('MATCH');
  });

  it('nothing to compare → UNKNOWN, never a guess', () => {
    const r = preferenceFit({ location: null, field: ' ' }, { location: 'Hà Nội', isRemote: false, field: 'Công nghệ thông tin' });
    expect(r).toEqual({ location: 'UNKNOWN', field: 'UNKNOWN', wanted: { location: null, field: null } });
  });

  it('field: exact sector, case and diacritics insensitive', () => {
    expect(preferenceFit(want, { location: null, isRemote: false, field: 'công nghệ thông tin' }).field).toBe('MATCH');
    expect(preferenceFit(want, { location: null, isRemote: false, field: 'Kế toán - Tài chính' }).field).toBe('OTHER');
  });
});
