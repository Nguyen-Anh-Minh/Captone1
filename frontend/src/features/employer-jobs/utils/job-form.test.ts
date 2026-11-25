import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EMPTY_JOB_FORM, toJobInput, validateJob, type JobFormValues } from './job-form';

const valid: JobFormValues = {
  ...EMPTY_JOB_FORM, title: ' Thực tập React ', field: 'IT', location: 'Đà Nẵng', description: 'Làm FE', requirements: 'React',
};

test('a complete form has no errors', () => {
  assert.deepEqual(validateJob(valid), {});
});

test('required fields and salary order are checked', () => {
  const e = validateJob({ ...EMPTY_JOB_FORM, salaryMin: '20', salaryMax: '10', experienceMonths: 'abc' });
  assert.ok(e.title && e.field && e.location && e.description && e.requirements);
  assert.match(e.salaryMax ?? '', /lớn hơn hoặc bằng/);
  assert.ok(e.experienceMonths);
});

test('toJobInput trims text, turns blanks into undefined and keeps a minimum level only when set', () => {
  const input = toJobInput({
    ...valid, salaryMin: '', salaryMax: '15000000',
    skills: [{ skillId: 1, name: 'React', requirement: 'REQUIRED', minProficiency: 3 }, { skillId: 2, name: 'SQL', requirement: 'PREFERRED' }],
  });
  assert.equal(input.title, 'Thực tập React');
  assert.equal(input.salaryMin, undefined);
  assert.equal(input.salaryMax, 15000000);
  assert.deepEqual(input.skills, [{ skillId: 1, requirement: 'REQUIRED', minProficiency: 3 }, { skillId: 2, requirement: 'PREFERRED' }]);
});
