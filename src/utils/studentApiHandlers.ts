import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  applySecurityHeaders,
  createSlidingWindowRateLimiter,
  verifyFirebaseIdToken,
  type VerifyTokenOptions,
} from './serverSecurity';
import {
  FirestoreRequestError,
  type FirestoreAuthMode,
} from './firestoreServerClient';
import {
  LOCKOUT_DURATION_MS,
  MAX_FAILED_LOGIN_ATTEMPTS,
  extractBearerToken,
  generateUniqueTemporarySecretCode,
  getStudentAuthRecord,
  getStudentReadOnlyNotes,
  hashSecretCode,
  isValidSecretCode,
  listProfInformatiqueRecords,
  recordCodeResetLog,
  resolveOrSeedStudentForLogin,
  saveInformatiqueNotesInFirestore,
  saveStudentAuthRecord,
  signInitialSetupToken,
  signStudentSessionToken,
  toPublicStudentProfile,
  upsertStudentDirectoryInFirestore,
  verifySecretCode,
  verifySignedStudentToken,
  type StudentAuthStoreOptions,
  type StudentDirectoryInput,
} from './studentAuthAndGradesStore';

export interface ApiNodeRequest extends IncomingMessage {
  body?: unknown;
  query?: unknown;
  ip?: string;
  path?: string;
}

export interface StudentGradesHandlerOptions extends StudentAuthStoreOptions {
  verifyTokenOptions?: VerifyTokenOptions;
}

const MAX_BODY_BYTES = 512 * 1024;
const SERVICE_ACCOUNT_AUTH: FirestoreAuthMode = { kind: 'service_account' };

function sendJson(
  res: ServerResponse,
  statusCode: number,
  payload: Record<string, unknown>
): void {
  if (res.writableEnded) return;
  if (!res.headersSent) {
    res.statusCode = statusCode;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
  }
  res.end(JSON.stringify(payload));
}

function sendFirestoreError(res: ServerResponse, err: unknown, fallbackMessage: string): void {
  if (err instanceof FirestoreRequestError) {
    sendJson(res, err.status, {
      ok: false,
      errorCode: err.code,
      error: err.message,
    });
    return;
  }
  sendJson(res, 500, {
    ok: false,
    errorCode: 'SERVER_INTERNAL_ERROR',
    error: fallbackMessage,
  });
}

async function readJsonBody(
  req: ApiNodeRequest
): Promise<{ ok: true; body: Record<string, unknown> } | { ok: false; status: 400 | 413; error: string }> {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      const trimmed = req.body.trim();
      if (!trimmed) return { ok: true, body: {} };
      if (Buffer.byteLength(trimmed, 'utf8') > MAX_BODY_BYTES) {
        return { ok: false, status: 413, error: 'Contenu envoyé trop volumineux.' };
      }
      try {
        const parsed = JSON.parse(trimmed);
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
          ? { ok: true, body: parsed as Record<string, unknown> }
          : { ok: false, status: 400, error: 'Corps JSON invalide.' };
      } catch {
        return { ok: false, status: 400, error: 'Requête JSON invalide.' };
      }
    }
    if (Buffer.isBuffer(req.body)) {
      if (req.body.length > MAX_BODY_BYTES) {
        return { ok: false, status: 413, error: 'Contenu envoyé trop volumineux.' };
      }
      try {
        const parsed = JSON.parse(req.body.toString('utf8') || '{}');
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
          ? { ok: true, body: parsed as Record<string, unknown> }
          : { ok: false, status: 400, error: 'Corps JSON invalide.' };
      } catch {
        return { ok: false, status: 400, error: 'Requête JSON invalide.' };
      }
    }
    if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
      return { ok: true, body: req.body as Record<string, unknown> };
    }
    return { ok: false, status: 400, error: 'Corps JSON invalide.' };
  }

  if (req.readableEnded) {
    return { ok: true, body: {} };
  }

  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;
    const cleanup = () => {
      req.removeListener('data', onData);
      req.removeListener('end', onEnd);
      req.removeListener('error', onError);
    };
    const onData = (chunk: Buffer | string) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.length;
      if (totalBytes > MAX_BODY_BYTES) {
        settled = true;
        cleanup();
        resolve({ ok: false, status: 413, error: 'Contenu envoyé trop volumineux.' });
        return;
      }
      chunks.push(buf);
    };
    const onEnd = () => {
      if (settled) return;
      settled = true;
      cleanup();
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({ ok: true, body: {} });
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        resolve(
          parsed && typeof parsed === 'object' && !Array.isArray(parsed)
            ? { ok: true, body: parsed as Record<string, unknown> }
            : { ok: false, status: 400, error: 'Corps JSON invalide.' }
        );
      } catch {
        resolve({ ok: false, status: 400, error: 'Requête JSON invalide.' });
      }
    };
    const onError = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({ ok: false, status: 400, error: 'Erreur de lecture du corps de requête.' });
    };
    req.on('data', onData);
    req.on('end', onEnd);
    req.on('error', onError);
  });
}

export function createStudentAuthRateLimiter() {
  return createSlidingWindowRateLimiter({
    windowMs: 60_000,
    maxRequests: Number(process.env.RATE_LIMIT_STUDENT_AUTH_MAX) || 30,
    keyPrefix: 'student_auth',
    message: 'Trop de tentatives. Patiente une minute avant de réessayer.',
  });
}

const defaultStudentAuthLimiter = createStudentAuthRateLimiter();

function sanitizeStudentListFromBody(raw: unknown): StudentDirectoryInput[] {
  if (!Array.isArray(raw)) return [];
  const list: StudentDirectoryInput[] = [];
  for (const item of raw.slice(0, 500)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    if (!rec.id) continue;
    list.push({
      id: String(rec.id),
      nom: String(rec.nom ?? ''),
      prenom: String(rec.prenom ?? ''),
      classe: String(rec.classe ?? 'CP') as StudentDirectoryInput['classe'],
      groupe: String(rec.groupe ?? 'Groupe A') as StudentDirectoryInput['groupe'],
      avatar: rec.avatar === 'fille' ? 'fille' : 'garcon',
    });
  }
  return list;
}

// POST /api/auth/eleve/login
export async function handleEleveLogin(
  req: ApiNodeRequest,
  res: ServerResponse,
  options: StudentGradesHandlerOptions = {},
  checkLimit = defaultStudentAuthLimiter
): Promise<void> {
  try {
  applySecurityHeaders(req, res);
  if (String(req.method ?? 'GET').toUpperCase() !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { ok: false, error: 'Méthode HTTP non autorisée (POST requis).' });
    return;
  }

  const limit = checkLimit(req);
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSec));
    sendJson(res, 429, { ok: false, errorCode: 'RATE_LIMITED', error: limit.message });
    return;
  }

  const parsed = await readJsonBody(req);
  if (!parsed.ok) {
    sendJson(res, parsed.status, { ok: false, error: parsed.error });
    return;
  }

  const rawUsername = String(parsed.body.username ?? '').trim();
  const rawCodeSecret =
    parsed.body.codeSecret === undefined || parsed.body.codeSecret === null
      ? ''
      : String(parsed.body.codeSecret).trim();

  if (!rawUsername) {
    sendJson(res, 400, {
      ok: false,
      errorCode: 'USERNAME_REQUIRED',
      error: "Entre ton nom d'utilisateur (ex : benali.aya).",
    });
    return;
  }

  const nowMs = (options.nowMs ?? Date.now)();
    const record = await resolveOrSeedStudentForLogin(rawUsername, options);
    if (!record) {
      sendJson(res, 401, {
        ok: false,
        errorCode: 'INVALID_CREDENTIALS',
        error: "Nom d'utilisateur ou code secret incorrect.",
      });
      return;
    }

    // Première connexion : aucun code secret encore créé -> forcer la création
    if (!record.code_secret_hash) {
      const setupToken = signInitialSetupToken(record, {
        secret: options.sessionSecret,
        nowMs,
      });
      sendJson(res, 200, {
        ok: true,
        needsInitialSetup: true,
        setupToken,
        username: record.username,
        student: toPublicStudentProfile(record),
      });
      return;
    }

    // Vérifier si le compte est bloqué suite à 3 erreurs
    if (typeof record.locked_until === 'number' && record.locked_until > nowMs) {
      const remainingMs = record.locked_until - nowMs;
      const remainingMinutes = Math.max(1, Math.ceil(remainingMs / 60_000));
      sendJson(res, 423, {
        ok: false,
        errorCode: 'ACCOUNT_LOCKED',
        lockedUntil: new Date(record.locked_until).toISOString(),
        remainingMinutes,
        error: `Compte bloqué temporairement après ${MAX_FAILED_LOGIN_ATTEMPTS} erreurs. Réessaie dans ${remainingMinutes} minute${remainingMinutes > 1 ? 's' : ''}.`,
      });
      return;
    }

    // Si la période de blocage est passée, on réinitialise le compteur
    if (typeof record.locked_until === 'number' && record.locked_until <= nowMs) {
      record.failed_attempts = 0;
      record.locked_until = null;
      record.updated_at = new Date(nowMs).toISOString();
      await saveStudentAuthRecord(record, SERVICE_ACCOUNT_AUTH, options);
    }

    if (!rawCodeSecret) {
      sendJson(res, 401, {
        ok: false,
        errorCode: 'CODE_SECRET_REQUIRED',
        error: 'Entre ton code secret (4 à 8 chiffres) pour te connecter.',
      });
      return;
    }

    const isMatch = isValidSecretCode(rawCodeSecret)
      ? await verifySecretCode(rawCodeSecret, record.code_secret_hash)
      : false;

    if (!isMatch) {
      const nextAttempts = Math.min(10, (record.failed_attempts || 0) + 1);
      record.failed_attempts = nextAttempts;
      record.updated_at = new Date(nowMs).toISOString();

      if (nextAttempts >= MAX_FAILED_LOGIN_ATTEMPTS) {
        record.locked_until = nowMs + LOCKOUT_DURATION_MS;
        await saveStudentAuthRecord(record, SERVICE_ACCOUNT_AUTH, options);
        sendJson(res, 423, {
          ok: false,
          errorCode: 'ACCOUNT_LOCKED',
          lockedUntil: new Date(record.locked_until).toISOString(),
          remainingMinutes: 15,
          error: 'Trop de codes incorrects (3/3). Ton compte est bloqué pendant 15 minutes.',
        });
        return;
      }

      await saveStudentAuthRecord(record, SERVICE_ACCOUNT_AUTH, options);
      const remainingAttempts = MAX_FAILED_LOGIN_ATTEMPTS - nextAttempts;
      sendJson(res, 401, {
        ok: false,
        errorCode: 'INVALID_CREDENTIALS',
        remainingAttempts,
        error: `Code secret incorrect. Il te reste ${remainingAttempts} tentative${remainingAttempts > 1 ? 's' : ''} avant blocage.`,
      });
      return;
    }

    // Connexion réussie : reset tentatives et blocage
    record.failed_attempts = 0;
    record.locked_until = null;
    record.updated_at = new Date(nowMs).toISOString();
    await saveStudentAuthRecord(record, SERVICE_ACCOUNT_AUTH, options);

    const token = signStudentSessionToken(record, {
      secret: options.sessionSecret,
      nowMs,
    });

    const mustChange = Boolean(record.must_change_code_secret || record.temp_code);
    sendJson(res, 200, {
      ok: true,
      token,
      mustChangeCodeSecret: mustChange,
      mustChangeCode: mustChange,
      tempCode: Boolean(record.temp_code),
      student: toPublicStudentProfile(record),
    });
  } catch (err) {
    sendFirestoreError(res, err, 'Impossible de vérifier la connexion élève pour le moment.');
  }
}

// POST /api/auth/eleve/set-code-secret
export async function handleEleveSetCodeSecret(
  req: ApiNodeRequest,
  res: ServerResponse,
  options: StudentGradesHandlerOptions = {},
  checkLimit = defaultStudentAuthLimiter
): Promise<void> {
  try {
  applySecurityHeaders(req, res);
  if (String(req.method ?? 'GET').toUpperCase() !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { ok: false, error: 'Méthode HTTP non autorisée (POST requis).' });
    return;
  }

  const limit = checkLimit(req);
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSec));
    sendJson(res, 429, { ok: false, errorCode: 'RATE_LIMITED', error: limit.message });
    return;
  }

  const parsed = await readJsonBody(req);
  if (!parsed.ok) {
    sendJson(res, parsed.status, { ok: false, error: parsed.error });
    return;
  }

  const newCode = String(parsed.body.newCode ?? '').trim();
  const confirmCode = String(parsed.body.confirmCode ?? '').trim();
  const oldCode = String(parsed.body.oldCode ?? '').trim();
  const setupToken =
    typeof parsed.body.setupToken === 'string' ? parsed.body.setupToken.trim() : '';

  if (!isValidSecretCode(newCode)) {
    sendJson(res, 400, {
      ok: false,
      errorCode: 'INVALID_CODE_FORMAT',
      error: 'Le code secret doit contenir uniquement entre 4 et 8 chiffres.',
    });
    return;
  }
  if (newCode !== confirmCode) {
    sendJson(res, 400, {
      ok: false,
      errorCode: 'CODE_MISMATCH',
      error: 'La confirmation ne correspond pas au code secret.',
    });
    return;
  }

  const nowMs = (options.nowMs ?? Date.now)();

    // Mode 1 : Première création obligatoire (setupToken à usage unique tant que code_secret_hash === null)
    if (setupToken) {
      const verifiedSetup = verifySignedStudentToken(setupToken, 'initial_code_setup', {
        secret: options.sessionSecret,
        nowMs,
      });
      if (!verifiedSetup.ok) {
        sendJson(res, 401, { ok: false, errorCode: 'INVALID_SETUP_TOKEN', error: verifiedSetup.error });
        return;
      }
      const record = await getStudentAuthRecord(
        verifiedSetup.payload.sub,
        SERVICE_ACCOUNT_AUTH,
        options
      );
      if (!record) {
        sendJson(res, 404, { ok: false, error: 'Compte élève introuvable.' });
        return;
      }
      if (record.code_secret_hash) {
        sendJson(res, 403, {
          ok: false,
          errorCode: 'ALREADY_INITIALIZED',
          error: 'Un code secret existe déjà pour ce compte. Connecte-toi avec ton code.',
        });
        return;
      }

      record.code_secret_hash = await hashSecretCode(newCode);
      record.must_change_code_secret = false;
      record.temp_code = false;
      record.failed_attempts = 0;
      record.locked_until = null;
      record.updated_at = new Date(nowMs).toISOString();
      await saveStudentAuthRecord(record, SERVICE_ACCOUNT_AUTH, options);

      const token = signStudentSessionToken(record, {
        secret: options.sessionSecret,
        nowMs,
      });
      sendJson(res, 200, {
        ok: true,
        token,
        mustChangeCodeSecret: false,
        mustChangeCode: false,
        tempCode: false,
        student: toPublicStudentProfile(record),
        message: 'Ton code secret a été créé !',
      });
      return;
    }

    // Modes 2 & 3 : Session élève authentifiée (changement forcé après reset Prof OU depuis Mon Profil)
    const bearerToken = extractBearerToken(req.headers?.authorization);
    const verifiedSession = verifySignedStudentToken(bearerToken, 'student_session', {
      secret: options.sessionSecret,
      nowMs,
    });
    if (!verifiedSession.ok) {
      sendJson(res, 401, {
        ok: false,
        errorCode: 'UNAUTHORIZED',
        error: 'Connecte-toi d’abord avec ton compte élève.',
      });
      return;
    }

    const record = await getStudentAuthRecord(
      verifiedSession.payload.sub,
      SERVICE_ACCOUNT_AUTH,
      options
    );
    if (!record) {
      sendJson(res, 404, { ok: false, error: 'Compte élève introuvable.' });
      return;
    }

    const requiresForcedChange = Boolean(record.must_change_code_secret || record.temp_code);

    // Changement forcé après code temporaire : le nouveau code doit être différent du code temporaire
    if (requiresForcedChange && record.code_secret_hash) {
      const sameAsTemp = await verifySecretCode(newCode, record.code_secret_hash);
      if (sameAsTemp) {
        sendJson(res, 400, {
          ok: false,
          errorCode: 'TEMP_CODE_REUSE_FORBIDDEN',
          error: 'Choisis un nouveau code personnel différent du code temporaire.',
        });
        return;
      }
    }

    // Changement volontaire depuis Mon Profil -> ancien code OBLIGATOIRE
    if (!requiresForcedChange && record.code_secret_hash) {
      if (!oldCode) {
        sendJson(res, 400, {
          ok: false,
          errorCode: 'OLD_CODE_REQUIRED',
          error: 'Entre ton ancien code secret pour le modifier.',
        });
        return;
      }
      const oldMatches = await verifySecretCode(oldCode, record.code_secret_hash);
      if (!oldMatches) {
        sendJson(res, 401, {
          ok: false,
          errorCode: 'OLD_CODE_INVALID',
          error: 'L’ancien code secret est incorrect.',
        });
        return;
      }
    }

    record.code_secret_hash = await hashSecretCode(newCode);
    record.must_change_code_secret = false;
    record.temp_code = false;
    record.failed_attempts = 0;
    record.locked_until = null;
    record.updated_at = new Date(nowMs).toISOString();
    await saveStudentAuthRecord(record, SERVICE_ACCOUNT_AUTH, options);

    const token = signStudentSessionToken(record, {
      secret: options.sessionSecret,
      nowMs,
    });
    sendJson(res, 200, {
      ok: true,
      token,
      mustChangeCodeSecret: false,
      mustChangeCode: false,
      tempCode: false,
      student: toPublicStudentProfile(record),
      message: 'Ton code secret a bien été mis à jour !',
    });
  } catch (err) {
    sendFirestoreError(res, err, 'Impossible de mettre à jour ton code secret pour le moment.');
  }
}

// GET /api/eleve/mes-notes
export async function handleEleveMesNotes(
  req: ApiNodeRequest,
  res: ServerResponse,
  options: StudentGradesHandlerOptions = {}
): Promise<void> {
  try {
  applySecurityHeaders(req, res);
  if (String(req.method ?? 'GET').toUpperCase() !== 'GET') {
    res.setHeader('Allow', 'GET');
    sendJson(res, 405, { ok: false, error: 'Méthode HTTP non autorisée (GET requis).' });
    return;
  }

  const nowMs = (options.nowMs ?? Date.now)();
  const bearerToken = extractBearerToken(req.headers?.authorization);
  const verified = verifySignedStudentToken(bearerToken, 'student_session', {
    secret: options.sessionSecret,
    nowMs,
  });
  if (!verified.ok) {
    sendJson(res, 401, {
      ok: false,
      errorCode: 'UNAUTHORIZED',
      error: 'Authentification élève requise pour consulter tes notes.',
    });
    return;
  }

  const record = await getStudentAuthRecord(
      verified.payload.sub,
      SERVICE_ACCOUNT_AUTH,
      options
    );
    if (!record) {
      sendJson(res, 404, { ok: false, error: 'Compte élève introuvable.' });
      return;
    }

    if (record.must_change_code_secret || record.temp_code || !record.code_secret_hash) {
      sendJson(res, 403, {
        ok: false,
        errorCode: 'CODE_CHANGE_REQUIRED',
        error: 'Crée ton nouveau code secret avant de consulter tes notes.',
      });
      return;
    }

    // SÉCURITÉ STRICTE : l'ID élève provient UNIQUEMENT du jeton signé (tout ?eleveId= ou ?id= dans l'URL est ignoré)
    const semesters = await getStudentReadOnlyNotes(record.id, SERVICE_ACCOUNT_AUTH, options);
    sendJson(res, 200, {
      ok: true,
      eleveId: record.id,
      username: record.username,
      nom: record.nom,
      prenom: record.prenom,
      classe: record.classe,
      groupe: record.groupe,
      readOnly: true,
      semesters,
    });
  } catch (err) {
    sendFirestoreError(res, err, 'Impossible de récupérer tes notes pour le moment.');
  }
}

// GET & POST /api/prof/notes
export async function handleProfNotes(
  req: ApiNodeRequest,
  res: ServerResponse,
  options: StudentGradesHandlerOptions = {}
): Promise<void> {
  try {
  applySecurityHeaders(req, res);
  const method = String(req.method ?? 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    sendJson(res, 405, { ok: false, error: 'Méthode HTTP non autorisée (GET ou POST requis).' });
    return;
  }

  // SÉCURITÉ STRICTE : seuls un Professeur ou Administrateur vérifié via Firebase RS256 peuvent lire/saisir les notes
  const authResult = await verifyFirebaseIdToken(
    req.headers?.authorization,
    options.verifyTokenOptions
  );
  if (!authResult.ok) {
    sendJson(res, authResult.status, {
      ok: false,
      errorCode: 'AUTH_ERROR',
      error: authResult.error,
    });
    return;
  }

  const profBearerToken = extractBearerToken(req.headers?.authorization);
  if (!profBearerToken) {
    sendJson(res, 401, {
      ok: false,
      errorCode: 'AUTH_ERROR',
      error: 'Jeton Bearer professeur manquant.',
    });
    return;
  }

  // Transmission du jeton Firebase ID du Prof à Firestore : firestore.rules (isProf()) contrôle nativement chaque lecture/écriture.
  const profAuth: FirestoreAuthMode = { kind: 'bearer', token: profBearerToken };

  const nowMs = (options.nowMs ?? Date.now)();
    const nowIso = new Date(nowMs).toISOString();

    if (method === 'GET') {
      const records = await listProfInformatiqueRecords(profAuth, nowMs, options);
      sendJson(res, 200, {
        ok: true,
        records,
      });
      return;
    }

    const parsed = await readJsonBody(req);
    if (!parsed.ok) {
      sendJson(res, parsed.status, { ok: false, error: parsed.error });
      return;
    }

    // Synchronisation optionnelle de l'annuaire élèves dans Firestore (sans jamais écraser les codes secrets ou blocages)
    const syncList = sanitizeStudentListFromBody(parsed.body.students);
    const studentsMap =
      syncList.length > 0
        ? await upsertStudentDirectoryInFirestore(syncList, profAuth, nowIso, options)
        : undefined;

    const rawNotes = parsed.body.notes;
    const noteUpdates = Array.isArray(rawNotes) ? rawNotes : [];

    if (noteUpdates.length > 0) {
      const formattedUpdates: Array<{
        eleveId: string;
        semestre: 1 | 2;
        controle1?: unknown;
        controle2?: unknown;
      }> = [];

      for (const rawItem of noteUpdates) {
        if (!rawItem || typeof rawItem !== 'object') {
          sendJson(res, 400, { ok: false, error: 'Format de note invalide.' });
          return;
        }
        const item = rawItem as Record<string, unknown>;
        const sem = Number(item.semestre);
        if (sem !== 1 && sem !== 2) {
          sendJson(res, 400, { ok: false, error: 'Le semestre doit être 1 ou 2.' });
          return;
        }
        formattedUpdates.push({
          eleveId: String(item.eleveId ?? ''),
          semestre: sem as 1 | 2,
          controle1: item.controle1,
          controle2: item.controle2,
        });
      }

      const saveRes = await saveInformatiqueNotesInFirestore(
        formattedUpdates,
        authResult.user.email,
        profAuth,
        nowIso,
        options
      );
      if (!saveRes.ok) {
        sendJson(res, 400, { ok: false, errorCode: 'VALIDATION_ERROR', error: saveRes.error });
        return;
      }

      const records = await listProfInformatiqueRecords(profAuth, nowMs, options, studentsMap);
      sendJson(res, 200, {
        ok: true,
        message: 'Notes enregistrées',
        updatedCount: saveRes.updatedCount,
        records,
      });
      return;
    }

    const records = await listProfInformatiqueRecords(profAuth, nowMs, options, studentsMap);
    sendJson(res, 200, {
      ok: true,
      message: 'Liste synchronisée',
      updatedCount: 0,
      records,
    });
  } catch (err) {
    sendFirestoreError(res, err, 'Impossible d’accéder aux notes dans Firestore.');
  }
}

async function executeStudentCodeReset(
  req: ApiNodeRequest,
  res: ServerResponse,
  options: StudentGradesHandlerOptions,
  requireStrictAdmin: boolean
): Promise<void> {
  try {
    applySecurityHeaders(req, res);
    if (String(req.method ?? 'GET').toUpperCase() !== 'POST') {
      res.setHeader('Allow', 'POST');
      sendJson(res, 405, { ok: false, error: 'Méthode HTTP non autorisée (POST requis).' });
      return;
    }

    const authResult = await verifyFirebaseIdToken(
      req.headers?.authorization,
      options.verifyTokenOptions
    );
    if (!authResult.ok) {
      sendJson(res, authResult.status, {
        ok: false,
        errorCode: 'AUTH_ERROR',
        error: authResult.error,
      });
      return;
    }

    if (requireStrictAdmin && authResult.user.role !== 'admin') {
      sendJson(res, 403, {
        ok: false,
        errorCode: 'ADMIN_REQUIRED',
        error: 'Accès refusé : seul l’administrateur peut réinitialiser le code d’un élève.',
      });
      return;
    }

    const bearerToken = extractBearerToken(req.headers?.authorization);
    if (!bearerToken) {
      sendJson(res, 401, {
        ok: false,
        errorCode: 'AUTH_ERROR',
        error: 'Jeton Bearer administrateur manquant.',
      });
      return;
    }

    const firestoreAuth: FirestoreAuthMode = { kind: 'bearer', token: bearerToken };

    const parsed = await readJsonBody(req);
    if (!parsed.ok) {
      sendJson(res, parsed.status, { ok: false, error: parsed.error });
      return;
    }

    const eleveId = String(parsed.body.eleveId ?? '').trim();
    if (!eleveId || eleveId.length > 120 || !/^[A-Za-z0-9_-]+$/.test(eleveId)) {
      sendJson(res, 400, { ok: false, error: 'Identifiant élève invalide.' });
      return;
    }

    const nowMs = (options.nowMs ?? Date.now)();
    const nowIso = new Date(nowMs).toISOString();

    // Synchronisation uniquement dans student_auth (ne touche jamais la collection students ni codeEleve)
    if (parsed.body.student && typeof parsed.body.student === 'object') {
      const list = sanitizeStudentListFromBody([parsed.body.student]);
      if (list.length > 0) {
        await upsertStudentDirectoryInFirestore(list, firestoreAuth, nowIso, options);
      }
    }

    const record = await getStudentAuthRecord(eleveId, firestoreAuth, options);
    if (!record) {
      sendJson(res, 404, { ok: false, error: 'Élève introuvable.' });
      return;
    }

    const temporaryCode = await generateUniqueTemporarySecretCode(
      firestoreAuth,
      options,
      record.id
    );
    record.code_secret_hash = await hashSecretCode(temporaryCode);
    record.must_change_code_secret = true;
    record.temp_code = true;
    record.failed_attempts = 0;
    record.locked_until = null;
    record.last_reset_by = authResult.user.email;
    record.last_reset_at = nowIso;
    record.updated_at = nowIso;
    await saveStudentAuthRecord(record, firestoreAuth, options);

    await recordCodeResetLog(
      {
        eleveId: record.id,
        username: record.username,
        resetBy: authResult.user.email,
        resetByUid: authResult.user.uid,
        resetAt: nowIso,
      },
      firestoreAuth,
      options
    );

    // Journal serveur sans jamais écrire le code temporaire ni son hash
    console.info('[ROBOTIX CODE RESET]', {
      resetBy: authResult.user.email,
      username: record.username,
      eleveId: record.id,
      resetAt: nowIso,
    });

    sendJson(res, 200, {
      ok: true,
      eleveId: record.id,
      username: record.username,
      temporaryCode,
      mustChangeCode: true,
      mustChangeCodeSecret: true,
      tempCode: true,
      resetBy: authResult.user.email,
      resetAt: nowIso,
      message: `Nouveau code temporaire pour ${record.username} : ${temporaryCode} - Donne-le à l'élève, il devra le changer.`,
    });
  } catch (err) {
    sendFirestoreError(res, err, 'Impossible de réinitialiser le code secret dans Firestore.');
  }
}

// POST /api/admin/robotix/reset-code (Administrateur uniquement)
export async function handleAdminRobotixResetCode(
  req: ApiNodeRequest,
  res: ServerResponse,
  options: StudentGradesHandlerOptions = {}
): Promise<void> {
  await executeStudentCodeReset(req, res, options, true);
}

// POST /api/prof/eleve/reset-code (Conservé pour compatibilité)
export async function handleProfResetCode(
  req: ApiNodeRequest,
  res: ServerResponse,
  options: StudentGradesHandlerOptions = {}
): Promise<void> {
  await executeStudentCodeReset(req, res, options, false);
}
