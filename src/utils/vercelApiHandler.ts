import type { ServerResponse } from 'node:http';
import {
  createGeminiRateLimiter,
  handleGeminiGenerate,
  type GeminiHandlerOptions,
  type VercelNodeRequest,
} from '../../api/gemini/generate';
import {
  createAssistantRateLimiter,
  handleAssistantChat,
  type AssistantHandlerOptions,
} from '../../api/assistant/chat';
import { createCsrfRateLimiter, handleAuthCsrf } from '../../api/auth/csrf';
import { createContactRateLimiter, handleContact } from '../../api/contact';

export type {
  AssistantHandlerOptions,
  GeminiHandlerOptions as ApiHandlerOptions,
  VercelNodeRequest,
};

export interface ApiRateLimiters {
  geminiProf: ReturnType<typeof createGeminiRateLimiter>;
  assistant: ReturnType<typeof createAssistantRateLimiter>;
  csrf: ReturnType<typeof createCsrfRateLimiter>;
  contact: ReturnType<typeof createContactRateLimiter>;
}

export function createIsolatedRateLimiters(): ApiRateLimiters {
  return {
    geminiProf: createGeminiRateLimiter(),
    assistant: createAssistantRateLimiter(),
    csrf: createCsrfRateLimiter(),
    contact: createContactRateLimiter(),
  };
}

export async function handleVercelApiRoute(
  canonicalPath: string,
  req: VercelNodeRequest,
  res: ServerResponse,
  options: GeminiHandlerOptions & { assistantOptions?: AssistantHandlerOptions } = {},
  limiters: ApiRateLimiters = createIsolatedRateLimiters()
): Promise<void> {
  const rawUrl = String(req.url ?? '');
  const qIndex = rawUrl.indexOf('?');
  const querySuffix = qIndex !== -1 ? rawUrl.slice(qIndex) : '';
  req.url = `${canonicalPath}${querySuffix}`;

  switch (canonicalPath) {
    case '/api/gemini/generate':
      await handleGeminiGenerate(req, res, options, limiters.geminiProf);
      return;
    case '/api/assistant/chat':
      await handleAssistantChat(req, res, limiters.assistant, options.assistantOptions);
      return;
    case '/api/auth/csrf':
      await handleAuthCsrf(req, res, limiters.csrf);
      return;
    case '/api/contact':
      await handleContact(req, res, limiters.contact);
      return;
    default:
      if (!res.headersSent) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
      }
      res.end(JSON.stringify({ ok: false, errorCode: 'ROUTE_NOT_FOUND', error: 'Route API introuvable.' }));
  }
}
