import assert from 'node:assert/strict';
import { test } from 'node:test';
import { datasetName, formatSalary, jobDeadline, unlistText } from './format';

test('jobDeadline (s43): last day is the Vietnam date before expiresAt; urgent wording in the last 3 days', () => {
  const exp = '2026-12-10T17:00:00.000Z'; // 00:00 on 11/12 in Vietnam
  assert.equal(jobDeadline(null), null);
  const far = jobDeadline(exp, Date.parse('2026-12-01T03:00:00Z'))!;
  assert.equal(far.lastDay, '10/12/2026');
  assert.equal(far.label, 'Hạn nộp 10/12');
  assert.equal(jobDeadline(exp, Date.parse('2026-12-08T03:00:00Z'))!.label, 'Còn 3 ngày');
  assert.equal(jobDeadline(exp, Date.parse('2026-12-10T03:00:00Z'))!.label, 'Hạn nộp hôm nay');
  assert.equal(jobDeadline(exp, Date.parse('2026-12-11T03:00:00Z'))!.label, 'Đã hết hạn');
});

test('dataset text: Python list literals become lines or an inline list; equal salary bounds show one value', () => {
  assert.equal(unlistText("['Bảo hiểm', 'Thưởng lễ, tết']"), 'Bảo hiểm\nThưởng lễ, tết');
  assert.equal(unlistText("Năng động.\nBằng cấp: ['Tốt nghiệp đại học']"), 'Năng động.\nBằng cấp: Tốt nghiệp đại học');
  assert.equal(unlistText('Không có danh sách [ghi chú]'), 'Không có danh sách [ghi chú]');
  assert.equal(formatSalary({ salaryMin: 10_000_000, salaryMax: 10_000_000 }).replace(/\s/g, ' '), '10.000.000 VNĐ');
  assert.equal(datasetName('vietjobs-2025'), 'VietJobs 2025');
});
