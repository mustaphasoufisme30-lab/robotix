import express from 'express';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import {
  buildLessonsContextSummary,
  buildTutorSystemInstruction,
  sanitizeChatMessages,
  type AssistantLessonContextItem,
} from './src/utils/assistantLogic';
import { sanitizePromptInput } from './src/utils/security';
import {
  createRateLimiter,
  formatPublicApiError,
  generateCsrfToken,
  parseCookieHeader,
  securityHeadersMiddleware,
  validateContactPayload,
  validateGeminiGeneratePayload,
  verifyFirebaseIdToken,
  verifyTimingSafeEqual,
  type VerifyTokenOptions,
} from './src/utils/serverSecurity';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getServerGeminiApiKey(): string {
  return String(process.env.GEMINI_API_KEY || '').trim();
}

export interface ApiAppOptions {
  verifyTokenOptions?: VerifyTokenOptions;
}

export function createApiApp(options: ApiAppOptions = {}) {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(securityHeadersMiddleware);
  app.use(express.json({ limit: '1500kb' }));

  // Intercepte les erreurs JSON malformées sans exposer la pile d'exécution
  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.parse.failed') {
        res.status(400).json({ error: 'Requête JSON invalide.' });
        return;
      }
      if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.too.large') {
        res.status(413).json({ error: 'Contenu envoyé trop volumineux.' });
        return;
      }
      next(err);
    }
  );

  const assistantLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: Number(process.env.RATE_LIMIT_ASSISTANT_MAX) || 20,
    keyPrefix: 'assistant',
    message: 'Trop de questions envoyées rapidement. Patiente une minute.',
  });

  const geminiProfLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: Number(process.env.RATE_LIMIT_GEMINI_MAX) || 15,
    keyPrefix: 'gemini_prof',
    message: 'Limite de générations Gemini atteinte. Patiente une minute.',
  });

  const contactLimiter = createRateLimiter({
    windowMs: 5 * 60_000,
    maxRequests: Number(process.env.RATE_LIMIT_CONTACT_MAX) || 5,
    keyPrefix: 'contact',
    message: 'Trop de messages envoyés depuis cette adresse. Réessaie plus tard.',
  });

  const csrfLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 30,
    keyPrefix: 'csrf',
  });

  // Jeton CSRF Double-Submit (cookie HttpOnly/SameSite + en-tête X-CSRF-Token)
  app.get('/api/auth/csrf', csrfLimiter, (req, res) => {
    const csrfToken = generateCsrfToken();
    const isSecure = req.secure || req.headers['x-forwarded-proto'] === 'https';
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
    res.json({ csrfToken });
  });

  // Assistant IA élève (rate-limité, prompts assainis, clé Gemini serveur uniquement)
  app.post('/api/assistant/chat', assistantLimiter, async (req, res) => {
    const apiKey = getServerGeminiApiKey();
    if (!apiKey) {
      res.status(503).json({
        error: "Le service de l'assistant IA est temporairement indisponible.",
      });
      return;
    }

    const messages = sanitizeChatMessages(req.body?.messages);
    if (messages.length === 0 || messages[messages.length - 1].role !== 'user') {
      res.status(400).json({
        error: 'Envoie une question valide pour démarrer la discussion.',
      });
      return;
    }

    const langRaw = typeof req.body?.lang === 'string' ? req.body.lang : 'fr';
    const lang = langRaw === 'ar' || langRaw === 'en' ? langRaw : 'fr';
    const studentLevel =
      sanitizePromptInput(
        typeof req.body?.studentLevel === 'string'
          ? req.body.studentLevel
          : 'Primaire (CP à 6ème)',
        60
      ) || 'Primaire (CP à 6ème)';

    const lessonsRaw = Array.isArray(req.body?.lessons)
      ? (req.body.lessons as AssistantLessonContextItem[]).map((item) => ({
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

    try {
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
        res.status(502).json({
          error: "L'assistant n'a renvoyé aucune réponse. Réessaie ta question.",
        });
        return;
      }

      res.json({ reply });
    } catch (error) {
      const errObj = error as { status?: number; message?: string };
      const statusCode =
        typeof errObj?.status === 'number' && errObj.status >= 400 && errObj.status < 600
          ? errObj.status
          : 502;
      console.error(
        'Assistant IA API error:',
        error instanceof Error ? error.message : String(error)
      );
      res.status(statusCode).json({
        error: formatPublicApiError(
          error,
          "Impossible d'obtenir une réponse de l'assistant IA pour le moment."
        ),
      });
    }
  });

  // Proxy sécurisé Gemini pour l'Espace Professeur (QCM, Résumé, Évaluation)
  app.post('/api/gemini/generate', geminiProfLimiter, async (req, res) => {
    const authResult = await verifyFirebaseIdToken(
      req.headers.authorization,
      options.verifyTokenOptions
    );
    if (!authResult.ok) {
      res.status(authResult.status).json({ error: authResult.error });
      return;
    }

    const payloadCheck = validateGeminiGeneratePayload(req.body);
    if (!payloadCheck.ok) {
      res.status(400).json({ error: payloadCheck.error });
      return;
    }

    const apiKey = getServerGeminiApiKey();
    if (!apiKey) {
      res.status(503).json({
        error: 'Clé GEMINI_API_KEY non configurée sur le serveur.',
      });
      return;
    }

    try {
      const upstreamResponse = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify({
            contents: [{ parts: payloadCheck.parts }],
          }),
        }
      );

      const rawText = await upstreamResponse.text();
      res.json({
        rawText,
        upstreamStatus: upstreamResponse.status,
        upstreamOk: upstreamResponse.ok,
      });
    } catch (error) {
      console.error(
        'Gemini Prof proxy error:',
        error instanceof Error ? error.message : String(error)
      );
      res.status(502).json({
        error: formatPublicApiError(
          error,
          'Impossible de contacter le service de génération Gemini.'
        ),
      });
    }
  });

  // Route de contact / support durcie (Rate Limit + Honeypot + Délai + Turnstile optionnel + CSRF optionnel)
  app.post('/api/contact', contactLimiter, async (req, res) => {
    const cookies = parseCookieHeader(req.headers.cookie);
    const csrfCookie = cookies.robotix_csrf;
    const csrfHeader = String(req.headers['x-csrf-token'] ?? '');
    if (csrfCookie && !verifyTimingSafeEqual(csrfCookie, csrfHeader)) {
      res.status(403).json({ error: 'Jeton CSRF invalide ou expiré.' });
      return;
    }

    const check = validateContactPayload(req.body);
    if (!check.ok) {
      res.status(check.status).json({ error: check.error });
      return;
    }

    const turnstileSecret = String(process.env.TURNSTILE_SECRET_KEY ?? '').trim();
    if (turnstileSecret) {
      const token = String(req.body?.turnstileToken ?? '').trim();
      if (!token) {
        res.status(400).json({ error: 'Validation anti-bot requise.' });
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
          res.status(403).json({ error: 'Vérification anti-bot refusée.' });
          return;
        }
      } catch {
        res.status(502).json({ error: 'Service anti-bot temporairement indisponible.' });
        return;
      }
    }

    res.json({
      ok: true,
      message: 'Message reçu et validé en toute sécurité.',
    });
  });

  return app;
}

async function startServer() {
  const app = createApiApp();

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ROBOTIX server listening on http://localhost:${PORT}`);
  });
}

const isMainEntrypoint =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMainEntrypoint && process.env.ROBOTIX_SKIP_AUTO_LISTEN !== 'true') {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
