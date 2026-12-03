import { jsPDF } from 'jspdf';
import type { ExerciseQuestion, NiveauClasse, Student } from '../types';
import { isAnswerCorrect, validateProjectFileSize, validateSb3File } from './robotixLogic';

/**
 * Compresse une image côté navigateur en base64 JPEG (adapté à la limite 1 Mo de Firestore, sans Firebase Storage).
 */
export function compressImageToBase64(
  file: File,
  maxDimension = 900,
  quality = 0.72
): Promise<{ dataUrl: string; mimeType: string; sizeKb: number }> {
  return new Promise((resolve, reject) => {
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
    const check = validateProjectFileSize(file.size, hasBase64Photo);
    if (!check.ok) {
      reject(new Error(check.error || 'Fichier trop volumineux pour Firestore.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Impossible de lire le fichier sélectionné.'));
    reader.onload = () => {
      resolve({
        dataUrl: String(reader.result),
        fileName: file.name,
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

  const a = document.createElement('a');
  a.href = fichierDataUrl;
  a.download = safeFileName;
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
};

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

export function buildResumePdfDoc(
  params: {
    schoolName: string;
    lessonTitle: string;
    niveau: NiveauClasse;
    resumeText: string;
  },
  logo: PdfLogoAsset | null = null
): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = RESUME_DESIGN_TOKENS.pdfMarginMm; // 20mm de chaque côté
  const contentWidth = pageWidth - margin * 2; // 170mm sur A4

  const headerEndY = drawSchoolPdfHeader(doc, { margin, logo });

  // Titre du résumé : 22pt, gras, #1E3A8A, aligné à gauche (identique au site)
  let y = headerEndY + 7;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(RESUME_DESIGN_TOKENS.pdfTitlePt);
  doc.setTextColor(...RESUME_DESIGN_TOKENS.titleColorRgb);
  const titleLines = wrapPdfTextSafely(doc, 'Résumé de la leçon', contentWidth);
  const titleLineHeightMm = RESUME_DESIGN_TOKENS.pdfTitlePt * 0.352778 * 1.25;
  for (const tLine of titleLines) {
    doc.text(tLine, margin, y, { align: 'left' });
    y += titleLineHeightMm;
  }

  // Sous-titre : leçon + Niveau - Version publiée, couleur gris #6B7280, aligné à gauche
  const cleanTitle = cleanPdfText(params.lessonTitle || '');
  const subtitleText = cleanTitle
    ? `${cleanTitle}  -  Niveau ${params.niveau} - Version publiée`
    : `Niveau ${params.niveau} - Version publiée`;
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

  // Préparation des paragraphes du résumé dans la carte jaune clair #FFFBEB
  const cardPaddingX = 8;
  const cardPaddingY = 8;
  const textMaxWidth = contentWidth - cardPaddingX * 2;
  const bodyFontPt = RESUME_DESIGN_TOKENS.pdfBodyPt; // 14.5pt (dans 14pt–15pt)
  const lineHeightMm = bodyFontPt * 0.352778 * RESUME_DESIGN_TOKENS.pdfLineHeightFactor; // ~8.7mm (interligne 1.7)
  const paraGapMm = RESUME_DESIGN_TOKENS.pdfParagraphGapMm; // ~12px entre paragraphes

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(bodyFontPt);

  const rawParagraphs = splitResumeParagraphs(params.resumeText || 'Résumé non renseigné.');
  const cleanedParagraphs = rawParagraphs
    .map((p) => cleanPdfText(p))
    .filter((p) => p.length > 0);
  const finalParagraphs =
    cleanedParagraphs.length > 0 ? cleanedParagraphs : ['Résumé non renseigné.'];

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

  // Pagination propre : chaque page reçoit sa propre carte #FFFBEB bien délimitée sans aucune coupure
  const pages: { cardTopY: number; items: PdfTextItem[] }[] = [];
  let currentCardTopY = y;
  let currentItems: PdfTextItem[] = [];
  let cursorHeight = cardPaddingY;

  const getMaxCardHeight = (cardTopY: number) => pageHeight - margin - cardTopY;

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

  // Dessin de chaque page : fond blanc + carte #FFFBEB avec bordure douce #FDE68A + texte #1F2937 aligné à gauche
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
  });

  return doc;
}

export async function downloadResumePdf(params: {
  schoolName: string;
  lessonTitle: string;
  niveau: NiveauClasse;
  resumeText: string;
}): Promise<void> {
  const logo = await loadSchoolLogoForPdf();
  const doc = buildResumePdfDoc(params, logo);
  const fileName = `ROBOTIX_Resume_${params.niveau}_${params.lessonTitle
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .slice(0, 32)}.pdf`;
  doc.save(fileName);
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
