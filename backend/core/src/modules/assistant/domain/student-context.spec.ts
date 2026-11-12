import { JobSkillRequirement } from '../../jobs/jobs.service';
import { contextText, rankJobs } from './student-context';

const req = (jobId: string, skillId: number, requirement: 'REQUIRED' | 'PREFERRED' = 'REQUIRED'): JobSkillRequirement =>
  ({ jobId, jobTitle: `Job ${jobId}`, skillId, skillName: `S${skillId}`, requirement, minProficiency: null });

describe('rankJobs', () => {
  it('ranks open jobs by weighted skill overlap with the CV and lists what is missing', () => {
    const jobs = rankJobs([req('a', 1), req('a', 2), req('b', 1), req('b', 3, 'PREFERRED'), req('c', 9)], new Set([1, 3]));
    expect(jobs.map((j) => [j.jobId, j.score])).toEqual([['b', 100], ['a', 50]]);
    expect(jobs[1]).toMatchObject({ matched: ['S1'], missingRequired: ['S2'] });
  });
});

describe('contextText', () => {
  it('says plainly when there is no analysed CV', () => {
    expect(contextText({ hasCv: false, highlights: null, skills: [], jobs: [] })).toContain('CHƯA có CV');
  });

  it('carries the current CV, skill levels and fitting jobs with their links', () => {
    const text = contextText({
      hasCv: true,
      highlights: {
        source: 'AI', summary: null, gpa: '3.4/4', education: [], experience: [], achievements: ['Giải Nhì Olympic'],
        projects: [{ name: 'Web bán hàng', role: null, period: null, technologies: ['React'], description: null }],
        certifications: [], activities: [], languages: [],
      },
      skills: [{ skillId: 1, skillName: 'React', levelText: 'chưa đánh giá' }],
      jobs: [{ jobId: 'j1', title: 'Frontend Intern', score: 80, matched: ['React'], missingRequired: ['TypeScript'], missingPreferred: [] }],
    });
    expect(text).toContain('GPA: 3.4/4');
    expect(text).toContain('Dự án: Web bán hàng [React]');
    expect(text).toContain('React (chưa đánh giá)');
    expect(text).toContain('Frontend Intern — khớp 80%');
    expect(text).toContain('/jobs/j1');
  });
});
