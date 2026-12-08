import { cleanScraped, csvRecords, fieldFor, jobTypeFrom, monthOf, parseCsv, parseExperienceMonths, parsePostedDate, parseSalary, parseSkillList, skillKey, stableRef, titleSkills } from './market-import';

describe('market import helpers', () => {
  it('parses RFC 4180 CSV with quotes, commas and newlines inside fields, CRLF and BOM', () => {
    const rows = [...parseCsv('﻿a,b,c\r\n"x, y","say ""hi""","line1\nline2"\r\n1,,3\n')];
    expect(rows).toEqual([['a', 'b', 'c'], ['x, y', 'say "hi"', 'line1\nline2'], ['1', '', '3']]);
    expect([...csvRecords('Title,Skills\nDev,"React, Node"\n')]).toEqual([{ title: 'Dev', skills: 'React, Node' }]);
  });

  it('reads skill lists in JSON, Python and plain formats, without duplicates', () => {
    expect(parseSkillList('["React", "Node.js"]')).toEqual(['React', 'Node.js']);
    expect(parseSkillList("['C#', 'SQL Server', 'react', 'React']")).toEqual(['C#', 'SQL Server', 'react']);
    expect(parseSkillList('Java; Spring Boot | Docker')).toEqual(['Java', 'Spring Boot', 'Docker']);
    expect(parseSkillList('nan')).toEqual([]);
  });

  it('normalises skill keys for dictionary matching', () => {
    expect(skillKey('Node.js')).toBe(skillKey('NodeJS'));
    expect(skillKey('Kế toán thuế')).toBe('ketoanthue');
  });

  it('converts salaries to VND per month', () => {
    expect(parseSalary('15 - 25 triệu')).toEqual({ min: 15_000_000, max: 25_000_000 });
    expect(parseSalary('1,000 - 2,000 USD', 25_000)).toEqual({ min: 25_000_000, max: 50_000_000 });
    expect(parseSalary('Tới 30 triệu')).toEqual({ min: null, max: 30_000_000 });
    expect(parseSalary('Thỏa thuận')).toEqual({ min: null, max: null });
    expect(parseSalary('12000000')).toEqual({ min: 12_000_000, max: null });
  });

  it('derives experience and job type', () => {
    expect(parseExperienceMonths('Không yêu cầu kinh nghiệm')).toBe(0);
    expect(parseExperienceMonths('1 - 2 năm')).toBe(12);
    expect(parseExperienceMonths('Dưới 1 năm')).toBe(6);
    expect(jobTypeFrom('Thực tập sinh Java', null, null)).toBe('INTERNSHIP');
    expect(jobTypeFrom('Backend Developer', null, 36)).toBe('MIDDLE');
    expect(jobTypeFrom('Kế toán', null, 0)).toBe('FRESHER');
  });

  it('reads absolute and relative posting dates', () => {
    expect(parsePostedDate('2025-09-14T08:00:00')).toBe('2025-09-14');
    expect(parsePostedDate('05/10/2025')).toBe('2025-10-05');
    expect(parsePostedDate('2 ngày trước', '2025-10-10')).toBe('2025-10-08');
    expect(parsePostedDate('Posted 3 weeks ago', '2025-10-22')).toBe('2025-10-01');
    expect(parsePostedDate('Hôm nay', '2025-10-10')).toBe('2025-10-10');
    expect(parsePostedDate('2 ngày trước')).toBeNull(); // no scrape date: unknown, never guessed
    expect(monthOf('2025-10-08')).toBe('2025-10-01');
  });

  it('maps categories to SCIP job fields and keeps a stable reference', () => {
    expect(fieldFor('IT - Phần mềm')).toBe('Công nghệ thông tin');
    expect(fieldFor('Ngân hàng')).toBe('Kế toán - Tài chính');
    expect(fieldFor('', 'Nhân viên kinh doanh')).toBe('Kinh doanh - Bán hàng');
    expect(stableRef('A', 'b')).toBe(stableRef(' a ', 'B'));
  });
});

describe('titleSkills / cleanScraped (datasets with a title only)', () => {
  const dict = new Set(['java', 'unity', 'businessanalyst', 'analyst', 'reactjs', 'react', 'c', 'go', 'tester', 'sql']);
  const has = (k: string) => dict.has(k);
  it('drops listing badges on their own line', () => {
    expect(cleanScraped('GẤP\nUnity Developer (2+ Yoe)')).toBe('Unity Developer (2+ Yoe)');
    expect(cleanScraped('Pro\nFPT IS')).toBe('FPT IS');
  });
  it('prefers the longest phrase and ignores stop words and numbers', () => {
    expect(titleSkills('Business Analyst - Java/SQL - Upto 40M - Hà Nội', has)).toEqual(['Business Analysis', 'Java', 'SQL']);
    expect(titleSkills('Chuyên Viên Phân Tích Nghiệp Vụ (BA)', has)).toEqual(['Business Analysis']);
    expect(titleSkills('.NET Developer', has)).toEqual(['.NET']);
    expect(titleSkills('GẤP\nUnity Developer (2+ Yoe) – Game Mobile', has)).toEqual(['Unity']);
    expect(titleSkills('IT Helpdesk', has)).toEqual(['IT Support']);
    expect(titleSkills('Thực Tập Sinh Công Nghệ Thông Tin', has)).toEqual([]);
  });
  it('keeps one-letter languages only when the dictionary has them', () => {
    expect(titleSkills('Lập trình viên C/C++', has)).toEqual(['C']);
  });
});
