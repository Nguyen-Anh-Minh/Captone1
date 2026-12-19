import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EMPTY_SECTIONS, latestVersion, profileBody, reviewProblem, type ProfileDraft } from './review';

const draft: ProfileDraft = { headline: 'Web developer', summary: '', field: 'Công nghệ thông tin', location: 'Đà Nẵng',
  salaryMin: '8000000', salaryMax: '12000000', careerLevel: 'FRESHER', employmentType: '' };

test('finishing needs a target title and a sector; a draft does not', () => {
  assert.equal(reviewProblem({ ...draft, headline: '' }, EMPTY_SECTIONS, true), 'Nhập chức danh / vị trí bạn muốn ứng tuyển.');
  assert.equal(reviewProblem({ ...draft, headline: '' }, EMPTY_SECTIONS, false), null);
  assert.match(reviewProblem({ ...draft, salaryMin: '20000000' }, EMPTY_SECTIONS, false) ?? '', /lớn hơn/);
});

test('profile body sends numbers, nulls for empty choices, and never blank text', () => {
  const b = profileBody({ ...draft, summary: '  ' });
  assert.deepEqual(b, { desiredSalaryMin: 8000000, desiredSalaryMax: 12000000, careerLevel: 'FRESHER', employmentType: null,
    headline: 'Web developer', field: 'Công nghệ thông tin', location: 'Đà Nẵng' });
});

test('latest version across CVs', () => {
  assert.equal(latestVersion([{ versions: [{ versionNo: 1 }, { versionNo: 3 }] }, { versions: [{ versionNo: 2 }] }])?.versionNo, 3);
  assert.equal(latestVersion([]), null);
});
