import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import {
  buildLessonsContextSummary,
  buildTutorSystemInstruction,
  sanitizeChatMessages,
  type AssistantLessonContextItem,
} from './src/utils/assistantLogic';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getServerGeminiApiKey(): string {
  return String(
    process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || ''
  ).trim();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/assistant/chat', async (req, res) => {
    const apiKey = getServerGeminiApiKey();
    if (!apiKey) {
      res.status(503).json({
        error:
          "La clé API de l'assistant IA n'est pas configurée sur le serveur (GEMINI_API_KEY).",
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

    const lang = typeof req.body?.lang === 'string' ? req.body.lang : 'fr';
    const studentLevel =
      typeof req.body?.studentLevel === 'string'
        ? req.body.studentLevel.slice(0, 60)
        : 'Primaire (CP à 6ème)';
    const lessonsRaw = Array.isArray(req.body?.lessons)
      ? (req.body.lessons as AssistantLessonContextItem[])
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
        parts: [{ text: m.content }],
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
      const rawMessage =
        error instanceof Error ? error.message : "Erreur lors de l'appel à l'assistant IA.";
      console.error('Assistant IA API error:', rawMessage);
      res.status(statusCode).json({
        error: `Impossible d'obtenir une réponse de l'assistant IA (${rawMessage.slice(0, 180)}).`,
      });
    }
  });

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

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
