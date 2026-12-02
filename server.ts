import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Clé API Gemini non configurée côté serveur (GEMINI_API_KEY).');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseJsonSafe<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const cleaned = trimmed.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    return JSON.parse(cleaned) as T;
  }
}

const questionSchema = {
  type: Type.OBJECT,
  properties: {
    question: { type: Type.STRING, description: 'Énoncé clair de la question en français simple pour enfant du primaire.' },
    type: {
      type: Type.STRING,
      description: 'Exactement l’une de ces valeurs : QCM, Vrai/Faux, ou Compléter.',
    },
    choix: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Liste des choix (3 ou 4 pour QCM, ["Vrai", "Faux"] pour Vrai/Faux, tableau vide [] pour Compléter).',
    },
    bonneReponse: {
      type: Type.STRING,
      description: 'La bonne réponse exacte (doit correspondre exactement à un élément de choix pour QCM ou Vrai/Faux).',
    },
    explication: {
      type: Type.STRING,
      description: 'Explication pédagogique courte, bienveillante et simple avec un emoji.',
    },
    points: {
      type: Type.NUMBER,
      description: 'Nombre de points pour cette question.',
    },
  },
  required: ['question', 'type', 'choix', 'bonneReponse', 'explication', 'points'],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/ai/generate-from-material', async (req, res) => {
    try {
      const { titre, niveau, text, images, options } = req.body as {
        titre?: string;
        niveau?: string;
        text?: string;
        images?: { mimeType: string; data: string }[];
        options?: { resume?: boolean; exercices?: boolean; evaluation?: boolean };
      };

      const wantResume = Boolean(options?.resume);
      const wantExercices = Boolean(options?.exercices);
      const wantEvaluation = Boolean(options?.evaluation);

      if (!wantResume && !wantExercices && !wantEvaluation) {
        res.status(400).json({ error: 'Choisis au moins une option à générer (Résumé, Exercices ou Évaluation).' });
        return;
      }

      const ai = getAiClient();
      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

      if (Array.isArray(images)) {
        for (const img of images.slice(0, 6)) {
          if (img?.data && img?.mimeType) {
            const cleanBase64 = img.data.includes(',') ? img.data.split(',')[1] : img.data;
            parts.push({
              inlineData: {
                mimeType: img.mimeType,
                data: cleanBase64,
              },
            });
          }
        }
      }

      const requestedBlocks: string[] = [];
      if (wantResume) {
        requestedBlocks.push(
          `1. RÉSUMÉ DE LEÇON ("resumeText") : Très simple, en français facile pour enfants du primaire au Maroc (niveau ${niveau || 'CE2'}), joyeux et structuré avec des emojis. Doit inclure :
- Le titre de la leçon ("${titre || 'Leçon de Robotique'}") et le niveau (${niveau || 'CE2'})
- 3 à 5 points clés numérotés avec emojis
- 1 exemple concret et amusant avec Scratch (blocs simples)
- Une petite astuce "💡 À retenir"`
        );
      }
      if (wantExercices) {
        requestedBlocks.push(
          `2. EXERCICES CORRIGÉS ("exercicesQuestions") : Exactement 5 exercices adaptés au niveau ${niveau || 'CE2'}, basés sur le contenu fourni (photos et/ou texte). Varier les types ("QCM", "Vrai/Faux", "Compléter"). Pour chaque question : énoncé, choix, bonneReponse exacte, explication bienveillante, et points (somme totale = 20 points, ex: 4 points par question).`
        );
      }
      if (wantEvaluation) {
        requestedBlocks.push(
          `3. ÉVALUATION ("evaluationQuestions") : Entre 6 et 8 questions d'évaluation adaptées au niveau ${niveau || 'CE2'} et au titre "${titre || 'Leçon'}", avec barème clair par question dont la somme totale vaut EXACTEMENT 20 points. Inclure choix, bonneReponse exacte et explication pédagogique.`
        );
      }

      parts.push({
        text: `Tu es un professeur passionné de robotique et Scratch dans une école primaire au Maroc (application ROBOTIX).
Leçon : "${titre || 'Leçon de Robotique & Scratch'}"
Niveau scolaire : ${niveau || 'CE2'} (CP à 6ème).

Contenu source fourni par le professeur :
${text?.trim() ? text.trim() : '(Analyse attentivement les photos jointes pour extraire le contenu de la leçon.)'}

Génère uniquement ce qui est demandé ci-dessous, en français simple, chaleureux et adapté aux enfants du primaire :
${requestedBlocks.join('\n\n')}

Si un bloc n'est pas demandé, laisse une chaîne vide "" pour resumeText ou un tableau vide [] pour les listes de questions.`,
      });

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: { parts },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              resumeText: { type: Type.STRING },
              exercicesQuestions: {
                type: Type.ARRAY,
                items: questionSchema,
              },
              evaluationQuestions: {
                type: Type.ARRAY,
                items: questionSchema,
              },
            },
            required: ['resumeText', 'exercicesQuestions', 'evaluationQuestions'],
          },
        },
      });

      const parsed = parseJsonSafe<{
        resumeText: string;
        exercicesQuestions: unknown[];
        evaluationQuestions: unknown[];
      }>(response.text, {
        resumeText: '',
        exercicesQuestions: [],
        evaluationQuestions: [],
      });

      res.json(parsed);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erreur lors de la génération IA.';
      console.error('Error in /api/ai/generate-from-material:', message);
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/generate-quiz', async (req, res) => {
    try {
      const { titre, niveau, nombreQuestions } = req.body as {
        titre?: string;
        niveau?: string;
        type?: 'exercice' | 'evaluation';
        nombreQuestions?: number;
        difficulte?: string;
      };

      const count = nombreQuestions === 10 ? 10 : 5;
      const cleanTitre = (titre ?? '').trim() || 'Scratch : Découverte';
      const cleanNiveau = (niveau ?? '').trim() || 'CE2';
      const ai = getAiClient();

      // Prompt exact demandé pour la génération d'exercices avec Gemini
      const prompt = `Tu es un prof d'informatique au Maroc. Crée un exercice de ${count} questions sur la leçon : ${cleanTitre}, Niveau : ${cleanNiveau}. Réponds UNIQUEMENT en JSON valide, sans texte avant, sans texte après, sans \`\`\`json. Format exact : {"questions": [{"question": "...", "options": ["A","B","C","D"], "bonneReponse": 0, "explication": "..."}]}`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    bonneReponse: { type: Type.INTEGER },
                    explication: { type: Type.STRING },
                  },
                  required: ['question', 'options', 'bonneReponse', 'explication'],
                },
              },
            },
            required: ['questions'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      const cleaned = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```$/i, '')
        .trim();

      if (!cleaned.startsWith('{') && !cleaned.startsWith('[')) {
        res.status(502).json({
          error: `Gemini a renvoyé du texte, pas du JSON. Réponse reçue : ${rawText.slice(0, 300)}`,
        });
        return;
      }

      let parsed: { questions?: unknown[] };
      try {
        parsed = JSON.parse(cleaned) as { questions?: unknown[] };
      } catch {
        res.status(502).json({
          error: `Gemini a renvoyé du texte, pas du JSON. Réponse reçue : ${rawText.slice(0, 300)}`,
        });
        return;
      }

      const questions = Array.isArray(parsed?.questions) ? parsed.questions : [];
      if (questions.length === 0) {
        res.status(502).json({
          error: 'Gemini n’a renvoyé aucune question exploitable.',
        });
        return;
      }

      res.json({ questions });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Erreur lors de la génération des questions.';
      console.error('Error in /api/ai/generate-quiz:', message);
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/regenerate-question', async (req, res) => {
    try {
      const { titre, niveau, difficulte, currentQuestion, points } = req.body as {
        titre?: string;
        niveau?: string;
        difficulte?: string;
        currentQuestion?: string;
        points?: number;
      };

      const ai = getAiClient();
      const prompt = `Tu es un enseignant de robotique et Scratch dans une école primaire au Maroc (ROBOTIX).
Crée UNE NOUVELLE question différente et originale pour remplacer celle-ci : "${currentQuestion || ''}".
- Leçon : "${titre || 'Robotique & Scratch'}"
- Niveau : ${niveau || 'CE2'}
- Difficulté : ${difficulte || 'Moyen'}
- Barème : exactement ${points || 4} points.
- Type : "QCM" (3 ou 4 choix), "Vrai/Faux" (["Vrai", "Faux"]), ou "Compléter" ([]).
- Français simple et chaleureux pour enfant du primaire.`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: questionSchema,
        },
      });

      const parsed = parseJsonSafe<Record<string, unknown>>(response.text, {});
      res.json({ question: parsed });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erreur lors de la régénération.';
      console.error('Error in /api/ai/regenerate-question:', message);
      res.status(500).json({ error: message });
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
