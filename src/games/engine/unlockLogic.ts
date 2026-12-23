import type { GameAccessState, GameSlug, PrimaireJeuSetting } from './types';

export const GAME_SLUGS: readonly GameSlug[] = [
  'decouvrir-ordinateur',
  'quiz-informatique',
  'defis-scratch',
  'defis-robotique',
  'dactylographie',
  'logique-algorithmes',
];

export const DEFAULT_XP_THRESHOLDS: Record<GameSlug, number> = {
  'decouvrir-ordinateur': 50,
  'quiz-informatique': 100,
  'defis-scratch': 150,
  'defis-robotique': 200,
  'dactylographie': 250,
  'logique-algorithmes': 300,
};

export const MAX_GAME_XP_THRESHOLD = 10000;

export function createDefaultJeuSetting(id: GameSlug): PrimaireJeuSetting {
  return {
    id,
    locked: true,
    xpThreshold: DEFAULT_XP_THRESHOLDS[id] ?? 0,
    updatedAt: null,
    updatedBy: null,
  };
}

export function createDefaultJeuxSettingsMap(): Record<GameSlug, PrimaireJeuSetting> {
  return {
    'decouvrir-ordinateur': createDefaultJeuSetting('decouvrir-ordinateur'),
    'quiz-informatique': createDefaultJeuSetting('quiz-informatique'),
    'defis-scratch': createDefaultJeuSetting('defis-scratch'),
    'defis-robotique': createDefaultJeuSetting('defis-robotique'),
    'dactylographie': createDefaultJeuSetting('dactylographie'),
    'logique-algorithmes': createDefaultJeuSetting('logique-algorithmes'),
  };
}

export function clampXpThreshold(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(MAX_GAME_XP_THRESHOLD, Math.round(num)));
}

export function normalizeJeuSetting(
  id: GameSlug,
  raw?: Partial<PrimaireJeuSetting> | null
): PrimaireJeuSetting {
  const fallback = createDefaultJeuSetting(id);
  if (!raw || typeof raw !== 'object') return fallback;
  return {
    id,
    locked: typeof raw.locked === 'boolean' ? raw.locked : fallback.locked,
    xpThreshold:
      raw.xpThreshold !== undefined ? clampXpThreshold(raw.xpThreshold) : fallback.xpThreshold,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
    updatedBy: typeof raw.updatedBy === 'string' ? raw.updatedBy : null,
  };
}

export function mergeJeuxSettingsMap(
  incoming?: Partial<Record<string, Partial<PrimaireJeuSetting>>> | null
): Record<GameSlug, PrimaireJeuSetting> {
  const result = createDefaultJeuxSettingsMap();
  if (!incoming || typeof incoming !== 'object') return result;
  for (const slug of GAME_SLUGS) {
    if (incoming[slug]) {
      result[slug] = normalizeJeuSetting(slug, incoming[slug]);
    }
  }
  return result;
}

/**
 * Calcule si un jeu est accessible pour l'élève :
 * - Prof en mode aperçu => toujours déverrouillé
 * - Prof a déverrouillé le jeu (`locked === false`) => déverrouillé
 * - Élève connecté dont total XP >= xpThreshold (avec seuil > 0) => déverrouillé automatiquement !
 * - Sinon => verrouillé
 */
export function computeGameAccess(
  setting: PrimaireJeuSetting,
  studentTotalXp: number | null,
  isProfMode = false
): GameAccessState {
  const threshold = clampXpThreshold(setting.xpThreshold);
  const safeStudentXp =
    studentTotalXp !== null && Number.isFinite(studentTotalXp)
      ? Math.max(0, Math.round(studentTotalXp * 10) / 10)
      : null;

  const progressPercent =
    threshold <= 0
      ? setting.locked
        ? 0
        : 100
      : safeStudentXp === null
        ? 0
        : Math.min(100, Math.round((safeStudentXp / threshold) * 100));

  const xpRemaining =
    threshold > 0 && safeStudentXp !== null
      ? Math.max(0, Math.ceil(threshold - safeStudentXp))
      : threshold > 0
        ? threshold
        : null;

  if (isProfMode) {
    return {
      unlocked: true,
      reason: 'prof_preview',
      xpThreshold: threshold,
      studentXp: safeStudentXp,
      xpRemaining: 0,
      progressPercent: 100,
      badgeText: setting.locked ? 'Aperçu prof (verrouillé élève)' : 'Ouvert aux élèves',
    };
  }

  if (!setting.locked) {
    return {
      unlocked: true,
      reason: 'prof_unlocked',
      xpThreshold: threshold,
      studentXp: safeStudentXp,
      xpRemaining: 0,
      progressPercent: 100,
      badgeText: 'Déverrouillée par le professeur',
    };
  }

  if (threshold > 0 && safeStudentXp !== null && safeStudentXp >= threshold) {
    return {
      unlocked: true,
      reason: 'xp_unlocked',
      xpThreshold: threshold,
      studentXp: safeStudentXp,
      xpRemaining: 0,
      progressPercent: 100,
      badgeText: `Débloquée grâce à ton XP (${threshold} XP)`,
    };
  }

  return {
    unlocked: false,
    reason: 'locked',
    xpThreshold: threshold,
    studentXp: safeStudentXp,
    xpRemaining,
    progressPercent,
    badgeText:
      threshold > 0
        ? `Verrouillée par le professeur · Seuil ${threshold} XP`
        : 'Verrouillée par le professeur',
  };
}

export function countStudentsMeetingThreshold(
  studentPointsList: readonly number[],
  xpThreshold: number
): number {
  const threshold = clampXpThreshold(xpThreshold);
  if (threshold <= 0) return 0;
  return studentPointsList.filter((pts) => Number.isFinite(pts) && pts >= threshold).length;
}
