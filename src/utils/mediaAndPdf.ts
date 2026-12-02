import { jsPDF } from 'jspdf';
import type { ExerciseQuestion, NiveauClasse, Student } from '../types';
import { isAnswerCorrect, validateProjectFileSize } from './robotixLogic';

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
 * Nettoie les emojis complexes pour un rendu propre dans jsPDF (police standard Helvetica).
 */
function cleanPdfText(input: string): string {
  return input
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/[•▪◦]/g, '-')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/—/g, '-')
    .replace(/\s+\n/g, '\n')
    .trim();
}

export function downloadResumePdf(params: {
  schoolName: string;
  lessonTitle: string;
  niveau: NiveauClasse;
  resumeText: string;
}): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 18;
  const maxWidth = pageWidth - margin * 2;

  // En-tête coloré ROBOTIX
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, pageWidth, 34, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.text('ROBOTIX - Résumé de Leçon', margin, 15);
  doc.setFontSize(11);
  doc.text('Prof Mahfoud Mustapha', pageWidth - margin, 15, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text(
    `${cleanPdfText(params.schoolName || 'École Primaire ROBOTIX')}  |  Niveau : ${params.niveau}`,
    margin,
    25
  );

  let y = 46;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  const titleLines = doc.splitTextToSize(cleanPdfText(params.lessonTitle), maxWidth);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 7 + 6;

  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y - 3, pageWidth - margin, y - 3);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  const paragraphs = cleanPdfText(params.resumeText || 'Résumé non renseigné.').split('\n');

  for (const para of paragraphs) {
    if (!para.trim()) {
      y += 4;
      continue;
    }
    const wrapped = doc.splitTextToSize(para, maxWidth);
    if (y + wrapped.length * 6 > pageHeight - 20) {
      doc.addPage();
      y = 20;
    }
    doc.text(wrapped, margin, y);
    y += wrapped.length * 6 + 2;
  }

  const fileName = `ROBOTIX_Resume_${params.niveau}_${params.lessonTitle
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .slice(0, 32)}.pdf`;
  doc.save(fileName);
}

export function downloadEvaluationPdf(params: {
  schoolName: string;
  student: Student | null;
  lessonTitle: string;
  niveau: NiveauClasse;
  questions: ExerciseQuestion[];
  studentAnswers: Record<string, string>;
  scoreSur20: number;
  date: string;
}): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const maxWidth = pageWidth - margin * 2;

  // Bandeau supérieur
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, pageWidth, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text("ROBOTIX - Fiche d'Évaluation", margin, 13);
  doc.setFontSize(11);
  doc.text('Prof Mahfoud Mustapha', pageWidth - margin, 13, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text(
    `${cleanPdfText(params.schoolName || 'École Primaire ROBOTIX')}  |  Date : ${params.date}`,
    margin,
    23
  );

  // Encadré Informations Élève + Case Note du Prof
  let y = 35;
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

  const fileName = `ROBOTIX_Evaluation_${cleanPdfText(params.student?.nom || 'Eleve')}_${params.niveau}.pdf`.replace(
    /[^a-zA-Z0-9._-]+/g,
    '_'
  );
  doc.save(fileName);
}

export function downloadExercisePdf(params: {
  schoolName: string;
  lessonTitle: string;
  niveau: NiveauClasse;
  questions: ExerciseQuestion[];
}): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const maxWidth = pageWidth - margin * 2;

  // En-tête coloré ROBOTIX + Prof Mahfoud Mustapha
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, pageWidth, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text("ROBOTIX - Fiche d'Exercice", margin, 14);
  doc.setFontSize(11);
  doc.text('Prof Mahfoud Mustapha', pageWidth - margin, 14, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text(
    `${cleanPdfText(params.schoolName || 'École Primaire ROBOTIX')}  |  Classe : ${params.niveau}`,
    margin,
    24
  );

  let y = 43;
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

  const fileName = `ROBOTIX_Exercice_${params.niveau}_${params.lessonTitle
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .slice(0, 32)}.pdf`;
  doc.save(fileName);
}
