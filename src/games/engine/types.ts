export type GameSlug =
  | 'decouvrir-ordinateur'
  | 'quiz-informatique'
  | 'defis-scratch'
  | 'defis-robotique'
  | 'dactylographie'
  | 'logique-algorithmes';

export type DifficultyLevel = 'debutant' | 'explorateur' | 'champion';

export interface DifficultyMeta {
  id: DifficultyLevel;
  label: string;
  stars: 1 | 2 | 3;
  tagline: string;
}

export const DIFFICULTY_LEVELS: readonly DifficultyMeta[] = [
  { id: 'debutant', label: 'Débutant', stars: 1, tagline: 'Pour bien démarrer' },
  { id: 'explorateur', label: 'Explorateur', stars: 2, tagline: 'Un beau défi' },
  { id: 'champion', label: 'Champion', stars: 3, tagline: 'Pour les pros' },
];

export type GamePhase = 'title' | 'playing' | 'paused' | 'victory';

export interface GameRunStats {
  stars: 1 | 2 | 3;
  score: number;
  maxScore?: number;
  accuracy?: number;
  label?: string;
  summaryText: string;
}

export interface PrimaireJeuSetting {
  id: GameSlug;
  locked: boolean;
  xpThreshold: number;
  updatedAt: string | null;
  updatedBy: string | null;
}

export interface GameAccessState {
  unlocked: boolean;
  reason: 'prof_preview' | 'prof_unlocked' | 'xp_unlocked' | 'locked';
  xpThreshold: number;
  studentXp: number | null;
  xpRemaining: number | null;
  progressPercent: number;
  badgeText: string;
}

export interface StickerDef {
  id: string;
  gameId: GameSlug;
  level: DifficultyLevel;
  title: string;
  emoji: string;
  accentBg: string;
  accentBorder: string;
  accentText: string;
}

export interface LevelProgress {
  stars: 0 | 1 | 2 | 3;
  bestScore: number;
  completed: boolean;
  plays: number;
}

export interface GameSaveData {
  levels: Record<DifficultyLevel, LevelProgress>;
  unlockedStickers: string[];
  lastPlayedAt: string | null;
}

export interface AllGamesSaveState {
  games: Record<GameSlug, GameSaveData>;
  muted: boolean;
}

export interface GamePlayProps {
  difficulty: DifficultyLevel;
  onComplete: (stats: GameRunStats) => void;
  onScoreChange?: (score: number, label?: string) => void;
  registerHint?: (fn: (() => void) | null) => void;
  muted: boolean;
  runKey: number;
}
