import { validateProjectFileSize } from './robotixLogic';

export const BOOTSTRAP_ADMIN_EMAIL = 'mustaphasoufisme@gmail.com';
export const BOOTSTRAP_ADMIN_UID = '8mDHopSmlbbjy9hb6sWzVdhXWDb2';

export function isPinnedBootstrapAdmin(
  uid: string | null | undefined,
  email: string | null | undefined
): boolean {
  return (
    String(uid ?? '').trim() === BOOTSTRAP_ADMIN_UID &&
    normalizeEmail(email) === BOOTSTRAP_ADMIN_EMAIL
  );
}

export const ATELIER_FILE_ACCEPT_ATTR =
  '.sb3,.pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.ppt,.pptx,.zip';

const ALLOWED_ATELIER_EXTENSIONS = new Set([
  '.sb3',
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.zip',
]);

const DANGEROUS_EXTENSIONS = new Set([
  '.html',
  '.htm',
  '.xhtml',
  '.svg',
  '.svgz',
  '.js',
  '.mjs',
  '.cjs',
  '.jsx',
  '.ts',
  '.tsx',
  '.php',
  '.py',
  '.rb',
  '.sh',
  '.bash',
  '.bat',
  '.cmd',
  '.ps1',
  '.exe',
  '.msi',
  '.dll',
  '.scr',
  '.jar',
]);

const DANGEROUS_MIME_TYPES = new Set([
  'text/html',
  'application/xhtml+xml',
  'image/svg+xml',
  'application/javascript',
  'text/javascript',
  'application/ecmascript',
  'application/x-msdownload',
  'application/x-sh',
]);

export interface RoleResolutionInput {
  user: {
    uid: string;
    email?: string | null;
    emailVerified?: boolean;
  } | null;
  tokenClaims?: Record<string, unknown> | null;
  adminDocExists?: boolean;
  profDocExists?: boolean;
}

export interface RoleResolutionResult {
  authorized: boolean;
  role: 'admin' | 'prof' | null;
  email: string;
  reason?: string;
}

export function normalizeEmail(email: string | null | undefined): string {
  return String(email ?? '').trim().toLowerCase();
}

/**
 * Vérifie strictement côté client/UI si un utilisateur Firebase connecté dispose
 * bien d'un rôle Administrateur ou Professeur vérifié.
 * Refuse tout compte Google non vérifié ou non autorisé.
 */
export function resolveAuthorizedProfOrAdmin(
  input: RoleResolutionInput
): RoleResolutionResult {
  const user = input.user;
  if (!user || !user.uid) {
    return {
      authorized: false,
      role: null,
      email: '',
      reason: 'Aucun compte Google connecté.',
    };
  }

  const email = normalizeEmail(user.email);
  if (!email) {
    return {
      authorized: false,
      role: null,
      email: '',
      reason: 'Adresse e-mail absente.',
    };
  }

  // Autorise explicitement le compte administrateur épinglé (UID Firebase unique + e-mail exact),
  // même pour une connexion e-mail/mot de passe dont email_verified n'est pas encore à true.
  if (isPinnedBootstrapAdmin(user.uid, email)) {
    return { authorized: true, role: 'admin', email };
  }

  if (user.emailVerified !== true) {
    return {
      authorized: false,
      role: null,
      email,
      reason: "L'adresse e-mail doit être vérifiée pour accéder à l'espace Professeur.",
    };
  }

  const claims = input.tokenClaims ?? {};
  const claimRole = typeof claims.role === 'string' ? claims.role.toLowerCase() : '';

  if (
    email === BOOTSTRAP_ADMIN_EMAIL ||
    claimRole === 'admin' ||
    claims.admin === true ||
    input.adminDocExists === true
  ) {
    return { authorized: true, role: 'admin', email };
  }

  if (
    claimRole === 'prof' ||
    claims.prof === true ||
    input.profDocExists === true
  ) {
    return { authorized: true, role: 'prof', email };
  }

  return {
    authorized: false,
    role: null,
    email,
    reason:
      "Accès refusé : ce compte Google n'est pas autorisé comme Professeur ou Administrateur sur ROBOTIX.",
  };
}

export interface SanitizeUrlOptions {
  allowRelativePath?: boolean;
  allowSafeDataUrl?: boolean;
  allowBinaryDownloadDataUrl?: boolean;
  allowBlobUrl?: boolean;
  allowHttpLocalhost?: boolean;
}

const SAFE_IMAGE_DATA_URL_RE =
  /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;
const SAFE_PDF_DATA_URL_RE =
  /^data:application\/pdf;base64,[A-Za-z0-9+/=]+$/i;
const SAFE_BINARY_DOWNLOAD_DATA_URL_RE =
  /^data:application\/(octet-stream|zip|x-zip-compressed|x\.scratch\.sb3|pdf|msword|vnd\.ms-powerpoint|vnd\.openxmlformats-officedocument\.[a-z0-9.\-]+);base64,[A-Za-z0-9+/=]+$/i;

/**
 * Neutralise les schémas dangereux (javascript:, vbscript:, data:text/html, data:image/svg+xml)
 * avant toute injection dans <a href>, <img src> ou <iframe src>.
 */
export function sanitizeSafeUrl(
  rawUrl: string | null | undefined,
  options: SanitizeUrlOptions = {}
): string {
  const trimmed = String(rawUrl ?? '').replace(/[\u0000-\u001F\u007F]/g, '').trim();
  if (!trimmed) return '';

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:') ||
    lower.startsWith('data:text/html') ||
    lower.startsWith('data:image/svg+xml')
  ) {
    return '';
  }

  if (options.allowRelativePath !== false && trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  if (options.allowBlobUrl && lower.startsWith('blob:')) {
    return trimmed;
  }

  if (options.allowSafeDataUrl) {
    if (SAFE_IMAGE_DATA_URL_RE.test(trimmed) || SAFE_PDF_DATA_URL_RE.test(trimmed)) {
      return trimmed;
    }
  }

  if (options.allowBinaryDownloadDataUrl) {
    if (
      SAFE_IMAGE_DATA_URL_RE.test(trimmed) ||
      SAFE_BINARY_DOWNLOAD_DATA_URL_RE.test(trimmed)
    ) {
      return trimmed;
    }
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    if (
      options.allowHttpLocalhost &&
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return parsed.toString();
    }
  } catch {
    return '';
  }

  return '';
}

export function escapeHtml(input: string): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/`/g, '&#96;');
}

export function stripControlChars(input: string | null | undefined): string {
  return String(input ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
}

export function clampString(input: string | null | undefined, maxLength: number): string {
  return stripControlChars(input).trim().slice(0, Math.max(0, maxLength));
}

export function sanitizePromptInput(input: string | null | undefined, maxLength = 2000): string {
  return clampString(input, maxLength)
    .replace(/<\|im_start\|>|<\|im_end\|>|```system/gi, '')
    .trim();
}

export function validateProjectUploadFile(
  fileName: string,
  sizeBytes: number,
  mimeType: string,
  hasBase64Photo: boolean
): { ok: true; fileName: string; sizeKb: number } | { ok: false; error: string } {
  const cleanName = clampString(fileName, 180).replace(/[/\\]/g, '_');
  if (!cleanName) {
    return { ok: false, error: 'Nom de fichier invalide.' };
  }

  const lowerName = cleanName.toLowerCase();
  const dotIdx = lowerName.lastIndexOf('.');
  const ext = dotIdx !== -1 ? lowerName.slice(dotIdx) : '';

  if (DANGEROUS_EXTENSIONS.has(ext) || !ALLOWED_ATELIER_EXTENSIONS.has(ext)) {
    return {
      ok: false,
      error:
        'Format de fichier refusé pour sécurité. Formats autorisés : .sb3, PDF, PNG, JPG, WEBP, Word, PowerPoint ou ZIP.',
    };
  }

  const normalizedMime = String(mimeType ?? '').trim().toLowerCase();
  if (normalizedMime && DANGEROUS_MIME_TYPES.has(normalizedMime)) {
    return {
      ok: false,
      error: 'Type MIME dangereux refusé (HTML, SVG actif ou script exécutable).',
    };
  }

  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { ok: false, error: 'Le fichier sélectionné est vide.' };
  }

  const sizeCheck = validateProjectFileSize(sizeBytes, hasBase64Photo);
  if (!sizeCheck.ok) {
    return {
      ok: false,
      error: sizeCheck.error || 'Fichier trop volumineux pour Firestore.',
    };
  }

  return { ok: true, fileName: cleanName, sizeKb: sizeCheck.sizeKb };
}

export function validateImageUploadMeta(
  fileName: string,
  sizeBytes: number,
  mimeType: string
): { ok: true } | { ok: false; error: string } {
  const lowerName = String(fileName ?? '').trim().toLowerCase();
  const lowerMime = String(mimeType ?? '').trim().toLowerCase();
  if (lowerName.endsWith('.svg') || lowerName.endsWith('.svgz') || lowerMime === 'image/svg+xml') {
    return {
      ok: false,
      error: 'Les images SVG ne sont pas autorisées pour des raisons de sécurité. Utilise PNG, JPG ou WEBP.',
    };
  }
  if (lowerMime && !lowerMime.startsWith('image/')) {
    return { ok: false, error: 'Seules les images PNG, JPG ou WEBP sont autorisées.' };
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > 10 * 1024 * 1024) {
    return { ok: false, error: "L'image doit être non vide et inférieure à 10 Mo." };
  }
  return { ok: true };
}

export function validatePdfUploadMeta(
  fileName: string,
  sizeBytes: number,
  mimeType: string
): { ok: true } | { ok: false; error: string } {
  const lowerName = String(fileName ?? '').trim().toLowerCase();
  const lowerMime = String(mimeType ?? '').trim().toLowerCase();
  if (!lowerName.endsWith('.pdf') && lowerMime !== 'application/pdf') {
    return { ok: false, error: 'Seuls les fichiers PDF valides (.pdf) sont autorisés.' };
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { ok: false, error: 'Le fichier PDF sélectionné est vide.' };
  }
  return { ok: true };
}

export interface HumanCheckInput {
  honeypotValue?: string | null;
  formLoadedAtMs?: number | null;
  nowMs?: number;
  minDelayMs?: number;
}

export function validateHumanSubmission(
  input: HumanCheckInput
): { ok: true } | { ok: false; error: string } {
  if (String(input.honeypotValue ?? '').trim().length > 0) {
    return {
      ok: false,
      error: 'Soumission automatisée bloquée par la protection anti-bot.',
    };
  }

  const now = input.nowMs ?? Date.now();
  const minDelay = input.minDelayMs ?? 1200;
  if (
    typeof input.formLoadedAtMs === 'number' &&
    Number.isFinite(input.formLoadedAtMs) &&
    now - input.formLoadedAtMs < minDelay
  ) {
    return {
      ok: false,
      error: 'Envoi trop rapide détecté. Patiente une seconde et réessaie.',
    };
  }

  return { ok: true };
}
