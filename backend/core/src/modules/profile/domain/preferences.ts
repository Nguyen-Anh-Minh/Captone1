/** Desired salary range rule (TC-UM-17): either end may be unknown; when both are set, max >= min. */
export function salaryRangeValid(min: number | null, max: number | null): boolean {
  return min == null || max == null || max >= min;
}
