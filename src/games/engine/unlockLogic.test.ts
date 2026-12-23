import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampXpThreshold,
  computeGameAccess,
  countStudentsMeetingThreshold,
  createDefaultJeuSetting,
  mergeJeuxSettingsMap,
} from './unlockLogic';

test('computeGameAccess enforces locked default, prof unlock, prof preview, and automatic XP threshold unlock', () => {
  const lockedWithXp = createDefaultJeuSetting('quiz-informatique'); // locked: true, xpThreshold: 100

  // Guest stays locked
  const guest = computeGameAccess(lockedWithXp, null, false);
  assert.equal(guest.unlocked, false);
  assert.equal(guest.reason, 'locked');
  assert.equal(guest.xpRemaining, 100);
  assert.equal(guest.progressPercent, 0);

  // Student below threshold stays locked with progress bar math
  const below = computeGameAccess(lockedWithXp, 65, false);
  assert.equal(below.unlocked, false);
  assert.equal(below.reason, 'locked');
  assert.equal(below.xpRemaining, 35);
  assert.equal(below.progressPercent, 65);

  // Student meeting threshold unlocks automatically!
  const exact = computeGameAccess(lockedWithXp, 100, false);
  assert.equal(exact.unlocked, true);
  assert.equal(exact.reason, 'xp_unlocked');
  assert.equal(exact.xpRemaining, 0);
  assert.equal(exact.progressPercent, 100);

  // Student exceeding threshold unlocks automatically!
  const above = computeGameAccess(lockedWithXp, 180, false);
  assert.equal(above.unlocked, true);
  assert.equal(above.reason, 'xp_unlocked');

  // Teacher manual unlock overrides XP threshold
  const profOpen = computeGameAccess({ ...lockedWithXp, locked: false }, 10, false);
  assert.equal(profOpen.unlocked, true);
  assert.equal(profOpen.reason, 'prof_unlocked');

  // Threshold 0 + locked = manual teacher unlock only (never accidental auto-unlock)
  const manualOnly = computeGameAccess({ ...lockedWithXp, locked: true, xpThreshold: 0 }, 500, false);
  assert.equal(manualOnly.unlocked, false);
  assert.equal(manualOnly.reason, 'locked');
  assert.equal(manualOnly.xpRemaining, null);

  // Prof preview always allowed
  const preview = computeGameAccess(lockedWithXp, 0, true);
  assert.equal(preview.unlocked, true);
  assert.equal(preview.reason, 'prof_preview');
});

test('clampXpThreshold, mergeJeuxSettingsMap, and countStudentsMeetingThreshold behave strictly', () => {
  assert.equal(clampXpThreshold(-20), 0);
  assert.equal(clampXpThreshold(99999), 10000);
  assert.equal(clampXpThreshold(125.6), 126);
  assert.equal(clampXpThreshold('abc'), 0);

  const merged = mergeJeuxSettingsMap({
    'defis-scratch': { locked: false, xpThreshold: 80 },
  });
  assert.equal(merged['defis-scratch'].locked, false);
  assert.equal(merged['defis-scratch'].xpThreshold, 80);
  assert.equal(merged['decouvrir-ordinateur'].locked, true);

  assert.equal(countStudentsMeetingThreshold([0, 40, 80, 120, 200], 80), 3);
  assert.equal(countStudentsMeetingThreshold([100, 200], 0), 0);
});
