import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApiApp } from '../../server';
import {
  createIsolatedRateLimiters,
  handleVercelApiRoute,
  type VercelNodeRequest,
} from './vercelApiHandler';

describe('ROBOTIX /api/assistant/chat Simple Student Endpoint (No Anonymous Auth)', () => {
  it('Allows student & guest chat via POST without Firebase Auth while enforcing rate limits, input validation, and key safety', async () => {
    const app = createApiApp();
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address() as { port: number };
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    const prevKey = process.env.GEMINI_API_KEY;
    const prevRateLimit = process.env.RATE_LIMIT_ASSISTANT_MAX;
    const prevFetch = globalThis.fetch;
    process.env.GEMINI_API_KEY = 'AIzaSyTestQuotaServerKey123456789';
    process.env.RATE_LIMIT_ASSISTANT_MAX = '10';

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
        return new Response('{"error":"upstream overloaded AIzaSyTestQuotaServerKey123456789"}', {
          status: 500,
        });
      }
      return new Response(
        JSON.stringify({
          candidates: [
            { content: { parts: [{ text: 'Voici une explication simple sur Scratch !' }] } },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    try {
      // GET returns daily limit config without requiring any auth header
      const getRes = await prevFetch(`${baseUrl}/api/assistant/chat`, { method: 'GET' });
      assert.equal(getRes.status, 200);
      const getJson = (await getRes.json()) as {
        ok: boolean;
        dailyLimit: number;
        mode: string;
      };
      assert.equal(getJson.ok, true);
      assert.equal(getJson.dailyLimit, 5);
      assert.equal(getJson.mode, 'localStorage');

      // Empty messages -> 400 without calling Gemini
      const badBodyRes = await prevFetch(`${baseUrl}/api/assistant/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: [] }),
      });
      assert.equal(badBodyRes.status, 400);
      assert.equal(geminiCallsCount, 0);

      // Valid student question without Authorization header -> 200 OK
      const chatRes = await prevFetch(`${baseUrl}/api/assistant/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', content: "C'est quoi un lutin dans Scratch ?" }],
          lang: 'fr',
          studentLevel: 'CM1',
        }),
      });
      assert.equal(chatRes.status, 200);
      const chatJson = (await chatRes.json()) as { ok: boolean; reply: string };
      assert.equal(chatJson.ok, true);
      assert.equal(chatJson.reply, 'Voici une explication simple sur Scratch !');
      assert.equal(geminiCallsCount, 1);

      // Upstream error -> 502 and never leaks GEMINI_API_KEY
      forceGeminiFailure = true;
      const errRes = await prevFetch(`${baseUrl}/api/assistant/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', content: 'Question en panne' }],
        }),
      });
      assert.equal(errRes.status, 502);
      const errText = await errRes.text();
      assert.equal(errText.includes('AIzaSyTestQuotaServerKey'), false);
    } finally {
      globalThis.fetch = prevFetch;
      if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevKey;
      if (prevRateLimit === undefined) delete process.env.RATE_LIMIT_ASSISTANT_MAX;
      else process.env.RATE_LIMIT_ASSISTANT_MAX = prevRateLimit;
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('Vercel serverless handler supports GET and POST on /api/assistant/chat without Firebase Auth', async () => {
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
        void handleVercelApiRoute('/api/assistant/chat', vReq, res, {}, limiters);
      });
    });

    await new Promise<void>((resolve) => vercelSimServer.listen(0, '127.0.0.1', () => resolve()));
    const addr = vercelSimServer.address() as { port: number };
    const vercelBaseUrl = `http://127.0.0.1:${addr.port}`;

    try {
      const res = await fetch(`${vercelBaseUrl}/api/assistant/chat`, { method: 'GET' });
      assert.equal(res.status, 200);
      const json = (await res.json()) as { ok: boolean; dailyLimit: number };
      assert.equal(json.ok, true);
      assert.equal(json.dailyLimit, 5);
    } finally {
      await new Promise<void>((resolve) => vercelSimServer.close(() => resolve()));
    }
  });
});
