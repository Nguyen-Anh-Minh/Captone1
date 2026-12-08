import { salaryRangeValid } from './preferences';

describe('salaryRangeValid (TC-UM-17)', () => {
  it('accepts an open or ordered range', () => {
    expect(salaryRangeValid(null, null)).toBe(true);
    expect(salaryRangeValid(10_000_000, null)).toBe(true);
    expect(salaryRangeValid(null, 8_000_000)).toBe(true);
    expect(salaryRangeValid(10_000_000, 10_000_000)).toBe(true);
    expect(salaryRangeValid(10_000_000, 15_000_000)).toBe(true);
  });
  it('refuses max < min', () => {
    expect(salaryRangeValid(15_000_000, 10_000_000)).toBe(false);
  });
});
