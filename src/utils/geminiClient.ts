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

  const postToProxy = async (token: string) =>
    fetch('/api/gemini/generate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ parts }),
    });

  try {
    let response = await postToProxy(idToken);
    if (response.status === 401) {
      const refreshedToken = await getProfIdToken(true);
      if (refreshedToken && refreshedToken !== idToken) {
        response = await postToProxy(refreshedToken);
      }
    }

    const rawBody = await response.text();
    let parsedEnvelope: {
      rawText?: string;
      upstreamStatus?: number;
      upstreamOk?: boolean;
      errorCode?: string;
      error?: string;
    } | null = null;
    try {
      parsedEnvelope = JSON.parse(rawBody) as {
        rawText?: string;
        upstreamStatus?: number;
        upstreamOk?: boolean;
        errorCode?: string;
        error?: string;
      };
    } catch {
      parsedEnvelope = null;
    }

    if (!response.ok) {
      if (parsedEnvelope?.error) {
        return {
          ok: false,
          error: parsedEnvelope.error,
        };
      }
      if (response.status === 404) {
        return {
          ok: false,
          error:
            'Erreur serveur sécurisé - Code : 404 (route /api/gemini/generate introuvable sur cet hébergement).',
        };
      }
      if (response.status === 401 || response.status === 403) {
        return {
          ok: false,
          error: `Erreur d'authentification Professeur - Code : ${response.status}. Reconnecte-toi avec Google puis réessaie.`,
        };
      }
      if (response.status === 429) {
        return {
          ok: false,
          error:
            'Quota Gemini ou limite de requêtes atteinte - Code : 429. Patiente une minute avant de réessayer.',
        };
      }
      if (response.status === 503) {
        return {
          ok: false,
          error:
            'Configuration Gemini absente sur le serveur - Code : 503 (vérifie la clé API serveur dans Vercel).',
        };
      }
      if (response.status === 500) {
        return {
          ok: false,
          error:
            'Erreur serveur sécurisé - Code : 500 (incident interne sur /api/gemini/generate).',
        };
      }
      return {
        ok: false,
        error: `Erreur serveur sécurisé - Code : ${response.status}`,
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
