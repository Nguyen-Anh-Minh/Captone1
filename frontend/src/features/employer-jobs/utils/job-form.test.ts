import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EMPTY_JOB_FORM, errorsForStep, firstStepWithError, toJobInput, validateJob, type JobFormValues } from './job-form';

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

test('qualifications: one degree at most, names 2-200 characters, blank rows dropped from the input', () => {
  const two = validateJob({ ...valid, qualifications: [
    { kind: 'DEGREE', name: 'BACHELOR', requirement: 'REQUIRED' }, { kind: 'DEGREE', name: 'MASTER', requirement: 'PREFERRED' }] });
  assert.match(two.qualifications ?? '', /một bằng cấp/);
  assert.ok(validateJob({ ...valid, qualifications: [{ kind: 'LICENSE', name: 'x', requirement: 'REQUIRED' }] }).qualifications);
  const input = toJobInput({ ...valid, qualifications: [
    { kind: 'LICENSE', name: ' Chứng chỉ hành nghề khám chữa bệnh ', requirement: 'REQUIRED' }, { kind: 'MAJOR', name: '  ', requirement: 'PREFERRED' }] });
  assert.deepEqual(input.qualifications, [{ kind: 'LICENSE', name: 'Chứng chỉ hành nghề khám chữa bệnh', requirement: 'REQUIRED' }]);
});

test('wizard: errors are shown on the step that owns the field', () => {
  const e = validateJob({ ...EMPTY_JOB_FORM, title: 'A', field: 'IT', location: 'HN', description: '' });
  assert.deepEqual(Object.keys(errorsForStep(0, e)), []);
  assert.ok(errorsForStep(1, e).description);
  assert.equal(firstStepWithError(e), 1);
  assert.equal(firstStepWithError({}), -1);
});

test('deadline (s43): new jobs start at today + 30 days (Vietnam); past or > 365 days is refused; sent as expiresAt', async () => {
  const { newJobForm, lastDayOf, vnDay } = await import('./job-form');
  const now = Date.parse('2026-12-08T20:00:00Z'); // 03:00 on 09/12 in Vietnam
  assert.equal(vnDay(0, now), '2026-12-09');
  assert.equal(newJobForm(now).deadline, '2027-01-08');
  assert.equal(validateJob({ ...valid, deadline: '2026-12-08' }, now).deadline, 'Hạn nộp phải từ hôm nay trở đi.');
  assert.match(validateJob({ ...valid, deadline: '2028-01-01' }, now).deadline ?? '', /365/);
  assert.equal(validateJob({ ...valid, deadline: '2026-12-10' }, now).deadline, undefined);
  assert.equal(toJobInput({ ...valid, deadline: '2026-12-10' }).expiresAt, '2026-12-10');
  assert.equal(toJobInput(valid).expiresAt, undefined);
  // Core stores 00:00 Vietnam of the next day: 2026-12-10T17:00Z -> last day 10/12
  assert.equal(lastDayOf('2026-12-10T17:00:00.000Z'), '2026-12-10');
  assert.equal(errorsForStep(0, { deadline: 'x' }).deadline, 'x');
});
