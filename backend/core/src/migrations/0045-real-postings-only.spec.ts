import { join } from 'path';
import { readRealPostings } from './0045-real-postings-only';

/** The bundled board must be real, attributed postings only. */
describe('data/real-postings.json.gz', () => {
  const d = readRealPostings(join(__dirname, '..', '..', 'data', 'real-postings.json.gz'));
  const at = (c: string) => d.columns.indexOf(c);

  it('holds 5,000 VietJobs postings and 1,550 dated TopCV postings', () => {
    expect(d.jobs).toHaveLength(5000);
    expect(d.market).toHaveLength(1550);
    expect(new Set(d.jobs.map((r) => r[at('source_ref')])).size).toBe(5000);
  });

  it('links every posting to its row in the public dataset and gives it at least one skill', () => {
    for (const r of d.jobs) {
      expect(String(r[at('source_url')])).toContain(`row=${r[at('source_row')]}`);
      expect((r[at('skills')] as unknown[]).length).toBeGreaterThan(0);
    }
  });

  it('names the licence of both datasets', () => {
    expect(Object.fromEntries(d.datasets.map((x) => [x.code, x.license]))).toEqual({ 'vietjobs-2025': 'MIT', 'topcv-it-2026': 'CC BY 4.0' });
  });
});
