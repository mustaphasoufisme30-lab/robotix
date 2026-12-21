import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createApiApp } from '../../server';
import {
  computeSemesterAverage,
  normalizeStudentUsername,
  parseGradeInput,
  readSecureStore,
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

describe('Student Secret-Code Auth & Informatique Grades Security', () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
  });
  const publicPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const certsOverride = { 'prof-test-key': publicPem };

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'robotix-grades-test-'));
  const storePath = path.join(tempDir, 'secure-store.json');
  const sessionSecret = 'test-session-secret-key-at-least-32-chars-long';

  let currentNowMs = Date.now();
  let server: http.Server;
  let baseUrl = '';
  let profJwt = '';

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

    const app = createApiApp({
      verifyTokenOptions: { certsOverride, nowSec },
      studentGradesOptions: {
        storePath,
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
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('Unit helpers normalize usernames, parse grades 0..20 (empty=null), and compute averages', () => {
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
  });

  it('Enforces full flow: Prof sync, forced first-time code setup (bcrypt), login, lockout, RBAC, IDOR prevention, history, and reset', async () => {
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

    // 4. First-time student login returns needsInitialSetup + setupToken (no access yet!)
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

    // Verify secret code is stored strictly as bcrypt hash, NEVER plaintext!
    const storedAfterSetup = readSecureStore(storePath);
    const ayaHash = storedAfterSetup.students.eleve_aya.code_secret_hash ?? '';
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
    // MUST return Aya's own notes (15, 12.5, 13.75), NEVER Youssef's (18, 19)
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

    // 11. Prof resets student secret code -> temp code works, forces new code before reading notes
    const studentResetAttempt = await fetch(`${baseUrl}/api/prof/eleve/reset-code`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${unlockedBody.token}`,
      },
      body: JSON.stringify({ eleveId: 'eleve_aya' }),
    });
    assert.ok(studentResetAttempt.status === 401 || studentResetAttempt.status === 403);

    const profReset = await fetch(`${baseUrl}/api/prof/eleve/reset-code`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${profJwt}`,
      },
      body: JSON.stringify({ eleveId: 'eleve_aya' }),
    });
    assert.equal(profReset.status, 200);
    const resetBody = (await profReset.json()) as { temporaryCode: string };
    assert.match(resetBody.temporaryCode, /^\d{6}$/);

    const tempLogin = await fetch(`${baseUrl}/api/auth/eleve/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'benali.aya', codeSecret: resetBody.temporaryCode }),
    });
    assert.equal(tempLogin.status, 200);
    const tempLoginBody = (await tempLogin.json()) as {
      token: string;
      mustChangeCodeSecret: boolean;
    };
    assert.equal(tempLoginBody.mustChangeCodeSecret, true);

    // Blocked from reading notes until personal code is updated
    const blockedNotes = await fetch(`${baseUrl}/api/eleve/mes-notes`, {
      headers: { Authorization: `Bearer ${tempLoginBody.token}` },
    });
    assert.equal(blockedNotes.status, 403);

    // Updating code clears mustChangeCodeSecret and unlocks notes
    const finishReset = await fetch(`${baseUrl}/api/auth/eleve/set-code-secret`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tempLoginBody.token}`,
      },
      body: JSON.stringify({ newCode: '4321', confirmCode: '4321' }),
    });
    assert.equal(finishReset.status, 200);
    const finishBody = (await finishReset.json()) as { token: string };

    const unlockedNotes = await fetch(`${baseUrl}/api/eleve/mes-notes`, {
      headers: { Authorization: `Bearer ${finishBody.token}` },
    });
    assert.equal(unlockedNotes.status, 200);
  });
});
