import { DataSource } from 'typeorm';
import { SearchSuggestService } from './search-suggest.service';

describe('SearchSuggestService', () => {
  it('returns nothing (and runs no query) for an empty query', async () => {
    const query = jest.fn();
    const out = await new SearchSuggestService({ query } as unknown as DataSource).suggest('  ');
    expect(out.skills).toEqual([]);
    expect(query).not.toHaveBeenCalled();
  });

  it('groups skills (with open-job count and ontology neighbours), jobs, companies and careers', async () => {
    const query = jest.fn(async (sql: string, _params?: unknown[]) => {
      if (sql.includes('FROM skills s LEFT JOIN skill_aliases')) return [{ id: 1, name: 'Python' }];
      if (sql.includes('FROM skill_relations')) return [{ id: 1, name: 'Django' }, { id: 1, name: 'FastAPI' }];
      if (sql.includes('FROM job_skills')) return [{ id: 1, n: '7' }];
      if (sql.includes('FROM job_postings j JOIN companies')) return [{ id: 'j1', title: 'Python Intern', company: 'A', location: 'Đà Nẵng' }];
      if (sql.includes('FROM companies c WHERE')) return [];
      if (sql.includes('FROM career_nodes')) return [{ id: 5, name: 'Data Engineer', industry: 'CNTT' }];
      if (sql.includes('FROM skill_career_nodes')) return [{ id: 5, name: 'Spark' }];
      return [];
    });
    const out = await new SearchSuggestService({ query } as unknown as DataSource).suggest('pyth%');
    expect(out.skills).toEqual([{ id: 1, name: 'Python', openJobs: 7, related: ['Django', 'FastAPI'] }]);
    expect(out.jobs[0].title).toBe('Python Intern');
    expect(out.careers[0]).toMatchObject({ name: 'Data Engineer', skills: ['Spark'] });
    expect(out.related).toEqual(['Django', 'FastAPI', 'Data Engineer', 'Spark']);
    expect(query.mock.calls[0][1]).toContain('pyth\\%%'); // wildcard typed by the user is escaped
  });

  it('discover: popular skills then busiest fields, newest platform postings of verified companies', async () => {
    const query = jest.fn(async (sql: string, _p?: unknown[]) => {
      if (sql.includes('FROM job_skills js JOIN skills')) return [{ name: 'SQL', n: '9' }, { name: 'React', n: '5' }];
      if (sql.includes('GROUP BY j.field')) return [{ field: 'IT phần mềm', n: '20' }];
      if (sql.includes("j.origin = 'PLATFORM'")) return [{ id: 'j1', title: 'Intern', company: 'A', location: 'Đà Nẵng', salaryMin: null, salaryMax: null }];
      return [];
    });
    const out = await new SearchSuggestService({ query } as unknown as DataSource).discover();
    expect(out.keywords.map((k) => [k.term, k.openJobs, k.kind])).toEqual([['SQL', 9, 'SKILL'], ['React', 5, 'SKILL'], ['IT phần mềm', 20, 'FIELD']]);
    expect(out.jobs[0].title).toBe('Intern');
    expect(query.mock.calls.every((c) => !c[0].includes('j.status') || c[0].includes("verification_status = 'VERIFIED'"))).toBe(true);
  });
});
