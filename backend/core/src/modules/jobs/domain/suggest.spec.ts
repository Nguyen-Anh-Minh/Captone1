import { likeEscape, normalizeSuggestQuery, relatedTerms } from './suggest';

describe('search suggestions (pure)', () => {
  it('normalises the query and escapes LIKE wildcards', () => {
    expect(normalizeSuggestQuery('  React   Native ')).toBe('React Native');
    expect(normalizeSuggestQuery('   ')).toBe('');
    expect(normalizeSuggestQuery('x'.repeat(100))).toHaveLength(60);
    expect(likeEscape('100%_a\\b')).toBe('100\\%\\_a\\\\b');
  });

  it('related terms: ontology neighbours then role skills, no duplicates, not the query or shown skills', () => {
    const out = relatedTerms('python', [
      { id: 1, name: 'Python', openJobs: 3, related: ['Django', 'FastAPI', 'Pandas'] },
      { id: 2, name: 'Django', openJobs: 1, related: ['Python', 'PostgreSQL'] },
    ], [{ id: 9, name: 'Data Analyst', industry: 'CNTT', skills: ['SQL', 'Pandas'] }]);
    expect(out).toEqual(['FastAPI', 'Pandas', 'PostgreSQL', 'Data Analyst', 'SQL']);
  });
});
