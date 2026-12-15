import express from 'express';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import dotenv from 'dotenv';
import {
  createApiRateLimiters,
  handleAssistantChatRequest,
  handleAuthCsrfRequest,
  handleContactRequest,
  handleGeminiGenerateRequest,
} from './src/server/apiHandlers';
import {
  securityHeadersMiddleware,
  type VerifyTokenOptions,
} from './src/utils/serverSecurity';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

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

  const limiters = createApiRateLimiters();

  // Jeton CSRF Double-Submit (cookie HttpOnly/SameSite + en-tête X-CSRF-Token)
  app.get('/api/auth/csrf', (req, res) => {
    void handleAuthCsrfRequest(req, res, limiters);
  });

  // Assistant IA élève (rate-limité, prompts assainis, clé Gemini serveur uniquement)
  app.post('/api/assistant/chat', (req, res) => {
    void handleAssistantChatRequest(req, res, limiters);
  });

  // Proxy sécurisé Gemini pour l'Espace Professeur (QCM, Résumé, Évaluation)
  app.post('/api/gemini/generate', (req, res) => {
    void handleGeminiGenerateRequest(req, res, options, limiters);
  });

  // Route de contact / support durcie (Rate Limit + Honeypot + Délai + Turnstile optionnel + CSRF optionnel)
  app.post('/api/contact', (req, res) => {
    void handleContactRequest(req, res, limiters);
  });

  // Filet de sécurité JSON global pour éviter toute page HTML 500 d'Express sur /api/*
  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      console.error(
        '[ROBOTIX EXPRESS API ERROR]',
        err instanceof Error ? err.message : String(err)
      );
      if (!res.headersSent) {
        res.status(500).json({
          ok: false,
          errorCode: 'SERVER_INTERNAL_ERROR',
          error: 'Erreur serveur sécurisé (500) : incident interne du serveur.',
        });
      }
    }
  );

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
