import assert from 'node:assert/strict';
import { test } from 'node:test';
import { passwordError } from './password-policy';

test('password rule matches Core: length, letter + digit, blocklist, e-mail name', () => {
  assert.match(passwordError('short1') ?? '', /ít nhất 8/);
  assert.match(passwordError('12345678') ?? '', /chữ cái/);
  assert.match(passwordError('abcdefgh') ?? '', /chữ số/);
  assert.match(passwordError('Password123') ?? '', /phổ biến/);
  assert.match(passwordError('nguyenvan2025', 'nguyenvan@gmail.com') ?? '', /email/);
  assert.equal(passwordError('Correct#123', 'a@x.com'), null);
  assert.equal(passwordError('mèo vàng ăn 3 cá'), null);
});
