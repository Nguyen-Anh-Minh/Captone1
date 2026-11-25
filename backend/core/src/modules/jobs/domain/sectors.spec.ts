import { pickSectors, SECTORS } from './sectors';

describe('pickSectors (ADR-0008)', () => {
  it('a doctor CV is a medical CV, whatever the profile says', () => {
    const doctor = ['Y tế - Dược', 'Y tế - Dược', 'Y tế - Dược', null, null];
    expect(pickSectors(doctor, 'Công nghệ thông tin')).toEqual({ sectors: ['Y tế - Dược'], source: 'CV' });
  });

  it('a stray skill of another sector does not add that sector', () => {
    const it = Array(15).fill('Công nghệ thông tin');
    expect(pickSectors([...it, 'Nhân sự - Hành chính'], null).sectors).toEqual(['Công nghệ thông tin']);
  });

  it('keeps a second sector with a real share, best first', () => {
    const mixed = ['Kinh doanh - Marketing', 'Kinh doanh - Marketing', 'Kinh doanh - Marketing', 'Thiết kế - Sáng tạo', 'Thiết kế - Sáng tạo'];
    expect(pickSectors(mixed, null).sectors).toEqual(['Kinh doanh - Marketing', 'Thiết kế - Sáng tạo']);
  });

  it('generic skills only: falls back to the profile field, else unknown', () => {
    expect(pickSectors([null, null], 'Luật - Pháp lý')).toEqual({ sectors: ['Luật - Pháp lý'], source: 'PROFILE' });
    expect(pickSectors([null], null)).toEqual({ sectors: [], source: null });
    expect(pickSectors([], null)).toEqual({ sectors: [], source: null });
  });

  it('lists the 10 sector groups', () => {
    expect(SECTORS).toHaveLength(10);
    expect(new Set(SECTORS).size).toBe(10);
  });
});
