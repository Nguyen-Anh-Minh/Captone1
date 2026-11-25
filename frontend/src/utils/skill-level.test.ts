import assert from 'node:assert/strict';
import { test } from 'node:test';
import { confidenceLabel, skillLevelLabel, targetLevelLabel } from './skill-level';

test('an assessed level 0 is not shown as a success', () => {
  const l = skillLevelLabel({ status: 'ASSESSED', value: 0, source: 'ASSESSMENT', assessedAt: null } as never);
  assert.equal(l.tone, 'score');
});

test('a declared level never reads as verified', () => {
  const l = skillLevelLabel({ status: 'SELF_REPORTED', value: 3, source: 'SELF_REPORTED' } as never);
  assert.match(l.text, /Tự khai báo 3\/5/);
  assert.equal(l.tone, 'neutral');
});

test('confidence and target labels', () => {
  assert.equal(confidenceLabel(null), null);
  assert.equal(confidenceLabel(0.8), 'Độ tin cậy khá');
  assert.equal(confidenceLabel(0.2), 'Độ tin cậy thấp');
  assert.match(targetLevelLabel(3, 'JOB_REQUIREMENT'), /theo tin tuyển dụng/);
});
