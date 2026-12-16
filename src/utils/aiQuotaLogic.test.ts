import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DAILY_AI_QUOTA,
  buildQuotaExhaustedMessageFr,
  canConsumeAiQuota,
  clampDailyQuotaLimit,
  computeAiQuotaStatus,
  getCasablancaDateKey,
  getQuotaProgressPercent,
  refundQuotaCredit,
  reserveQuotaCredit,
} from './aiQuotaLogic';

describe('ROBOTIX AI Daily Quota Logic (Africa/Casablanca)', () => {
  it('1. New student starts with 5 available questions (5/5)', () => {
    const now = new Date('2026-12-16T10:00:00Z');
    const status = computeAiQuotaStatus(null, null, now);
    assert.equal(status.limit, DEFAULT_DAILY_AI_QUOTA);
    assert.equal(status.used, 0);
    assert.equal(status.remaining, 5);
    assert.equal(status.isExhausted, false);
    assert.equal(canConsumeAiQuota(status), true);
    assert.equal(getQuotaProgressPercent(status), 100);
  });

  it('2. 1 successful question decrements remaining from 5 to 4', () => {
    const now = new Date('2026-12-16T10:05:00Z');
    const step1 = reserveQuotaCredit(null, null, now);
    assert.equal(step1.allowed, true);
    if (step1.allowed) {
      assert.equal(step1.nextUsed, 1);
      assert.equal(step1.status.used, 1);
      assert.equal(step1.status.remaining, 4);
      assert.equal(step1.status.isExhausted, false);
      assert.equal(getQuotaProgressPercent(step1.status), 80);
    }
  });

  it('3. 5 successful questions exhaust quota (0/5) and block the 6th question', () => {
    const now = new Date('2026-12-16T11:00:00Z');
    const todayKey = getCasablancaDateKey(now);
    let current = {
      dateKey: todayKey,
      used: 0,
      customLimit: null as number | null,
      lastUsedAt: undefined as string | undefined,
    };

    for (let i = 1; i <= 5; i++) {
      const res = reserveQuotaCredit(current, null, now);
      assert.equal(res.allowed, true);
      if (res.allowed) {
        current = {
          dateKey: res.dateKey,
          used: res.nextUsed,
          customLimit: null,
          lastUsedAt: res.status.lastUsedAt ?? undefined,
        };
        assert.equal(res.status.remaining, 5 - i);
      }
    }

    const sixth = reserveQuotaCredit(current, null, now);
    assert.equal(sixth.allowed, false);
    assert.equal(sixth.status.used, 5);
    assert.equal(sixth.status.remaining, 0);
    assert.equal(sixth.status.isExhausted, true);
    assert.equal(
      buildQuotaExhaustedMessageFr(sixth.status.limit),
      'Tu as utilisé tes 5 questions du jour. Reviens demain pour continuer à apprendre avec ton assistant Robotix !'
    );
  });

  it('4. Resets automatically at midnight in Africa/Casablanca timezone', () => {
    // Check exact local date/time in Africa/Casablanca at 23:59:59 vs 00:00:01
    const casablancaTimeFmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Casablanca',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const probe = new Date('2026-06-15T22:59:59Z'); // Summer UTC+1 => 23:59:59 Africa/Casablanca
    const probeAfter = new Date('2026-06-15T23:00:01Z'); // Summer UTC+1 => 00:00:01 on 2026-06-16 Africa/Casablanca
    assert.ok(casablancaTimeFmt.format(probe).includes('15/06/2026'));
    assert.ok(casablancaTimeFmt.format(probeAfter).includes('16/06/2026'));

    assert.equal(getCasablancaDateKey(probe), '2026-06-15');
    assert.equal(getCasablancaDateKey(probeAfter), '2026-06-16');

    const exhaustedYesterday = {
      dateKey: '2026-06-15',
      used: 5,
      customLimit: null,
      lastUsedAt: probe.toISOString(),
    };

    const statusBefore = computeAiQuotaStatus(exhaustedYesterday, null, probe);
    assert.equal(statusBefore.remaining, 0);
    assert.equal(statusBefore.isExhausted, true);

    const statusAfter = computeAiQuotaStatus(exhaustedYesterday, null, probeAfter);
    assert.equal(statusAfter.used, 0);
    assert.equal(statusAfter.remaining, 5);
    assert.equal(statusAfter.isExhausted, false);
    assert.equal(statusAfter.dateKey, '2026-06-16');
  });

  it('5. Technical error refund restores the reserved credit without consuming quota', () => {
    const now = new Date('2026-12-16T14:00:00Z');
    const todayKey = getCasablancaDateKey(now);
    const reserved = reserveQuotaCredit(
      { dateKey: todayKey, used: 2, lastUsedAt: '2026-12-16T12:00:00Z' },
      null,
      now
    );
    assert.equal(reserved.allowed, true);
    if (reserved.allowed) {
      assert.equal(reserved.nextUsed, 3);
      assert.equal(reserved.status.remaining, 2);

      const refunded = refundQuotaCredit(
        reserved.nextUsed,
        reserved.status.limit,
        reserved.dateKey,
        '2026-12-16T12:00:00Z'
      );
      assert.equal(refunded.used, 2);
      assert.equal(refunded.remaining, 3);
      assert.equal(refunded.lastUsedAt, '2026-12-16T12:00:00Z');
    }
  });

  it('6. Admin global and custom per-student daily limits are clamped and honored safely', () => {
    assert.equal(clampDailyQuotaLimit(0), DEFAULT_DAILY_AI_QUOTA);
    assert.equal(clampDailyQuotaLimit(-10), DEFAULT_DAILY_AI_QUOTA);
    assert.equal(clampDailyQuotaLimit(999), DEFAULT_DAILY_AI_QUOTA);
    assert.equal(clampDailyQuotaLimit(12), 12);

    const now = new Date('2026-12-16T15:00:00Z');
    const todayKey = getCasablancaDateKey(now);

    // Global limit raised to 8
    const global8 = computeAiQuotaStatus(
      { dateKey: todayKey, used: 3 },
      { defaultDailyLimit: 8 },
      now
    );
    assert.equal(global8.limit, 8);
    assert.equal(global8.remaining, 5);
    assert.equal(global8.hasCustomLimit, false);

    // Student custom limit overrides global limit
    const custom2 = computeAiQuotaStatus(
      { dateKey: todayKey, used: 2, customLimit: 2 },
      { defaultDailyLimit: 8 },
      now
    );
    assert.equal(custom2.limit, 2);
    assert.equal(custom2.remaining, 0);
    assert.equal(custom2.isExhausted, true);
    assert.equal(custom2.hasCustomLimit, true);
  });
});
