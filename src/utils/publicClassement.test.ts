import test from 'node:test';
import assert from 'node:assert/strict';
import type { ServerResponse } from 'node:http';
import {
  clearPublicClassementCache,
  createPublicClassementRateLimiter,
  handlePublicClassement,
} from '../../api/public/classement';
import type { VercelNodeRequest } from '../../api/auth/csrf';
import type { FirestoreDocumentRepository } from './firestoreServerClient';

function createMockRes() {
  const headers = new Map<string, string>();
  let body = '';
  const res = {
    statusCode: 200,
    headersSent: false,
    writableEnded: false,
    setHeader(key: string, value: string) {
      headers.set(key.toLowerCase(), String(value));
    },
    getHeader(key: string) {
      return headers.get(key.toLowerCase());
    },
    removeHeader(key: string) {
      headers.delete(key.toLowerCase());
    },
    end(chunk?: string) {
      if (chunk) body += String(chunk);
      res.headersSent = true;
      res.writableEnded = true;
    },
  };
  return {
    res: res as unknown as ServerResponse,
    getJson: () => JSON.parse(body) as Record<string, unknown>,
    getStatus: () => res.statusCode,
    getHeader: (key: string) => headers.get(key.toLowerCase()),
  };
}

function createMockReq(method = 'GET'): VercelNodeRequest {
  return {
    method,
    headers: {},
    socket: { remoteAddress: '127.0.0.1' },
  } as unknown as VercelNodeRequest;
}

test('handlePublicClassement strips sensitive fields and caches responses', async () => {
  clearPublicClassementCache();
  let listCalls = 0;

  const mockAdapter: FirestoreDocumentRepository = {
    async getDoc() {
      return null;
    },
    async setDoc() {},
    async listDocs(collection) {
      listCalls += 1;
      if (collection === 'students') {
        return [
          {
            id: 'stu_1',
            data: {
              nom: 'Benali',
              prenom: 'Amine',
              classe: 'CM2',
              groupe: 'Groupe A',
              avatar: 'garcon',
              points: 18.5,
              codeEleve: 'SECRET123',
              codeEcole: 'ECOLE01',
              authUid: 'uid_secret',
              parentId: 'parent_1',
              parentNom: 'M. Benali',
            },
          },
        ];
      }
      if (collection === 'results') {
        return [
          {
            id: 'res_1',
            data: {
              studentId: 'stu_1',
              score: 18.5,
              date: '2026-12-20T10:00:00.000Z',
              answers: { q1: 'secret' },
            },
          },
        ];
      }
      return [];
    },
  };

  const limiter = createPublicClassementRateLimiter();
  const res1 = createMockRes();
  await handlePublicClassement(
    createMockReq('GET'),
    res1.res,
    { adapter: mockAdapter, cacheTtlMs: 60_000 },
    limiter
  );

  assert.equal(res1.getStatus(), 200);
  const json1 = res1.getJson();
  assert.equal(json1.ok, true);
  assert.equal(listCalls, 2);
  assert.match(String(res1.getHeader('cache-control') ?? ''), /max-age=60/);

  const students = json1.students as Array<Record<string, unknown>>;
  assert.equal(students.length, 1);
  assert.equal(students[0].nom, 'Benali');
  assert.equal(students[0].points, 18.5);
  assert.equal('codeEleve' in students[0], false);
  assert.equal('codeEcole' in students[0], false);
  assert.equal('authUid' in students[0], false);
  assert.equal('parentId' in students[0], false);
  assert.equal('parentNom' in students[0], false);

  const results = json1.results as Array<Record<string, unknown>>;
  assert.equal(results.length, 1);
  assert.equal('answers' in results[0], false);

  // Second request within TTL must hit memory cache without calling Firestore
  const res2 = createMockRes();
  await handlePublicClassement(
    createMockReq('GET'),
    res2.res,
    { adapter: mockAdapter, cacheTtlMs: 60_000 },
    limiter
  );
  assert.equal(res2.getStatus(), 200);
  assert.equal(listCalls, 2);
});

test('handlePublicClassement rejects non-GET requests with 405', async () => {
  clearPublicClassementCache();
  const res = createMockRes();
  await handlePublicClassement(createMockReq('POST'), res.res);
  assert.equal(res.getStatus(), 405);
});
