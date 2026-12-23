import type {
  ProfInformatiqueStudentRecord,
  Student,
  StudentAuthProfile,
  StudentInformatiqueNoteRow,
} from '../types';

export interface EleveLoginSuccessResponse {
  ok: true;
  needsInitialSetup?: false;
  token: string;
  mustChangeCodeSecret: boolean;
  mustChangeCode?: boolean;
  tempCode?: boolean;
  student: StudentAuthProfile;
}

export interface EleveLoginSetupResponse {
  ok: true;
  needsInitialSetup: true;
  setupToken: string;
  username: string;
  student: StudentAuthProfile;
}

export interface ApiErrorResponse {
  ok: false;
  status: number;
  errorCode?: string;
  error: string;
  remainingAttempts?: number;
  remainingMinutes?: number;
  lockedUntil?: string;
}

export type EleveLoginResult =
  | EleveLoginSuccessResponse
  | EleveLoginSetupResponse
  | ApiErrorResponse;

export function buildStudentUsername(nom: string, prenom: string): string {
  const clean = (raw: string) =>
    raw
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '.')
      .replace(/^\.+|\.+$/g, '');
  const n = clean(nom);
  const p = clean(prenom);
  if (n && p) return `${n}.${p}`;
  return n || p || 'eleve';
}

export function formatInformatiqueGrade(value: number | null | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '-';
  return value.toFixed(2);
}

export function computeClientSemesterAverage(
  c1Raw: string,
  c2Raw: string
): number | null {
  const parseOne = (raw: string): number | null => {
    const trimmed = raw.trim().replace(',', '.');
    if (trimmed === '') return null;
    if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return null;
    const n = Number(trimmed);
    if (!Number.isFinite(n) || n < 0 || n > 20) return null;
    return n;
  };
  const c1 = parseOne(c1Raw);
  const c2 = parseOne(c2Raw);
  if (c1 === null || c2 === null) return null;
  return Math.round(((c1 + c2) / 2) * 100) / 100;
}

function toDirectoryPayload(students: Student[]) {
  return students.map((st) => ({
    id: st.id,
    nom: st.nom,
    prenom: st.prenom,
    classe: st.classe,
    groupe: st.groupe,
    avatar: st.avatar,
  }));
}

async function parseJsonSafe(res: Response): Promise<Record<string, unknown>> {
  try {
    const parsed = await res.json();
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

function formatApiFallbackError(res: Response, fallback: string): string {
  if (res.status === 404) {
    return `Service introuvable (HTTP 404). Vérifie que le site est bien déployé.`;
  }
  if (res.status >= 500) {
    return `${fallback} (erreur serveur HTTP ${res.status}).`;
  }
  if (res.status && res.status !== 200) {
    return `${fallback} (HTTP ${res.status}).`;
  }
  return fallback;
}

export async function loginStudentWithCode(params: {
  username: string;
  codeSecret?: string;
}): Promise<EleveLoginResult> {
  let res: Response;
  try {
    res = await fetch('/api/auth/eleve/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: params.username.trim(),
        codeSecret: params.codeSecret?.trim() ?? '',
      }),
    });
  } catch {
    return {
      ok: false,
      status: 0,
      errorCode: 'NETWORK_ERROR',
      error: 'Impossible de joindre le serveur. Vérifie ta connexion Internet.',
    };
  }
  const data = await parseJsonSafe(res);
  if (!res.ok || data.ok !== true) {
    return {
      ok: false,
      status: res.status,
      errorCode: typeof data.errorCode === 'string' ? data.errorCode : undefined,
      error:
        typeof data.error === 'string'
          ? data.error
          : formatApiFallbackError(res, 'Impossible de se connecter pour le moment.'),
      remainingAttempts:
        typeof data.remainingAttempts === 'number' ? data.remainingAttempts : undefined,
      remainingMinutes:
        typeof data.remainingMinutes === 'number' ? data.remainingMinutes : undefined,
      lockedUntil: typeof data.lockedUntil === 'string' ? data.lockedUntil : undefined,
    };
  }
  if (data.needsInitialSetup === true) {
    return {
      ok: true,
      needsInitialSetup: true,
      setupToken: String(data.setupToken ?? ''),
      username: String(data.username ?? ''),
      student: data.student as StudentAuthProfile,
    };
  }
  return {
    ok: true,
    token: String(data.token ?? ''),
    mustChangeCodeSecret: Boolean(data.mustChangeCodeSecret || data.mustChangeCode || data.tempCode),
    mustChangeCode: Boolean(data.mustChangeCode || data.mustChangeCodeSecret || data.tempCode),
    tempCode: Boolean(data.tempCode),
    student: data.student as StudentAuthProfile,
  };
}

export async function setStudentCodeSecret(params: {
  newCode: string;
  confirmCode: string;
  oldCode?: string;
  setupToken?: string;
  sessionToken?: string | null;
}): Promise<
  | { ok: true; token: string; student: StudentAuthProfile; message: string }
  | ApiErrorResponse
> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (params.sessionToken) {
    headers.Authorization = `Bearer ${params.sessionToken}`;
  }
  let res: Response;
  try {
    res = await fetch('/api/auth/eleve/set-code-secret', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        newCode: params.newCode.trim(),
        confirmCode: params.confirmCode.trim(),
        oldCode: params.oldCode?.trim() || undefined,
        setupToken: params.setupToken || undefined,
      }),
    });
  } catch {
    return {
      ok: false,
      status: 0,
      errorCode: 'NETWORK_ERROR',
      error: 'Impossible de joindre le serveur. Vérifie ta connexion Internet.',
    };
  }
  const data = await parseJsonSafe(res);
  if (!res.ok || data.ok !== true) {
    return {
      ok: false,
      status: res.status,
      errorCode: typeof data.errorCode === 'string' ? data.errorCode : undefined,
      error:
        typeof data.error === 'string'
          ? data.error
          : formatApiFallbackError(res, 'Impossible de mettre à jour ton code secret.'),
    };
  }
  return {
    ok: true,
    token: String(data.token ?? ''),
    student: data.student as StudentAuthProfile,
    message: typeof data.message === 'string' ? data.message : 'Code secret enregistré !',
  };
}

export async function fetchMyInformatiqueNotes(
  sessionToken: string
): Promise<
  | {
      ok: true;
      eleveId: string;
      username: string;
      semesters: [StudentInformatiqueNoteRow, StudentInformatiqueNoteRow];
    }
  | ApiErrorResponse
> {
  let res: Response;
  try {
    res = await fetch('/api/eleve/mes-notes', {
      method: 'GET',
      headers: { Authorization: `Bearer ${sessionToken}` },
    });
  } catch {
    return {
      ok: false,
      status: 0,
      errorCode: 'NETWORK_ERROR',
      error: 'Impossible de joindre le serveur. Vérifie ta connexion Internet.',
    };
  }
  const data = await parseJsonSafe(res);
  if (!res.ok || data.ok !== true) {
    return {
      ok: false,
      status: res.status,
      errorCode: typeof data.errorCode === 'string' ? data.errorCode : undefined,
      error:
        typeof data.error === 'string'
          ? data.error
          : formatApiFallbackError(res, 'Impossible de charger tes notes d’Informatique.'),
    };
  }
  return {
    ok: true,
    eleveId: String(data.eleveId ?? ''),
    username: String(data.username ?? ''),
    semesters: data.semesters as [StudentInformatiqueNoteRow, StudentInformatiqueNoteRow],
  };
}

export async function syncAndFetchProfInformatiqueNotes(
  profIdToken: string,
  students: Student[]
): Promise<{ ok: true; records: ProfInformatiqueStudentRecord[] } | ApiErrorResponse> {
  let res: Response;
  try {
    res = await fetch('/api/prof/notes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${profIdToken}`,
      },
      body: JSON.stringify({
        students: toDirectoryPayload(students),
        notes: [],
      }),
    });
  } catch {
    return {
      ok: false,
      status: 0,
      errorCode: 'NETWORK_ERROR',
      error: 'Impossible de joindre le serveur. Vérifie ta connexion Internet.',
    };
  }
  const data = await parseJsonSafe(res);
  if (!res.ok || data.ok !== true) {
    return {
      ok: false,
      status: res.status,
      errorCode: typeof data.errorCode === 'string' ? data.errorCode : undefined,
      error:
        typeof data.error === 'string'
          ? data.error
          : formatApiFallbackError(res, 'Impossible de charger les notes Informatique.'),
    };
  }
  return {
    ok: true,
    records: Array.isArray(data.records)
      ? (data.records as ProfInformatiqueStudentRecord[])
      : [],
  };
}

export async function saveProfInformatiqueNotes(
  profIdToken: string,
  students: Student[],
  notes: Array<{
    eleveId: string;
    semestre: 1 | 2;
    controle1: number | string | null;
    controle2: number | string | null;
  }>
): Promise<
  | { ok: true; message: string; updatedCount: number; records: ProfInformatiqueStudentRecord[] }
  | ApiErrorResponse
> {
  let res: Response;
  try {
    res = await fetch('/api/prof/notes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${profIdToken}`,
      },
      body: JSON.stringify({
        students: toDirectoryPayload(students),
        notes,
      }),
    });
  } catch {
    return {
      ok: false,
      status: 0,
      errorCode: 'NETWORK_ERROR',
      error: 'Impossible de joindre le serveur. Vérifie ta connexion Internet.',
    };
  }
  const data = await parseJsonSafe(res);
  if (!res.ok || data.ok !== true) {
    return {
      ok: false,
      status: res.status,
      errorCode: typeof data.errorCode === 'string' ? data.errorCode : undefined,
      error:
        typeof data.error === 'string'
          ? data.error
          : formatApiFallbackError(res, "Impossible d'enregistrer les notes."),
    };
  }
  return {
    ok: true,
    message: typeof data.message === 'string' ? data.message : 'Notes enregistrées',
    updatedCount: Number(data.updatedCount ?? 0),
    records: Array.isArray(data.records)
      ? (data.records as ProfInformatiqueStudentRecord[])
      : [],
  };
}

export async function resetStudentSecretCode(
  adminIdToken: string,
  student: Student
): Promise<
  | {
      ok: true;
      temporaryCode: string;
      username: string;
      message: string;
      resetBy?: string;
      resetAt?: string;
    }
  | ApiErrorResponse
> {
  let res: Response;
  try {
    res = await fetch('/api/admin/robotix/reset-code', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminIdToken}`,
      },
      body: JSON.stringify({
        eleveId: student.id,
        student: {
          id: student.id,
          nom: student.nom,
          prenom: student.prenom,
          classe: student.classe,
          groupe: student.groupe,
          avatar: student.avatar,
        },
      }),
    });
  } catch {
    return {
      ok: false,
      status: 0,
      errorCode: 'NETWORK_ERROR',
      error: 'Impossible de joindre le serveur. Vérifie ta connexion Internet.',
    };
  }
  const data = await parseJsonSafe(res);
  if (!res.ok || data.ok !== true) {
    return {
      ok: false,
      status: res.status,
      errorCode: typeof data.errorCode === 'string' ? data.errorCode : undefined,
      error:
        typeof data.error === 'string'
          ? data.error
          : formatApiFallbackError(res, 'Impossible de réinitialiser le code secret.'),
    };
  }
  return {
    ok: true,
    temporaryCode: String(data.temporaryCode ?? ''),
    username: String(data.username ?? ''),
    message:
      typeof data.message === 'string'
        ? data.message
        : `Nouveau code temporaire pour ${String(data.username ?? '')} : ${String(data.temporaryCode ?? '')} - Donne-le à l'élève, il devra le changer.`,
    resetBy: typeof data.resetBy === 'string' ? data.resetBy : undefined,
    resetAt: typeof data.resetAt === 'string' ? data.resetAt : undefined,
  };
}
