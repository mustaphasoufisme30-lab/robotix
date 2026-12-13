import { jsPDF } from 'jspdf';
import type {
  AsebaProgramSpec,
  RoboticsCorrectedExercise,
  RoboticsCourseModule,
} from '../data/roboticsCurriculum';
import { tokenizeAsebaLine, type AsebaTokenKind } from './asebaSyntax';
import {
  computePdfLogoDimensionsMm,
  loadSchoolLogoForPdf,
  type PdfLogoAsset,
} from './mediaAndPdf';

const ROBOTICS_TEACHER = 'Prof : MAHFOUD Mustapha';
const ROBOTICS_PLATFORM = 'ROBOTIX - Robotique Thymio & Aseba Studio';

function cleanPdfText(input: string): string {
  return (input ?? '')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '')
    .replace(/[•▪◦]/g, '-')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/—/g, '-')
    .replace(/→/g, '->')
    .replace(/↑/g, '^')
    .replace(/↓/g, 'v')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export interface AsebaCanvasCapture {
  dataUrl: string;
  widthPx: number;
  heightPx: number;
}

function tokenHexColor(kind: AsebaTokenKind): string {
  switch (kind) {
    case 'comment':
      return '#047857';
    case 'keyword':
      return '#1D4ED8';
    case 'builtin':
      return '#6D28D9';
    case 'number':
      return '#B45309';
    case 'operator':
      return '#475569';
    default:
      return '#0F172A';
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/**
 * Génère une véritable capture visuelle du logiciel Aseba Studio (barre de titre, barre d'outils,
 * coloration syntaxique du code Aseba + inspecteur de variables Thymio II) pour l'intégrer dans le PDF.
 */
export function renderAsebaStudioToPngDataUrl(
  program: AsebaProgramSpec
): AsebaCanvasCapture | null {
  if (typeof document === 'undefined') return null;

  const lines = program.code.split('\n');
  const cssW = 720;
  const titleBarH = 32;
  const toolbarH = 34;
  const lineHeight = 20;
  const codePadTop = 14;
  const codePadBottom = 14;
  const statusBarH = 26;
  const bodyH = Math.max(150, lines.length * lineHeight + codePadTop + codePadBottom);
  const cssH = titleBarH + toolbarH + bodyH + statusBarH;
  const scale = 2;

  const canvas = document.createElement('canvas');
  canvas.width = cssW * scale;
  canvas.height = cssH * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.scale(scale, scale);

  // Fond blanc global
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, cssW, cssH);

  // Cadre extérieur
  drawRoundedRect(ctx, 1, 1, cssW - 2, cssH - 2, 10);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 1. Barre de titre Aseba Studio
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(2, 2, cssW - 4, titleBarH);
  // Trois pastilles fenêtre
  ['#F87171', '#FBBF24', '#34D399'].forEach((c, idx) => {
    ctx.beginPath();
    ctx.arc(18 + idx * 14, 18, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
  });
  ctx.font = '700 12px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'middle';
  ctx.fillText(`Aseba Studio - thymio-II (${program.fileName})`, 64, 18);

  // 2. Barre d'outils
  const tbY = titleBarH + 2;
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(2, tbY, cssW - 4, toolbarH);
  ctx.strokeStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.moveTo(2, tbY + toolbarH);
  ctx.lineTo(cssW - 2, tbY + toolbarH);
  ctx.stroke();

  const buttons = [
    { label: 'Charger', bg: '#16A34A', fg: '#FFFFFF', w: 68 },
    { label: 'Exécuter', bg: '#1665E8', fg: '#FFFFFF', w: 72 },
    { label: 'Arrêter', bg: '#FFFFFF', fg: '#B91C1C', w: 64 },
    { label: 'Réinitialiser', bg: '#FFFFFF', fg: '#334155', w: 86 },
  ];
  let bx = 14;
  buttons.forEach((b) => {
    drawRoundedRect(ctx, bx, tbY + 6, b.w, 22, 5);
    ctx.fillStyle = b.bg;
    ctx.fill();
    if (b.bg === '#FFFFFF') {
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.font = '700 11px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillStyle = b.fg;
    ctx.textAlign = 'center';
    ctx.fillText(b.label, bx + b.w / 2, tbY + 17);
    ctx.textAlign = 'left';
    bx += b.w + 8;
  });

  ctx.font = '600 11px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillStyle = '#047857';
  ctx.textAlign = 'right';
  ctx.fillText('thymio-II connecté (USB)', cssW - 14, tbY + 17);
  ctx.textAlign = 'left';

  // 3. Corps : Éditeur Aseba à gauche (490px) + Inspecteur Variables à droite (228px)
  const bodyY = tbY + toolbarH;
  const splitX = 488;
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(splitX, bodyY, cssW - splitX - 2, bodyH);
  ctx.strokeStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.moveTo(splitX, bodyY);
  ctx.lineTo(splitX, bodyY + bodyH);
  ctx.stroke();

  // Numéros de ligne et code coloré
  lines.forEach((rawLine, idx) => {
    const yCenter = bodyY + codePadTop + idx * lineHeight + lineHeight / 2;
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.fillStyle = '#94A3B8';
    ctx.textAlign = 'right';
    ctx.fillText(String(idx + 1), 32, yCenter);
    ctx.textAlign = 'left';

    const tokens = tokenizeAsebaLine(rawLine);
    let cx = 44;
    tokens.forEach((tok) => {
      ctx.font =
        tok.kind === 'keyword' || tok.kind === 'builtin'
          ? '700 12px "JetBrains Mono", monospace'
          : '500 12px "JetBrains Mono", monospace';
      ctx.fillStyle = tokenHexColor(tok.kind);
      ctx.fillText(tok.value, cx, yCenter);
      cx += ctx.measureText(tok.value).width;
    });
  });

  // Panneau Variables à droite
  ctx.font = '800 11px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillStyle = '#0F172A';
  ctx.fillText('Variables (thymio-II)', splitX + 12, bodyY + 18);

  let vy = bodyY + 32;
  program.watchVars.slice(0, 4).forEach((v) => {
    drawRoundedRect(ctx, splitX + 12, vy, cssW - splitX - 24, 38, 6);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = '700 10.5px "JetBrains Mono", monospace';
    ctx.fillStyle = '#6D28D9';
    ctx.fillText(v.name.slice(0, 22), splitX + 18, vy + 13);

    ctx.font = '700 10.5px "JetBrains Mono", monospace';
    ctx.fillStyle = '#1665E8';
    ctx.textAlign = 'right';
    ctx.fillText(v.value, cssW - 18, vy + 13);
    ctx.textAlign = 'left';

    ctx.font = '500 9.5px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillStyle = '#64748B';
    ctx.fillText(v.note.slice(0, 32), splitX + 18, vy + 28);
    vy += 44;
  });

  // 4. Barre de statut inférieure
  const sbY = bodyY + bodyH;
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(2, sbY, cssW - 4, statusBarH - 2);
  ctx.strokeStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.moveTo(2, sbY);
  ctx.lineTo(cssW - 2, sbY);
  ctx.stroke();

  ctx.font = '600 10.5px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText(`Compilation réussie · ${lines.length} lignes · Aseba AESL`, 14, sbY + 13);

  return {
    dataUrl: canvas.toDataURL('image/png'),
    widthPx: cssW,
    heightPx: cssH,
  };
}

/**
 * Dessine l'en-tête scolaire obligatoire sur chaque page :
 * - À gauche : logo officiel de l'école (/logo-ecole.png)
 * - Au centre : titre du cours ou de l'exercice
 * - En dessous : Prof : MAHFOUD Mustapha
 * - Ligne de séparation élégante
 */
function applyMandatoryPageHeadersAndFooters(
  doc: jsPDF,
  title: string,
  subtitle: string,
  logo: PdfLogoAsset | null
) {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;

  const cleanTitle = cleanPdfText(title);
  const cleanSub = cleanPdfText(subtitle);

  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);

    // Logo à gauche dans l'en-tête
    if (logo && logo.dataUrl) {
      const { widthMm, heightMm } = computePdfLogoDimensionsMm(
        logo.naturalWidth,
        logo.naturalHeight,
        36
      );
      if (widthMm > 0 && heightMm > 0) {
        const clampedH = Math.min(heightMm, 15);
        const clampedW = clampedH * (widthMm / heightMm);
        try {
          doc.addImage(
            logo.dataUrl,
            logo.format ?? 'PNG',
            margin,
            8,
            clampedW,
            clampedH,
            undefined,
            'FAST'
          );
        } catch {
          // Ignore broken logo gracefully
        }
      }
    } else {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(13, 45, 107);
      doc.text('ROBOTIX', margin, 15);
    }

    // Titre centré + Prof : MAHFOUD Mustapha en dessous
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(13, 45, 107);
    doc.text(cleanTitle.slice(0, 62), pageWidth / 2 + 12, 13, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(22, 101, 232);
    doc.text(ROBOTICS_TEACHER, pageWidth / 2 + 12, 19, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(cleanSub, pageWidth - margin, 24.5, { align: 'right' });

    // Ligne de séparation élégante
    doc.setDrawColor(22, 101, 232);
    doc.setLineWidth(0.5);
    doc.line(margin, 26.5, pageWidth - margin, 26.5);

    // Pied de page : nom de la plateforme ROBOTIX + Prof + numéro de page
    const footLineY = pageHeight - 14;
    const footTextY = pageHeight - 9;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.35);
    doc.line(margin, footLineY, pageWidth - margin, footLineY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(13, 45, 107);
    doc.text(ROBOTICS_PLATFORM, margin, footTextY);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(ROBOTICS_TEACHER, pageWidth / 2 + 12, footTextY, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(51, 65, 85);
    doc.text(`Page ${p} / ${totalPages}`, pageWidth - margin, footTextY, { align: 'right' });
  }
}

function drawCodeBlockFallback(
  doc: jsPDF,
  code: string,
  margin: number,
  startY: number,
  contentWidth: number,
  bottomLimitY: number
): number {
  let y = startY;
  const codeLines = code.split('\n');
  doc.setFont('courier', 'normal');
  doc.setFontSize(8.5);

  codeLines.forEach((rawLine, idx) => {
    if (y + 5.5 > bottomLimitY) {
      doc.addPage();
      y = 34;
    }
    doc.setFillColor(248, 250, 252);
    doc.rect(margin, y - 3.6, contentWidth, 4.8, 'F');
    doc.setTextColor(148, 163, 184);
    doc.text(String(idx + 1).padStart(2, ' '), margin + 2, y);
    doc.setTextColor(15, 23, 42);
    doc.text(cleanPdfText(rawLine).slice(0, 92), margin + 10, y);
    y += 4.8;
  });

  return y + 3;
}

export function buildRoboticsCoursePdfDoc(
  mod: RoboticsCourseModule,
  options?: {
    schoolName?: string;
    logo?: PdfLogoAsset | null;
    asebaCapture?: AsebaCanvasCapture | null;
  }
): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  const topStartY = 34;
  const bottomLimitY = pageHeight - 20;

  let y = topStartY;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > bottomLimitY) {
      doc.addPage();
      y = topStartY;
    }
  };

  const drawHeading = (label: string, rgb: [number, number, number] = [13, 45, 107]) => {
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...rgb);
    doc.text(cleanPdfText(label), margin, y);
    y += 1.6;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.35);
    doc.line(margin, y, pageWidth - margin, y);
    y += 5;
  };

  // Titre du chapitre
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(22, 101, 232);
  const titleLines = doc.splitTextToSize(
    cleanPdfText(`Module ${mod.number} : ${mod.title}`),
    contentWidth
  ) as string[];
  doc.text(titleLines, margin, y);
  y += titleLines.length * 6.2 + 1;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  const subLines = doc.splitTextToSize(cleanPdfText(mod.subtitle), contentWidth) as string[];
  doc.text(subLines, margin, y);
  y += subLines.length * 4.8 + 4;

  // 1. Objectifs pédagogiques
  drawHeading('1. Objectifs pédagogiques', [22, 101, 232]);
  mod.objectives.forEach((obj) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    const lines = doc.splitTextToSize(cleanPdfText(`- ${obj}`), contentWidth - 3) as string[];
    ensureSpace(lines.length * 5 + 1.5);
    doc.text(lines, margin + 2, y);
    y += lines.length * 5 + 1.2;
  });
  y += 3;

  // 2. Leçon complète
  drawHeading('2. Leçon complète et notions clés');
  mod.keyNotions.forEach((notion, idx) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(13, 45, 107);
    const hLines = doc.splitTextToSize(
      cleanPdfText(`${idx + 1}. ${notion.title}`),
      contentWidth
    ) as string[];
    ensureSpace(hLines.length * 5 + 6);
    doc.text(hLines, margin, y);
    y += hLines.length * 4.8;

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    const bodyLines = doc.splitTextToSize(cleanPdfText(notion.explanation), contentWidth - 2) as string[];
    ensureSpace(bodyLines.length * 4.8 + 2);
    doc.text(bodyLines, margin + 2, y);
    y += bodyLines.length * 4.8 + 2.5;
  });

  // 3. Étapes pratiques
  drawHeading('3. Mise en pratique étape par étape');
  mod.stepByStep.forEach((step, idx) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    const lines = doc.splitTextToSize(cleanPdfText(`${idx + 1}. ${step}`), contentWidth - 3) as string[];
    ensureSpace(lines.length * 5 + 1.5);
    doc.text(lines, margin + 2, y);
    y += lines.length * 5 + 1.2;
  });
  y += 3;

  // 4. Illustration du programme dans Aseba Studio
  drawHeading('4. Programme Thymio dans Aseba Studio', [217, 119, 6]);
  const capture = options?.asebaCapture ?? null;
  if (capture && capture.dataUrl && capture.widthPx > 0 && capture.heightPx > 0) {
    const drawW = contentWidth;
    const drawH = Math.min(bottomLimitY - 38, drawW * (capture.heightPx / capture.widthPx));
    ensureSpace(drawH + 6);
    doc.addImage(capture.dataUrl, 'PNG', margin, y, drawW, drawH, undefined, 'FAST');
    y += drawH + 5;
  } else {
    y = drawCodeBlockFallback(doc, mod.asebaProgram.code, margin, y, contentWidth, bottomLimitY);
  }

  // 5. Résumé du chapitre
  drawHeading('5. Résumé du chapitre', [5, 150, 105]);
  const sumLines = doc.splitTextToSize(cleanPdfText(mod.summary), contentWidth - 10) as string[];
  const boxH = sumLines.length * 5 + 8;
  ensureSpace(boxH + 4);
  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(167, 243, 208);
  doc.roundedRect(margin, y, contentWidth, boxH, 3, 3, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(6, 95, 70);
  doc.text(sumLines, margin + 5, y + 6);

  applyMandatoryPageHeadersAndFooters(
    doc,
    `Cours Robotique - Module ${mod.number} : ${mod.title}`,
    `${options?.schoolName || 'ROBOTIX'} | ${mod.levelLabel}`,
    options?.logo ?? null
  );

  return doc;
}

export function buildRoboticsExercisePdfDoc(
  exercise: RoboticsCorrectedExercise,
  options?: {
    schoolName?: string;
    logo?: PdfLogoAsset | null;
    asebaCapture?: AsebaCanvasCapture | null;
  }
): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  const topStartY = 34;
  const bottomLimitY = pageHeight - 20;

  let y = topStartY;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > bottomLimitY) {
      doc.addPage();
      y = topStartY;
    }
  };

  const drawHeading = (label: string, rgb: [number, number, number] = [13, 45, 107]) => {
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...rgb);
    doc.text(cleanPdfText(label), margin, y);
    y += 1.6;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.35);
    doc.line(margin, y, pageWidth - margin, y);
    y += 5;
  };

  // Titre
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(22, 101, 232);
  const titleLines = doc.splitTextToSize(
    cleanPdfText(`Exercice ${exercise.number} : ${exercise.title}`),
    contentWidth
  ) as string[];
  doc.text(titleLines, margin, y);
  y += titleLines.length * 6.2 + 3;

  // 1. Objectif pédagogique & Énoncé
  drawHeading('1. Objectif et énoncé', [22, 101, 232]);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(13, 45, 107);
  const objLines = doc.splitTextToSize(
    cleanPdfText(`Objectif : ${exercise.objective}`),
    contentWidth
  ) as string[];
  ensureSpace(objLines.length * 5 + 2);
  doc.text(objLines, margin, y);
  y += objLines.length * 5 + 2;

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(30, 41, 59);
  const stmtLines = doc.splitTextToSize(cleanPdfText(exercise.statement), contentWidth) as string[];
  ensureSpace(stmtLines.length * 5 + 3);
  doc.text(stmtLines, margin, y);
  y += stmtLines.length * 5 + 3;

  exercise.instructions.forEach((step, idx) => {
    const lines = doc.splitTextToSize(
      cleanPdfText(`${idx + 1}. ${step}`),
      contentWidth - 3
    ) as string[];
    ensureSpace(lines.length * 5 + 1.5);
    doc.text(lines, margin + 2, y);
    y += lines.length * 5 + 1.2;
  });
  y += 3;

  // 2. Capture d'écran Aseba Studio
  drawHeading('2. Capture du programme dans Aseba Studio', [217, 119, 6]);
  const capture = options?.asebaCapture ?? null;
  if (capture && capture.dataUrl && capture.widthPx > 0 && capture.heightPx > 0) {
    const drawW = contentWidth;
    const drawH = Math.min(bottomLimitY - 38, drawW * (capture.heightPx / capture.widthPx));
    ensureSpace(drawH + 6);
    doc.addImage(capture.dataUrl, 'PNG', margin, y, drawW, drawH, undefined, 'FAST');
    y += drawH + 5;
  }

  // 3. Code Aseba complet
  drawHeading('3. Code Aseba complet (Thymio II)');
  y = drawCodeBlockFallback(
    doc,
    exercise.asebaProgram.code,
    margin,
    y,
    contentWidth,
    bottomLimitY
  );

  // 4. Correction détaillée ligne par ligne
  drawHeading('4. Correction détaillée ligne par ligne');
  exercise.lineExplanations.forEach((item) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(22, 101, 232);
    const head = cleanPdfText(`${item.lineRange} : ${item.instruction}`);
    const headLines = doc.splitTextToSize(head, contentWidth) as string[];
    ensureSpace(headLines.length * 4.5 + 7);
    doc.text(headLines, margin, y);
    y += headLines.length * 4.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    const meanLines = doc.splitTextToSize(cleanPdfText(item.meaning), contentWidth - 4) as string[];
    ensureSpace(meanLines.length * 4.5 + 2);
    doc.text(meanLines, margin + 3, y);
    y += meanLines.length * 4.5 + 2;
  });
  y += 2;

  // 5. Résultat attendu sur Thymio
  drawHeading('5. Résultat attendu sur le robot Thymio', [5, 150, 105]);
  const resLines = doc.splitTextToSize(
    cleanPdfText(exercise.expectedResult),
    contentWidth - 10
  ) as string[];
  const boxH = resLines.length * 5 + 8;
  ensureSpace(boxH + 4);
  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(167, 243, 208);
  doc.roundedRect(margin, y, contentWidth, boxH, 3, 3, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(6, 95, 70);
  doc.text(resLines, margin + 5, y + 6);

  applyMandatoryPageHeadersAndFooters(
    doc,
    `Exercice Robotique ${exercise.number} : ${exercise.title}`,
    `${options?.schoolName || 'ROBOTIX'} | ${exercise.levelLabel}`,
    options?.logo ?? null
  );

  return doc;
}

function triggerPdfDownload(doc: jsPDF, fileName: string): void {
  if (typeof document !== 'undefined' && typeof URL !== 'undefined') {
    try {
      const blob = doc.output('blob');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      return;
    } catch {
      // Fallback
    }
  }
  doc.save(fileName);
}

export async function downloadRoboticsCoursePdf(
  mod: RoboticsCourseModule,
  options?: { schoolName?: string; skipSave?: boolean }
): Promise<jsPDF> {
  const logo = await loadSchoolLogoForPdf();
  const asebaCapture = renderAsebaStudioToPngDataUrl(mod.asebaProgram);
  const doc = buildRoboticsCoursePdfDoc(mod, {
    schoolName: options?.schoolName,
    logo,
    asebaCapture,
  });

  if (!options?.skipSave) {
    const slug = cleanPdfText(mod.title)
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 34);
    triggerPdfDownload(doc, `ROBOTIX_Thymio_Cours_Module_${mod.number}_${slug}.pdf`);
  }

  return doc;
}

export async function downloadRoboticsExercisePdf(
  exercise: RoboticsCorrectedExercise,
  options?: { schoolName?: string; skipSave?: boolean }
): Promise<jsPDF> {
  const logo = await loadSchoolLogoForPdf();
  const asebaCapture = renderAsebaStudioToPngDataUrl(exercise.asebaProgram);
  const doc = buildRoboticsExercisePdfDoc(exercise, {
    schoolName: options?.schoolName,
    logo,
    asebaCapture,
  });

  if (!options?.skipSave) {
    const slug = cleanPdfText(exercise.title)
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 34);
    triggerPdfDownload(doc, `ROBOTIX_Thymio_Exercice_${exercise.number}_${slug}.pdf`);
  }

  return doc;
}
