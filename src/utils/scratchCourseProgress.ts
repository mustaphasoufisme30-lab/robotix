const STORAGE_PREFIX = 'robotix_scratch_formation_progress_v1_';

export interface ScratchCourseProgress {
  completedModuleIds: string[];
  lastModuleId: string | null;
}

export const EMPTY_SCRATCH_PROGRESS: ScratchCourseProgress = {
  completedModuleIds: [],
  lastModuleId: null,
};

function getKey(studentId?: string | null): string {
  const safeId = (studentId ?? '').trim() || 'guest';
  return `${STORAGE_PREFIX}${safeId}`;
}

export function loadScratchCourseProgress(
  studentId?: string | null,
  storage?: Pick<Storage, 'getItem'> | null
): ScratchCourseProgress {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    const raw = store?.getItem(getKey(studentId));
    if (!raw) return { ...EMPTY_SCRATCH_PROGRESS, completedModuleIds: [] };
    const parsed = JSON.parse(raw) as Partial<ScratchCourseProgress>;
    const completedModuleIds = Array.isArray(parsed.completedModuleIds)
      ? Array.from(new Set(parsed.completedModuleIds.filter((x): x is string => typeof x === 'string')))
      : [];
    const lastModuleId = typeof parsed.lastModuleId === 'string' ? parsed.lastModuleId : null;
    return { completedModuleIds, lastModuleId };
  } catch {
    return { ...EMPTY_SCRATCH_PROGRESS, completedModuleIds: [] };
  }
}

export function saveScratchCourseProgress(
  progress: ScratchCourseProgress,
  studentId?: string | null,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    store?.setItem(getKey(studentId), JSON.stringify(progress));
  } catch {
    // Ignore storage quota or private mode restrictions
  }
}

export function toggleModuleCompleted(
  progress: ScratchCourseProgress,
  moduleId: string,
  forceValue?: boolean
): ScratchCourseProgress {
  const exists = progress.completedModuleIds.includes(moduleId);
  const shouldComplete = forceValue !== undefined ? forceValue : !exists;
  const completedModuleIds = shouldComplete
    ? exists
      ? progress.completedModuleIds
      : [...progress.completedModuleIds, moduleId]
    : progress.completedModuleIds.filter((id) => id !== moduleId);

  return {
    ...progress,
    completedModuleIds,
    lastModuleId: moduleId,
  };
}

export function computeScratchProgressStats(
  completedModuleIds: string[],
  totalModules: number
): { completedCount: number; totalCount: number; percent: number } {
  const safeTotal = Math.max(0, totalModules);
  const completedCount = Math.min(safeTotal, new Set(completedModuleIds).size);
  const percent = safeTotal > 0 ? Math.round((completedCount / safeTotal) * 100) : 0;
  return { completedCount, totalCount: safeTotal, percent };
}
