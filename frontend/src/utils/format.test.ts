import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupThousands, onlyDigits } from './format';

test('salary is shown with dots while typing and stored as digits', () => {
  assert.equal(groupThousands('70000000'), '70.000.000');
  assert.equal(groupThousands('3000000'), '3.000.000');
  assert.equal(groupThousands('950'), '950');
  assert.equal(groupThousands(''), '');
  assert.equal(groupThousands('007'), '7');
  assert.equal(onlyDigits('70.000.000'), '70000000');
  assert.equal(groupThousands(onlyDigits('12.0005')), '120.005');
});
