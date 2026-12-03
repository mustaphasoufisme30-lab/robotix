import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildEvaluationPdfDoc,
  buildExercisePdfDoc,
  buildResumePdfDoc,
  computePdfLogoDimensionsMm,
  SCHOOL_HEADER_SUBTITLE,
  SCHOOL_HEADER_TITLE,
  SCHOOL_LOGO_PATH,
  SCHOOL_LOGO_TARGET_WIDTH_PX,
  type PdfLogoAsset,
} from './mediaAndPdf';
import type { ExerciseQuestion, Student } from '../types';

const SAMPLE_QUESTIONS: ExerciseQuestion[] = [
  {
    id: 'q1',
    question: 'Quelle touche sert à effacer un caractère ?',
    type: 'QCM',
    choix: ['Entrée', 'Retour arrière', 'Espace', 'Maj'],
    bonneReponse: 'Retour arrière',
    explication: 'Retour arrière efface la lettre précédente.',
    points: 20,
  },
];

const SAMPLE_STUDENT: Student = {
  id: 'st-1',
  nom: 'Naji',
  prenom: 'Driss',
  classe: 'CP',
  groupe: 'Groupe A',
  codeEcole: 'ROBOTIX-2026',
  avatar: 'garcon',
  points: 51,
  badges: [],
  derniereActivite: '2026-12-02',
};

test('school PDF header constants and proportional 120px logo sizing', () => {
  assert.equal(SCHOOL_LOGO_PATH, '/logo-ecole.png');
  assert.equal(SCHOOL_LOGO_TARGET_WIDTH_PX, 120);
  assert.equal(SCHOOL_HEADER_TITLE, 'Groupe Scolaire Jail Al Amal - Fès');
  assert.equal(SCHOOL_HEADER_SUBTITLE, 'ROBOTIX - Suivi Scolaire');

  const dims = computePdfLogoDimensionsMm(496, 111, 120);
  assert.equal(dims.widthMm, 31.75);
  assert.ok(Math.abs(dims.widthMm / dims.heightMm - 496 / 111) < 1e-6);

  assert.deepEqual(computePdfLogoDimensionsMm(0, 100, 120), { widthMm: 0, heightMm: 0 });
  assert.deepEqual(computePdfLogoDimensionsMm(100, -5, 120), { widthMm: 0, heightMm: 0 });
});

test('all 3 PDF builders embed the real /public/logo-ecole.png and exact school header', () => {
  const logoFilePath = path.resolve(process.cwd(), 'public/logo-ecole.png');
  assert.equal(fs.existsSync(logoFilePath), true, 'public/logo-ecole.png must exist');
  const rawBase64 = fs.readFileSync(logoFilePath).toString('base64');
  const logoAsset: PdfLogoAsset = {
    dataUrl: `data:image/jpeg;base64,${rawBase64}`,
    naturalWidth: 496,
    naturalHeight: 111,
    format: 'JPEG',
  };

  const resumeOut = buildResumePdfDoc(
    {
      schoolName: 'Groupe Scolaire Jail Al Amal',
      lessonTitle: 'Les éléments essentiels de l’ordinateur',
      niveau: 'CP',
      resumeText: 'Un ordinateur possède un écran, un clavier et une souris.',
    },
    logoAsset
  ).output();

  const exerciseOut = buildExercisePdfDoc(
    {
      schoolName: 'Groupe Scolaire Jail Al Amal',
      lessonTitle: 'Le clavier',
      niveau: 'CP',
      questions: SAMPLE_QUESTIONS,
    },
    logoAsset
  ).output();

  const evalOut = buildEvaluationPdfDoc(
    {
      schoolName: 'Groupe Scolaire Jail Al Amal',
      student: SAMPLE_STUDENT,
      lessonTitle: 'Le clavier',
      niveau: 'CP',
      questions: SAMPLE_QUESTIONS,
      studentAnswers: { q1: 'Retour arrière' },
      scoreSur20: 20,
      date: '02/12/2026',
    },
    logoAsset
  ).output();

  for (const [name, pdf] of [
    ['Résumé', resumeOut],
    ['Exercice', exerciseOut],
    ['Évaluation', evalOut],
  ] as const) {
    assert.ok(pdf.startsWith('%PDF-'), `${name} PDF should start with %PDF-`);
    assert.ok(pdf.includes('/Subtype /Image'), `${name} PDF should embed the logo image`);
    assert.ok(
      pdf.includes('Groupe Scolaire Jail Al Amal'),
      `${name} PDF should contain school header title`
    );
    assert.ok(
      pdf.includes('ROBOTIX - Suivi Scolaire'),
      `${name} PDF should contain ROBOTIX subtitle`
    );
  }
});

test('all 3 PDF builders still generate cleanly without crashing when logo is missing or corrupt', () => {
  const corruptLogo: PdfLogoAsset = {
    dataUrl: 'data:image/png;base64,NOT_A_VALID_IMAGE',
    naturalWidth: 496,
    naturalHeight: 111,
    format: 'PNG',
  };

  for (const logo of [null, corruptLogo]) {
    const resumePdf = buildResumePdfDoc(
      {
        schoolName: 'École Jail Al Amal',
        lessonTitle: 'Test sans logo',
        niveau: 'CE1',
        resumeText: 'Contenu normal conservé.',
      },
      logo
    ).output();
    assert.ok(resumePdf.startsWith('%PDF-'));
    assert.ok(resumePdf.includes('ROBOTIX - Suivi Scolaire'));

    const exercisePdf = buildExercisePdfDoc(
      {
        schoolName: 'École Jail Al Amal',
        lessonTitle: 'Test exercice sans logo',
        niveau: 'CE1',
        questions: SAMPLE_QUESTIONS,
      },
      logo
    ).output();
    assert.ok(exercisePdf.startsWith('%PDF-'));
    assert.ok(exercisePdf.includes('ROBOTIX - Suivi Scolaire'));

    const evalPdf = buildEvaluationPdfDoc(
      {
        schoolName: 'École Jail Al Amal',
        student: SAMPLE_STUDENT,
        lessonTitle: 'Test évaluation sans logo',
        niveau: 'CE1',
        questions: SAMPLE_QUESTIONS,
        studentAnswers: { q1: 'Retour arrière' },
        scoreSur20: 20,
        date: '02/12/2026',
      },
      logo
    ).output();
    assert.ok(evalPdf.startsWith('%PDF-'));
    assert.ok(evalPdf.includes('ROBOTIX - Suivi Scolaire'));
  }
});
