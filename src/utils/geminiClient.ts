import { getProfIdToken } from '../firebase';
import {
  parseGoogleGeminiHttpResponse,
  type SafeGeminiParseResult,
} from './robotixLogic';

export type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

export const GEMINI_MODEL = 'gemini-3.5-flash-lite';

export function buildGoogleGeminiUrl(apiKey: string): string {
  return `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
}

/**
 * Appelle le proxy serveur sécurisé `/api/gemini/generate` (modèle gemini-3.5-flash-lite)
 * avec vérification du jeton Firebase Professeur / Administrateur, sans exposer de clé API au navigateur.
 */
export async function callGoogleGemini(
  parts: GeminiPart[]
): Promise<SafeGeminiParseResult> {
  const idToken = await getProfIdToken();
  if (!idToken) {
    return {
      ok: false,
      error:
        'Authentification Professeur requise : connecte-toi avec ton compte Google autorisé avant de générer avec Gemini.',
    };
  }

  try {
    const response = await fetch('/api/gemini/generate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ parts }),
    });

    const rawBody = await response.text();
    let parsedEnvelope: { rawText?: string; upstreamStatus?: number; upstreamOk?: boolean; error?: string } | null = null;
    try {
      parsedEnvelope = JSON.parse(rawBody) as {
        rawText?: string;
        upstreamStatus?: number;
        upstreamOk?: boolean;
        error?: string;
      };
    } catch {
      parsedEnvelope = null;
    }

    if (!response.ok) {
      return {
        ok: false,
        error:
          parsedEnvelope?.error ||
          `Erreur serveur sécurisé - Code : ${response.status}`,
      };
    }

    if (parsedEnvelope && typeof parsedEnvelope.rawText === 'string') {
      return parseGoogleGeminiHttpResponse(
        parsedEnvelope.upstreamStatus ?? response.status,
        parsedEnvelope.upstreamOk ?? true,
        parsedEnvelope.rawText
      );
    }

    return parseGoogleGeminiHttpResponse(response.status, response.ok, rawBody);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erreur réseau inattendue.';
    return {
      ok: false,
      error: `Erreur réseau - Code : 0 - ${msg.slice(0, 200)}`,
    };
  }
}
