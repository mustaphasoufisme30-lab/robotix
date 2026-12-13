export interface RoboticsCourseProgress {
  completedModuleIds: string[];
  lastModuleId?: string | null;
  updatedAt: string;
}

const STORAGE_PREFIX = 'robotix_thymio_course_progress_v1_';

export function getRoboticsProgressStorageKey(studentId?: string | null): string {
  const safeId = (studentId ?? '').trim() || 'guest';
  return `${STORAGE_PREFIX}${safeId}`;
}

export function loadRoboticsCourseProgress(
  studentId?: string | null,
  storage?: Pick<Storage, 'getItem'> | null
): RoboticsCourseProgress {
  const empty: RoboticsCourseProgress = {
    completedModuleIds: [],
    lastModuleId: null,
    updatedAt: '',
  };

  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (!store) return empty;
    const raw = store.getItem(getRoboticsProgressStorageKey(studentId));
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<RoboticsCourseProgress>;
    if (!parsed || !Array.isArray(parsed.completedModuleIds)) return empty;

    return {
      completedModuleIds: Array.from(
        new Set(parsed.completedModuleIds.filter((id): id is string => typeof id === 'string'))
      ),
      lastModuleId: typeof parsed.lastModuleId === 'string' ? parsed.lastModuleId : null,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return empty;
  }
}

export function saveRoboticsCourseProgress(
  progress: RoboticsCourseProgress,
  studentId?: string | null,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (!store) return;
    store.setItem(
      getRoboticsProgressStorageKey(studentId),
      JSON.stringify({
        completedModuleIds: Array.from(new Set(progress.completedModuleIds)),
        lastModuleId: progress.lastModuleId ?? null,
        updatedAt: new Date().toISOString(),
      })
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function toggleRoboticsModuleCompleted(
  current: RoboticsCourseProgress,
  moduleId: string,
  forceCompleted?: boolean
): RoboticsCourseProgress {
  const alreadyDone = current.completedModuleIds.includes(moduleId);
  const shouldComplete = forceCompleted !== undefined ? forceCompleted : !alreadyDone;

  const nextIds = shouldComplete
    ? Array.from(new Set([...current.completedModuleIds, moduleId]))
    : current.completedModuleIds.filter((id) => id !== moduleId);

  return {
    ...current,
    completedModuleIds: nextIds,
    updatedAt: new Date().toISOString(),
  };
}

export function computeRoboticsProgressStats(
  completedIds: string[],
  totalModules: number
): { completedCount: number; totalCount: number; percent: number } {
  const totalCount = Math.max(1, totalModules);
  const completedCount = Math.min(totalCount, new Set(completedIds).size);
  const percent = Math.round((completedCount / totalCount) * 100);
  return { completedCount, totalCount, percent };
}
