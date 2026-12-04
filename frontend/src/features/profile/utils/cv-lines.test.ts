import assert from 'node:assert/strict';
import { test } from 'node:test';
import { joinWrappedLines, regroupExperience } from './cv-lines';

const raw = (role: string) => ({ role, organization: null, period: null, highlights: [] as string[] });

test('rebuilds one job from line-per-item CV text without changing the words', () => {
  const lines = ['Front End Developer', 'Công ty TNHH MTV SVT', 'Quản lý dự án phát triển trang web từ thiết kế ban đầu đến hoàn',
    'thiện, tối ưu khả năng tương thích.', 'Tham gia đánh giá các tính năng mới để đảm bảo', 'tương thích với tính năng hiện có.'];
  const out = regroupExperience(lines.map(raw));
  assert.deepEqual(out, [{
    role: 'Front End Developer', organization: 'Công ty TNHH MTV SVT', period: null,
    highlights: ['Quản lý dự án phát triển trang web từ thiết kế ban đầu đến hoàn thiện, tối ưu khả năng tương thích.',
      'Tham gia đánh giá các tính năng mới để đảm bảo tương thích với tính năng hiện có.'],
  }]);
  // Every word of the input is still there, none added.
  const words = (s: string) => s.split(/\s+/).sort();
  assert.deepEqual(words(out.flatMap((x) => [x.role, x.organization ?? '', ...x.highlights]).join(' ')), words(lines.join(' ')));
});

test('starts a new entry at the next heading after bullets', () => {
  const out = regroupExperience(['Dev A', 'Công ty A', 'Làm việc X.', 'Dev B', 'Công ty B', 'Làm việc Y.'].map(raw));
  assert.deepEqual(out.map((x) => [x.role, x.organization, x.highlights.length]), [['Dev A', 'Công ty A', 1], ['Dev B', 'Công ty B', 1]]);
});

test('leaves structured (AI / confirmed) entries unchanged', () => {
  const items = [{ role: 'Dev', organization: 'X', period: '2024', highlights: ['a'] }, raw('Tester')];
  assert.equal(regroupExperience(items), items);
});

test('joins only lines that start lowercase', () => {
  assert.deepEqual(joinWrappedLines(['Một câu bị', 'ngắt dòng.', 'Câu mới.']), ['Một câu bị ngắt dòng.', 'Câu mới.']);
});
