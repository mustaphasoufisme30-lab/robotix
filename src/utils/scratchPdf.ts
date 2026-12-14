import { jsPDF } from 'jspdf';
import type { ScratchCorrectedExercise } from '../data/scratchCurriculum';
import {
  SCRATCH_PALETTE,
  type ScratchBlockNode,
  type ScratchCategory,
  type ScratchSegment,
} from './scratchBlocks';
import {
  computePdfLogoDimensionsMm,
  loadSchoolLogoForPdf,
  type PdfLogoAsset,
} from './mediaAndPdf';

const SCRATCH_PDF_TEACHER = 'Prof : MAHFOUD Mustapha';
const SCRATCH_PDF_TITLE = 'Formation Scratch - Informatique';
const SCRATCH_PDF_FOOTER_NOTE = 'Document pédagogique - Formation Scratch';

function cleanScratchPdfText(input: string): string {
  return (input ?? '')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '')
    .replace(/[•▪◦]/g, '-')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/—/g, '-')
    .replace(/↻/g, '(droite)')
    .replace(/↺/g, '(gauche)')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function hexToRgb(hex: string): [number, number, number] {
  const cleaned = hex.replace('#', '');
  if (cleaned.length !== 6) return [76, 151, 255];
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  return [Number.isNaN(r) ? 76 : r, Number.isNaN(g) ? 151 : g, Number.isNaN(b) ? 255 : b];
}

// ---------- Canvas2D High-DPI Visual Scratch Blocks Renderer (Browser) ----------

interface CanvasScriptImage {
  dataUrl: string;
  widthPx: number;
  heightPx: number;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawHexagonPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const tip = Math.min(9, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + tip, y);
  ctx.lineTo(x + w - tip, y);
  ctx.lineTo(x + w, y + h / 2);
  ctx.lineTo(x + w - tip, y + h);
  ctx.lineTo(x + tip, y + h);
  ctx.lineTo(x, y + h / 2);
  ctx.closePath();
}

function measureSegmentWidth(ctx: CanvasRenderingContext2D, seg: ScratchSegment): number {
  ctx.font = '700 12.5px "Plus Jakarta Sans", "Nunito", Arial, sans-serif';
  switch (seg.kind) {
    case 'text':
      return ctx.measureText(seg.value).width;
    case 'flag':
      return 20;
    case 'number':
      return Math.max(26, ctx.measureText(seg.value).width + 14);
    case 'string':
      return Math.max(36, ctx.measureText(seg.value).width + 16);
    case 'dropdown':
      return Math.max(38, ctx.measureText(seg.value).width + 24);
    case 'color':
      return 22;
    case 'boolean': {
      let inner = 0;
      seg.segments.forEach((c, idx) => {
        if (idx > 0) inner += 5;
        inner += measureSegmentWidth(ctx, c);
      });
      return inner + 22;
    }
    case 'reporter': {
      let inner = 0;
      seg.segments.forEach((c, idx) => {
        if (idx > 0) inner += 5;
        inner += measureSegmentWidth(ctx, c);
      });
      return inner + 16;
    }
  }
}

function drawSegmentCanvas(
  ctx: CanvasRenderingContext2D,
  seg: ScratchSegment,
  x: number,
  centerY: number,
  parentCat: ScratchCategory
): number {
  const p = SCRATCH_PALETTE[parentCat];
  const w = measureSegmentWidth(ctx, seg);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  switch (seg.kind) {
    case 'text':
      ctx.font = '700 12.5px "Plus Jakarta Sans", "Nunito", Arial, sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(seg.value, x, centerY);
      return w;

    case 'flag': {
      const boxY = centerY - 9;
      drawRoundedRectPath(ctx, x, boxY, 18, 18, 5);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      // Mât et drapeau vert
      ctx.fillStyle = '#389438';
      ctx.fillRect(x + 5, boxY + 4, 2, 11);
      ctx.fillStyle = '#4CBF56';
      ctx.beginPath();
      ctx.moveTo(x + 7, boxY + 4);
      ctx.lineTo(x + 15, boxY + 7);
      ctx.lineTo(x + 7, boxY + 10);
      ctx.closePath();
      ctx.fill();
      return w;
    }

    case 'number':
    case 'string': {
      const h = 21;
      drawRoundedRectPath(ctx, x, centerY - h / 2, w, h, h / 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.font = '700 11.5px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillStyle = '#0F172A';
      ctx.textAlign = 'center';
      ctx.fillText(seg.value, x + w / 2, centerY + 0.5);
      ctx.textAlign = 'left';
      return w;
    }

    case 'dropdown': {
      const h = 21;
      drawRoundedRectPath(ctx, x, centerY - h / 2, w, h, 5);
      ctx.fillStyle = p.dropdownFill;
      ctx.fill();
      ctx.strokeStyle = p.stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.font = '700 11.5px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(seg.value, x + 7, centerY + 0.5);
      // Petit triangle dropdown
      ctx.beginPath();
      ctx.moveTo(x + w - 12, centerY - 2);
      ctx.lineTo(x + w - 6, centerY - 2);
      ctx.lineTo(x + w - 9, centerY + 3);
      ctx.closePath();
      ctx.fill();
      return w;
    }

    case 'color': {
      const h = 16;
      drawRoundedRectPath(ctx, x, centerY - h / 2, w, h, 3);
      ctx.fillStyle = seg.hex;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      return w;
    }

    case 'boolean': {
      const h = 23;
      const bp = SCRATCH_PALETTE[seg.category];
      drawHexagonPath(ctx, x, centerY - h / 2, w, h);
      ctx.fillStyle = bp.fill;
      ctx.fill();
      ctx.strokeStyle = bp.stroke;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      let cx = x + 11;
      seg.segments.forEach((child, idx) => {
        if (idx > 0) cx += 5;
        cx += drawSegmentCanvas(ctx, child, cx, centerY, seg.category);
      });
      return w;
    }

    case 'reporter': {
      const h = 22;
      const rp = SCRATCH_PALETTE[seg.category];
      drawRoundedRectPath(ctx, x, centerY - h / 2, w, h, h / 2);
      ctx.fillStyle = rp.fill;
      ctx.fill();
      ctx.strokeStyle = rp.stroke;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      let cx = x + 8;
      seg.segments.forEach((child, idx) => {
        if (idx > 0) cx += 5;
        cx += drawSegmentCanvas(ctx, child, cx, centerY, seg.category);
      });
      return w;
    }
  }
}

function measureBlockLayout(
  ctx: CanvasRenderingContext2D,
  block: ScratchBlockNode
): { width: number; height: number; headerWidth: number; headerHeight: number } {
  const segGap = 6;
  const padX = 12;
  let segTotal = 0;
  block.segments.forEach((s, idx) => {
    if (idx > 0) segTotal += segGap;
    segTotal += measureSegmentWidth(ctx, s);
  });
  const headerWidth = Math.max(150, segTotal + padX * 2);
  const headerHeight = block.shape === 'hat' ? 40 : 32;

  if (block.shape === 'c_block' || block.shape === 'c_else') {
    const indent = 16;
    let childrenH = 0;
    let maxChildW = 140;
    const kids = block.children ?? [];
    if (kids.length === 0) {
      childrenH = 20;
    } else {
      kids.forEach((k, idx) => {
        const m = measureBlockLayout(ctx, k);
        childrenH += m.height + (idx > 0 ? 3 : 0);
        if (m.width > maxChildW) maxChildW = m.width;
      });
    }

    let elseH = 0;
    if (block.shape === 'c_else') {
      const elseDividerH = 24;
      let elseKidsH = 0;
      const elseKids = block.elseChildren ?? [];
      if (elseKids.length === 0) {
        elseKidsH = 20;
      } else {
        elseKids.forEach((k, idx) => {
          const m = measureBlockLayout(ctx, k);
          elseKidsH += m.height + (idx > 0 ? 3 : 0);
          if (m.width > maxChildW) maxChildW = m.width;
        });
      }
      elseH = elseDividerH + elseKidsH + 8;
    }

    const footerH = 20;
    const totalW = Math.max(headerWidth, indent + maxChildW);
    const totalH = headerHeight + 4 + childrenH + 4 + elseH + footerH;
    return { width: totalW, height: totalH, headerWidth, headerHeight };
  }

  return { width: headerWidth, height: headerHeight, headerWidth, headerHeight };
}

function drawBlockCanvas(
  ctx: CanvasRenderingContext2D,
  block: ScratchBlockNode,
  x: number,
  y: number
): number {
  const palette = SCRATCH_PALETTE[block.category];
  const layout = measureBlockLayout(ctx, block);

  if (block.shape === 'hat') {
    // Dôme chapeau Scratch
    ctx.fillStyle = palette.fill;
    ctx.strokeStyle = palette.stroke;
    ctx.lineWidth = 1.5;
    drawRoundedRectPath(ctx, x + 2, y, 86, 13, 6.5);
    ctx.fill();
    ctx.stroke();

    drawRoundedRectPath(ctx, x, y + 8, layout.headerWidth, 32, 7);
    ctx.fillStyle = palette.fill;
    ctx.fill();
    ctx.stroke();

    let cx = x + 12;
    block.segments.forEach((seg, idx) => {
      if (idx > 0) cx += 6;
      cx += drawSegmentCanvas(ctx, seg, cx, y + 24, block.category);
    });
    return layout.height;
  }

  if (block.shape === 'stack' || block.shape === 'cap') {
    drawRoundedRectPath(ctx, x, y, layout.headerWidth, layout.headerHeight, 7);
    ctx.fillStyle = palette.fill;
    ctx.fill();
    ctx.strokeStyle = palette.stroke;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    let cx = x + 12;
    block.segments.forEach((seg, idx) => {
      if (idx > 0) cx += 6;
      cx += drawSegmentCanvas(ctx, seg, cx, y + layout.headerHeight / 2, block.category);
    });
    return layout.height;
  }

  // Bloc C ou C-Sinon
  const indent = 14;
  const kids = block.children ?? [];
  let cursorY = y + layout.headerHeight + 4;
  const childrenStartY = y + layout.headerHeight - 2;

  // En-tête du bloc C
  drawRoundedRectPath(ctx, x, y, layout.headerWidth, layout.headerHeight, 7);
  ctx.fillStyle = palette.fill;
  ctx.fill();
  ctx.strokeStyle = palette.stroke;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  let cx = x + 12;
  block.segments.forEach((seg, idx) => {
    if (idx > 0) cx += 6;
    cx += drawSegmentCanvas(ctx, seg, cx, y + layout.headerHeight / 2, block.category);
  });

  if (kids.length === 0) {
    cursorY += 20;
  } else {
    kids.forEach((kid, idx) => {
      if (idx > 0) cursorY += 3;
      cursorY += drawBlockCanvas(ctx, kid, x + indent + 2, cursorY);
    });
  }
  cursorY += 4;

  // Barre verticale gauche englobant les enfants
  ctx.fillStyle = palette.fill;
  ctx.strokeStyle = palette.stroke;
  ctx.fillRect(x, childrenStartY, indent, cursorY - childrenStartY + 4);
  ctx.beginPath();
  ctx.moveTo(x, childrenStartY);
  ctx.lineTo(x, cursorY + 4);
  ctx.moveTo(x + indent, childrenStartY);
  ctx.lineTo(x + indent, cursorY + 4);
  ctx.stroke();

  if (block.shape === 'c_else') {
    const elseBarH = 22;
    drawRoundedRectPath(ctx, x, cursorY, 148, elseBarH, 4);
    ctx.fillStyle = palette.fill;
    ctx.fill();
    ctx.strokeStyle = palette.stroke;
    ctx.stroke();

    ctx.font = '800 11.5px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.textBaseline = 'middle';
    ctx.fillText('sinon', x + 12, cursorY + elseBarH / 2);

    cursorY += elseBarH + 4;
    const elseStartY = cursorY - 5;
    const elseKids = block.elseChildren ?? [];
    if (elseKids.length === 0) {
      cursorY += 20;
    } else {
      elseKids.forEach((kid, idx) => {
        if (idx > 0) cursorY += 3;
        cursorY += drawBlockCanvas(ctx, kid, x + indent + 2, cursorY);
      });
    }
    cursorY += 4;

    ctx.fillStyle = palette.fill;
    ctx.fillRect(x, elseStartY, indent, cursorY - elseStartY + 4);
    ctx.strokeStyle = palette.stroke;
    ctx.beginPath();
    ctx.moveTo(x, elseStartY);
    ctx.lineTo(x, cursorY + 4);
    ctx.moveTo(x + indent, elseStartY);
    ctx.lineTo(x + indent, cursorY + 4);
    ctx.stroke();
  }

  // Pied du bloc C
  drawRoundedRectPath(ctx, x, cursorY, Math.min(layout.width, 165), 18, 6);
  ctx.fillStyle = palette.fill;
  ctx.fill();
  ctx.strokeStyle = palette.stroke;
  ctx.stroke();

  return layout.height;
}

export function renderScratchScriptsToPngDataUrl(
  scripts: ScratchBlockNode[][]
): CanvasScriptImage | null {
  if (typeof document === 'undefined' || !scripts || scripts.length === 0) {
    return null;
  }

  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) return null;

  const pad = 16;
  const scriptGap = 24;
  let totalW = pad * 2;
  let maxH = 0;

  const scriptLayouts = scripts.map((script) => {
    let w = 0;
    let h = 0;
    script.forEach((b, idx) => {
      const m = measureBlockLayout(mCtx, b);
      if (m.width > w) w = m.width;
      h += m.height + (idx > 0 ? 3 : 0);
    });
    return { w, h };
  });

  scriptLayouts.forEach((sl, idx) => {
    if (idx > 0) totalW += scriptGap;
    totalW += sl.w;
    if (sl.h > maxH) maxH = sl.h;
  });

  const cssW = Math.max(260, Math.ceil(totalW));
  const cssH = Math.max(80, Math.ceil(maxH + pad * 2));
  const scale = 2;

  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(cssW * scale);
  canvas.height = Math.ceil(cssH * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.scale(scale, scale);
  drawRoundedRectPath(ctx, 1, 1, cssW - 2, cssH - 2, 12);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  let cursorX = pad;
  scripts.forEach((script, sIdx) => {
    let cursorY = pad;
    script.forEach((block, bIdx) => {
      if (bIdx > 0) cursorY += 3;
      cursorY += drawBlockCanvas(ctx, block, cursorX, cursorY);
    });
    cursorX += scriptLayouts[sIdx].w + scriptGap;
  });

  return {
    dataUrl: canvas.toDataURL('image/png'),
    widthPx: cssW,
    heightPx: cssH,
  };
}

// ---------- Fallback vectoriel jsPDF (si pas de Canvas, ex. Node tests) ----------

function flattenSegmentTextForVector(seg: ScratchSegment): string {
  switch (seg.kind) {
    case 'text':
      return seg.value;
    case 'flag':
      return '[Drapeau vert]';
    case 'number':
    case 'string':
      return `(${seg.value})`;
    case 'dropdown':
      return `[${seg.value}]`;
    case 'color':
      return `[Couleur ${seg.hex}]`;
    case 'boolean':
      return `<${seg.segments.map(flattenSegmentTextForVector).join(' ')}>`;
    case 'reporter':
      return `(${seg.segments.map(flattenSegmentTextForVector).join(' ')})`;
  }
}

function drawVectorBlocksFallback(
  doc: jsPDF,
  scripts: ScratchBlockNode[][],
  margin: number,
  startY: number,
  maxWidth: number
): number {
  let y = startY;
  const pageHeight = doc.internal.pageSize.getHeight();

  const drawBlockRecursive = (block: ScratchBlockNode, indentLevel: number) => {
    const palette = SCRATCH_PALETTE[block.category];
    const [r, g, b] = hexToRgb(palette.fill);
    const [sr, sg, sb] = hexToRgb(palette.stroke);
    const x = margin + indentLevel * 5;
    const w = Math.max(60, maxWidth - indentLevel * 5);
    const label = cleanScratchPdfText(
      block.segments.map(flattenSegmentTextForVector).join(' ')
    );

    if (y + 10 > pageHeight - 24) {
      doc.addPage();
      y = 20;
    }

    doc.setFillColor(r, g, b);
    doc.setDrawColor(sr, sg, sb);
    doc.roundedRect(x, y, w, 7.5, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(255, 255, 255);
    doc.text(label.slice(0, 95), x + 3, y + 5);
    y += 8.5;

    if (block.children?.length) {
      block.children.forEach((child) => drawBlockRecursive(child, indentLevel + 1));
    }
    if (block.shape === 'c_else') {
      doc.setFillColor(r, g, b);
      doc.roundedRect(x, y, 28, 6, 1.5, 1.5, 'F');
      doc.setTextColor(255, 255, 255);
      doc.text('sinon', x + 3, y + 4.3);
      y += 7;
      block.elseChildren?.forEach((child) => drawBlockRecursive(child, indentLevel + 1));
    }
  };

  scripts.forEach((script) => {
    script.forEach((block) => drawBlockRecursive(block, 0));
    y += 3;
  });

  return y;
}

// ---------- Générateur principal A4 PDF de correction ----------

export function buildScratchCorrectionPdfDoc(
  exercise: ScratchCorrectedExercise,
  options?: {
    schoolName?: string;
    logo?: PdfLogoAsset | null;
    scriptImage?: CanvasScriptImage | null;
  }
): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  const bottomLimitY = pageHeight - 20;

  let y = 11;

  // 1. En-tête officiel de l'école + Logo (/logo-ecole.png)
  const logo = options?.logo ?? null;
  if (logo && logo.dataUrl) {
    const { widthMm, heightMm } = computePdfLogoDimensionsMm(
      logo.naturalWidth,
      logo.naturalHeight,
      110
    );
    if (widthMm > 0 && heightMm > 0) {
      const logoX = (pageWidth - widthMm) / 2;
      try {
        doc.addImage(logo.dataUrl, logo.format ?? 'PNG', logoX, y, widthMm, heightMm, undefined, 'FAST');
        y += heightMm + 3;
      } catch {
        // Ignore broken logo gracefully
      }
    }
  }

  // Bandeau d'en-tête officiel Formation Scratch + Prof MAHFOUD Mustapha
  doc.setFillColor(13, 45, 107);
  doc.roundedRect(margin, y, contentWidth, 24, 3, 3, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(SCRATCH_PDF_TITLE, margin + 5, y + 9);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(255, 216, 54);
  doc.text(SCRATCH_PDF_TEACHER, pageWidth - margin - 5, y + 9, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(219, 234, 254);
  const schoolLine = cleanScratchPdfText(options?.schoolName || 'École Jall Al Amal - ROBOTIX');
  doc.text(
    `${schoolLine}  |  ${cleanScratchPdfText(exercise.levelLabel)}`,
    margin + 5,
    y + 18
  );

  y += 31;

  // Titre de l'exercice
  doc.setTextColor(22, 101, 232);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  const exHeader = cleanScratchPdfText(`Exercice ${exercise.number} : ${exercise.title}`);
  const titleLines = doc.splitTextToSize(exHeader, contentWidth) as string[];
  doc.text(titleLines, margin, y);
  y += titleLines.length * 6.5 + 3;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > bottomLimitY) {
      doc.addPage();
      y = 18;
    }
  };

  const drawSectionHeading = (label: string, rgb: [number, number, number] = [13, 45, 107]) => {
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...rgb);
    doc.text(cleanScratchPdfText(label), margin, y);
    y += 1.5;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.35);
    doc.line(margin, y, pageWidth - margin, y);
    y += 5;
  };

  const drawParagraph = (text: string) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    const lines = doc.splitTextToSize(cleanScratchPdfText(text), contentWidth) as string[];
    lines.forEach((line) => {
      ensureSpace(6);
      doc.text(line, margin, y);
      y += 5;
    });
    y += 3;
  };

  // Objectif
  drawSectionHeading('1. Objectif de l\'exercice', [22, 101, 232]);
  drawParagraph(exercise.objective);

  // Énoncé complet
  drawSectionHeading('2. Énoncé complet');
  drawParagraph(exercise.statement);

  // Consignes
  drawSectionHeading('3. Consignes de réalisation');
  exercise.instructions.forEach((step, idx) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    const lines = doc.splitTextToSize(
      cleanScratchPdfText(`${idx + 1}. ${step}`),
      contentWidth - 3
    ) as string[];
    ensureSpace(lines.length * 5 + 2);
    doc.text(lines, margin + 2, y);
    y += lines.length * 5 + 1.5;
  });
  y += 3;

  // Script Scratch corrigé avec blocs visuels colorés
  drawSectionHeading('4. Script Scratch corrigé (blocs visuels)', [217, 119, 6]);
  const scriptImg = options?.scriptImage ?? null;
  if (scriptImg && scriptImg.dataUrl && scriptImg.widthPx > 0 && scriptImg.heightPx > 0) {
    const pxToMm = 25.4 / 96;
    let drawW = Math.min(contentWidth, scriptImg.widthPx * pxToMm * 0.85);
    let drawH = drawW * (scriptImg.heightPx / scriptImg.widthPx);
    const maxPageH = bottomLimitY - 22;
    if (drawH > maxPageH) {
      const ratio = maxPageH / drawH;
      drawH = maxPageH;
      drawW = drawW * ratio;
    }
    ensureSpace(drawH + 4);
    const imgX = (pageWidth - drawW) / 2;
    doc.addImage(scriptImg.dataUrl, 'PNG', imgX, y, drawW, drawH, undefined, 'FAST');
    y += drawH + 6;
  } else {
    y = drawVectorBlocksFallback(doc, exercise.correctionScripts, margin, y, contentWidth);
    y += 4;
  }

  // Explication détaillée
  drawSectionHeading('5. Explication détaillée du script');
  exercise.pedagogicalExplanation.forEach((item) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    const lines = doc.splitTextToSize(
      cleanScratchPdfText(`- ${item}`),
      contentWidth - 3
    ) as string[];
    ensureSpace(lines.length * 5 + 2);
    doc.text(lines, margin + 2, y);
    y += lines.length * 5 + 1.5;
  });
  y += 3;

  // Résultat attendu
  drawSectionHeading('6. Résultat attendu', [5, 150, 105]);
  ensureSpace(16);
  const resLines = doc.splitTextToSize(
    cleanScratchPdfText(exercise.expectedResult),
    contentWidth - 10
  ) as string[];
  const boxH = resLines.length * 5 + 8;
  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(167, 243, 208);
  doc.roundedRect(margin, y, contentWidth, boxH, 3, 3, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(6, 95, 70);
  doc.text(resLines, margin + 5, y + 6);

  // Pied de page sur TOUTES les pages : Prof, Mention pédagogique, Numérotation Page X / Y
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    const lineY = pageHeight - 14;
    const footerY = pageHeight - 9;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);
    doc.line(margin, lineY, pageWidth - margin, lineY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(13, 45, 107);
    doc.text(SCRATCH_PDF_TEACHER, margin, footerY);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(SCRATCH_PDF_FOOTER_NOTE, pageWidth / 2, footerY, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(51, 65, 85);
    doc.text(`Page ${p} / ${totalPages}`, pageWidth - margin, footerY, { align: 'right' });
  }

  return doc;
}

function triggerPdfBlobDownload(doc: jsPDF, fileName: string): void {
  if (typeof document !== 'undefined' && typeof URL !== 'undefined') {
    try {
      const blob = doc.output('blob');
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = fileName;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 5000);
      return;
    } catch {
      // Fallback to jsPDF default save below
    }
  }
  doc.save(fileName);
}

export async function downloadScratchCorrectionPdf(
  exercise: ScratchCorrectedExercise,
  options?: { schoolName?: string; skipSave?: boolean }
): Promise<jsPDF> {
  const logo = await loadSchoolLogoForPdf();
  const scriptImage = renderScratchScriptsToPngDataUrl(exercise.correctionScripts);
  const doc = buildScratchCorrectionPdfDoc(exercise, {
    schoolName: options?.schoolName,
    logo,
    scriptImage,
  });

  if (!options?.skipSave) {
    const slug = cleanScratchPdfText(exercise.title)
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 36);
    const fileName = `ROBOTIX_Scratch_Exercice_${exercise.number}_${slug}.pdf`;
    triggerPdfBlobDownload(doc, fileName);
  }

  return doc;
}

// ---------- Générateur principal A4 PDF de module de cours Scratch ----------

export function buildScratchModulePdfDoc(
  module: import('../data/scratchCurriculum').ScratchCourseModule,
  options?: {
    schoolName?: string;
    logo?: PdfLogoAsset | null;
    exampleScriptImage?: CanvasScriptImage | null;
    correctionScriptImage?: CanvasScriptImage | null;
  }
): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  const bottomLimitY = pageHeight - 20;

  let y = 11;

  // 1. En-tête officiel : Image École (/logo-ecole.png)
  const logo = options?.logo ?? null;
  if (logo && logo.dataUrl) {
    const { widthMm, heightMm } = computePdfLogoDimensionsMm(
      logo.naturalWidth,
      logo.naturalHeight,
      110
    );
    if (widthMm > 0 && heightMm > 0) {
      const logoX = (pageWidth - widthMm) / 2;
      try {
        doc.addImage(
          logo.dataUrl,
          logo.format ?? 'PNG',
          logoX,
          y,
          widthMm,
          heightMm,
          undefined,
          'FAST'
        );
        y += heightMm + 3;
      } catch {
        // Ignore broken logo gracefully
      }
    }
  }

  // 2. Bandeau officiel : Titre du module + Prof : MAHFOUD Mustapha
  const moduleHeaderTitle = cleanScratchPdfText(`Module ${module.number} : ${module.title}`);
  doc.setFillColor(13, 45, 107);
  doc.roundedRect(margin, y, contentWidth, 26, 3, 3, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(cleanScratchPdfText(`${SCRATCH_PDF_TITLE} - Cours`), margin + 5, y + 8.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(255, 216, 54);
  doc.text(SCRATCH_PDF_TEACHER, pageWidth - margin - 5, y + 8.5, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(219, 234, 254);
  const schoolLine = cleanScratchPdfText(options?.schoolName || 'École Jall Al Amal - ROBOTIX');
  doc.text(`${schoolLine}  |  ${moduleHeaderTitle}`, margin + 5, y + 18.5);

  y += 33;

  // Titre du module & sous-titre
  doc.setTextColor(22, 101, 232);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15.5);
  const titleLines = doc.splitTextToSize(moduleHeaderTitle, contentWidth) as string[];
  doc.text(titleLines, margin, y);
  y += titleLines.length * 6.5 + 1.5;

  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const subtitleText = cleanScratchPdfText(`${module.subtitle} (${module.durationLabel})`);
  const subLines = doc.splitTextToSize(subtitleText, contentWidth) as string[];
  doc.text(subLines, margin, y);
  y += subLines.length * 4.8 + 4;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > bottomLimitY) {
      doc.addPage();
      y = 18;
    }
  };

  const drawSectionHeading = (label: string, rgb: [number, number, number] = [13, 45, 107]) => {
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...rgb);
    doc.text(cleanScratchPdfText(label), margin, y);
    y += 1.5;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.35);
    doc.line(margin, y, pageWidth - margin, y);
    y += 5;
  };

  const drawParagraph = (text: string) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    const lines = doc.splitTextToSize(cleanScratchPdfText(text), contentWidth) as string[];
    lines.forEach((line) => {
      ensureSpace(6);
      doc.text(line, margin, y);
      y += 4.8;
    });
    y += 2;
  };

  const drawScriptVisual = (
    scriptImage: CanvasScriptImage | null | undefined,
    scripts: ScratchBlockNode[][]
  ) => {
    if (scriptImage && scriptImage.dataUrl && scriptImage.widthPx > 0 && scriptImage.heightPx > 0) {
      const pxToMm = 25.4 / 96;
      let drawW = Math.min(contentWidth, scriptImage.widthPx * pxToMm * 0.85);
      let drawH = drawW * (scriptImage.heightPx / scriptImage.widthPx);
      const maxPageH = bottomLimitY - 22;
      if (drawH > maxPageH) {
        const ratio = maxPageH / drawH;
        drawH = maxPageH;
        drawW = drawW * ratio;
      }
      ensureSpace(drawH + 4);
      const imgX = (pageWidth - drawW) / 2;
      doc.addImage(scriptImage.dataUrl, 'PNG', imgX, y, drawW, drawH, undefined, 'FAST');
      y += drawH + 5;
    } else {
      y = drawVectorBlocksFallback(doc, scripts, margin, y, contentWidth);
      y += 4;
    }
  };

  // 1. Objectifs pédagogiques
  drawSectionHeading('1. Objectifs pédagogiques', [22, 101, 232]);
  module.objectives.forEach((obj) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    const lines = doc.splitTextToSize(cleanScratchPdfText(`- ${obj}`), contentWidth - 3) as string[];
    ensureSpace(lines.length * 4.8 + 2);
    doc.text(lines, margin + 2, y);
    y += lines.length * 4.8 + 1;
  });
  y += 3;

  // 2. Notions essentielles du chapitre
  drawSectionHeading('2. Notions essentielles du chapitre');
  module.topics.forEach((topic, idx) => {
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(13, 45, 107);
    doc.text(cleanScratchPdfText(`${idx + 1}. ${topic.title}`), margin, y);
    y += 4.8;
    drawParagraph(topic.explanation);
  });

  // 3. Exemple de script Scratch
  drawSectionHeading(`3. Exemple de script : ${module.exampleTitle}`, [217, 119, 6]);
  drawParagraph(module.exampleCaption);
  drawScriptVisual(options?.exampleScriptImage ?? null, module.exampleScripts);

  // 4. Étapes de réalisation
  drawSectionHeading('4. Étapes de réalisation');
  module.steps.forEach((step, idx) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    const lines = doc.splitTextToSize(
      cleanScratchPdfText(`${idx + 1}. ${step}`),
      contentWidth - 3
    ) as string[];
    ensureSpace(lines.length * 4.8 + 2);
    doc.text(lines, margin + 2, y);
    y += lines.length * 4.8 + 1.5;
  });
  y += 3;

  // 5. Exercice d'application
  drawSectionHeading(
    `5. Exercice d'application : ${module.applicationExercise.title}`,
    [234, 88, 12]
  );
  const promptLines = doc.splitTextToSize(
    cleanScratchPdfText(module.applicationExercise.prompt),
    contentWidth - 10
  ) as string[];
  const boxH = promptLines.length * 5 + 8;
  ensureSpace(boxH + 4);
  doc.setFillColor(255, 247, 237);
  doc.setDrawColor(253, 186, 116);
  doc.roundedRect(margin, y, contentWidth, boxH, 3, 3, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(154, 52, 18);
  doc.text(promptLines, margin + 5, y + 6);
  y += boxH + 6;

  // 6. Correction expliquée étape par étape
  drawSectionHeading('6. Correction expliquée étape par étape', [5, 150, 105]);
  module.correction.explanationSteps.forEach((step, idx) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    const lines = doc.splitTextToSize(
      cleanScratchPdfText(`${idx + 1}. ${step}`),
      contentWidth - 3
    ) as string[];
    ensureSpace(lines.length * 4.8 + 2);
    doc.text(lines, margin + 2, y);
    y += lines.length * 4.8 + 1.5;
  });
  y += 3;
  drawScriptVisual(options?.correctionScriptImage ?? null, module.correction.scripts);

  // Pied de page officiel sur TOUTES les pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    const lineY = pageHeight - 14;
    const footerY = pageHeight - 9;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);
    doc.line(margin, lineY, pageWidth - margin, lineY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(13, 45, 107);
    doc.text(SCRATCH_PDF_TEACHER, margin, footerY);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(SCRATCH_PDF_FOOTER_NOTE, pageWidth / 2, footerY, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(51, 65, 85);
    doc.text(`Page ${p} / ${totalPages}`, pageWidth - margin, footerY, { align: 'right' });
  }

  return doc;
}

export async function downloadScratchModulePdf(
  module: import('../data/scratchCurriculum').ScratchCourseModule,
  options?: { schoolName?: string; skipSave?: boolean }
): Promise<jsPDF> {
  const logo = await loadSchoolLogoForPdf();
  const exampleScriptImage = renderScratchScriptsToPngDataUrl(module.exampleScripts);
  const correctionScriptImage = renderScratchScriptsToPngDataUrl(module.correction.scripts);
  const doc = buildScratchModulePdfDoc(module, {
    schoolName: options?.schoolName,
    logo,
    exampleScriptImage,
    correctionScriptImage,
  });

  if (!options?.skipSave) {
    const slug = cleanScratchPdfText(module.title)
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 36);
    const fileName = `ROBOTIX_Scratch_Module_${module.number}_${slug}.pdf`;
    triggerPdfBlobDownload(doc, fileName);
  }

  return doc;
}
