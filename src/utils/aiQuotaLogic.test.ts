import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DAILY_AI_QUOTA,
  buildLocalQuotaStorageKey,
  buildQuotaExhaustedMessageFr,
  canConsumeAiQuota,
  clampDailyQuotaLimit,
  computeAiQuotaStatus,
  computeLocalAiQuotaStatus,
  decrementLocalAiQuota,
  getCasablancaDateKey,
  getQuotaProgressPercent,
  readLocalAiQuotaRemaining,
  refundQuotaCredit,
  reserveQuotaCredit,
  type LocalStorageLike,
} from './aiQuotaLogic';
import { TRANSLATIONS } from './i18n';

function createMemoryStorage(): LocalStorageLike {
  const map = new Map<string, string>();
  return {
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

describe('ROBOTIX AI Daily Quota Logic (localStorage + Africa/Casablanca)', () => {
  it('1. Builds exact localStorage key format quota_robotix_<nom>_<prenom>_<date_du_jour>', () => {
    const day = new Date('2026-12-16T10:00:00Z');
    assert.equal(
      buildLocalQuotaStorageKey({ nom: '  ADAM ', prenom: ' El Fassi ' }, day),
      'quota_robotix_adam_el fassi_2026-12-16'
    );
    assert.equal(
      buildLocalQuotaStorageKey(null, day),
      'quota_robotix_invite_visiteur_2026-12-16'
    );
  });

  it('2. New student starts at 5/5 in localStorage and decrements 1 per question down to 0', () => {
    const storage = createMemoryStorage();
    const student = { nom: 'ADAM', prenom: 'EL FASSI' };
    const day = new Date('2026-12-16T10:00:00Z');

    assert.equal(readLocalAiQuotaRemaining(student, day, 5, storage), 5);
    assert.equal(
      TRANSLATIONS.fr.aiQuotaAvailable(5, 5),
      "Il te reste 5 / 5 questions aujourd'hui"
    );

    const after1 = decrementLocalAiQuota(student, day, 5, storage);
    assert.equal(after1, 4);
    assert.equal(storage.getItem('quota_robotix_adam_el fassi_2026-12-16'), '4');
    assert.equal(
      TRANSLATIONS.fr.aiQuotaAvailable(after1, 5),
      "Il te reste 4 / 5 questions aujourd'hui"
    );

    for (let i = 0; i < 4; i++) {
      decrementLocalAiQuota(student, day, 5, storage);
    }

    const exhaustedStatus = computeLocalAiQuotaStatus(student, day, 5, storage);
    assert.equal(exhaustedStatus.remaining, 0);
    assert.equal(exhaustedStatus.isExhausted, true);
    assert.equal(
      TRANSLATIONS.fr.aiQuotaExhausted(5),
      'Tu as utilisé tes 5 questions du jour. Reviens demain !'
    );
    assert.equal(
      buildQuotaExhaustedMessageFr(5),
      'Tu as utilisé tes 5 questions du jour. Reviens demain !'
    );
  });

  it('3. Resets automatically to 5 the next day when date_du_jour changes and isolates students', () => {
    const storage = createMemoryStorage();
    const adam = { nom: 'ADAM', prenom: 'EL FASSI' };
    const aya = { nom: 'BENALI', prenom: 'AYA' };

    const dec16 = new Date('2026-12-16T12:00:00Z');
    const dec17 = new Date('2026-12-17T12:00:00Z');
    const juneBeforeMidnight = new Date('2026-06-15T22:59:59Z'); // 23:59:59 Africa/Casablanca
    const juneAfterMidnight = new Date('2026-06-15T23:00:01Z'); // 00:00:01 Africa/Casablanca

    for (let i = 0; i < 5; i++) {
      decrementLocalAiQuota(adam, dec16, 5, storage);
    }

    // Adam exhausted on 2026-12-16, Aya untouched at 5, and Adam resets to 5 on 2026-12-17
    assert.equal(readLocalAiQuotaRemaining(adam, dec16, 5, storage), 0);
    assert.equal(readLocalAiQuotaRemaining(aya, dec16, 5, storage), 5);
    assert.equal(getCasablancaDateKey(dec17), '2026-12-17');
    assert.equal(readLocalAiQuotaRemaining(adam, dec17, 5, storage), 5);

    // Exact midnight Africa/Casablanca rollover check
    assert.equal(getCasablancaDateKey(juneBeforeMidnight), '2026-06-15');
    assert.equal(getCasablancaDateKey(juneAfterMidnight), '2026-06-16');
  });

  it('4. Legacy shared quota helpers remain accurate and backward compatible', () => {
    const now = new Date('2026-12-16T10:00:00Z');
    const status = computeAiQuotaStatus(null, null, now);
    assert.equal(status.limit, DEFAULT_DAILY_AI_QUOTA);
    assert.equal(status.remaining, 5);
    assert.equal(canConsumeAiQuota(status), true);
    assert.equal(getQuotaProgressPercent(status), 100);

    const step1 = reserveQuotaCredit(null, null, now);
    assert.equal(step1.allowed, true);
    if (step1.allowed) {
      assert.equal(step1.status.remaining, 4);
      const refunded = refundQuotaCredit(step1.nextUsed, step1.status.limit, step1.dateKey);
      assert.equal(refunded.remaining, 5);
    }

    assert.equal(clampDailyQuotaLimit(0), DEFAULT_DAILY_AI_QUOTA);
    assert.equal(clampDailyQuotaLimit(999), DEFAULT_DAILY_AI_QUOTA);
    assert.equal(clampDailyQuotaLimit(10), 10);
  });
});
