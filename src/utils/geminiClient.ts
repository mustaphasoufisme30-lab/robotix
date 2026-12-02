import {
  parseGoogleGeminiHttpResponse,
  type SafeGeminiParseResult,
} from './robotixLogic';

export type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

const PRIMARY_MODEL = 'gemini-2.0-flash';
const RETRY_ON_404_MODEL = 'gemini-2.5-flash';

export function getGoogleGeminiApiKey(): string {
  const apiKey =
    import.meta.env.VITE_GEMINI_API_KEY ||
    import.meta.env.VITE_API_KEY ||
    import.meta.env.GEMINI_API_KEY ||
    import.meta.env.gemini_api_key ||
    '';
  return String(apiKey).trim();
}

function buildGoogleGeminiUrl(model: string, apiKey: string): string {
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
}

/**
 * Appelle directement l'API Google Generative Language depuis le navigateur (compatible Vercel statique).
 * Essaie d'abord gemini-2.0-flash, puis réessaie automatiquement avec gemini-2.5-flash en cas de 404.
 */
export async function callGoogleGemini(
  parts: GeminiPart[]
): Promise<SafeGeminiParseResult> {
  const apiKey = getGoogleGeminiApiKey();
  if (!apiKey) {
    return {
      ok: false,
      error:
        'Erreur Google - Code : 400 - Clé API Gemini introuvable (vérifie VITE_GEMINI_API_KEY dans les variables d’environnement).',
    };
  }

  const body = JSON.stringify({
    contents: [{ parts }],
  });

  const executeRequest = async (model: string) => {
    const response = await fetch(buildGoogleGeminiUrl(model, apiKey), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    const text = await response.text();
    return { response, text };
  };

  try {
    let { response, text } = await executeRequest(PRIMARY_MODEL);

    if (response.status === 404) {
      const retry = await executeRequest(RETRY_ON_404_MODEL);
      response = retry.response;
      text = retry.text;
    }

    return parseGoogleGeminiHttpResponse(response.status, response.ok, text);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erreur réseau inattendue.';
    return {
      ok: false,
      error: `Erreur Google - Code : 0 - ${msg.slice(0, 300)}`,
    };
  }
}
