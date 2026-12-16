import type { IncomingMessage, ServerResponse } from 'node:http';

export interface VercelNodeRequest extends IncomingMessage {
  body?: unknown;
  query?: unknown;
  _body?: boolean;
  ip?: string;
  path?: string;
}

export interface AssistantHandlerOptions {
  nowDate?: () => Date;
}

const DEFAULT_DAILY_QUOTA = 5;
const MAX_JSON_BODY_BYTES = 1_500 * 1024;
const REQUEST_TIMEOUT_MS = 25_000;
const PRIMARY_MODEL_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent';
const FALLBACK_MODEL_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent';

function redactSensitiveTokens(text: string): string {
  return String(text ?? '')
    .replace(/AIza[0-9A-Za-z_-]{16,}/g, '[REDACTED_API_KEY]')
    .replace(/(key=)[^&\s"']+/gi, '$1[REDACTED]')
    .replace(/(Bearer\s+)[A-Za-z0-9\-._~+/=]+/gi, '$1[REDACTED_TOKEN]');
}

function isConfiguredGeminiKey(rawKey: string | undefined): string | null {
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

function sanitizePromptInput(input: unknown, maxLength = 2000): string {
  return String(input ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, Math.max(0, maxLength))
    .replace(/<\|im_start\|>|<\|im_end\|>|```system/gi, '')
    .trim();
}

function applyApiSecurityHeaders(res: ServerResponse): void {
  if (typeof res.removeHeader === 'function') {
    res.removeHeader('X-Powered-By');
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
}

function sendJson(res: ServerResponse, statusCode: number, payload: Record<string, unknown>): void {
  if (res.writableEnded) return;
  if (!res.headersSent) {
    res.statusCode = statusCode;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
  }
  res.end(JSON.stringify(payload));
}

function extractClientIp(req: VercelNodeRequest): string {
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded[0]) {
    return String(forwarded[0]).split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

export function createAssistantRateLimiter() {
  const buckets = new Map<string, number[]>();
  const windowMs = 60_000;
  const maxRequests = Number(process.env.RATE_LIMIT_ASSISTANT_MAX) || 20;

  return function checkRateLimit(req: VercelNodeRequest) {
    const now = Date.now();
    const windowStart = now - windowMs;
    const key = `assistant:${extractClientIp(req)}`;
    const timestamps = (buckets.get(key) ?? []).filter((ts) => ts > windowStart);

    if (timestamps.length >= maxRequests) {
      const oldest = timestamps[0] ?? now;
      return {
        allowed: false as const,
        retryAfterSec: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
        message: 'Trop de questions envoyées rapidement. Patiente une minute.',
      };
    }

    timestamps.push(now);
    buckets.set(key, timestamps);
    return { allowed: true as const };
  };
}

const defaultAssistantLimiter = createAssistantRateLimiter();

async function readJsonBody(req: VercelNodeRequest): Promise<
  | { ok: true; body: unknown }
  | { ok: false; status: 400 | 413; error: string }
> {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      const trimmed = req.body.trim();
      if (!trimmed) return { ok: true, body: {} };
      if (Buffer.byteLength(trimmed, 'utf8') > MAX_JSON_BODY_BYTES) {
        return { ok: false, status: 413, error: 'Contenu envoyé trop volumineux.' };
      }
      try {
        return { ok: true, body: JSON.parse(trimmed) };
      } catch {
        return { ok: false, status: 400, error: 'Requête JSON invalide.' };
      }
    }
    if (Buffer.isBuffer(req.body)) {
      if (req.body.length > MAX_JSON_BODY_BYTES) {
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
  if (req.readableEnded) return { ok: true, body: {} };

  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;
    const onData = (c: Buffer | string) => {
      if (settled) return;
      const buf = Buffer.isBuffer(c) ? c : Buffer.from(c);
      totalBytes += buf.length;
      if (totalBytes > MAX_JSON_BODY_BYTES) {
        settled = true;
        resolve({ ok: false, status: 413, error: 'Contenu envoyé trop volumineux.' });
        return;
      }
      chunks.push(buf);
    };
    const onEnd = () => {
      if (settled) return;
      settled = true;
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve({ ok: true, body: {} });
      try {
        resolve({ ok: true, body: JSON.parse(raw) });
      } catch {
        resolve({ ok: false, status: 400, error: 'Requête JSON invalide.' });
      }
    };
    const onError = () => {
      if (settled) return;
      settled = true;
      resolve({ ok: false, status: 400, error: 'Erreur de lecture de la requête.' });
    };
    req.on('data', onData);
    req.on('end', onEnd);
    req.on('error', onError);
  });
}

function sanitizeMessages(raw: unknown): Array<{ role: 'user' | 'assistant'; content: string }> {
  if (!Array.isArray(raw)) return [];
  const cleaned: Array<{ role: 'user' | 'assistant'; content: string }> = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const roleRaw = (item as { role?: unknown }).role;
    const contentRaw = (item as { content?: unknown }).content;
    if (roleRaw !== 'user' && roleRaw !== 'assistant') continue;
    if (typeof contentRaw !== 'string') continue;
    const trimmed = contentRaw.trim();
    if (!trimmed) continue;
    cleaned.push({ role: roleRaw, content: trimmed.slice(0, 4000) });
  }
  return cleaned.slice(-16);
}

export async function handleAssistantChat(
  req: VercelNodeRequest,
  res: ServerResponse,
  checkLimit = defaultAssistantLimiter,
  _options: AssistantHandlerOptions = {}
): Promise<void> {
  try {
    applyApiSecurityHeaders(res);

    const method = String(req.method ?? 'GET').toUpperCase();
    if (method === 'GET') {
      sendJson(res, 200, {
        ok: true,
        dailyLimit: DEFAULT_DAILY_QUOTA,
        mode: 'localStorage',
      });
      return;
    }

    if (method !== 'POST') {
      res.setHeader('Allow', 'GET, POST');
      sendJson(res, 405, {
        ok: false,
        errorCode: 'METHOD_NOT_ALLOWED',
        error: `Méthode HTTP ${method} non autorisée.`,
      });
      return;
    }

    const limit = checkLimit(req);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      sendJson(res, 429, {
        ok: false,
        errorCode: 'GEMINI_QUOTA_EXCEEDED',
        error: limit.message,
      });
      return;
    }

    const apiKey = isConfiguredGeminiKey(process.env.GEMINI_API_KEY);
    if (!apiKey) {
      console.error('[ROBOTIX API][/api/assistant/chat][GEMINI_CONFIG_ERROR] Clé serveur manquante.');
      sendJson(res, 503, {
        ok: false,
        errorCode: 'GEMINI_CONFIG_ERROR',
        error: "Le service de l'assistant IA est temporairement indisponible.",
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

    const messages = sanitizeMessages(bodyRecord.messages);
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
      sanitizePromptInput(bodyRecord.studentLevel || 'Primaire (CP à 6ème)', 60) ||
      'Primaire (CP à 6ème)';

    const lessonsSummary = Array.isArray(bodyRecord.lessons)
      ? bodyRecord.lessons
          .slice(0, 24)
          .map((item, idx) => {
            const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
            const titre = sanitizePromptInput(rec.titre, 160);
            const classe = sanitizePromptInput(rec.classe, 30);
            const resume = sanitizePromptInput(rec.resume, 180).replace(/\s+/g, ' ');
            if (!titre) return '';
            return resume
              ? `${idx + 1}. [${classe || 'Primaire'}] ${titre} — Résumé : ${resume}`
              : `${idx + 1}. [${classe || 'Primaire'}] ${titre}`;
          })
          .filter(Boolean)
          .join('\n')
      : '';

    const languageDirective =
      lang === 'ar'
        ? "L'élève utilise actuellement l'interface en arabe (réponds dans sa langue avec des phrases simples et claires)."
        : lang === 'en'
          ? 'The student is viewing the interface in English; reply in clear primary-level English if they write in English, or in simple French if they write in French.'
          : 'Réponds toujours en français simple, chaleureux et bienveillant.';

    const systemInstruction = [
      `Tu es l'Assistant IA éducatif de la plateforme « Informatique Primaire » (ROBOTIX).`,
      `Public cible : élèves du niveau primaire (${studentLevel}, du CP à la 6ème).`,
      languageDirective,
      `Règles pédagogiques : explique avec des mots simples, donne des exemples concrets, encourage l'élève à réfléchir et reste strictement dans un cadre scolaire éducatif.`,
      `Leçons disponibles :\n${lessonsSummary || 'Aucune leçon spécifique fournie.'}`,
    ].join('\n\n');

    const contents = messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: sanitizePromptInput(m.content, 4000) }],
    }));

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const payload = JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents,
      });

      let upstream: Response;
      try {
        upstream = await fetch(PRIMARY_MODEL_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          body: payload,
          signal: controller.signal,
        });

        if (upstream.status === 503 || upstream.status === 404) {
          const fallback = await fetch(FALLBACK_MODEL_ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
            body: payload,
            signal: controller.signal,
          });
          if (fallback.ok) upstream = fallback;
        }
      } catch (upstreamErr) {
        console.error(
          '[ROBOTIX API][/api/assistant/chat][UPSTREAM_NETWORK_ERROR]',
          upstreamErr instanceof Error ? redactSensitiveTokens(upstreamErr.message) : String(upstreamErr)
        );
        sendJson(res, 502, {
          ok: false,
          errorCode: 'GEMINI_UPSTREAM_ERROR',
          error: "Impossible d'obtenir une réponse de l'assistant IA pour le moment. Aucun crédit n'a été décompté.",
        });
        return;
      }

      const rawText = await upstream.text();
      if (!upstream.ok) {
        console.error(
          `[ROBOTIX API][/api/assistant/chat][UPSTREAM_${upstream.status}] ${redactSensitiveTokens(rawText).slice(0, 260)}`
        );
        sendJson(res, upstream.status === 429 ? 429 : 502, {
          ok: false,
          errorCode: upstream.status === 429 ? 'GEMINI_QUOTA_EXCEEDED' : 'GEMINI_UPSTREAM_ERROR',
          error:
            upstream.status === 429
              ? "Trop de demandes à l'assistant IA pour le moment. Patiente un instant."
              : "Impossible d'obtenir une réponse de l'assistant IA pour le moment.",
        });
        return;
      }

      let data: {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      try {
        data = JSON.parse(rawText) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
      } catch {
        sendJson(res, 502, {
          ok: false,
          errorCode: 'GEMINI_UPSTREAM_ERROR',
          error: "L'assistant a renvoyé une réponse illisible. Aucun crédit n'a été consommé.",
        });
        return;
      }

      const reply = (data.candidates?.[0]?.content?.parts ?? [])
        .map((p) => (typeof p.text === 'string' ? p.text : ''))
        .join('')
        .trim();

      if (!reply) {
        sendJson(res, 502, {
          ok: false,
          errorCode: 'GEMINI_UPSTREAM_ERROR',
          error: "L'assistant n'a renvoyé aucune réponse. Réessaie ta question.",
        });
        return;
      }

      sendJson(res, 200, {
        ok: true,
        reply,
      });
    } finally {
      clearTimeout(timeoutId);
    }
  } catch (err) {
    console.error(
      '[ROBOTIX API][/api/assistant/chat][SERVER_INTERNAL_ERROR]',
      err instanceof Error ? redactSensitiveTokens(err.message) : String(err)
    );
    sendJson(res, 500, {
      ok: false,
      errorCode: 'SERVER_INTERNAL_ERROR',
      error: "Impossible d'obtenir une réponse de l'assistant IA pour le moment.",
    });
  }
}

export default async function handler(req: VercelNodeRequest, res: ServerResponse) {
  return handleAssistantChat(req, res);
}
