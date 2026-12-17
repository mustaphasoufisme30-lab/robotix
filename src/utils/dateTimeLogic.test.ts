import test from 'node:test';
import assert from 'node:assert/strict';
import { formatSystemDateTime } from './dateTimeLogic';

test('formatSystemDateTime formats system date and HH:MM:SS time in fr, en, and ar', () => {
  const sample = new Date(2026, 11, 17, 9, 4, 7); // 2026-12-17 09:04:07 local system time

  const fr = formatSystemDateTime(sample, 'fr');
  assert.match(fr.formattedDate, /2026/);
  assert.match(fr.formattedDate, /17/);
  assert.equal(fr.formattedDate.charAt(0), fr.formattedDate.charAt(0).toUpperCase());
  assert.equal(fr.formattedTime, '09:04:07');

  const en = formatSystemDateTime(sample, 'en');
  assert.match(en.formattedDate, /December/);
  assert.equal(en.formattedTime, '09:04:07');

  const ar = formatSystemDateTime(sample, 'ar');
  assert.match(ar.formattedDate, /2026/);
  assert.equal(ar.formattedTime, '09:04:07');
});
