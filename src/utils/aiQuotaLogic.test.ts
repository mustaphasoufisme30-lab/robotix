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
  mergeAiQuotaWithLocal,
  readLocalAiQuotaEntry,
  readLocalAiQuotaRemaining,
  refundQuotaCredit,
  reserveQuotaCredit,
  setLocalAiQuotaRemaining,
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

  it('5. Student view and Prof dashboard stay synchronized (Nada Bekkali 4/5 case)', () => {
    const storage = createMemoryStorage();
    const nada = { nom: 'BEKKALI', prenom: 'NADA' };
    const now = new Date('2026-12-16T15:00:00Z');

    // Nada asks 1 question on her profile -> 4/5 stored in localStorage, Firestore empty
    setLocalAiQuotaRemaining(nada, 4, now, 5, storage);

    const firestoreMissing = computeAiQuotaStatus(null, { defaultDailyLimit: 5 }, now);
    const localEntry = readLocalAiQuotaEntry(nada, now, firestoreMissing.limit, storage);
    const profMerged = mergeAiQuotaWithLocal(firestoreMissing, localEntry);

    assert.equal(profMerged.used, 1);
    assert.equal(profMerged.remaining, 4);
    assert.equal(profMerged.limit, 5);
    assert.ok(profMerged.lastUsedAt);

    // If Admin raises Nada's limit to 8, used stays 1 and remaining becomes 7 (not 4)
    const firestoreLimit8 = computeAiQuotaStatus(
      { dateKey: '2026-12-16', used: 1, customLimit: 8 },
      { defaultDailyLimit: 5 },
      now
    );
    const mergedLimit8 = mergeAiQuotaWithLocal(firestoreLimit8, localEntry);
    assert.equal(mergedLimit8.limit, 8);
    assert.equal(mergedLimit8.used, 1);
    assert.equal(mergedLimit8.remaining, 7);

    // Cross-device: other browser with empty localStorage still reads Firestore used=2 -> remaining=3
    const emptyStorage = createMemoryStorage();
    const firestoreDevice2 = computeAiQuotaStatus(
      { dateKey: '2026-12-16', used: 2 },
      { defaultDailyLimit: 5 },
      now
    );
    const mergedCrossDevice = mergeAiQuotaWithLocal(
      firestoreDevice2,
      readLocalAiQuotaEntry(nada, now, 5, emptyStorage)
    );
    assert.equal(mergedCrossDevice.used, 2);
    assert.equal(mergedCrossDevice.remaining, 3);
  });
});
