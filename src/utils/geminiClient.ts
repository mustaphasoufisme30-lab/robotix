import {
  parseGoogleGeminiHttpResponse,
  type SafeGeminiParseResult,
} from './robotixLogic';

export type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

export const GEMINI_MODEL = 'gemini-3.5-flash-lite';

export function getGoogleGeminiApiKey(): string {
  const apiKey =
    import.meta.env.VITE_GEMINI_API_KEY ||
    import.meta.env.VITE_API_KEY ||
    import.meta.env.GEMINI_API_KEY ||
    '';
  return String(apiKey).trim();
}

export function buildGoogleGeminiUrl(apiKey: string): string {
  return `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
}

/**
 * Appelle directement Google Gemini (modèle unique : gemini-3.5-flash-lite)
 * pour les 3 fonctions : QCM, Résumé et Évaluation.
 */
export async function callGoogleGemini(
  parts: GeminiPart[]
): Promise<SafeGeminiParseResult> {
  const apiKey = getGoogleGeminiApiKey();
  if (!apiKey) {
    return {
      ok: false,
      error:
        'Erreur Google - Code : 400 - Clé API introuvable (configure VITE_GEMINI_API_KEY sur Vercel).',
    };
  }

  try {
    const response = await fetch(buildGoogleGeminiUrl(apiKey), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
      }),
    });

    const text = await response.text();
    return parseGoogleGeminiHttpResponse(response.status, response.ok, text);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erreur réseau inattendue.';
    return {
      ok: false,
      error: `Erreur Google - Code : 0 - ${msg.slice(0, 300)}`,
    };
  }
}
