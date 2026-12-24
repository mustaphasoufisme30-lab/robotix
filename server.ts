import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import dotenv from 'dotenv';
import { createGeminiRateLimiter, handleGeminiGenerate } from './api/gemini/generate';
import {
  createAssistantRateLimiter,
  handleAssistantChat,
  type AssistantHandlerOptions,
} from './api/assistant/chat';
import { createCsrfRateLimiter, handleAuthCsrf } from './api/auth/csrf';
import { createContactRateLimiter, handleContact } from './api/contact';
import {
  createPublicClassementRateLimiter,
  handlePublicClassement,
  type PublicClassementOptions,
} from './api/public/classement';
import {
  securityHeadersMiddleware,
  type VerifyTokenOptions,
} from './src/utils/serverSecurity';
import {
  generateRobotsTxt,
  generateSitemapXml,
  injectSeoIntoHtml,
  parsePublicRoute,
} from './src/utils/seoConfig';
import { isAnyPrimaireJeuxRoute } from './src/utils/primaireJeuxConfig';
import {
  createStudentAuthRateLimiter,
  handleAdminRobotixResetCode,
  handleEleveLogin,
  handleEleveMesNotes,
  handleEleveSetCodeSecret,
  handleProfNotes,
  handleProfResetCode,
  type StudentGradesHandlerOptions,
} from './src/utils/studentApiHandlers';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

export interface ApiAppOptions {
  verifyTokenOptions?: VerifyTokenOptions;
  assistantOptions?: AssistantHandlerOptions;
  studentGradesOptions?: StudentGradesHandlerOptions;
  publicClassementOptions?: PublicClassementOptions;
}

export function createApiApp(options: ApiAppOptions = {}) {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(securityHeadersMiddleware);
  app.use(express.json({ limit: '1500kb' }));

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

  const csrfLimiter = createCsrfRateLimiter();
  const assistantLimiter = createAssistantRateLimiter();
  const geminiProfLimiter = createGeminiRateLimiter();
  const contactLimiter = createContactRateLimiter();
  const publicClassementLimiter = createPublicClassementRateLimiter();
  const studentAuthLimiter = createStudentAuthRateLimiter();
  const studentGradesOpts: StudentGradesHandlerOptions = {
    verifyTokenOptions: options.verifyTokenOptions,
    ...(options.studentGradesOptions ?? {}),
  };

  app.get('/api/auth/csrf', (req, res) => {
    void handleAuthCsrf(req, res, csrfLimiter);
  });

  app.get('/api/assistant/chat', (req, res) => {
    void handleAssistantChat(req, res, assistantLimiter, options.assistantOptions);
  });

  app.post('/api/assistant/chat', (req, res) => {
    void handleAssistantChat(req, res, assistantLimiter, options.assistantOptions);
  });

  app.post('/api/gemini/generate', (req, res) => {
    void handleGeminiGenerate(req, res, options, geminiProfLimiter);
  });

  app.post('/api/contact', (req, res) => {
    void handleContact(req, res, contactLimiter);
  });

  app.get('/api/public/classement', (req, res) => {
    void handlePublicClassement(req, res, options.publicClassementOptions, publicClassementLimiter);
  });

  app.post('/api/auth/eleve/login', (req, res) => {
    void handleEleveLogin(req, res, studentGradesOpts, studentAuthLimiter);
  });

  app.post('/api/auth/eleve/set-code-secret', (req, res) => {
    void handleEleveSetCodeSecret(req, res, studentGradesOpts, studentAuthLimiter);
  });

  app.get('/api/eleve/mes-notes', (req, res) => {
    void handleEleveMesNotes(req, res, studentGradesOpts);
  });

  app.get('/api/prof/notes', (req, res) => {
    void handleProfNotes(req, res, studentGradesOpts);
  });

  app.post('/api/prof/notes', (req, res) => {
    void handleProfNotes(req, res, studentGradesOpts);
  });

  app.post('/api/prof/eleve/reset-code', (req, res) => {
    void handleProfResetCode(req, res, studentGradesOpts);
  });

  app.post('/api/admin/robotix/reset-code', (req, res) => {
    void handleAdminRobotixResetCode(req, res, studentGradesOpts);
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ ok: false, error: 'Route API introuvable.' });
  });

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

function resolveRequestOrigin(req: express.Request): string {
  const configured = process.env.VITE_SITE_ORIGIN || process.env.SITE_URL;
  if (configured) return configured;
  const host = req.get('host');
  if (host) {
    return `${req.protocol}://${host}`;
  }
  return undefined as unknown as string;
}

async function startServer() {
  const app = createApiApp();

  app.get('/robots.txt', (req, res) => {
    res.type('text/plain; charset=utf-8').send(generateRobotsTxt(resolveRequestOrigin(req)));
  });

  app.get('/sitemap.xml', (req, res) => {
    res.type('application/xml; charset=utf-8').send(generateSitemapXml(resolveRequestOrigin(req)));
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distPath, {
        index: false,
        maxAge: '30d',
      })
    );
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || /\.[a-z0-9]{1,8}$/i.test(req.path)) {
        next();
        return;
      }
      const indexFile = path.join(distPath, 'index.html');
      const baseHtml = fs.readFileSync(indexFile, 'utf8');
      const parsed = parsePublicRoute(req.path);
      const isValidCustomRoute = isAnyPrimaireJeuxRoute(req.path);
      const html = injectSeoIntoHtml(baseHtml, req.path, resolveRequestOrigin(req));
      res.setHeader('X-Robots-Tag', 'index, follow');
      res
        .status(parsed.isNotFound && !isValidCustomRoute ? 404 : 200)
        .type('text/html; charset=utf-8')
        .send(html);
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);
    app.get('*', async (req, res, next) => {
      try {
        if (req.path.startsWith('/api/') || /\.[a-z0-9]{1,8}$/i.test(req.path)) {
          next();
          return;
        }
        const template = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, template);
        const parsed = parsePublicRoute(req.path);
        const isValidCustomRoute = isAnyPrimaireJeuxRoute(req.path);
        const html = injectSeoIntoHtml(transformed, req.path, resolveRequestOrigin(req));
        res.setHeader('X-Robots-Tag', 'index, follow');
        res
          .status(parsed.isNotFound && !isValidCustomRoute ? 404 : 200)
          .type('text/html; charset=utf-8')
          .send(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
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
