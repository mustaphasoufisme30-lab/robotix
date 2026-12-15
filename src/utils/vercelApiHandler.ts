import type { IncomingMessage, ServerResponse } from 'node:http';
import type { ApiAppOptions } from '../../server';
import { createApiApp } from '../../server';

let cachedApp: ReturnType<typeof createApiApp> | null = null;

function getSharedApiApp() {
  if (!cachedApp) {
    cachedApp = createApiApp();
  }
  return cachedApp;
}

export interface VercelNodeRequest extends IncomingMessage {
  body?: unknown;
  query?: Record<string, string | string[]>;
  _body?: boolean;
}

/**
 * Délègue les fonctions serverless Vercel (`/api/**`) vers l'application Express
 * unique définie dans `server.ts`, sans dupliquer les routes ni la logique IA/sécurité.
 */
export function handleVercelApiRoute(
  canonicalPath: string,
  req: VercelNodeRequest,
  res: ServerResponse,
  appOverride?: ReturnType<typeof createApiApp>
): Promise<void> {
  const rawUrl = String(req.url ?? '');
  const qIndex = rawUrl.indexOf('?');
  const querySuffix = qIndex !== -1 ? rawUrl.slice(qIndex) : '';
  req.url = `${canonicalPath}${querySuffix}`;

  // Vercel pré-analyse souvent req.body avant d'invoquer la fonction : éviter que express.json() bloque sur le flux déjà lu
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      const trimmed = req.body.trim();
      if (trimmed) {
        try {
          req.body = JSON.parse(trimmed);
          req._body = true;
        } catch {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'Requête JSON invalide.' }));
          return Promise.resolve();
        }
      } else {
        req.body = {};
        req._body = true;
      }
    } else if (Buffer.isBuffer(req.body)) {
      const text = req.body.toString('utf8').trim();
      if (text) {
        try {
          req.body = JSON.parse(text);
          req._body = true;
        } catch {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'Requête JSON invalide.' }));
          return Promise.resolve();
        }
      } else {
        req.body = {};
        req._body = true;
      }
    } else if (typeof req.body === 'object') {
      req._body = true;
    }
  }

  const app = appOverride ?? getSharedApiApp();

  return new Promise<void>((resolve) => {
    let settled = false;
    const done = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };
    res.once('finish', done);
    res.once('close', done);

    app(req as never, res as never, (err?: unknown) => {
      if (err && !res.headersSent) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: 'Erreur interne du serveur.' }));
      } else if (!res.headersSent) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: 'Route API introuvable.' }));
      }
      done();
    });
  });
}

export function createTestVercelApp(options: ApiAppOptions) {
  return createApiApp(options);
}
