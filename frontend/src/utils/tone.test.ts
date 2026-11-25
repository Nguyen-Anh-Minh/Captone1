import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TONES, scoreTone, toneOf } from './tone';

test('a name always gets the same identity tone', () => {
  assert.equal(toneOf('Sao Việt Software'), toneOf('Sao Việt Software'));
  assert.ok((TONES as readonly string[]).includes(toneOf('')));
});

test('the featured demo companies get distinct tones', () => {
  const names = ['Sao Việt Software', 'Mekong Fintech', 'Hải Âu Logistics', 'Lotus Accounting', 'Biển Xanh Digital'];
  assert.equal(new Set(names.map(toneOf)).size, names.length);
});

test('score tiers follow 70 / 40', () => {
  assert.notEqual(scoreTone(70).pill, scoreTone(69).pill);
  assert.notEqual(scoreTone(40).pill, scoreTone(39).pill);
});
