import type { ServerResponse } from 'node:http';
import {
  createApiRateLimiters,
  handleAssistantChatRequest,
  handleAuthCsrfRequest,
  handleContactRequest,
  handleGeminiGenerateRequest,
  sendJson,
  type ApiHandlerOptions,
  type ApiRateLimiters,
  type VercelNodeRequest,
} from '../server/apiHandlers';

export type { ApiHandlerOptions, ApiRateLimiters, VercelNodeRequest };

/**
 * Route directement les fonctions serverless Vercel (`/api/**`) vers les gestionnaires
 * autonomes de `src/server/apiHandlers.ts` (sans importer `server.ts`, `express` ni `vite`).
 */
export async function handleVercelApiRoute(
  canonicalPath: string,
  req: VercelNodeRequest,
  res: ServerResponse,
  options: ApiHandlerOptions = {},
  limiters?: ApiRateLimiters
): Promise<void> {
  const rawUrl = String(req.url ?? '');
  const qIndex = rawUrl.indexOf('?');
  const querySuffix = qIndex !== -1 ? rawUrl.slice(qIndex) : '';
  req.url = `${canonicalPath}${querySuffix}`;

  try {
    switch (canonicalPath) {
      case '/api/gemini/generate':
        await handleGeminiGenerateRequest(req, res, options, limiters);
        return;
      case '/api/assistant/chat':
        await handleAssistantChatRequest(req, res, limiters);
        return;
      case '/api/auth/csrf':
        await handleAuthCsrfRequest(req, res, limiters);
        return;
      case '/api/contact':
        await handleContactRequest(req, res, limiters);
        return;
      default:
        sendJson(res, 404, {
          ok: false,
          errorCode: 'ROUTE_NOT_FOUND',
          error: 'Route API introuvable.',
        });
        return;
    }
  } catch (err) {
    console.error(
      `[ROBOTIX VERCEL ADAPTER][${canonicalPath}]`,
      err instanceof Error ? err.message : String(err)
    );
    sendJson(res, 500, {
      ok: false,
      errorCode: 'SERVER_INTERNAL_ERROR',
      error: 'Erreur serveur sécurisé (500) : incident interne du serveur.',
    });
  }
}

export function createIsolatedRateLimiters(): ApiRateLimiters {
  return createApiRateLimiters();
}
