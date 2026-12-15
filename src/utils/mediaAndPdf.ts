import { jsPDF } from 'jspdf';
import type { ExerciseQuestion, NiveauClasse, Student } from '../types';
import { isAnswerCorrect, validateSb3File } from './robotixLogic';
import { TRANSLATIONS, type AppLang } from './i18n';
import {
  sanitizeSafeUrl,
  validateImageUploadMeta,
  validatePdfUploadMeta,
  validateProjectUploadFile,
} from './security';

/**
 * Compresse une image côté navigateur en base64 JPEG (adapté à la limite 1 Mo de Firestore, sans Firebase Storage).
 */
export function compressImageToBase64(
  file: File,
  maxDimension = 900,
  quality = 0.72
): Promise<{ dataUrl: string; mimeType: string; sizeKb: number }> {
  return new Promise((resolve, reject) => {
    const imgCheck = validateImageUploadMeta(file.name, file.size, file.type);
    if (!imgCheck.ok) {
      reject(new Error(imgCheck.error));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Impossible de lire l'image sélectionnée."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Format d'image non pris en charge."));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Impossible de compresser la photo.'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let currentQuality = quality;
        let dataUrl = canvas.toDataURL('image/jpeg', currentQuality);
        // Sécurité Firestore (< 350 Ko max par image pour garder le document léger)
        while (dataUrl.length > 460_000 && currentQuality > 0.35) {
          currentQuality -= 0.1;
          dataUrl = canvas.toDataURL('image/jpeg', currentQuality);
        }
        resolve({
          dataUrl,
          mimeType: 'image/jpeg',
          sizeKb: Math.round((dataUrl.length * 0.75) / 1024),
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Lit un PDF léger (<= 650 Ko) en Data URL base64 pour stockage direct dans Firestore.
 */
export function readSmallPdfAsDataUrl(file: File): Promise<{ dataUrl: string; sizeKb: number }> {
  return new Promise((resolve, reject) => {
    const pdfCheck = validatePdfUploadMeta(file.name, file.size, file.type);
    if (!pdfCheck.ok) {
      reject(new Error(pdfCheck.error));
      return;
    }
    const sizeKb = Math.round(file.size / 1024);
    if (file.size > 650 * 1024) {
      reject(
        new Error(
          `Ce PDF pèse ${sizeKb} Ko (limite Firestore gratuite : 650 Ko). Compresse-le ou colle directement son lien URL !`
        )
      );
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Impossible de lire le fichier PDF.'));
    reader.onload = () => {
      resolve({
        dataUrl: String(reader.result),
        sizeKb,
      });
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Lit un fichier de projet élève (Scratch .sb3, PDF, Word, PowerPoint, ZIP, etc.) en base64 Data URL pour Firestore.
 */
export function readProjectFileAsDataUrl(
  file: File,
  hasBase64Photo: boolean
): Promise<{ dataUrl: string; fileName: string; sizeKb: number }> {
  return new Promise((resolve, reject) => {
    const check = validateProjectUploadFile(
      file.name,
      file.size,
      file.type,
      hasBase64Photo
    );
    if (!check.ok) {
      reject(new Error(check.error));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Impossible de lire le fichier sélectionné.'));
    reader.onload = () => {
      resolve({
        dataUrl: String(reader.result),
        fileName: check.fileName,
        sizeKb: check.sizeKb,
      });
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Lit un fichier .sb3 TurboWarp en Data URL base64 pour envoi direct dans Firestore.
 */
export function readSb3FileAsDataUrl(
  file: File
): Promise<{ dataUrl: string; fileName: string; sizeKb: number }> {
  return new Promise((resolve, reject) => {
    const check = validateSb3File(file.name, file.size);
    if (!check.ok) {
      reject(new Error(check.error));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Impossible de lire le fichier .sb3 sélectionné.'));
    reader.onload = () => {
      resolve({
        dataUrl: String(reader.result),
        fileName: check.fileName,
        sizeKb: check.sizeKb,
      });
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Déclenche le téléchargement exact du fichier .sb3 envoyé par un élève (mobile & ordinateur).
 */
export function triggerSb3Download(fichierDataUrl: string, fichierNom: string): void {
  if (typeof document === 'undefined' || !fichierDataUrl) return;
  const trimmedName = (fichierNom || 'projet-turbowarp.sb3').trim();
  const safeFileName = trimmedName.toLowerCase().endsWith('.sb3')
    ? trimmedName
    : `${trimmedName}.sb3`;

  try {
    const commaIdx = fichierDataUrl.indexOf(',');
    if (fichierDataUrl.startsWith('data:') && commaIdx !== -1) {
      const base64 = fichierDataUrl.slice(commaIdx + 1);
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: 'application/octet-stream' });
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = safeFileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
      return;
    }
  } catch {
    // fallback direct href below
  }

  const safeFallbackUrl = sanitizeSafeUrl(fichierDataUrl, {
    allowSafeDataUrl: true,
    allowBinaryDownloadDataUrl: true,
    allowBlobUrl: true,
  });
  if (!safeFallbackUrl) return;

  const a = document.createElement('a');
  a.href = safeFallbackUrl;
  a.download = safeFileName;
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/**
 * Nettoie les emojis complexes pour un rendu propre dans jsPDF (police standard Helvetica).
 */
function cleanPdfText(input: string): string {
  return input
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '')
    .replace(/[•▪◦]/g, '-')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/—/g, '-')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ +([.,])/g, '$1')
    .replace(/^[ \t]+/gm, '')
    .replace(/[ \t]+\n/g, '\n')
    .trim();
}

/**
 * Découpe le texte d'un résumé en paragraphes propres (utilisé à l'identique sur le site et dans le PDF).
 * Garde les emojis intacts pour l'affichage web et recolle les ponctuations orphelines après retour à la ligne.
 */
export function splitResumeParagraphs(resumeText: string): string[] {
  const normalized = (resumeText || '')
    .replace(/\r\n/g, '\n')
    .replace(/\n+[ \t]*([.,;:!?])/g, '$1')
    .trim();
  if (!normalized) return [];
  const blocks = normalized
    .split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  return blocks;
}

export const RESUME_DESIGN_TOKENS = {
  titleColorHex: '#1E3A8A',
  titleColorRgb: [30, 58, 138] as const,
  subtitleColorHex: '#6B7280',
  subtitleColorRgb: [107, 114, 128] as const,
  bodyColorHex: '#1F2937',
  bodyColorRgb: [31, 41, 55] as const,
  cardBgHex: '#FFFBEB',
  cardBgRgb: [255, 251, 235] as const,
  cardBorderHex: '#FDE68A',
  cardBorderRgb: [253, 230, 138] as const,
  pdfMarginMm: 20,
  pdfTitlePt: 22,
  pdfSubtitlePt: 10,
  pdfBodyPt: 14.5,
  pdfLineHeightFactor: 1.7,
  pdfParagraphGapMm: 4.2,
  pdfImageMaxWidthPx: 500,
  pdfImageRadiusPx: 12,
  pdfImageGapPx: 16,
  pdfCaptionPx: 11,
  pdfFooterText: 'Prof MAHFOUD Mustapha',
};

export const PHOTO_LOAD_ERROR_MESSAGE = 'Photo non chargée, réessayez';

export interface ResumeImageInput {
  src: string;
  name?: string;
}

export interface PdfResumeImageAsset {
  dataUrl: string;
  name: string;
  naturalWidth: number;
  naturalHeight: number;
  format: 'PNG' | 'JPEG';
}

/**
 * Détermine si un fichier joint de résumé est une image à intégrer dans le PDF.
 */
export function isResumeImageFile(
  url?: string,
  fileType?: 'pdf' | 'image' | 'url' | ''
): boolean {
  const trimmed = (url ?? '').trim();
  if (!trimmed) return false;
  if (fileType === 'image') return true;
  if (trimmed.startsWith('data:image/')) return true;
  if (fileType !== 'pdf' && /\.(png|jpe?g|webp|gif)(\?|$)/i.test(trimmed)) return true;
  return false;
}

/**
 * Extrait la liste ordonnée des photos d'une leçon pour les intégrer dans le PDF dans le même ordre que sur le site.
 */
export function extractResumeImagesForPdf(lesson: {
  resumePDF_URL?: string;
  resumeFileName?: string;
  resumeFileType?: 'pdf' | 'image' | 'url' | '';
  resumeImages?: ResumeImageInput[];
}): ResumeImageInput[] {
  const result: ResumeImageInput[] = [];
  if (Array.isArray(lesson.resumeImages)) {
    for (const img of lesson.resumeImages) {
      if (img && typeof img.src === 'string' && img.src.trim()) {
        result.push({ src: img.src.trim(), name: img.name?.trim() || 'image.jpg' });
      }
    }
  }
  if (isResumeImageFile(lesson.resumePDF_URL, lesson.resumeFileType)) {
    const src = (lesson.resumePDF_URL ?? '').trim();
    if (!result.some((r) => r.src === src)) {
      result.push({
        src,
        name: lesson.resumeFileName?.trim() || 'image.jpg',
      });
    }
  }
  return result;
}

/**
 * Calcule la taille finale (en mm) d'une photo dans le PDF du résumé :
 * largeur 100% de la carte, max-width 500px, hauteur proportionnelle sans déformation,
 * et réduction proportionnelle si nécessaire pour ne jamais dépasser la hauteur utile d'une page.
 */
export function computeResumePdfImageDimensionsMm(
  naturalWidth: number,
  naturalHeight: number,
  cardWidthMm: number,
  maxUsableHeightMm: number,
  maxWidthPx = RESUME_DESIGN_TOKENS.pdfImageMaxWidthPx
): { widthMm: number; heightMm: number } {
  if (
    !Number.isFinite(naturalWidth) ||
    !Number.isFinite(naturalHeight) ||
    naturalWidth <= 0 ||
    naturalHeight <= 0 ||
    !Number.isFinite(cardWidthMm) ||
    cardWidthMm <= 0 ||
    !Number.isFinite(maxUsableHeightMm) ||
    maxUsableHeightMm <= 0
  ) {
    return { widthMm: 0, heightMm: 0 };
  }

  const maxWidthMm = Math.min(cardWidthMm, (maxWidthPx * 25.4) / 96);
  let widthMm = maxWidthMm;
  let heightMm = widthMm * (naturalHeight / naturalWidth);

  if (heightMm > maxUsableHeightMm) {
    const scale = maxUsableHeightMm / heightMm;
    heightMm = maxUsableHeightMm;
    widthMm = widthMm * scale;
  }

  return { widthMm, heightMm };
}

/**
 * Charge une photo du résumé côté navigateur et applique un cadrage à coins arrondis (12px)
 * sur un canvas blanc afin qu'elle s'intègre fidèlement dans le PDF.
 * Rejette avec "Photo non chargée, réessayez" si l'image ne peut pas être chargée.
 */
export async function loadResumeImageForPdf(
  input: ResumeImageInput
): Promise<PdfResumeImageAsset> {
  const src = (input.src || '').trim();
  const name = (input.name || 'image.jpg').trim();

  if (!src) {
    throw new Error(PHOTO_LOAD_ERROR_MESSAGE);
  }
  if (typeof window === 'undefined' || typeof Image === 'undefined' || typeof document === 'undefined') {
    throw new Error(PHOTO_LOAD_ERROR_MESSAGE);
  }

  const renderImageWithRoundedCorners = (img: HTMLImageElement): PdfResumeImageAsset => {
    const naturalWidth = img.naturalWidth || img.width;
    const naturalHeight = img.naturalHeight || img.height;
    if (!naturalWidth || !naturalHeight) {
      throw new Error(PHOTO_LOAD_ERROR_MESSAGE);
    }

    // Limiter la résolution max du canvas à 1400px pour rester rapide et léger sur téléphone
    const maxCanvasSide = 1400;
    let outW = naturalWidth;
    let outH = naturalHeight;
    if (outW > maxCanvasSide || outH > maxCanvasSide) {
      if (outW >= outH) {
        outH = Math.round((outH * maxCanvasSide) / outW);
        outW = maxCanvasSide;
      } else {
        outW = Math.round((outW * maxCanvasSide) / outH);
        outH = maxCanvasSide;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error(PHOTO_LOAD_ERROR_MESSAGE);
    }

    // Rayon visuel proportionnel à 12px pour une largeur affichée de 500px
    const radiusPx = Math.min(
      outW / 2,
      outH / 2,
      (RESUME_DESIGN_TOKENS.pdfImageRadiusPx * outW) / RESUME_DESIGN_TOKENS.pdfImageMaxWidthPx
    );

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, outW, outH);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(radiusPx, 0);
    ctx.lineTo(outW - radiusPx, 0);
    ctx.quadraticCurveTo(outW, 0, outW, radiusPx);
    ctx.lineTo(outW, outH - radiusPx);
    ctx.quadraticCurveTo(outW, outH, outW - radiusPx, outH);
    ctx.lineTo(radiusPx, outH);
    ctx.quadraticCurveTo(0, outH, 0, outH - radiusPx);
    ctx.lineTo(0, radiusPx);
    ctx.quadraticCurveTo(0, 0, radiusPx, 0);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(img, 0, 0, outW, outH);
    ctx.restore();

    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    if (!dataUrl || !dataUrl.startsWith('data:image/')) {
      throw new Error(PHOTO_LOAD_ERROR_MESSAGE);
    }

    return {
      dataUrl,
      name,
      naturalWidth: outW,
      naturalHeight: outH,
      format: 'JPEG',
    };
  };

  const loadHtmlImage = (imgSrc: string, useCors: boolean): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
      let settled = false;
      const done = (fn: () => void) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeoutId);
        fn();
      };
      const timeoutId = window.setTimeout(
        () => done(() => reject(new Error(PHOTO_LOAD_ERROR_MESSAGE))),
        10_000
      );

      const img = new Image();
      if (useCors && !imgSrc.startsWith('data:')) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => {
        if (typeof img.decode === 'function') {
          img
            .decode()
            .then(() => done(() => resolve(img)))
            .catch(() => done(() => resolve(img)));
        } else {
          done(() => resolve(img));
        }
      };
      img.onerror = () => done(() => reject(new Error(PHOTO_LOAD_ERROR_MESSAGE)));
      img.src = imgSrc;
    });

  try {
    const img = await loadHtmlImage(src, !src.startsWith('data:'));
    return renderImageWithRoundedCorners(img);
  } catch {
    // Secours pour une URL distante via fetch -> Blob -> Data URL si le chargement Image direct a échoué
    if (/^https?:\/\//i.test(src) && typeof fetch === 'function') {
      try {
        const res = await fetch(src, { mode: 'cors' });
        if (!res.ok) throw new Error(PHOTO_LOAD_ERROR_MESSAGE);
        const blob = await res.blob();
        const blobDataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error(PHOTO_LOAD_ERROR_MESSAGE));
          reader.onload = () => resolve(String(reader.result));
          reader.readAsDataURL(blob);
        });
        const img = await loadHtmlImage(blobDataUrl, false);
        return renderImageWithRoundedCorners(img);
      } catch {
        throw new Error(PHOTO_LOAD_ERROR_MESSAGE);
      }
    }
    throw new Error(PHOTO_LOAD_ERROR_MESSAGE);
  }
}

/**
 * Charge toutes les photos du résumé et garantit qu'elles sont 100 % prêtes avant génération du PDF.
 * Si une seule photo échoue, rejette avec "Photo non chargée, réessayez".
 */
export async function loadAllResumeImagesForPdf(
  images: ResumeImageInput[],
  loader: (input: ResumeImageInput) => Promise<PdfResumeImageAsset> = loadResumeImageForPdf
): Promise<PdfResumeImageAsset[]> {
  if (!images || images.length === 0) return [];
  const loaded: PdfResumeImageAsset[] = [];
  for (const img of images) {
    try {
      const asset = await loader(img);
      if (!asset || !asset.dataUrl || asset.naturalWidth <= 0 || asset.naturalHeight <= 0) {
        throw new Error(PHOTO_LOAD_ERROR_MESSAGE);
      }
      loaded.push(asset);
    } catch {
      throw new Error(PHOTO_LOAD_ERROR_MESSAGE);
    }
  }
  return loaded;
}

/**
 * Découpe une chaîne de texte pour jsPDF sans jamais couper ni dépasser la largeur maximale,
 * même en présence d'un mot ou d'un lien très long sans espace.
 */
function wrapPdfTextSafely(doc: jsPDF, text: string, maxWidthMm: number): string[] {
  const rawLines = doc.splitTextToSize(text, maxWidthMm) as string[];
  const safeLines: string[] = [];
  for (const line of rawLines) {
    if (doc.getTextWidth(line) <= maxWidthMm + 0.2) {
      safeLines.push(line);
      continue;
    }
    // Découpage caractère par caractère uniquement si un mot unique est plus large que la colonne
    let chunk = '';
    for (const ch of line) {
      if (chunk && doc.getTextWidth(chunk + ch) > maxWidthMm) {
        safeLines.push(chunk);
        chunk = ch;
      } else {
        chunk += ch;
      }
    }
    if (chunk) safeLines.push(chunk);
  }
  return safeLines;
}

export const SCHOOL_LOGO_PATH = '/logo-ecole.png';
export const SCHOOL_LOGO_TARGET_WIDTH_PX = 120;
export const SCHOOL_HEADER_TITLE = 'Groupe Scolaire Jail Al Amal - Fès';
export const SCHOOL_HEADER_SUBTITLE = 'ROBOTIX - Suivi Scolaire';

export interface PdfLogoAsset {
  dataUrl: string;
  naturalWidth: number;
  naturalHeight: number;
  format?: 'PNG' | 'JPEG';
}

let cachedSchoolLogo: PdfLogoAsset | null | undefined;

/**
 * Convertit une largeur cible en pixels (96 DPI) en millimètres tout en préservant
 * strictement les proportions naturelles du logo (aucune déformation).
 */
export function computePdfLogoDimensionsMm(
  naturalWidth: number,
  naturalHeight: number,
  targetWidthPx = SCHOOL_LOGO_TARGET_WIDTH_PX
): { widthMm: number; heightMm: number } {
  if (
    !Number.isFinite(naturalWidth) ||
    !Number.isFinite(naturalHeight) ||
    naturalWidth <= 0 ||
    naturalHeight <= 0 ||
    !Number.isFinite(targetWidthPx) ||
    targetWidthPx <= 0
  ) {
    return { widthMm: 0, heightMm: 0 };
  }
  const widthMm = (targetWidthPx * 25.4) / 96;
  const heightMm = widthMm * (naturalHeight / naturalWidth);
  return { widthMm, heightMm };
}

/**
 * Charge le logo de l'école (/logo-ecole.png) côté navigateur et le convertit
 * en PNG Data URL via canvas (fonctionne même si le fichier est encodé en JPEG ou PNG).
 * Retourne null sans jamais planter si le logo est introuvable.
 */
export async function loadSchoolLogoForPdf(
  logoPath = SCHOOL_LOGO_PATH
): Promise<PdfLogoAsset | null> {
  if (logoPath === SCHOOL_LOGO_PATH && cachedSchoolLogo) {
    return cachedSchoolLogo;
  }
  if (typeof window === 'undefined' || typeof Image === 'undefined' || typeof document === 'undefined') {
    return null;
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (asset: PdfLogoAsset | null) => {
      if (settled) return;
      settled = true;
      if (logoPath === SCHOOL_LOGO_PATH && asset) {
        cachedSchoolLogo = asset;
      }
      resolve(asset);
    };

    const timeoutId = window.setTimeout(() => finish(null), 4000);

    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        window.clearTimeout(timeoutId);
        try {
          const naturalWidth = img.naturalWidth || img.width;
          const naturalHeight = img.naturalHeight || img.height;
          if (!naturalWidth || !naturalHeight) {
            finish(null);
            return;
          }
          const canvas = document.createElement('canvas');
          canvas.width = naturalWidth;
          canvas.height = naturalHeight;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            finish(null);
            return;
          }
          ctx.drawImage(img, 0, 0, naturalWidth, naturalHeight);
          const dataUrl = canvas.toDataURL('image/png');
          finish({
            dataUrl,
            naturalWidth,
            naturalHeight,
            format: 'PNG',
          });
        } catch {
          finish(null);
        }
      };
      img.onerror = () => {
        window.clearTimeout(timeoutId);
        finish(null);
      };
      img.src = logoPath;
    } catch {
      window.clearTimeout(timeoutId);
      finish(null);
    }
  });
}

/**
 * Dessine l'en-tête centré de l'école en haut de chaque PDF :
 * logo proportionnel (120px de large), nom en gras, sous-titre ROBOTIX, puis ligne grise.
 * Retourne la position Y (en mm) où commence le contenu normal du PDF.
 */
export function drawSchoolPdfHeader(
  doc: jsPDF,
  options: { margin: number; logo: PdfLogoAsset | null }
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const { margin, logo } = options;
  let y = 10;

  if (logo && logo.dataUrl) {
    const { widthMm, heightMm } = computePdfLogoDimensionsMm(
      logo.naturalWidth,
      logo.naturalHeight,
      SCHOOL_LOGO_TARGET_WIDTH_PX
    );
    if (widthMm > 0 && heightMm > 0) {
      const logoX = (pageWidth - widthMm) / 2;
      try {
        doc.addImage(logo.dataUrl, logo.format ?? 'PNG', logoX, y, widthMm, heightMm);
        y += heightMm + 4;
      } catch {
        // Si le logo est invalide ou illisible, on continue sans planter
      }
    }
  }

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(SCHOOL_HEADER_TITLE, pageWidth / 2, y + 3.5, { align: 'center' });
  y += 8;

  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(SCHOOL_HEADER_SUBTITLE, pageWidth / 2, y + 2, { align: 'center' });
  y += 5.5;

  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.4);
  doc.line(margin, y, pageWidth - margin, y);
  doc.setLineWidth(0.2);

  return y + 5;
}

/**
 * Dessine le pied de page "Prof MAHFOUD Mustapha" sur chaque page du PDF du résumé.
 */
function drawResumePdfFooters(doc: jsPDF, margin: number): void {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const lineY = pageHeight - 14.5;
  const textY = pageHeight - 9.5;

  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(margin, lineY, pageWidth - margin, lineY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...RESUME_DESIGN_TOKENS.subtitleColorRgb);
    doc.text(RESUME_DESIGN_TOKENS.pdfFooterText, pageWidth / 2, textY, { align: 'center' });
  }
}

export interface PdfArabicTextPageAsset {
  dataUrl: string;
  heightMm: number;
}

/**
 * Rend le titre, le sous-titre et la carte #FFFBEB d'un résumé en ARABE (RTL) sur des canvas haute résolution
 * via la police Cairo du navigateur afin de garantir une liaison arabe parfaite dans jsPDF.
 */
async function renderArabicResumePagesToCanvas(params: {
  lessonTitle: string;
  niveau: NiveauClasse;
  resumeText: string;
  contentWidthMm: number;
  firstPageMaxHeightMm: number;
  continuationPageMaxHeightMm: number;
  hasImages: boolean;
}): Promise<PdfArabicTextPageAsset[]> {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return [];
  }

  // Attendre que Cairo soit chargée avant de dessiner sur le canvas (timeout 2s)
  try {
    if (document.fonts?.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => window.setTimeout(resolve, 2000)),
      ]);
    }
  } catch {
    // Continue with available system Arabic font if FontFaceSet fails
  }

  const pxPerMm = 96 / 25.4;
  const scale = 2.5; // Haute résolution pour texte net à l'impression
  const widthCssPx = params.contentWidthMm * pxPerMm;
  const fontFamily = '"Cairo", "Tahoma", "Arial", sans-serif';

  const measureCanvas = document.createElement('canvas');
  measureCanvas.width = Math.ceil(widthCssPx * scale);
  measureCanvas.height = 100;
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) return [];

  const stripComplexEmoji = (s: string) =>
    s.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '').trim();

  const wrapCanvasText = (
    ctx: CanvasRenderingContext2D,
    text: string,
    maxPx: number
  ): string[] => {
    const words = text.split(/\s+/).filter(Boolean);
    if (words.length === 0) return [];
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxPx) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
    return lines;
  };

  const titleText = TRANSLATIONS.ar.resumePdfTitle;
  const subtitleText = TRANSLATIONS.ar.resumePdfSubtitle(
    stripComplexEmoji(params.lessonTitle || ''),
    params.niveau
  );
  const rawParagraphs = splitResumeParagraphs(params.resumeText || '')
    .map((p) => stripComplexEmoji(p))
    .filter((p) => p.length > 0);
  const shouldRenderCard = rawParagraphs.length > 0 || !params.hasImages;
  const finalParagraphs =
    rawParagraphs.length > 0 ? rawParagraphs : [TRANSLATIONS.ar.resumePdfEmptyFallback];

  const titleFontPx = 25;
  const titleLineH = 34;
  const subFontPx = 13.5;
  const subLineH = 20;
  const bodyFontPx = 18.5;
  const bodyLineH = Math.round(bodyFontPx * 1.75);
  const paraGapPx = 12;
  const cardPadX = 24;
  const cardPadY = 22;
  const headerGapPx = 14;

  mCtx.font = `800 ${titleFontPx}px ${fontFamily}`;
  const titleLines = wrapCanvasText(mCtx, titleText, widthCssPx);

  mCtx.font = `600 ${subFontPx}px ${fontFamily}`;
  const subLines = wrapCanvasText(mCtx, subtitleText, widthCssPx);

  const headerBlockPx =
    titleLines.length * titleLineH + 4 + subLines.length * subLineH + headerGapPx;

  interface ArabicLineItem {
    text: string;
    gapBeforePx: number;
  }
  const allBodyItems: ArabicLineItem[] = [];
  if (shouldRenderCard) {
    mCtx.font = `600 ${bodyFontPx}px ${fontFamily}`;
    const bodyMaxPx = widthCssPx - cardPadX * 2;
    finalParagraphs.forEach((para, pIdx) => {
      const wrapped = wrapCanvasText(mCtx, para, bodyMaxPx);
      wrapped.forEach((line, lIdx) => {
        allBodyItems.push({
          text: line,
          gapBeforePx: pIdx > 0 && lIdx === 0 ? paraGapPx : 0,
        });
      });
    });
  }

  // Pagination des lignes dans des blocs canvas adaptés aux marges A4
  const pagesSpec: { includeHeader: boolean; items: ArabicLineItem[] }[] = [];
  const firstMaxPx = Math.max(180, params.firstPageMaxHeightMm * pxPerMm);
  const contMaxPx = Math.max(220, params.continuationPageMaxHeightMm * pxPerMm);

  if (!shouldRenderCard) {
    pagesSpec.push({ includeHeader: true, items: [] });
  } else {
    let includeHeader = true;
    let currentItems: ArabicLineItem[] = [];
    let currentCardBodyPx = 0;

    for (const item of allBodyItems) {
      const gap = currentItems.length === 0 ? 0 : item.gapBeforePx;
      const limitPx = includeHeader ? firstMaxPx : contMaxPx;
      const topUsedPx = includeHeader ? headerBlockPx : 0;
      const nextTotalPx = topUsedPx + cardPadY * 2 + currentCardBodyPx + gap + bodyLineH;

      if (currentItems.length > 0 && nextTotalPx > limitPx) {
        pagesSpec.push({ includeHeader, items: currentItems });
        includeHeader = false;
        currentItems = [{ text: item.text, gapBeforePx: 0 }];
        currentCardBodyPx = bodyLineH;
      } else {
        currentItems.push({ text: item.text, gapBeforePx: gap });
        currentCardBodyPx += gap + bodyLineH;
      }
    }
    if (currentItems.length > 0) {
      pagesSpec.push({ includeHeader, items: currentItems });
    }
  }

  const renderedPages: PdfArabicTextPageAsset[] = [];

  for (const spec of pagesSpec) {
    const bodyHeightPx = spec.items.reduce(
      (acc, it, idx) => acc + (idx === 0 ? 0 : it.gapBeforePx) + bodyLineH,
      0
    );
    const cardHeightPx = spec.items.length > 0 ? cardPadY * 2 + bodyHeightPx : 0;
    const totalCssH =
      (spec.includeHeader ? headerBlockPx : 0) + cardHeightPx + 4;

    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(widthCssPx * scale);
    canvas.height = Math.ceil(totalCssH * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.scale(scale, scale);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, widthCssPx, totalCssH);
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';

    let yPx = 0;

    if (spec.includeHeader) {
      ctx.font = `800 ${titleFontPx}px ${fontFamily}`;
      ctx.fillStyle = RESUME_DESIGN_TOKENS.titleColorHex;
      for (const tLine of titleLines) {
        ctx.fillText(tLine, widthCssPx - 2, yPx);
        yPx += titleLineH;
      }
      yPx += 4;

      ctx.font = `600 ${subFontPx}px ${fontFamily}`;
      ctx.fillStyle = RESUME_DESIGN_TOKENS.subtitleColorHex;
      for (const sLine of subLines) {
        ctx.fillText(sLine, widthCssPx - 2, yPx);
        yPx += subLineH;
      }
      yPx += headerGapPx;
    }

    if (spec.items.length > 0) {
      const r = 14;
      const x0 = 1;
      const w = widthCssPx - 2;
      const h = cardHeightPx;

      ctx.beginPath();
      ctx.moveTo(x0 + r, yPx);
      ctx.lineTo(x0 + w - r, yPx);
      ctx.quadraticCurveTo(x0 + w, yPx, x0 + w, yPx + r);
      ctx.lineTo(x0 + w, yPx + h - r);
      ctx.quadraticCurveTo(x0 + w, yPx + h, x0 + w - r, yPx + h);
      ctx.lineTo(x0 + r, yPx + h);
      ctx.quadraticCurveTo(x0, yPx + h, x0, yPx + h - r);
      ctx.lineTo(x0, yPx + r);
      ctx.quadraticCurveTo(x0, yPx, x0 + r, yPx);
      ctx.closePath();

      ctx.fillStyle = RESUME_DESIGN_TOKENS.cardBgHex;
      ctx.fill();
      ctx.strokeStyle = RESUME_DESIGN_TOKENS.cardBorderHex;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.font = `600 ${bodyFontPx}px ${fontFamily}`;
      ctx.fillStyle = RESUME_DESIGN_TOKENS.bodyColorHex;

      let textYPx = yPx + cardPadY;
      spec.items.forEach((it, idx) => {
        if (idx > 0 && it.gapBeforePx > 0) {
          textYPx += it.gapBeforePx;
        }
        ctx.fillText(it.text, x0 + w - cardPadX, textYPx);
        textYPx += bodyLineH;
      });
    }

    renderedPages.push({
      dataUrl: canvas.toDataURL('image/png'),
      heightMm: totalCssH / pxPerMm,
    });
  }

  return renderedPages;
}

export function buildResumePdfDoc(
  params: {
    schoolName: string;
    lessonTitle: string;
    niveau: NiveauClasse;
    resumeText: string;
    lang?: AppLang;
  },
  logo: PdfLogoAsset | null = null,
  loadedImages: PdfResumeImageAsset[] = [],
  arabicTextPages: PdfArabicTextPageAsset[] = []
): jsPDF {
  const lang: AppLang = params.lang ?? 'fr';
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = RESUME_DESIGN_TOKENS.pdfMarginMm; // 20mm de chaque côté
  const contentWidth = pageWidth - margin * 2; // 170mm sur A4
  const bottomLimitY = pageHeight - margin; // 20mm en bas (laisse place au pied de page)

  const headerEndY = drawSchoolPdfHeader(doc, { margin, logo });

  let cursorY = headerEndY + 4;
  let renderedTextSection = false;

  if (lang === 'ar' && arabicTextPages.length > 0) {
    // Rendu arabe RTL haute résolution (police Cairo reliée + carte #FFFBEB)
    arabicTextPages.forEach((pageImg, idx) => {
      if (idx > 0) {
        doc.addPage();
        cursorY = margin;
      }
      const maxH = bottomLimitY - cursorY;
      const drawH = Math.min(pageImg.heightMm, maxH);
      doc.addImage(pageImg.dataUrl, 'PNG', margin, cursorY, contentWidth, drawH);
      cursorY += drawH;
      renderedTextSection = true;
    });
  } else {
    // Rendu vectoriel propre (FR / EN ou secours hors-navigateur)
    const tr = TRANSLATIONS[lang === 'en' ? 'en' : 'fr'];
    let y = headerEndY + 7;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(RESUME_DESIGN_TOKENS.pdfTitlePt);
    doc.setTextColor(...RESUME_DESIGN_TOKENS.titleColorRgb);
    const titleLines = wrapPdfTextSafely(doc, tr.resumePdfTitle, contentWidth);
    const titleLineHeightMm = RESUME_DESIGN_TOKENS.pdfTitlePt * 0.352778 * 1.25;
    for (const tLine of titleLines) {
      doc.text(tLine, margin, y, { align: 'left' });
      y += titleLineHeightMm;
    }

    const cleanTitle = cleanPdfText(params.lessonTitle || '');
    const subtitleText = tr.resumePdfSubtitle(cleanTitle, params.niveau);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(RESUME_DESIGN_TOKENS.pdfSubtitlePt);
    doc.setTextColor(...RESUME_DESIGN_TOKENS.subtitleColorRgb);
    const subtitleLines = wrapPdfTextSafely(doc, subtitleText, contentWidth);
    const subtitleLineHeightMm = 5;
    y += 0.5;
    for (const sLine of subtitleLines) {
      doc.text(sLine, margin, y, { align: 'left' });
      y += subtitleLineHeightMm;
    }

    y += 4;

    const rawParagraphs = splitResumeParagraphs(params.resumeText || '');
    const cleanedParagraphs = rawParagraphs
      .map((p) => cleanPdfText(p))
      .filter((p) => p.length > 0);
    const shouldRenderTextCard = cleanedParagraphs.length > 0 || loadedImages.length === 0;

    cursorY = y;

    if (shouldRenderTextCard) {
      renderedTextSection = true;
      const finalParagraphs =
        cleanedParagraphs.length > 0 ? cleanedParagraphs : [tr.resumePdfEmptyFallback];
      const cardPaddingX = 8;
      const cardPaddingY = 8;
      const textMaxWidth = contentWidth - cardPaddingX * 2;
      const bodyFontPt = RESUME_DESIGN_TOKENS.pdfBodyPt;
      const lineHeightMm = bodyFontPt * 0.352778 * RESUME_DESIGN_TOKENS.pdfLineHeightFactor;
      const paraGapMm = RESUME_DESIGN_TOKENS.pdfParagraphGapMm;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(bodyFontPt);

      interface PdfTextItem {
        line: string;
        gapBeforeMm: number;
      }

      const allItems: PdfTextItem[] = [];
      finalParagraphs.forEach((para, pIdx) => {
        const wrapped = wrapPdfTextSafely(doc, para, textMaxWidth);
        wrapped.forEach((line, lIdx) => {
          allItems.push({
            line,
            gapBeforeMm: pIdx > 0 && lIdx === 0 ? paraGapMm : 0,
          });
        });
      });

      const pages: { cardTopY: number; items: PdfTextItem[] }[] = [];
      let currentCardTopY = y;
      let currentItems: PdfTextItem[] = [];
      let cursorHeight = cardPaddingY;

      const getMaxCardHeight = (cardTopY: number) => bottomLimitY - cardTopY;

      for (const item of allItems) {
        const gap = currentItems.length === 0 ? 0 : item.gapBeforeMm;
        const nextHeight = cursorHeight + gap + lineHeightMm;
        const maxCardH = getMaxCardHeight(currentCardTopY);

        if (currentItems.length > 0 && nextHeight + cardPaddingY > maxCardH) {
          pages.push({ cardTopY: currentCardTopY, items: currentItems });
          currentCardTopY = margin;
          currentItems = [{ line: item.line, gapBeforeMm: 0 }];
          cursorHeight = cardPaddingY + lineHeightMm;
        } else {
          currentItems.push({ line: item.line, gapBeforeMm: gap });
          cursorHeight = nextHeight;
        }
      }

      if (currentItems.length > 0) {
        pages.push({ cardTopY: currentCardTopY, items: currentItems });
      }

      pages.forEach((pageData, pageIndex) => {
        if (pageIndex > 0) {
          doc.addPage();
        }

        const totalTextHeight = pageData.items.reduce(
          (acc, it, i) => acc + (i === 0 ? 0 : it.gapBeforeMm) + lineHeightMm,
          0
        );
        const cardHeight = Math.min(
          getMaxCardHeight(pageData.cardTopY),
          cardPaddingY * 2 + totalTextHeight
        );

        doc.setFillColor(...RESUME_DESIGN_TOKENS.cardBgRgb);
        doc.setDrawColor(...RESUME_DESIGN_TOKENS.cardBorderRgb);
        doc.setLineWidth(0.35);
        doc.roundedRect(margin, pageData.cardTopY, contentWidth, cardHeight, 4, 4, 'FD');

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(bodyFontPt);
        doc.setTextColor(...RESUME_DESIGN_TOKENS.bodyColorRgb);

        let textY = pageData.cardTopY + cardPaddingY + bodyFontPt * 0.352778 * 0.85;
        pageData.items.forEach((it, idx) => {
          if (idx > 0 && it.gapBeforeMm > 0) {
            textY += it.gapBeforeMm;
          }
          doc.text(it.line, margin + cardPaddingX, textY, { align: 'left' });
          textY += lineHeightMm;
        });

        cursorY = pageData.cardTopY + cardHeight;
      });
    }
  }

  // 2) Photos du résumé dans le même ordre que sur le site (ex : mouse.jpg)
  if (loadedImages.length > 0) {
    const captionFontPt = (RESUME_DESIGN_TOKENS.pdfCaptionPx * 72) / 96; // 11px -> 8.25pt
    const captionGapMm = 2.5;
    const captionHeightMm = 4.5;
    const imageGapMm = (RESUME_DESIGN_TOKENS.pdfImageGapPx * 25.4) / 96; // 16px -> ~4.23mm
    const borderRadiusMm = (RESUME_DESIGN_TOKENS.pdfImageRadiusPx * 25.4) / 96; // 12px -> 3.175mm
    const maxSinglePageImageHeightMm =
      bottomLimitY - margin - captionGapMm - captionHeightMm - 2;

    if (renderedTextSection) {
      cursorY += 6;
    }

    loadedImages.forEach((imgAsset, idx) => {
      if (idx > 0) {
        cursorY += imageGapMm;
      }

      const { widthMm, heightMm } = computeResumePdfImageDimensionsMm(
        imgAsset.naturalWidth,
        imgAsset.naturalHeight,
        contentWidth,
        maxSinglePageImageHeightMm,
        RESUME_DESIGN_TOKENS.pdfImageMaxWidthPx
      );
      if (widthMm <= 0 || heightMm <= 0) {
        throw new Error(PHOTO_LOAD_ERROR_MESSAGE);
      }

      const captionText = cleanPdfText(imgAsset.name || 'image.jpg') || 'image.jpg';
      const totalBlockHeight = heightMm + captionGapMm + captionHeightMm;

      // Ne jamais couper une photo entre 2 pages : si elle ne rentre pas, la mettre entière sur la page suivante
      if (cursorY + totalBlockHeight > bottomLimitY) {
        doc.addPage();
        cursorY = margin;
      }

      const imgX = (pageWidth - widthMm) / 2;
      doc.addImage(imgAsset.dataUrl, imgAsset.format, imgX, cursorY, widthMm, heightMm);

      // Bordure douce arrondie (12px) autour de la photo
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.35);
      doc.roundedRect(imgX, cursorY, widthMm, heightMm, borderRadiusMm, borderRadiusMm, 'S');

      // Nom du fichier sous la photo en 11px, gris #6B7280, centré
      const captionY = cursorY + heightMm + captionGapMm + 2.5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(captionFontPt);
      doc.setTextColor(...RESUME_DESIGN_TOKENS.subtitleColorRgb);
      doc.text(captionText, pageWidth / 2, captionY, { align: 'center' });

      cursorY = cursorY + totalBlockHeight;
    });
  }

  // Pied de page "Prof MAHFOUD Mustapha" sur toutes les pages
  drawResumePdfFooters(doc, margin);

  return doc;
}

export async function downloadResumePdf(
  params: {
    schoolName: string;
    lessonTitle: string;
    niveau: NiveauClasse;
    resumeText: string;
    images?: ResumeImageInput[];
    lang?: AppLang;
  },
  options?: {
    imageLoader?: (input: ResumeImageInput) => Promise<PdfResumeImageAsset>;
    skipSave?: boolean;
  }
): Promise<jsPDF> {
  // Attendre que TOUTES les photos soient complètement chargées avant de générer le PDF.
  // Si une photo ne charge pas, lancer "Photo non chargée, réessayez" et NE PAS télécharger un PDF incomplet.
  const loadedImages = await loadAllResumeImagesForPdf(
    params.images ?? [],
    options?.imageLoader ?? loadResumeImageForPdf
  );
  const logo = await loadSchoolLogoForPdf();

  const lang: AppLang = params.lang ?? 'fr';
  let arabicTextPages: PdfArabicTextPageAsset[] = [];
  if (lang === 'ar') {
    // Estimer l'espace disponible sur la page 1 sous l'en-tête de l'école (marge 20mm)
    const estimatedLogoHeightMm = logo
      ? computePdfLogoDimensionsMm(logo.naturalWidth, logo.naturalHeight).heightMm + 4
      : 0;
    const estimatedHeaderEndY = 10 + estimatedLogoHeightMm + 8 + 5.5 + 5 + 4;
    const margin = RESUME_DESIGN_TOKENS.pdfMarginMm;
    arabicTextPages = await renderArabicResumePagesToCanvas({
      lessonTitle: params.lessonTitle,
      niveau: params.niveau,
      resumeText: params.resumeText,
      contentWidthMm: 210 - margin * 2,
      firstPageMaxHeightMm: 297 - estimatedHeaderEndY - margin,
      continuationPageMaxHeightMm: 297 - margin * 2,
      hasImages: loadedImages.length > 0,
    });
  }

  const doc = buildResumePdfDoc(params, logo, loadedImages, arabicTextPages);
  if (!options?.skipSave) {
    const slug = params.lessonTitle
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 32);
    const suffix = slug ? `${slug}_${lang.toUpperCase()}` : lang.toUpperCase();
    const fileName = `ROBOTIX_Resume_${params.niveau}_${suffix}.pdf`;
    doc.save(fileName);
  }
  return doc;
}

export function buildEvaluationPdfDoc(
  params: {
    schoolName: string;
    student: Student | null;
    lessonTitle: string;
    niveau: NiveauClasse;
    questions: ExerciseQuestion[];
    studentAnswers: Record<string, string>;
    scoreSur20: number;
    date: string;
  },
  logo: PdfLogoAsset | null = null
): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const maxWidth = pageWidth - margin * 2;

  const headerEndY = drawSchoolPdfHeader(doc, { margin, logo });

  // Bandeau supérieur
  doc.setFillColor(37, 99, 235);
  doc.rect(0, headerEndY, pageWidth, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text("ROBOTIX - Fiche d'Évaluation", margin, headerEndY + 13);
  doc.setFontSize(11);
  doc.text('Prof Mahfoud Mustapha', pageWidth - margin, headerEndY + 13, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text(
    `${cleanPdfText(params.schoolName || 'École Primaire ROBOTIX')}  |  Date : ${params.date}`,
    margin,
    headerEndY + 23
  );

  // Encadré Informations Élève + Case Note du Prof
  let y = headerEndY + 35;
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, y, maxWidth - 52, 32, 3, 3, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  const fullName = params.student
    ? `${params.student.prenom} ${params.student.nom}`
    : 'Élève (Mode Aperçu Prof)';
  doc.text(`Élève : ${cleanPdfText(fullName)}`, margin + 4, y + 8);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    `Classe : ${params.student?.classe ?? params.niveau}   |   Groupe : ${params.student?.groupe ?? '—'}`,
    margin + 4,
    y + 16
  );
  doc.text(
    `Leçon : ${cleanPdfText(params.lessonTitle).slice(0, 52)}`,
    margin + 4,
    y + 24
  );

  // Case Note du Prof + Score Auto
  const boxX = pageWidth - margin - 48;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(37, 99, 235);
  doc.setLineWidth(0.5);
  doc.roundedRect(boxX, y, 48, 32, 3, 3, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(37, 99, 235);
  doc.text('NOTE DU PROF', boxX + 24, y + 7, { align: 'center' });
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(14);
  doc.text('______ / 20', boxX + 24, y + 19, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Score auto : ${params.scoreSur20} / 20`, boxX + 24, y + 28, { align: 'center' });

  y += 40;
  doc.setLineWidth(0.2);

  // Questions + Barème + Réponses
  params.questions.forEach((q, idx) => {
    const answer = params.studentAnswers[q.id] || '(Sans réponse)';
    const correct = isAnswerCorrect(q, params.studentAnswers[q.id] || '');
    const qLines = doc.splitTextToSize(
      `Q${idx + 1}. ${cleanPdfText(q.question)} (${q.points} pts)`,
      maxWidth - 6
    );
    const neededHeight = qLines.length * 5.5 + 18;
    if (y + neededHeight > pageHeight - 20) {
      doc.addPage();
      y = 20;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(qLines, margin, y);
    y += qLines.length * 5.5 + 2;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(correct ? 5 : 185, correct ? 150 : 28, correct ? 105 : 28);
    doc.text(
      `Réponse de l'élève : ${cleanPdfText(answer)}  [${correct ? `Correct +${q.points} pts` : 'À revoir 0 pt'}]`,
      margin + 3,
      y
    );
    y += 5.5;

    if (!correct) {
      doc.setTextColor(51, 65, 85);
      doc.text(`Bonne réponse attendue : ${cleanPdfText(q.bonneReponse)}`, margin + 3, y);
      y += 5.5;
    }

    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y + 1, pageWidth - margin, y + 1);
    y += 6;
  });

  // Pied de page Signature
  if (y + 22 > pageHeight - 14) {
    doc.addPage();
    y = 24;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Appréciation et signature du Professeur :', margin, y + 6);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, y + 9, maxWidth, 18, 2, 2);

  return doc;
}

export async function downloadEvaluationPdf(params: {
  schoolName: string;
  student: Student | null;
  lessonTitle: string;
  niveau: NiveauClasse;
  questions: ExerciseQuestion[];
  studentAnswers: Record<string, string>;
  scoreSur20: number;
  date: string;
}): Promise<void> {
  const logo = await loadSchoolLogoForPdf();
  const doc = buildEvaluationPdfDoc(params, logo);
  const fileName = `ROBOTIX_Evaluation_${cleanPdfText(params.student?.nom || 'Eleve')}_${params.niveau}.pdf`.replace(
    /[^a-zA-Z0-9._-]+/g,
    '_'
  );
  doc.save(fileName);
}

export function buildExercisePdfDoc(
  params: {
    schoolName: string;
    lessonTitle: string;
    niveau: NiveauClasse;
    questions: ExerciseQuestion[];
  },
  logo: PdfLogoAsset | null = null
): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const maxWidth = pageWidth - margin * 2;

  const headerEndY = drawSchoolPdfHeader(doc, { margin, logo });

  // En-tête coloré ROBOTIX + Prof Mahfoud Mustapha
  doc.setFillColor(37, 99, 235);
  doc.rect(0, headerEndY, pageWidth, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text("ROBOTIX - Fiche d'Exercice", margin, headerEndY + 14);
  doc.setFontSize(11);
  doc.text('Prof Mahfoud Mustapha', pageWidth - margin, headerEndY + 14, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text(
    `${cleanPdfText(params.schoolName || 'École Primaire ROBOTIX')}  |  Classe : ${params.niveau}`,
    margin,
    headerEndY + 24
  );

  let y = headerEndY + 43;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  const titleLines = doc.splitTextToSize(cleanPdfText(params.lessonTitle), maxWidth);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 6.5 + 4;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text('Nom et Prénom : ___________________________________   Date : ____ / ____ / ______', margin, y);
  y += 8;

  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y, pageWidth - margin, y);
  y += 8;

  params.questions.forEach((q, idx) => {
    const qLines = doc.splitTextToSize(
      `Q${idx + 1}. ${cleanPdfText(q.question)} (${q.points} pts)`,
      maxWidth
    );
    const choicesHeight = q.type === 'Compléter' ? 12 : q.choix.length * 6 + 4;
    if (y + qLines.length * 5.5 + choicesHeight + 8 > pageHeight - 18) {
      doc.addPage();
      y = 20;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(qLines, margin, y);
    y += qLines.length * 5.5 + 2.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(51, 65, 85);

    if (q.type === 'Compléter') {
      doc.text('Réponse : _______________________________________________________', margin + 4, y);
      y += 9;
    } else {
      q.choix.forEach((choice) => {
        const cLines = doc.splitTextToSize(`[  ]  ${cleanPdfText(choice)}`, maxWidth - 6);
        doc.text(cLines, margin + 4, y);
        y += cLines.length * 5.2 + 1.2;
      });
      y += 2;
    }

    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;
  });

  return doc;
}

export async function downloadExercisePdf(params: {
  schoolName: string;
  lessonTitle: string;
  niveau: NiveauClasse;
  questions: ExerciseQuestion[];
}): Promise<void> {
  const logo = await loadSchoolLogoForPdf();
  const doc = buildExercisePdfDoc(params, logo);
  const fileName = `ROBOTIX_Exercice_${params.niveau}_${params.lessonTitle
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .slice(0, 32)}.pdf`;
  doc.save(fileName);
}
