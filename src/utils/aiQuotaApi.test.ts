import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import type { FirestoreAdapter } from '../../api/assistant/chat';
import { createApiApp } from '../../server';
import { createIsolatedRateLimiters, handleVercelApiRoute, type VercelNodeRequest } from './vercelApiHandler';

function base64Url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function generateTestKeyPair() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  return { publicKey, privateKey };
}

function signTestJwt(payload: Record<string, unknown>, privateKey: string): string {
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: 'test-kid' }));
  const body = base64Url(JSON.stringify(payload));
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${body}`);
  signer.end();
  const sig = base64Url(signer.sign(privateKey));
  return `${header}.${body}.${sig}`;
}

function createInMemoryFirestoreAdapter(initialDocs: Record<string, Record<string, unknown>> = {}): {
  adapter: FirestoreAdapter;
  store: Map<string, { data: Record<string, unknown>; updateTime: string }>;
} {
  const store = new Map<string, { data: Record<string, unknown>; updateTime: string }>();
  let versionCounter = 1;
  for (const [k, v] of Object.entries(initialDocs)) {
    store.set(k, { data: { ...v }, updateTime: `v${versionCounter++}` });
  }

  const adapter: FirestoreAdapter = {
    async getDoc(collectionPath, docId) {
      const entry = store.get(`${collectionPath}/${docId}`);
      if (!entry) return { exists: false, data: {} };
      return {
        exists: true,
        data: { ...entry.data },
        updateTime: entry.updateTime,
      };
    },
    async commitWrite({ collectionPath, docId, data, precondition }) {
      const key = `${collectionPath}/${docId}`;
      const existing = store.get(key);
      if (precondition?.exists === false && existing) {
        return { ok: false, conflict: true, status: 409, message: 'ALREADY_EXISTS' };
      }
      if (precondition?.exists === true && !existing) {
        return { ok: false, conflict: true, status: 400, message: 'FAILED_PRECONDITION' };
      }
      if (precondition?.updateTime && existing?.updateTime !== precondition.updateTime) {
        return { ok: false, conflict: true, status: 400, message: 'FAILED_PRECONDITION' };
      }
      const nextTime = `v${versionCounter++}`;
      store.set(key, { data: { ...data }, updateTime: nextTime });
      return { ok: true, updateTime: nextTime };
    },
  };

  return { adapter, store };
}

describe('ROBOTIX /api/assistant/chat Daily Quota Enforcement & Security', () => {
  const { publicKey, privateKey } = generateTestKeyPair();
  const certsOverride = { 'test-kid': publicKey };

  it('Enforces all 7 quota guarantees end-to-end over HTTP (5/day, isolation, midnight Casablanca reset, error non-consumption, anti-tamper)', async () => {
    const { adapter, store } = createInMemoryFirestoreAdapter({
      'students/studentA': { nom: 'JADRANE', prenom: 'MOHAMMED', classe: 'CM2' },
      'students/studentB': { nom: 'BENALI', prenom: 'AYA', classe: 'CM2' },
    });

    let currentMockTime = new Date('2026-06-15T22:55:00Z'); // 23:55:00 Africa/Casablanca (UTC+1)

    const app = createApiApp({
      assistantOptions: {
        verifyTokenOptions: { certsOverride },
        firestoreAdapterOverride: adapter,
        nowDate: () => currentMockTime,
      },
    });
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address() as { port: number };
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    const nowSec = Math.floor(Date.now() / 1000);
    const makeAnonJwt = (uid: string) =>
      signTestJwt(
        {
          aud: 'robotix-68abe',
          iss: 'https://securetoken.google.com/robotix-68abe',
          sub: uid,
          firebase: { sign_in_provider: 'anonymous' },
          iat: nowSec - 10,
          exp: nowSec + 600,
        },
        privateKey
      );

    const jwtStudentA = makeAnonJwt('uid_student_a');
    const jwtStudentB = makeAnonJwt('uid_student_b');

    const prevKey = process.env.GEMINI_API_KEY;
    const prevRateLimit = process.env.RATE_LIMIT_ASSISTANT_MAX;
    const prevFetch = globalThis.fetch;
    process.env.GEMINI_API_KEY = 'AIzaSyTestQuotaServerKey123456789';
    process.env.RATE_LIMIT_ASSISTANT_MAX = '100';

    let geminiCallsCount = 0;
    let forceGeminiFailure = false;

    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const urlStr = String(input);
      if (urlStr.startsWith(baseUrl)) {
        return prevFetch(input, init);
      }
      assert.ok(urlStr.includes('generativelanguage.googleapis.com'));
      geminiCallsCount++;
      if (forceGeminiFailure) {
        return new Response('{"error":"upstream overloaded"}', { status: 500 });
      }
      return new Response(
        JSON.stringify({
          candidates: [
            { content: { parts: [{ text: 'Voici une explication claire !' }] } },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    try {
      // Test 0: Unauthenticated direct request MUST be rejected with 401
      const unauthRes = await prevFetch(`${baseUrl}/api/assistant/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: 'studentA',
          messages: [{ role: 'user', content: 'Bonjour' }],
        }),
      });
      assert.equal(unauthRes.status, 401);
      assert.equal(geminiCallsCount, 0);

      // Test 1: New student starts with 5 available questions (5/5)
      const initialGet = await prevFetch(
        `${baseUrl}/api/assistant/chat?studentId=studentA`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${jwtStudentA}` },
        }
      );
      assert.equal(initialGet.status, 200);
      const initialJson = (await initialGet.json()) as {
        ok: boolean;
        quota: { used: number; remaining: number; limit: number };
      };
      assert.equal(initialJson.quota.used, 0);
      assert.equal(initialJson.quota.remaining, 5);
      assert.equal(initialJson.quota.limit, 5);

      // Invalid request (empty messages) does NOT consume a credit
      const badBodyRes = await prevFetch(`${baseUrl}/api/assistant/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${jwtStudentA}`,
        },
        body: JSON.stringify({
          studentId: 'studentA',
          messages: [],
        }),
      });
      assert.equal(badBodyRes.status, 400);
      assert.equal(geminiCallsCount, 0);

      // Test 2: 1 successful question -> 4 remaining (even if client tries to spoof used/remaining/limit!)
      const q1Res = await prevFetch(`${baseUrl}/api/assistant/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${jwtStudentA}`,
        },
        body: JSON.stringify({
          studentId: 'studentA',
          used: 0,
          remaining: 999,
          limit: 999,
          messages: [{ role: 'user', content: 'C est quoi une boucle Scratch ?' }],
        }),
      });
      assert.equal(q1Res.status, 200);
      const q1Json = (await q1Res.json()) as {
        reply: string;
        quota: { used: number; remaining: number; limit: number };
      };
      assert.equal(q1Json.quota.used, 1);
      assert.equal(q1Json.quota.remaining, 4);
      assert.equal(q1Json.quota.limit, 5);

      // Test 7: Technical Gemini error MUST NOT consume a credit
      forceGeminiFailure = true;
      const errRes = await prevFetch(`${baseUrl}/api/assistant/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${jwtStudentA}`,
        },
        body: JSON.stringify({
          studentId: 'studentA',
          messages: [{ role: 'user', content: 'Question en panne' }],
        }),
      });
      assert.equal(errRes.status, 502);
      const errJson = (await errRes.json()) as {
        quota?: { used: number; remaining: number };
      };
      assert.equal(errJson.quota?.used, 1);
      assert.equal(errJson.quota?.remaining, 4);
      forceGeminiFailure = false;

      // Test 3: Consume remaining 4 questions (total 5) -> 6th blocked with 429
      for (let i = 2; i <= 5; i++) {
        const res = await prevFetch(`${baseUrl}/api/assistant/chat`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${jwtStudentA}`,
          },
          body: JSON.stringify({
            studentId: 'studentA',
            messages: [{ role: 'user', content: `Question ${i}` }],
          }),
        });
        assert.equal(res.status, 200);
        const body = (await res.json()) as {
          quota: { used: number; remaining: number };
        };
        assert.equal(body.quota.used, i);
        assert.equal(body.quota.remaining, 5 - i);
      }

      const callsBeforeSixth = geminiCallsCount;
      const sixthRes = await prevFetch(`${baseUrl}/api/assistant/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${jwtStudentA}`,
        },
        body: JSON.stringify({
          studentId: 'studentA',
          messages: [{ role: 'user', content: '6eme question bloquee' }],
        }),
      });
      assert.equal(sixthRes.status, 429);
      const sixthJson = (await sixthRes.json()) as {
        errorCode: string;
        error: string;
        quota: { remaining: number; used: number; isExhausted: boolean };
      };
      assert.equal(sixthJson.errorCode, 'DAILY_QUOTA_EXCEEDED');
      assert.equal(
        sixthJson.error,
        'Tu as utilisé tes 5 questions du jour. Reviens demain pour continuer à apprendre avec ton assistant Robotix !'
      );
      assert.equal(sixthJson.quota.remaining, 0);
      assert.equal(sixthJson.quota.isExhausted, true);
      // Gemini MUST NOT have been called when quota is 0!
      assert.equal(geminiCallsCount, callsBeforeSixth);

      // Test 6: Reloading / re-checking quota still reports 0/5 remaining
      const reloadGet = await prevFetch(
        `${baseUrl}/api/assistant/chat?studentId=studentA`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${jwtStudentA}` },
        }
      );
      const reloadJson = (await reloadGet.json()) as {
        quota: { used: number; remaining: number };
      };
      assert.equal(reloadJson.quota.used, 5);
      assert.equal(reloadJson.quota.remaining, 0);

      // Test 4: Student A CANNOT use Student B's quota, and Student B has full 5/5
      const hijackRes = await prevFetch(`${baseUrl}/api/assistant/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${jwtStudentA}`,
        },
        body: JSON.stringify({
          studentId: 'studentB',
          messages: [{ role: 'user', content: 'Je tente d utiliser le quota de B' }],
        }),
      });
      assert.equal(hijackRes.status, 403);

      const studentBRes = await prevFetch(`${baseUrl}/api/assistant/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${jwtStudentB}`,
        },
        body: JSON.stringify({
          studentId: 'studentB',
          messages: [{ role: 'user', content: 'Question legitime de B' }],
        }),
      });
      assert.equal(studentBRes.status, 200);
      const studentBJson = (await studentBRes.json()) as {
        quota: { used: number; remaining: number };
      };
      assert.equal(studentBJson.quota.used, 1);
      assert.equal(studentBJson.quota.remaining, 4);

      // Test 5: Automatic reset at midnight Africa/Casablanca (2026-06-15 23:55 -> 2026-06-16 00:01)
      currentMockTime = new Date('2026-06-15T23:01:00Z'); // 00:01 Africa/Casablanca on 2026-06-16
      const afterMidnightGet = await prevFetch(
        `${baseUrl}/api/assistant/chat?studentId=studentA`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${jwtStudentA}` },
        }
      );
      assert.equal(afterMidnightGet.status, 200);
      const afterMidnightJson = (await afterMidnightGet.json()) as {
        quota: { used: number; remaining: number; dateKey: string };
      };
      assert.equal(afterMidnightJson.quota.dateKey, '2026-06-16');
      assert.equal(afterMidnightJson.quota.used, 0);
      assert.equal(afterMidnightJson.quota.remaining, 5);

      const postAfterMidnight = await prevFetch(`${baseUrl}/api/assistant/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${jwtStudentA}`,
        },
        body: JSON.stringify({
          studentId: 'studentA',
          messages: [{ role: 'user', content: 'Premiere question du lendemain' }],
        }),
      });
      assert.equal(postAfterMidnight.status, 200);
      const postNextJson = (await postAfterMidnight.json()) as {
        quota: { used: number; remaining: number; dateKey: string };
      };
      assert.equal(postNextJson.quota.used, 1);
      assert.equal(postNextJson.quota.remaining, 4);
      assert.equal(postNextJson.quota.dateKey, '2026-06-16');

      // Also verify Admin global quota update in Firestore is honored dynamically
      store.set('ai_settings/assistant_quota', {
        data: { defaultDailyLimit: 7 },
        updateTime: 'v999',
      });
      const afterAdminRes = await prevFetch(
        `${baseUrl}/api/assistant/chat?studentId=studentA`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${jwtStudentA}` },
        }
      );
      const afterAdminJson = (await afterAdminRes.json()) as {
        quota: { used: number; remaining: number; limit: number };
      };
      assert.equal(afterAdminJson.quota.limit, 7);
      assert.equal(afterAdminJson.quota.used, 1);
      assert.equal(afterAdminJson.quota.remaining, 6);
    } finally {
      globalThis.fetch = prevFetch;
      if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevKey;
      if (prevRateLimit === undefined) delete process.env.RATE_LIMIT_ASSISTANT_MAX;
      else process.env.RATE_LIMIT_ASSISTANT_MAX = prevRateLimit;
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('Vercel serverless handler supports GET and POST on /api/assistant/chat', async () => {
    const { adapter } = createInMemoryFirestoreAdapter({
      'students/studentV': { nom: 'AMRI', prenom: 'SARA', classe: 'CM1' },
    });
    const limiters = createIsolatedRateLimiters();

    const vercelSimServer = http.createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
      req.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8');
        const vReq = req as VercelNodeRequest;
        if (raw) {
          vReq.body = JSON.parse(raw);
        }
        void handleVercelApiRoute(
          '/api/assistant/chat',
          vReq,
          res,
          {
            assistantOptions: {
              verifyTokenOptions: { certsOverride },
              firestoreAdapterOverride: adapter,
            },
          },
          limiters
        );
      });
    });

    await new Promise<void>((resolve) => vercelSimServer.listen(0, '127.0.0.1', () => resolve()));
    const addr = vercelSimServer.address() as { port: number };
    const vercelBaseUrl = `http://127.0.0.1:${addr.port}`;

    const nowSec = Math.floor(Date.now() / 1000);
    const jwtV = signTestJwt(
      {
        aud: 'robotix-68abe',
        iss: 'https://securetoken.google.com/robotix-68abe',
        sub: 'uid_vercel_v',
        firebase: { sign_in_provider: 'anonymous' },
        iat: nowSec - 10,
        exp: nowSec + 300,
      },
      privateKey
    );

    try {
      const res = await fetch(`${vercelBaseUrl}/api/assistant/chat?studentId=studentV`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${jwtV}` },
      });
      assert.equal(res.status, 200);
      const json = (await res.json()) as { ok: boolean; quota: { remaining: number } };
      assert.equal(json.ok, true);
      assert.equal(json.quota.remaining, 5);
    } finally {
      await new Promise<void>((resolve) => vercelSimServer.close(() => resolve()));
    }
  });
});
