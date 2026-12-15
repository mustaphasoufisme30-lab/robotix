import type { IncomingMessage, ServerResponse } from 'node:http';
import { GoogleGenAI } from '@google/genai';
import {
  buildLessonsContextSummary,
  buildTutorSystemInstruction,
  sanitizeChatMessages,
  type AssistantLessonContextItem,
} from '../utils/assistantLogic';
import { sanitizePromptInput } from '../utils/security';
import {
  applySecurityHeaders,
  createSlidingWindowRateLimiter,
  generateCsrfToken,
  parseCookieHeader,
  validateContactPayload,
  validateGeminiGeneratePayload,
  verifyFirebaseIdToken,
  verifyTimingSafeEqual,
  type VerifyTokenOptions,
} from '../utils/serverSecurity';

export interface VercelNodeRequest extends IncomingMessage {
  body?: unknown;
  query?: unknown;
  _body?: boolean;
  ip?: string;
  path?: string;
}

export interface ApiHandlerOptions {
  verifyTokenOptions?: VerifyTokenOptions;
}

const MAX_JSON_BODY_BYTES = 1_500 * 1024;
const GEMINI_REQUEST_TIMEOUT_MS = 25_000;
const GEMINI_GENERATE_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent';

export function redactSensitiveTokens(text: string): string {
  return String(text ?? '')
    .replace(/AIza[0-9A-Za-z_-]{16,}/g, '[REDACTED_API_KEY]')
    .replace(/(key=)[^&\s"']+/gi, '$1[REDACTED]')
    .replace(/(Bearer\s+)[A-Za-z0-9\-._~+/=]+/gi, '$1[REDACTED_TOKEN]');
}

export function isConfiguredGeminiKey(rawKey: string | undefined): string | null {
  const trimmed = String(rawKey ?? '').trim();
  if (
    !trimmed ||
    trimmed === 'MY_GEMINI_API_KEY' ||
    trimmed === 'YOUR_API_KEY' ||
    trimmed.length < 15
  ) {
    return null;
  }
  return trimmed;
}

export function getServerGeminiApiKey(): string | null {
  return isConfiguredGeminiKey(process.env.GEMINI_API_KEY);
}

export type GeminiErrorCategory =
  | 'AUTH_ERROR'
  | 'GEMINI_CONFIG_ERROR'
  | 'GEMINI_QUOTA_EXCEEDED'
  | 'GEMINI_BAD_REQUEST'
  | 'GEMINI_TIMEOUT'
  | 'GEMINI_UPSTREAM_ERROR'
  | 'SERVER_INTERNAL_ERROR';

export interface ClassifiedUpstreamError {
  httpStatus: number;
  errorCode: GeminiErrorCategory;
  publicMessage: string;
  sanitizedLog: string;
}

export function classifyGeminiUpstreamError(
  upstreamStatus: number,
  rawBody: string
): ClassifiedUpstreamError {
  const safeSnippet = redactSensitiveTokens(rawBody).replace(/\s+/g, ' ').slice(0, 260);
  const lower = safeSnippet.toLowerCase();

  if (
    upstreamStatus === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    return {
      httpStatus: 429,
      errorCode: 'GEMINI_QUOTA_EXCEEDED',
      publicMessage:
        'Quota Gemini dépassé ou limite de requêtes atteinte (Code Google : 429). Patiente un moment ou vérifie le quota de la clé GEMINI_API_KEY.',
      sanitizedLog: `status=${upstreamStatus} category=QUOTA detail=${safeSnippet}`,
    };
  }

  if (
    upstreamStatus === 401 ||
    upstreamStatus === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied') ||
    lower.includes('api_key_service_blocked')
  ) {
    return {
      httpStatus: 502,
      errorCode: 'GEMINI_CONFIG_ERROR',
      publicMessage:
        `Configuration Gemini refusée par Google (Code Google : ${upstreamStatus}). Vérifie que GEMINI_API_KEY sur Vercel est valide et que l'API Generative Language est activée.`,
      sanitizedLog: `status=${upstreamStatus} category=GEMINI_CONFIG detail=${safeSnippet}`,
    };
  }

  if (upstreamStatus === 404 || lower.includes('not_found')) {
    return {
      httpStatus: 502,
      errorCode: 'GEMINI_CONFIG_ERROR',
      publicMessage:
        `Modèle Gemini introuvable côté Google (Code Google : ${upstreamStatus}). Vérifie la configuration du modèle sur le serveur.`,
      sanitizedLog: `status=${upstreamStatus} category=MODEL_NOT_FOUND detail=${safeSnippet}`,
    };
  }

  if (upstreamStatus === 400) {
    return {
      httpStatus: 400,
      errorCode: 'GEMINI_BAD_REQUEST',
      publicMessage:
        'La requête envoyée à Gemini est invalide ou trop volumineuse. Réduis le texte ou vérifie les pièces jointes.',
      sanitizedLog: `status=${upstreamStatus} category=BAD_REQUEST detail=${safeSnippet}`,
    };
  }

  if (upstreamStatus === 504 || upstreamStatus === 408) {
    return {
      httpStatus: 504,
      errorCode: 'GEMINI_TIMEOUT',
      publicMessage:
        'Le service Gemini a mis trop de temps à répondre. Réessaie dans quelques secondes.',
      sanitizedLog: `status=${upstreamStatus} category=TIMEOUT detail=${safeSnippet}`,
    };
  }

  return {
    httpStatus: 502,
    errorCode: 'GEMINI_UPSTREAM_ERROR',
    publicMessage: `Erreur du service Google Gemini (Code Google : ${upstreamStatus}). Réessaie dans quelques instants.`,
    sanitizedLog: `status=${upstreamStatus} category=UPSTREAM detail=${safeSnippet}`,
  };
}

function logServerApiError(route: string, category: string, detail: unknown): void {
  const rawMessage = detail instanceof Error ? `${detail.name}: ${detail.message}` : String(detail ?? '');
  console.error(`[ROBOTIX API][${route}][${category}] ${redactSensitiveTokens(rawMessage).slice(0, 400)}`);
}

export function sendJson(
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

export async function readJsonBody(
  req: VercelNodeRequest,
  maxBytes = MAX_JSON_BODY_BYTES
): Promise<
  | { ok: true; body: unknown }
  | { ok: false; status: 400 | 413; error: string }
> {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      const trimmed = req.body.trim();
      if (!trimmed) return { ok: true, body: {} };
      if (Buffer.byteLength(trimmed, 'utf8') > maxBytes) {
        return { ok: false, status: 413, error: 'Contenu envoyé trop volumineux.' };
      }
      try {
        return { ok: true, body: JSON.parse(trimmed) };
      } catch {
        return { ok: false, status: 400, error: 'Requête JSON invalide.' };
      }
    }

    if (Buffer.isBuffer(req.body)) {
      if (req.body.length > maxBytes) {
        return { ok: false, status: 413, error: 'Contenu envoyé trop volumineux.' };
      }
      const text = req.body.toString('utf8').trim();
      if (!text) return { ok: true, body: {} };
      try {
        return { ok: true, body: JSON.parse(text) };
      } catch {
        return { ok: false, status: 400, error: 'Requête JSON invalide.' };
      }
    }

    if (typeof req.body === 'object') {
      return { ok: true, body: req.body ?? {} };
    }

    return { ok: false, status: 400, error: 'Corps de requête JSON invalide.' };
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
      if (totalBytes > maxBytes) {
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
        resolve({ ok: true, body: JSON.parse(raw) });
      } catch {
        resolve({ ok: false, status: 400, error: 'Requête JSON invalide.' });
      }
    };

    const onError = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({ ok: false, status: 400, error: 'Erreur de lecture du corps de la requête.' });
    };

    req.on('data', onData);
    req.on('end', onEnd);
    req.on('error', onError);
  });
}

export interface ApiRateLimiters {
  assistant: ReturnType<typeof createSlidingWindowRateLimiter>;
  geminiProf: ReturnType<typeof createSlidingWindowRateLimiter>;
  contact: ReturnType<typeof createSlidingWindowRateLimiter>;
  csrf: ReturnType<typeof createSlidingWindowRateLimiter>;
}

export function createApiRateLimiters(): ApiRateLimiters {
  return {
    assistant: createSlidingWindowRateLimiter({
      windowMs: 60_000,
      maxRequests: Number(process.env.RATE_LIMIT_ASSISTANT_MAX) || 20,
      keyPrefix: 'assistant',
      message: 'Trop de questions envoyées rapidement. Patiente une minute.',
    }),
    geminiProf: createSlidingWindowRateLimiter({
      windowMs: 60_000,
      maxRequests: Number(process.env.RATE_LIMIT_GEMINI_MAX) || 15,
      keyPrefix: 'gemini_prof',
      message: 'Limite de générations Gemini atteinte. Patiente une minute.',
    }),
    contact: createSlidingWindowRateLimiter({
      windowMs: 5 * 60_000,
      maxRequests: Number(process.env.RATE_LIMIT_CONTACT_MAX) || 5,
      keyPrefix: 'contact',
      message: 'Trop de messages envoyés depuis cette adresse. Réessaie plus tard.',
    }),
    csrf: createSlidingWindowRateLimiter({
      windowMs: 60_000,
      maxRequests: 30,
      keyPrefix: 'csrf',
    }),
  };
}

let sharedLimiters: ApiRateLimiters | null = null;
function getDefaultLimiters(): ApiRateLimiters {
  if (!sharedLimiters) {
    sharedLimiters = createApiRateLimiters();
  }
  return sharedLimiters;
}

function enforceMethod(
  req: VercelNodeRequest,
  res: ServerResponse,
  expected: 'GET' | 'POST'
): boolean {
  const method = String(req.method ?? 'GET').toUpperCase();
  if (method !== expected) {
    res.setHeader('Allow', expected);
    sendJson(res, 405, {
      ok: false,
      errorCode: 'METHOD_NOT_ALLOWED',
      error: `Méthode HTTP ${method} non autorisée sur cette route (${expected} requis).`,
    });
    return false;
  }
  return true;
}

function enforceRateLimit(
  req: VercelNodeRequest,
  res: ServerResponse,
  check: ReturnType<typeof createSlidingWindowRateLimiter>
): boolean {
  const result = check(req);
  if (!result.allowed) {
    res.setHeader('Retry-After', String(result.retryAfterSec));
    sendJson(res, 429, {
      ok: false,
      errorCode: 'GEMINI_QUOTA_EXCEEDED',
      error: result.message,
    });
    return false;
  }
  return true;
}

export async function handleAuthCsrfRequest(
  req: VercelNodeRequest,
  res: ServerResponse,
  limiters: ApiRateLimiters = getDefaultLimiters()
): Promise<void> {
  try {
    applySecurityHeaders(req, res);
    if (!enforceMethod(req, res, 'GET')) return;
    if (!enforceRateLimit(req, res, limiters.csrf)) return;

    const csrfToken = generateCsrfToken();
    const isSecure =
      req.headers['x-forwarded-proto'] === 'https' ||
      Boolean((req.socket as { encrypted?: boolean } | undefined)?.encrypted);
    const parts = [
      `robotix_csrf=${encodeURIComponent(csrfToken)}`,
      'Path=/',
      'HttpOnly',
      'SameSite=Strict',
      'Max-Age=3600',
    ];
    if (isSecure) {
      parts.push('Secure');
    }
    res.setHeader('Set-Cookie', parts.join('; '));
    sendJson(res, 200, { csrfToken });
  } catch (err) {
    logServerApiError('/api/auth/csrf', 'SERVER_INTERNAL_ERROR', err);
    sendJson(res, 500, {
      ok: false,
      errorCode: 'SERVER_INTERNAL_ERROR',
      error: 'Erreur interne lors de la génération du jeton CSRF.',
    });
  }
}

export async function handleGeminiGenerateRequest(
  req: VercelNodeRequest,
  res: ServerResponse,
  options: ApiHandlerOptions = {},
  limiters: ApiRateLimiters = getDefaultLimiters()
): Promise<void> {
  try {
    applySecurityHeaders(req, res);
    if (!enforceMethod(req, res, 'POST')) return;
    if (!enforceRateLimit(req, res, limiters.geminiProf)) return;

    const authResult = await verifyFirebaseIdToken(
      req.headers.authorization,
      options.verifyTokenOptions
    );
    if (!authResult.ok) {
      logServerApiError('/api/gemini/generate', 'AUTH_ERROR', `${authResult.status}: ${authResult.error}`);
      sendJson(res, authResult.status, {
        ok: false,
        errorCode: 'AUTH_ERROR',
        error: authResult.error,
      });
      return;
    }

    const parsedBody = await readJsonBody(req);
    if (!parsedBody.ok) {
      sendJson(res, parsedBody.status, {
        ok: false,
        errorCode: 'GEMINI_BAD_REQUEST',
        error: parsedBody.error,
      });
      return;
    }

    const payloadCheck = validateGeminiGeneratePayload(parsedBody.body);
    if (!payloadCheck.ok) {
      sendJson(res, 400, {
        ok: false,
        errorCode: 'GEMINI_BAD_REQUEST',
        error: payloadCheck.error,
      });
      return;
    }

    const apiKey = getServerGeminiApiKey();
    if (!apiKey) {
      logServerApiError(
        '/api/gemini/generate',
        'GEMINI_CONFIG_ERROR',
        'GEMINI_API_KEY manquante ou placeholder dans les variables d’environnement.'
      );
      sendJson(res, 503, {
        ok: false,
        errorCode: 'GEMINI_CONFIG_ERROR',
        error:
          "Configuration Gemini manquante sur le serveur : vérifie que la variable d'environnement GEMINI_API_KEY est bien définie dans Vercel (sans préfixe VITE_) puis redéploie.",
      });
      return;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), GEMINI_REQUEST_TIMEOUT_MS);

    try {
      const upstreamResponse = await fetch(GEMINI_GENERATE_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: payloadCheck.parts }],
        }),
        signal: controller.signal,
      });

      const rawText = await upstreamResponse.text();

      if (!upstreamResponse.ok) {
        const classified = classifyGeminiUpstreamError(upstreamResponse.status, rawText);
        logServerApiError('/api/gemini/generate', classified.errorCode, classified.sanitizedLog);
        sendJson(res, classified.httpStatus, {
          ok: false,
          errorCode: classified.errorCode,
          upstreamStatus: upstreamResponse.status,
          error: classified.publicMessage,
        });
        return;
      }

      sendJson(res, 200, {
        rawText,
        upstreamStatus: upstreamResponse.status,
        upstreamOk: true,
      });
    } catch (upstreamErr) {
      const isTimeout =
        upstreamErr instanceof Error &&
        (upstreamErr.name === 'AbortError' || upstreamErr.message.toLowerCase().includes('abort'));
      if (isTimeout) {
        logServerApiError('/api/gemini/generate', 'GEMINI_TIMEOUT', upstreamErr);
        sendJson(res, 504, {
          ok: false,
          errorCode: 'GEMINI_TIMEOUT',
          error:
            'La génération Gemini a dépassé le délai serveur (25s). Réessaie avec 5 questions.',
        });
        return;
      }

      logServerApiError('/api/gemini/generate', 'GEMINI_UPSTREAM_ERROR', upstreamErr);
      sendJson(res, 502, {
        ok: false,
        errorCode: 'GEMINI_UPSTREAM_ERROR',
        error: 'Impossible de contacter le service Google Gemini depuis le serveur.',
      });
    } finally {
      clearTimeout(timeoutId);
    }
  } catch (fatalErr) {
    logServerApiError('/api/gemini/generate', 'SERVER_INTERNAL_ERROR', fatalErr);
    sendJson(res, 500, {
      ok: false,
      errorCode: 'SERVER_INTERNAL_ERROR',
      error:
        'Erreur serveur sécurisé (500) : incident interne lors de la génération IA. Consulte les logs serveur pour le diagnostic.',
    });
  }
}

export async function handleAssistantChatRequest(
  req: VercelNodeRequest,
  res: ServerResponse,
  limiters: ApiRateLimiters = getDefaultLimiters()
): Promise<void> {
  try {
    applySecurityHeaders(req, res);
    if (!enforceMethod(req, res, 'POST')) return;
    if (!enforceRateLimit(req, res, limiters.assistant)) return;

    const apiKey = getServerGeminiApiKey();
    if (!apiKey) {
      logServerApiError('/api/assistant/chat', 'GEMINI_CONFIG_ERROR', 'GEMINI_API_KEY manquante.');
      sendJson(res, 503, {
        ok: false,
        errorCode: 'GEMINI_CONFIG_ERROR',
        error: "Le service de l'assistant IA est temporairement indisponible (configuration manquante).",
      });
      return;
    }

    const parsedBody = await readJsonBody(req);
    if (!parsedBody.ok) {
      sendJson(res, parsedBody.status, {
        ok: false,
        errorCode: 'GEMINI_BAD_REQUEST',
        error: parsedBody.error,
      });
      return;
    }

    const bodyRecord =
      parsedBody.body && typeof parsedBody.body === 'object' && !Array.isArray(parsedBody.body)
        ? (parsedBody.body as Record<string, unknown>)
        : {};

    const messages = sanitizeChatMessages(bodyRecord.messages);
    if (messages.length === 0 || messages[messages.length - 1].role !== 'user') {
      sendJson(res, 400, {
        ok: false,
        errorCode: 'GEMINI_BAD_REQUEST',
        error: 'Envoie une question valide pour démarrer la discussion.',
      });
      return;
    }

    const langRaw = typeof bodyRecord.lang === 'string' ? bodyRecord.lang : 'fr';
    const lang = langRaw === 'ar' || langRaw === 'en' ? langRaw : 'fr';
    const studentLevel =
      sanitizePromptInput(
        typeof bodyRecord.studentLevel === 'string'
          ? bodyRecord.studentLevel
          : 'Primaire (CP à 6ème)',
        60
      ) || 'Primaire (CP à 6ème)';

    const lessonsRaw = Array.isArray(bodyRecord.lessons)
      ? (bodyRecord.lessons as AssistantLessonContextItem[]).map((item) => ({
          titre: sanitizePromptInput(item?.titre, 160),
          classe: sanitizePromptInput(item?.classe, 30),
          resume: sanitizePromptInput(item?.resume, 220),
        }))
      : [];

    const lessonsContext = buildLessonsContextSummary(lessonsRaw);
    const systemInstruction = buildTutorSystemInstruction({
      lang,
      studentLevel,
      lessonsContext,
    });

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const contents = messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: sanitizePromptInput(m.content, 4000) }],
    }));

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction,
      },
    });

    const reply = (response.text ?? '').trim();
    if (!reply) {
      sendJson(res, 502, {
        ok: false,
        errorCode: 'GEMINI_UPSTREAM_ERROR',
        error: "L'assistant n'a renvoyé aucune réponse. Réessaie ta question.",
      });
      return;
    }

    sendJson(res, 200, { reply });
  } catch (error) {
    const errObj = error as { status?: number; message?: string };
    const status = typeof errObj?.status === 'number' ? errObj.status : 502;
    const classified = classifyGeminiUpstreamError(
      status,
      error instanceof Error ? error.message : String(error ?? '')
    );
    logServerApiError('/api/assistant/chat', classified.errorCode, error);
    sendJson(res, classified.httpStatus, {
      ok: false,
      errorCode: classified.errorCode,
      error: "Impossible d'obtenir une réponse de l'assistant IA pour le moment.",
    });
  }
}

export async function handleContactRequest(
  req: VercelNodeRequest,
  res: ServerResponse,
  limiters: ApiRateLimiters = getDefaultLimiters()
): Promise<void> {
  try {
    applySecurityHeaders(req, res);
    if (!enforceMethod(req, res, 'POST')) return;
    if (!enforceRateLimit(req, res, limiters.contact)) return;

    const cookies = parseCookieHeader(req.headers.cookie);
    const csrfCookie = cookies.robotix_csrf;
    const csrfHeader = String(req.headers['x-csrf-token'] ?? '');
    if (csrfCookie && !verifyTimingSafeEqual(csrfCookie, csrfHeader)) {
      sendJson(res, 403, { error: 'Jeton CSRF invalide ou expiré.' });
      return;
    }

    const parsedBody = await readJsonBody(req);
    if (!parsedBody.ok) {
      sendJson(res, parsedBody.status, { error: parsedBody.error });
      return;
    }

    const check = validateContactPayload(parsedBody.body);
    if (!check.ok) {
      sendJson(res, check.status, { error: check.error });
      return;
    }

    const bodyRecord =
      parsedBody.body && typeof parsedBody.body === 'object' && !Array.isArray(parsedBody.body)
        ? (parsedBody.body as Record<string, unknown>)
        : {};

    const turnstileSecret = String(process.env.TURNSTILE_SECRET_KEY ?? '').trim();
    if (turnstileSecret) {
      const token = String(bodyRecord.turnstileToken ?? '').trim();
      if (!token) {
        sendJson(res, 400, { error: 'Validation anti-bot requise.' });
        return;
      }
      try {
        const verifyRes = await fetch(
          'https://challenges.cloudflare.com/turnstile/v0/siteverify',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
              secret: turnstileSecret,
              response: token,
            }),
          }
        );
        const verifyJson = (await verifyRes.json()) as { success?: boolean };
        if (!verifyJson.success) {
          sendJson(res, 403, { error: 'Vérification anti-bot refusée.' });
          return;
        }
      } catch (turnstileErr) {
        logServerApiError('/api/contact', 'TURNSTILE_ERROR', turnstileErr);
        sendJson(res, 502, { error: 'Service anti-bot temporairement indisponible.' });
        return;
      }
    }

    sendJson(res, 200, {
      ok: true,
      message: 'Message reçu et validé en toute sécurité.',
    });
  } catch (fatalErr) {
    logServerApiError('/api/contact', 'SERVER_INTERNAL_ERROR', fatalErr);
    sendJson(res, 500, {
      ok: false,
      errorCode: 'SERVER_INTERNAL_ERROR',
      error: 'Erreur interne lors du traitement du message.',
    });
  }
}
