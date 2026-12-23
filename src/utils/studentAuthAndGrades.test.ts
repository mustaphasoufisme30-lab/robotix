import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { after, before, describe, it } from 'node:test';
import { createApiApp } from '../../server';
import {
  clearCachedServiceAccountToken,
  fromFirestoreFields,
  toFirestoreFields,
  type FirestoreAuthMode,
  type FirestoreDocumentEntry,
  type FirestoreDocumentRepository,
} from './firestoreServerClient';
import {
  CODE_RESET_LOGS_COLLECTION,
  NOTES_INFORMATIQUE_COLLECTION,
  STUDENTS_DIRECTORY_COLLECTION,
  STUDENT_AUTH_COLLECTION,
  computeSemesterAverage,
  normalizeStudentUsername,
  parseGradeInput,
} from './studentAuthAndGradesStore';

function signTestJwt(
  payload: Record<string, unknown>,
  privateKey: crypto.KeyObject,
  kid = 'prof-test-key'
): string {
  const b64url = (obj: unknown) =>
    Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
  const header = b64url({ alg: 'RS256', typ: 'JWT', kid });
  const body = b64url(payload);
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${body}`);
  signer.end();
  const sig = signer.sign(privateKey).toString('base64url');
  return `${header}.${body}.${sig}`;
}

function createInMemoryFirestoreRepository(): {
  adapter: FirestoreDocumentRepository;
  collections: Map<string, Map<string, Record<string, unknown>>>;
  authCalls: Array<{ op: string; collection: string; docId?: string; auth: FirestoreAuthMode }>;
} {
  const collections = new Map<string, Map<string, Record<string, unknown>>>();
  const authCalls: Array<{ op: string; collection: string; docId?: string; auth: FirestoreAuthMode }> = [];

  const ensureCol = (col: string) => {
    let map = collections.get(col);
    if (!map) {
      map = new Map<string, Record<string, unknown>>();
      collections.set(col, map);
    }
    return map;
  };

  // Clone through Firestore field codec to verify strict Firestore serialization fidelity
  const roundTrip = (doc: Record<string, unknown>) =>
    fromFirestoreFields(toFirestoreFields(doc));

  const adapter: FirestoreDocumentRepository = {
    async getDoc(collection, docId, auth) {
      authCalls.push({ op: 'getDoc', collection, docId, auth });
      const data = collections.get(collection)?.get(docId);
      return data ? roundTrip(data) : null;
    },
    async listDocs(collection, auth) {
      authCalls.push({ op: 'listDocs', collection, auth });
      const entries: FirestoreDocumentEntry[] = [];
      for (const [id, data] of collections.get(collection)?.entries() ?? []) {
        entries.push({ id, data: roundTrip(data) });
      }
      return entries;
    },
    async setDoc(collection, docId, data, auth) {
      authCalls.push({ op: 'setDoc', collection, docId, auth });
      ensureCol(collection).set(docId, roundTrip(data));
    },
    async deleteDoc(collection, docId, auth) {
      authCalls.push({ op: 'deleteDoc', collection, docId, auth });
      collections.get(collection)?.delete(docId);
    },
  };

  return { adapter, collections, authCalls };
}

describe('Student Secret-Code Auth & Informatique Grades (Firestore-backed)', () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
  });
  const publicPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const certsOverride = { 'prof-test-key': publicPem };

  const sessionSecret = 'test-session-secret-key-at-least-32-chars-long';
  const memoryDb = createInMemoryFirestoreRepository();

  let currentNowMs = Date.now();
  let server: http.Server;
  let unconfiguredServer: http.Server;
  let baseUrl = '';
  let unconfiguredBaseUrl = '';
  let profJwt = '';
  let nonAdminProfJwt = '';

  const roster = [
    {
      id: 'eleve_aya',
      nom: 'BENALI',
      prenom: 'AYA',
      classe: 'CM2',
      groupe: 'Groupe A',
      avatar: 'fille',
    },
    {
      id: 'eleve_youssef',
      nom: 'EL AMRANI',
      prenom: 'YOUSSEF',
      classe: 'CM2',
      groupe: 'Groupe B',
      avatar: 'garcon',
    },
  ];

  before(async () => {
    process.env.ROBOTIX_SKIP_AUTO_LISTEN = 'true';
    process.env.RATE_LIMIT_STUDENT_AUTH_MAX = '100';
    clearCachedServiceAccountToken();

    const nowSec = Math.floor(currentNowMs / 1000);
    profJwt = signTestJwt(
      {
        aud: 'robotix-68abe',
        iss: 'https://securetoken.google.com/robotix-68abe',
        sub: 'uid_prof',
        email: 'mustaphasoufisme@gmail.com',
        email_verified: true,
        iat: nowSec - 10,
        exp: nowSec + 3600,
      },
      privateKey
    );

    nonAdminProfJwt = signTestJwt(
      {
        aud: 'robotix-68abe',
        iss: 'https://securetoken.google.com/robotix-68abe',
        sub: 'uid_prof_secondary',
        email: 'teacher.other@robotix.ma',
        email_verified: true,
        role: 'prof',
        iat: nowSec - 10,
        exp: nowSec + 3600,
      },
      privateKey
    );

    const app = createApiApp({
      verifyTokenOptions: { certsOverride, nowSec },
      studentGradesOptions: {
        firestoreAdapter: memoryDb.adapter,
        sessionSecret,
        nowMs: () => currentNowMs,
        disableRemoteLookup: true,
      },
    });

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });

    // Separate app instance using the REAL default Firestore REST adapter (no mock injected)
    const unconfiguredApp = createApiApp({
      verifyTokenOptions: { certsOverride, nowSec },
      studentGradesOptions: {
        sessionSecret,
        nowMs: () => currentNowMs,
      },
    });

    await new Promise<void>((resolve) => {
      unconfiguredServer = unconfiguredApp.listen(0, '127.0.0.1', () => {
        const addr = unconfiguredServer.address();
        if (addr && typeof addr === 'object') {
          unconfiguredBaseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await new Promise<void>((resolve) => unconfiguredServer.close(() => resolve()));
  });

  it('Unit helpers normalize usernames, parse grades 0..20 (empty=null), compute averages, and round-trip Firestore fields', () => {
    assert.equal(normalizeStudentUsername('BENALI', 'AYA'), 'benali.aya');
    assert.equal(normalizeStudentUsername('El Fassi', 'Adám'), 'el.fassi.adam');

    assert.deepEqual(parseGradeInput(''), { ok: true, value: null });
    assert.deepEqual(parseGradeInput(null), { ok: true, value: null });
    assert.deepEqual(parseGradeInput('14,50'), { ok: true, value: 14.5 });
    assert.equal(parseGradeInput(21).ok, false);
    assert.equal(parseGradeInput(-1).ok, false);
    assert.equal(parseGradeInput('abc').ok, false);

    assert.equal(computeSemesterAverage(15, 12.5), 13.75);
    assert.equal(computeSemesterAverage(15, null), null);
    assert.equal(computeSemesterAverage(null, null), null);

    const payload = {
      eleveId: 'eleve_aya',
      semestre: 1,
      controle1: 15,
      controle2: 12.5,
      moyenne: 13.75,
      updatedAt: '2026-12-21T10:00:00.000Z',
      updatedBy: 'mustaphasoufisme@gmail.com',
      historique: [
        {
          id: 'h1',
          field: 'controle1',
          oldValue: null,
          newValue: 15,
          modifiedBy: 'mustaphasoufisme@gmail.com',
          modifiedAt: '2026-12-21T10:00:00.000Z',
        },
      ],
    };
    const encoded = toFirestoreFields(payload);
    assert.deepEqual(encoded.semestre, { integerValue: '1' });
    assert.deepEqual(encoded.controle2, { doubleValue: 12.5 });
    assert.deepEqual(fromFirestoreFields(encoded), payload);
  });

  it('Fails cleanly with HTTP 503 CONFIGURATION_REQUIRED on student login if FIREBASE_SERVICE_ACCOUNT_JSON is missing (no local JSON fallback)', async () => {
    const prevJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    const prevPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
    delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
    clearCachedServiceAccountToken();
    try {
      const res = await fetch(`${unconfiguredBaseUrl}/api/auth/eleve/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'benali.aya' }),
      });
      assert.equal(res.status, 503);
      const body = (await res.json()) as { ok: boolean; errorCode: string };
      assert.equal(body.ok, false);
      assert.equal(body.errorCode, 'CONFIGURATION_REQUIRED');
    } finally {
      if (prevJson !== undefined) process.env.FIREBASE_SERVICE_ACCOUNT_JSON = prevJson;
      if (prevPath !== undefined) process.env.GOOGLE_APPLICATION_CREDENTIALS = prevPath;
    }
  });

  it('Enforces full Firestore flow: Prof Bearer pass-through, forced first-time code setup (bcrypt), login, lockout, RBAC, IDOR prevention, history, and reset', async () => {
    // 1. Unauthenticated /api/prof/notes is blocked (401)
    const unauthProf = await fetch(`${baseUrl}/api/prof/notes`);
    assert.equal(unauthProf.status, 401);

    // 2. Prof syncs student roster and enters S1 grades for Aya (and leaves S2 empty = null)
    const saveInitial = await fetch(`${baseUrl}/api/prof/notes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${profJwt}`,
      },
      body: JSON.stringify({
        students: roster,
        notes: [
          { eleveId: 'eleve_aya', semestre: 1, controle1: 15, controle2: '12.50' },
          { eleveId: 'eleve_aya', semestre: 2, controle1: '', controle2: '' },
          { eleveId: 'eleve_youssef', semestre: 1, controle1: 18, controle2: 19 },
        ],
      }),
    });
    assert.equal(saveInitial.status, 200);
    const saveInitialBody = (await saveInitial.json()) as {
      ok: boolean;
      message: string;
      records: Array<{ student: { eleveId: string; username: string } }>;
    };
    assert.equal(saveInitialBody.ok, true);
    assert.equal(saveInitialBody.message, 'Notes enregistrées');
    assert.equal(JSON.stringify(saveInitialBody).includes('code_secret_hash'), false);

    // Confirm Prof writes forwarded Prof's Firebase ID Bearer token directly to Firestore collections
    const profWriteCalls = memoryDb.authCalls.filter(
      (c) => c.op === 'setDoc' && c.auth.kind === 'bearer' && c.auth.token === profJwt
    );
    assert.ok(profWriteCalls.some((c) => c.collection === STUDENT_AUTH_COLLECTION));
    assert.ok(profWriteCalls.some((c) => c.collection === NOTES_INFORMATIQUE_COLLECTION));

    // Confirm S2 empty note was NOT saved as 0 (remains absent/null)
    const storedS1 = memoryDb.collections.get(NOTES_INFORMATIQUE_COLLECTION)?.get('eleve_aya_S1');
    assert.equal(storedS1?.controle1, 15);
    assert.equal(storedS1?.controle2, 12.5);
    assert.equal(storedS1?.moyenne, 13.75);
    assert.equal(memoryDb.collections.get(NOTES_INFORMATIQUE_COLLECTION)?.get('eleve_aya_S2'), undefined);

    // 3. Invalid grade (>20) is rejected by server
    const badGrade = await fetch(`${baseUrl}/api/prof/notes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${profJwt}`,
      },
      body: JSON.stringify({
        notes: [{ eleveId: 'eleve_aya', semestre: 1, controle1: 25 }],
      }),
    });
    assert.equal(badGrade.status, 400);

    // 4. First-time student login uses service_account auth mode and returns needsInitialSetup + setupToken
    const firstLogin = await fetch(`${baseUrl}/api/auth/eleve/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'benali.aya' }),
    });
    assert.equal(firstLogin.status, 200);
    const firstLoginBody = (await firstLogin.json()) as {
      ok: boolean;
      needsInitialSetup: boolean;
      setupToken: string;
      token?: string;
    };
    assert.equal(firstLoginBody.needsInitialSetup, true);
    assert.equal(firstLoginBody.token, undefined);
    assert.ok(firstLoginBody.setupToken);
    assert.ok(
      memoryDb.authCalls.some(
        (c) => c.collection === STUDENT_AUTH_COLLECTION && c.auth.kind === 'service_account'
      )
    );

    // Reject non-numeric or too-short secret code
    const weakCode = await fetch(`${baseUrl}/api/auth/eleve/set-code-secret`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        setupToken: firstLoginBody.setupToken,
        newCode: '12a',
        confirmCode: '12a',
      }),
    });
    assert.equal(weakCode.status, 400);

    // Set valid 4-digit secret code
    const setupRes = await fetch(`${baseUrl}/api/auth/eleve/set-code-secret`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        setupToken: firstLoginBody.setupToken,
        newCode: '2468',
        confirmCode: '2468',
      }),
    });
    assert.equal(setupRes.status, 200);
    const setupBody = (await setupRes.json()) as { ok: boolean; token: string };
    assert.equal(setupBody.ok, true);
    const ayaToken = setupBody.token;

    // Verify secret code is stored strictly as bcrypt hash in Firestore student_auth, NEVER plaintext!
    const storedAya = memoryDb.collections.get(STUDENT_AUTH_COLLECTION)?.get('eleve_aya');
    const ayaHash = String(storedAya?.code_secret_hash ?? '');
    assert.ok(ayaHash.startsWith('$2'));
    assert.equal(ayaHash.includes('2468'), false);

    // Setup token cannot be replayed to hijack/overwrite the account
    const replaySetup = await fetch(`${baseUrl}/api/auth/eleve/set-code-secret`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        setupToken: firstLoginBody.setupToken,
        newCode: '9999',
        confirmCode: '9999',
      }),
    });
    assert.equal(replaySetup.status, 403);

    // 5. Cannot log in with username only anymore!
    const noCodeLogin = await fetch(`${baseUrl}/api/auth/eleve/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'benali.aya' }),
    });
    assert.equal(noCodeLogin.status, 401);

    // 6. SECURITY: Student CANNOT modify their own grades (student token rejected on /api/prof/notes)
    const studentTamperGrade = await fetch(`${baseUrl}/api/prof/notes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ayaToken}`,
      },
      body: JSON.stringify({
        notes: [{ eleveId: 'eleve_aya', semestre: 1, controle1: 20, controle2: 20 }],
      }),
    });
    assert.ok(studentTamperGrade.status === 401 || studentTamperGrade.status === 403);

    // 7. SECURITY: Student CANNOT read another student's grades by tampering URL query ID!
    const idorAttempt = await fetch(
      `${baseUrl}/api/eleve/mes-notes?eleveId=eleve_youssef&id=eleve_youssef&studentId=eleve_youssef`,
      {
        headers: { Authorization: `Bearer ${ayaToken}` },
      }
    );
    assert.equal(idorAttempt.status, 200);
    const idorBody = (await idorAttempt.json()) as {
      eleveId: string;
      semesters: Array<{
        semestre: number;
        controle1: number | null;
        controle2: number | null;
        moyenne: number | null;
      }>;
    };
    assert.equal(idorBody.eleveId, 'eleve_aya');
    assert.equal(idorBody.semesters[0].controle1, 15);
    assert.equal(idorBody.semesters[0].controle2, 12.5);
    assert.equal(idorBody.semesters[0].moyenne, 13.75);
    assert.equal(idorBody.semesters[1].controle1, null);
    assert.equal(idorBody.semesters[1].controle2, null);
    assert.equal(idorBody.semesters[1].moyenne, null);

    // 8. SECURITY: 3 wrong secret code attempts -> HTTP 423 lockout for 15 minutes
    for (let i = 0; i < 2; i += 1) {
      const wrong = await fetch(`${baseUrl}/api/auth/eleve/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'benali.aya', codeSecret: '0000' }),
      });
      assert.equal(wrong.status, 401);
    }
    const thirdWrong = await fetch(`${baseUrl}/api/auth/eleve/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'benali.aya', codeSecret: '0000' }),
    });
    assert.equal(thirdWrong.status, 423);

    // Even the CORRECT code is blocked while locked!
    const blockedCorrect = await fetch(`${baseUrl}/api/auth/eleve/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'benali.aya', codeSecret: '2468' }),
    });
    assert.equal(blockedCorrect.status, 423);

    // Advance clock 16 minutes -> unlocked automatically!
    currentNowMs += 16 * 60 * 1000;
    const afterUnlock = await fetch(`${baseUrl}/api/auth/eleve/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'benali.aya', codeSecret: '2468' }),
    });
    assert.equal(afterUnlock.status, 200);
    const unlockedBody = (await afterUnlock.json()) as { token: string };

    // 9. Student changes own secret code: wrong oldCode rejected, right oldCode succeeds
    const badOldChange = await fetch(`${baseUrl}/api/auth/eleve/set-code-secret`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${unlockedBody.token}`,
      },
      body: JSON.stringify({ oldCode: '1111', newCode: '5678', confirmCode: '5678' }),
    });
    assert.equal(badOldChange.status, 401);

    const goodChange = await fetch(`${baseUrl}/api/auth/eleve/set-code-secret`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${unlockedBody.token}`,
      },
      body: JSON.stringify({ oldCode: '2468', newCode: '5678', confirmCode: '5678' }),
    });
    assert.equal(goodChange.status, 200);

    // 10. Prof modifies an existing grade -> modification history recorded (who, when, old->new)
    const editRes = await fetch(`${baseUrl}/api/prof/notes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${profJwt}`,
      },
      body: JSON.stringify({
        notes: [{ eleveId: 'eleve_aya', semestre: 1, controle1: 16.5, controle2: 12.5 }],
      }),
    });
    assert.equal(editRes.status, 200);
    const editBody = (await editRes.json()) as {
      records: Array<{
        student: { eleveId: string };
        semesters: Array<{
          semestre: number;
          moyenne: number;
          historique: Array<{ field: string; oldValue: number | null; newValue: number | null; modifiedBy: string }>;
        }>;
      }>;
    };
    const ayaRec = editBody.records.find((r) => r.student.eleveId === 'eleve_aya')!;
    const s1 = ayaRec.semesters[0];
    assert.equal(s1.moyenne, 14.5);
    assert.equal(s1.historique[0].field, 'controle1');
    assert.equal(s1.historique[0].oldValue, 15);
    assert.equal(s1.historique[0].newValue, 16.5);
    assert.equal(s1.historique[0].modifiedBy, 'mustaphasoufisme@gmail.com');

    // 11. Admin-only POST /api/admin/robotix/reset-code -> blocks student & non-admin prof, logs reset, enforces one-time 4-digit tempCode
    const studentResetAttempt = await fetch(`${baseUrl}/api/admin/robotix/reset-code`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${unlockedBody.token}`,
      },
      body: JSON.stringify({ eleveId: 'eleve_aya' }),
    });
    assert.ok(studentResetAttempt.status === 401 || studentResetAttempt.status === 403);

    const nonAdminResetAttempt = await fetch(`${baseUrl}/api/admin/robotix/reset-code`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${nonAdminProfJwt}`,
      },
      body: JSON.stringify({ eleveId: 'eleve_aya' }),
    });
    assert.equal(nonAdminResetAttempt.status, 403);

    const adminReset = await fetch(`${baseUrl}/api/admin/robotix/reset-code`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${profJwt}`,
      },
      body: JSON.stringify({ eleveId: 'eleve_aya' }),
    });
    assert.equal(adminReset.status, 200);
    const resetBody = (await adminReset.json()) as {
      ok: boolean;
      username: string;
      temporaryCode: string;
      mustChangeCode: boolean;
      tempCode: boolean;
      message: string;
    };
    assert.equal(resetBody.ok, true);
    assert.match(resetBody.temporaryCode, /^\d{4}$/);
    assert.equal(resetBody.mustChangeCode, true);
    assert.equal(resetBody.tempCode, true);
    assert.equal(
      resetBody.message,
      `Nouveau code temporaire pour ${resetBody.username} : ${resetBody.temporaryCode} - Donne-le à l'élève, il devra le changer.`
    );
    assert.equal(JSON.stringify(resetBody).includes('code_secret_hash'), false);

    // Ensure students collection (and CodeEleve) was NEVER modified
    assert.equal(
      memoryDb.authCalls.some((c) => c.collection === STUDENTS_DIRECTORY_COLLECTION && c.op === 'setDoc'),
      false
    );

    // Ensure student_auth stores bcrypt hash (never plaintext), temp_code=true, must_change_code_secret=true
    const afterResetDoc = memoryDb.collections.get(STUDENT_AUTH_COLLECTION)?.get('eleve_aya');
    assert.equal(afterResetDoc?.temp_code, true);
    assert.equal(afterResetDoc?.must_change_code_secret, true);
    assert.equal(String(afterResetDoc?.code_secret_hash ?? '').includes(resetBody.temporaryCode), false);
    assert.equal(afterResetDoc?.last_reset_by, 'mustaphasoufisme@gmail.com');

    // Ensure audit log captured who, username, when — and NEVER the temp code or hash
    const logs = Array.from(memoryDb.collections.get(CODE_RESET_LOGS_COLLECTION)?.values() ?? []);
    assert.equal(logs.length, 1);
    assert.equal(logs[0].username, 'benali.aya');
    assert.equal(logs[0].eleveId, 'eleve_aya');
    assert.equal(logs[0].resetBy, 'mustaphasoufisme@gmail.com');
    assert.ok(typeof logs[0].resetAt === 'string' && logs[0].resetAt.length > 0);
    assert.equal(JSON.stringify(logs[0]).includes(resetBody.temporaryCode), false);
    assert.equal(JSON.stringify(logs[0]).includes('code_secret_hash'), false);

    const tempLogin = await fetch(`${baseUrl}/api/auth/eleve/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'benali.aya', codeSecret: resetBody.temporaryCode }),
    });
    assert.equal(tempLogin.status, 200);
    const tempLoginBody = (await tempLogin.json()) as {
      token: string;
      mustChangeCodeSecret: boolean;
      mustChangeCode: boolean;
      tempCode: boolean;
    };
    assert.equal(tempLoginBody.mustChangeCodeSecret, true);
    assert.equal(tempLoginBody.mustChangeCode, true);
    assert.equal(tempLoginBody.tempCode, true);

    // Blocked from reading notes until personal code is updated
    const blockedNotes = await fetch(`${baseUrl}/api/eleve/mes-notes`, {
      headers: { Authorization: `Bearer ${tempLoginBody.token}` },
    });
    assert.equal(blockedNotes.status, 403);

    // Reusing the temporary code as the new personal code is strictly rejected
    const reuseTempRes = await fetch(`${baseUrl}/api/auth/eleve/set-code-secret`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tempLoginBody.token}`,
      },
      body: JSON.stringify({
        newCode: resetBody.temporaryCode,
        confirmCode: resetBody.temporaryCode,
      }),
    });
    assert.equal(reuseTempRes.status, 400);

    // Updating to a new personal code clears mustChangeCode + tempCode and unlocks notes
    const nextPersonalCode = resetBody.temporaryCode === '4321' ? '8765' : '4321';
    const finishReset = await fetch(`${baseUrl}/api/auth/eleve/set-code-secret`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tempLoginBody.token}`,
      },
      body: JSON.stringify({ newCode: nextPersonalCode, confirmCode: nextPersonalCode }),
    });
    assert.equal(finishReset.status, 200);
    const finishBody = (await finishReset.json()) as {
      token: string;
      mustChangeCode: boolean;
      tempCode: boolean;
    };
    assert.equal(finishBody.mustChangeCode, false);
    assert.equal(finishBody.tempCode, false);

    // Old temporary code must NEVER work again after being changed
    const replayTempLogin = await fetch(`${baseUrl}/api/auth/eleve/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'benali.aya', codeSecret: resetBody.temporaryCode }),
    });
    assert.equal(replayTempLogin.status, 401);

    const unlockedNotes = await fetch(`${baseUrl}/api/eleve/mes-notes`, {
      headers: { Authorization: `Bearer ${finishBody.token}` },
    });
    assert.equal(unlockedNotes.status, 200);
  });

  it('All 6 student/prof/admin Vercel serverless files are self-contained ESM handlers (no relative imports) and return valid JSON', async () => {
    const apiFiles = [
      'api/auth/eleve/login.ts',
      'api/auth/eleve/set-code-secret.ts',
      'api/eleve/mes-notes.ts',
      'api/prof/notes.ts',
      'api/prof/eleve/reset-code.ts',
      'api/admin/robotix/reset-code.ts',
    ];

    for (const rel of apiFiles) {
      const fullPath = path.resolve(process.cwd(), rel);
      assert.equal(fs.existsSync(fullPath), true, `Missing ${rel}`);
      const src = fs.readFileSync(fullPath, 'utf8');
      assert.equal(src.includes("from '."), false, `${rel} must not use single-quoted relative imports`);
      assert.equal(src.includes('from ".'), false, `${rel} must not use double-quoted relative imports`);
      assert.equal(src.includes("from 'express'"), false, `${rel} must not import express`);
      assert.equal(src.includes('from "express"'), false, `${rel} must not import express`);
      assert.equal(src.includes('@google/genai'), false, `${rel} must not reference @google/genai`);
      assert.equal(src.includes("import('vite')"), false, `${rel} must not reference vite`);
    }

    const prevJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    const prevPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
    delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    delete process.env.GOOGLE_APPLICATION_CREDENTIALS;

    try {
      const loginUrl = pathToFileURL(path.resolve(process.cwd(), 'api/auth/eleve/login.ts')).href;
      const loginMod = (await import(loginUrl)) as {
        default: (req: unknown, res: unknown) => Promise<void>;
      };
      assert.equal(typeof loginMod.default, 'function');

      const mockReq = Object.assign(new EventEmitter(), {
        method: 'POST',
        url: '/api/auth/eleve/login',
        headers: { 'content-type': 'application/json' },
        body: { username: 'fadil.adam', codeSecret: '' },
        socket: { remoteAddress: '127.0.0.1' },
      });

      let statusCode = 0;
      let rawBody = '';
      const responseHeaders: Record<string, string> = {};
      const mockRes = {
        writableEnded: false,
        headersSent: false,
        get statusCode() {
          return statusCode;
        },
        set statusCode(val: number) {
          statusCode = val;
        },
        setHeader(key: string, val: string) {
          responseHeaders[key.toLowerCase()] = val;
        },
        removeHeader() {},
        end(chunk?: string) {
          rawBody += String(chunk ?? '');
          this.writableEnded = true;
        },
      };

      await loginMod.default(mockReq, mockRes);
      assert.equal(statusCode, 503);
      assert.ok(responseHeaders['content-type']?.includes('application/json'));
      const parsed = JSON.parse(rawBody) as { ok: boolean; errorCode: string };
      assert.equal(parsed.ok, false);
      assert.equal(parsed.errorCode, 'CONFIGURATION_REQUIRED');
    } finally {
      if (prevJson !== undefined) process.env.FIREBASE_SERVICE_ACCOUNT_JSON = prevJson;
      if (prevPath !== undefined) process.env.GOOGLE_APPLICATION_CREDENTIALS = prevPath;
    }
  });
});
