import type {
  AllGamesSaveState,
  DifficultyLevel,
  GameSaveData,
  GameSlug,
  LevelProgress,
  PrimaireJeuSetting,
} from './types';
import { GAME_SLUGS, createDefaultJeuxSettingsMap, mergeJeuxSettingsMap } from './unlockLogic';

const SAVE_KEY_PREFIX = 'robotix_primaire_jeux_save_v1_';
export const JEUX_SETTINGS_LOCAL_KEY = 'robotix_primaire_jeux_settings_v1';

function createEmptyLevel(): LevelProgress {
  return { stars: 0, bestScore: 0, completed: false, plays: 0 };
}

function createEmptyGameSave(): GameSaveData {
  return {
    levels: {
      debutant: createEmptyLevel(),
      explorateur: createEmptyLevel(),
      champion: createEmptyLevel(),
    },
    unlockedStickers: [],
    lastPlayedAt: null,
  };
}

export function createEmptyAllGamesSave(): AllGamesSaveState {
  return {
    games: {
      'decouvrir-ordinateur': createEmptyGameSave(),
      'quiz-informatique': createEmptyGameSave(),
      'defis-scratch': createEmptyGameSave(),
      'defis-robotique': createEmptyGameSave(),
      'dactylographie': createEmptyGameSave(),
      'logique-algorithmes': createEmptyGameSave(),
    },
    muted: false,
  };
}

function getStorageKey(studentId?: string | null): string {
  const clean = studentId ? studentId.replace(/[^a-zA-Z0-9_-]/g, '') : 'guest';
  return `${SAVE_KEY_PREFIX}${clean || 'guest'}`;
}

export function loadGamesSave(studentId?: string | null): AllGamesSaveState {
  if (typeof window === 'undefined') return createEmptyAllGamesSave();
  try {
    const raw = window.localStorage.getItem(getStorageKey(studentId));
    if (!raw) return createEmptyAllGamesSave();
    const parsed = JSON.parse(raw) as Partial<AllGamesSaveState>;
    const base = createEmptyAllGamesSave();
    if (typeof parsed.muted === 'boolean') base.muted = parsed.muted;
    if (parsed.games && typeof parsed.games === 'object') {
      for (const slug of GAME_SLUGS) {
        const g = parsed.games[slug];
        if (!g) continue;
        base.games[slug] = {
          levels: {
            debutant: { ...createEmptyLevel(), ...(g.levels?.debutant ?? {}) },
            explorateur: { ...createEmptyLevel(), ...(g.levels?.explorateur ?? {}) },
            champion: { ...createEmptyLevel(), ...(g.levels?.champion ?? {}) },
          },
          unlockedStickers: Array.isArray(g.unlockedStickers)
            ? Array.from(new Set(g.unlockedStickers.filter((s) => typeof s === 'string')))
            : [],
          lastPlayedAt: typeof g.lastPlayedAt === 'string' ? g.lastPlayedAt : null,
        };
      }
    }
    return base;
  } catch {
    return createEmptyAllGamesSave();
  }
}

export function persistGamesSave(state: AllGamesSaveState, studentId?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getStorageKey(studentId), JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function recordGameCompletion(
  studentId: string | null | undefined,
  gameId: GameSlug,
  level: DifficultyLevel,
  stars: 1 | 2 | 3,
  score: number,
  stickerId?: string
): { state: AllGamesSaveState; isNewSticker: boolean; isNewBestStars: boolean } {
  const state = loadGamesSave(studentId);
  const game = state.games[gameId];
  const prevLevel = game.levels[level];
  const clampedStars = Math.max(1, Math.min(3, Math.round(stars))) as 1 | 2 | 3;
  const isNewBestStars = clampedStars > prevLevel.stars;
  const nextStars = Math.max(prevLevel.stars, clampedStars) as 0 | 1 | 2 | 3;
  const nextScore = Math.max(prevLevel.bestScore, Math.round(score));

  game.levels[level] = {
    stars: nextStars,
    bestScore: nextScore,
    completed: true,
    plays: prevLevel.plays + 1,
  };
  game.lastPlayedAt = new Date().toISOString();

  let isNewSticker = false;
  if (stickerId && !game.unlockedStickers.includes(stickerId)) {
    game.unlockedStickers.push(stickerId);
    isNewSticker = true;
  }

  persistGamesSave(state, studentId);
  return { state, isNewSticker, isNewBestStars };
}

export function getTotalStarsAndStickers(state: AllGamesSaveState): {
  totalStars: number;
  maxStars: number;
  totalStickers: number;
  maxStickers: number;
} {
  let totalStars = 0;
  let totalStickers = 0;
  for (const slug of GAME_SLUGS) {
    const g = state.games[slug];
    totalStars += g.levels.debutant.stars + g.levels.explorateur.stars + g.levels.champion.stars;
    totalStickers += g.unlockedStickers.length;
  }
  return {
    totalStars,
    maxStars: GAME_SLUGS.length * 9,
    totalStickers,
    maxStickers: GAME_SLUGS.length * 3,
  };
}

export function loadLocalJeuxSettings(): Record<GameSlug, PrimaireJeuSetting> {
  if (typeof window === 'undefined') return createDefaultJeuxSettingsMap();
  try {
    const raw = window.localStorage.getItem(JEUX_SETTINGS_LOCAL_KEY);
    if (!raw) return createDefaultJeuxSettingsMap();
    return mergeJeuxSettingsMap(JSON.parse(raw));
  } catch {
    return createDefaultJeuxSettingsMap();
  }
}

export function saveLocalJeuxSettings(settings: Record<GameSlug, PrimaireJeuSetting>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(JEUX_SETTINGS_LOCAL_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}
