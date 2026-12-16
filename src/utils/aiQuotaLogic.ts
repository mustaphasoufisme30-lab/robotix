import type { AiQuotaConfig, AiQuotaStatus, StudentAiQuota } from '../types';

export const DEFAULT_DAILY_AI_QUOTA = 5;
export const MIN_DAILY_AI_QUOTA = 1;
export const MAX_DAILY_AI_QUOTA = 100;
export const AI_QUOTA_TIMEZONE = 'Africa/Casablanca';

const casablancaDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: AI_QUOTA_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * Retourne la date du jour au format YYYY-MM-DD dans le fuseau horaire Africa/Casablanca.
 * Le compteur journalier se réinitialise automatiquement dès que cette date change à 00:00:00.
 */
export function getCasablancaDateKey(date: Date = new Date()): string {
  const parts = casablancaDateFormatter.formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function clampDailyQuotaLimit(rawLimit: unknown, fallback = DEFAULT_DAILY_AI_QUOTA): number {
  const num = Number(rawLimit);
  if (!Number.isFinite(num)) return fallback;
  const rounded = Math.trunc(num);
  if (rounded < MIN_DAILY_AI_QUOTA || rounded > MAX_DAILY_AI_QUOTA) {
    return fallback;
  }
  return rounded;
}

export function resolveEffectiveDailyLimit(
  quotaRecord: Pick<StudentAiQuota, 'customLimit'> | null | undefined,
  config: Pick<AiQuotaConfig, 'defaultDailyLimit'> | null | undefined
): { limit: number; hasCustomLimit: boolean } {
  const globalLimit = clampDailyQuotaLimit(config?.defaultDailyLimit, DEFAULT_DAILY_AI_QUOTA);
  if (
    quotaRecord &&
    quotaRecord.customLimit !== null &&
    quotaRecord.customLimit !== undefined
  ) {
    const customNum = Number(quotaRecord.customLimit);
    if (
      Number.isFinite(customNum) &&
      Math.trunc(customNum) >= MIN_DAILY_AI_QUOTA &&
      Math.trunc(customNum) <= MAX_DAILY_AI_QUOTA
    ) {
      return { limit: Math.trunc(customNum), hasCustomLimit: true };
    }
  }
  return { limit: globalLimit, hasCustomLimit: false };
}

/**
 * Calcule l'état exact du quota d'un élève pour aujourd'hui (Africa/Casablanca).
 * Si `record.dateKey !== todayDateKey`, la consommation du jour repart automatiquement à 0.
 */
export function computeAiQuotaStatus(
  record: Pick<StudentAiQuota, 'dateKey' | 'used' | 'customLimit' | 'lastUsedAt'> | null | undefined,
  config: Pick<AiQuotaConfig, 'defaultDailyLimit'> | null | undefined,
  now: Date = new Date()
): AiQuotaStatus {
  const todayKey = getCasablancaDateKey(now);
  const { limit, hasCustomLimit } = resolveEffectiveDailyLimit(record, config);
  const isSameDay = Boolean(record && record.dateKey === todayKey);
  const rawUsed = isSameDay ? Number(record?.used ?? 0) : 0;
  const used = Number.isFinite(rawUsed) && rawUsed > 0 ? Math.trunc(rawUsed) : 0;
  const remaining = Math.max(0, limit - used);
  const lastUsedAt =
    record?.lastUsedAt && typeof record.lastUsedAt === 'string' && record.lastUsedAt.trim()
      ? record.lastUsedAt.trim()
      : null;

  return {
    used,
    remaining,
    limit,
    dateKey: todayKey,
    lastUsedAt,
    isExhausted: remaining <= 0,
    hasCustomLimit,
  };
}

export function canConsumeAiQuota(status: Pick<AiQuotaStatus, 'remaining'>): boolean {
  return status.remaining > 0;
}

/**
 * Applique une consommation atomique (+1 crédit) si le quota le permet.
 */
export function reserveQuotaCredit(
  record: Pick<StudentAiQuota, 'dateKey' | 'used' | 'customLimit' | 'lastUsedAt'> | null | undefined,
  config: Pick<AiQuotaConfig, 'defaultDailyLimit'> | null | undefined,
  now: Date = new Date()
):
  | { allowed: true; nextUsed: number; dateKey: string; status: AiQuotaStatus }
  | { allowed: false; status: AiQuotaStatus } {
  const status = computeAiQuotaStatus(record, config, now);
  if (!canConsumeAiQuota(status)) {
    return { allowed: false, status };
  }
  const nextUsed = status.used + 1;
  const nextRemaining = Math.max(0, status.limit - nextUsed);
  return {
    allowed: true,
    nextUsed,
    dateKey: status.dateKey,
    status: {
      ...status,
      used: nextUsed,
      remaining: nextRemaining,
      isExhausted: nextRemaining <= 0,
      lastUsedAt: now.toISOString(),
    },
  };
}

/**
 * Annule la réservation d'un crédit lorsqu'une erreur technique survient avant ou pendant l'appel IA.
 */
export function refundQuotaCredit(
  reservedUsed: number,
  limit: number,
  dateKey: string,
  previousLastUsedAt: string | null = null
): AiQuotaStatus {
  const nextUsed = Math.max(0, Math.trunc(reservedUsed) - 1);
  const remaining = Math.max(0, limit - nextUsed);
  return {
    used: nextUsed,
    remaining,
    limit,
    dateKey,
    lastUsedAt: previousLastUsedAt,
    isExhausted: remaining <= 0,
  };
}

export function getQuotaProgressPercent(status: Pick<AiQuotaStatus, 'remaining' | 'limit'>): number {
  if (status.limit <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((status.remaining / status.limit) * 100)));
}

export function buildQuotaExhaustedMessageFr(limit = DEFAULT_DAILY_AI_QUOTA): string {
  return `Tu as utilisé tes ${limit} questions du jour. Reviens demain !`;
}

export interface LocalQuotaStudentIdentity {
  nom?: string | null;
  prenom?: string | null;
}

export interface LocalStorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

export function normalizeQuotaNamePart(value: string | null | undefined, fallback: string): string {
  const normalized = String(value ?? '').trim().toLowerCase();
  return normalized || fallback;
}

/**
 * Construit la clé localStorage demandée :
 * "quota_robotix_" + nom_normalise + "_" + prenom_normalise + "_" + date_du_jour
 * Exemple : "quota_robotix_adam_el fassi_2026-12-16"
 */
export function buildLocalQuotaStorageKey(
  student?: LocalQuotaStudentIdentity | null,
  now: Date = new Date()
): string {
  const nomNormalise = normalizeQuotaNamePart(student?.nom, 'invite');
  const prenomNormalise = normalizeQuotaNamePart(student?.prenom, 'visiteur');
  const dateDuJour = getCasablancaDateKey(now);
  return `quota_robotix_${nomNormalise}_${prenomNormalise}_${dateDuJour}`;
}

function resolveBrowserStorage(storageOverride?: LocalStorageLike | null): LocalStorageLike | null {
  if (storageOverride !== undefined) return storageOverride;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function readLocalAiQuotaRemaining(
  student?: LocalQuotaStudentIdentity | null,
  now: Date = new Date(),
  limit: number = DEFAULT_DAILY_AI_QUOTA,
  storageOverride?: LocalStorageLike | null
): number {
  const safeLimit = clampDailyQuotaLimit(limit, DEFAULT_DAILY_AI_QUOTA);
  const storage = resolveBrowserStorage(storageOverride);
  if (!storage) return safeLimit;

  const key = buildLocalQuotaStorageKey(student, now);
  try {
    const raw = storage.getItem(key);
    if (raw === null || raw === '') return safeLimit;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return safeLimit;
    return Math.max(0, Math.min(safeLimit, Math.trunc(parsed)));
  } catch {
    return safeLimit;
  }
}

export function decrementLocalAiQuota(
  student?: LocalQuotaStudentIdentity | null,
  now: Date = new Date(),
  limit: number = DEFAULT_DAILY_AI_QUOTA,
  storageOverride?: LocalStorageLike | null
): number {
  const safeLimit = clampDailyQuotaLimit(limit, DEFAULT_DAILY_AI_QUOTA);
  const current = readLocalAiQuotaRemaining(student, now, safeLimit, storageOverride);
  const nextRemaining = Math.max(0, current - 1);
  const storage = resolveBrowserStorage(storageOverride);
  if (storage) {
    const key = buildLocalQuotaStorageKey(student, now);
    try {
      storage.setItem(key, String(nextRemaining));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }
  return nextRemaining;
}

export function computeLocalAiQuotaStatus(
  student?: LocalQuotaStudentIdentity | null,
  now: Date = new Date(),
  limit: number = DEFAULT_DAILY_AI_QUOTA,
  storageOverride?: LocalStorageLike | null
): AiQuotaStatus {
  const safeLimit = clampDailyQuotaLimit(limit, DEFAULT_DAILY_AI_QUOTA);
  const remaining = readLocalAiQuotaRemaining(student, now, safeLimit, storageOverride);
  const used = Math.max(0, safeLimit - remaining);
  return {
    used,
    remaining,
    limit: safeLimit,
    dateKey: getCasablancaDateKey(now),
    lastUsedAt: null,
    isExhausted: remaining <= 0,
    hasCustomLimit: false,
  };
}
