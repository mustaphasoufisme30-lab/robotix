import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildEvaluationPdfDoc,
  buildExercisePdfDoc,
  buildResumePdfDoc,
  computePdfLogoDimensionsMm,
  RESUME_DESIGN_TOKENS,
  SCHOOL_HEADER_SUBTITLE,
  SCHOOL_HEADER_TITLE,
  SCHOOL_LOGO_PATH,
  SCHOOL_LOGO_TARGET_WIDTH_PX,
  splitResumeParagraphs,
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

test('splitResumeParagraphs preserves emojis, rejoins orphan punctuation, and splits cleanly into readable paragraphs', () => {
  const input =
    '🖱️ La souris de l’ordinateur 🖱️\n. Elle a deux petits boutons.\r\n\r\n👉 Elle permet de cliquer.\n\n✨ C’est magique !';
  const paragraphs = splitResumeParagraphs(input);
  assert.deepEqual(paragraphs, [
    '🖱️ La souris de l’ordinateur 🖱️. Elle a deux petits boutons.',
    '👉 Elle permet de cliquer.',
    '✨ C’est magique !',
  ]);
  assert.deepEqual(splitResumeParagraphs('   \n\n  '), []);
});

test('buildResumePdfDoc uses A4 20mm margins, #1E3A8A 22pt title, #FFFBEB card, #1F2937 14.5pt body, and clean multi-page pagination', () => {
  assert.equal(RESUME_DESIGN_TOKENS.titleColorHex, '#1E3A8A');
  assert.equal(RESUME_DESIGN_TOKENS.subtitleColorHex, '#6B7280');
  assert.equal(RESUME_DESIGN_TOKENS.bodyColorHex, '#1F2937');
  assert.equal(RESUME_DESIGN_TOKENS.cardBgHex, '#FFFBEB');
  assert.equal(RESUME_DESIGN_TOKENS.pdfMarginMm, 20);
  assert.equal(RESUME_DESIGN_TOKENS.pdfTitlePt, 22);
  assert.ok(RESUME_DESIGN_TOKENS.pdfBodyPt >= 14 && RESUME_DESIGN_TOKENS.pdfBodyPt <= 15);
  assert.equal(RESUME_DESIGN_TOKENS.pdfLineHeightFactor, 1.7);

  const shortDoc = buildResumePdfDoc(
    {
      schoolName: 'Groupe Scolaire Jail Al Amal',
      lessonTitle: 'La souris',
      niveau: 'CP',
      resumeText:
        '🖱️ La souris est un outil très utile pour utiliser un ordinateur.\n\nElle possède un bouton gauche, un bouton droit et une molette au milieu.',
    },
    null
  );
  assert.equal(shortDoc.getNumberOfPages(), 1);
  assert.ok(Math.abs(shortDoc.internal.pageSize.getWidth() - 210) < 0.5);
  assert.ok(Math.abs(shortDoc.internal.pageSize.getHeight() - 297) < 0.5);

  const shortRaw = shortDoc.output();
  // #FFFBEB fill color in PDF RGB (jsPDF emits "1. 0.98 0.92 rg")
  assert.match(shortRaw, /1\.0* 0\.98\d* 0\.92\d* rg/, 'PDF should render the #FFFBEB yellow card');
  // #1E3A8A title color in PDF RGB (30/255=0.118, 58/255=0.227, 138/255=0.541)
  assert.match(shortRaw, /0\.11[78]\d* 0\.227\d* 0\.541\d* rg/, 'PDF title should use #1E3A8A');
  // #1F2937 body text color in PDF RGB (31/255=0.122, 41/255=0.161, 55/255=0.216)
  assert.match(shortRaw, /0\.12[12]\d* 0\.16[01]\d* 0\.21[56]\d* rg/, 'PDF body should use #1F2937');
  assert.ok(shortRaw.includes('La souris'), 'PDF should include lesson title');
  assert.ok(shortRaw.includes('Niveau CP - Version publi'), 'PDF should include level subtitle');

  // Long résumé + very long unbroken word should paginate cleanly to 2+ pages without throwing
  const longText = Array.from(
    { length: 24 },
    (_, i) =>
      `Paragraphe ${i + 1} : La souris permet de pointer, cliquer et faire défiler les pages sur l'ordinateur de la classe CP. ${
        i === 2 ? 'SuperLongMotSansEspacePourTesterLeRetourALaLigneAutomatiqueSansAucuneCoupureAuBordDroitDuPdf1234567890' : ''
      }`
  ).join('\n\n');
  const longDoc = buildResumePdfDoc(
    {
      schoolName: 'Groupe Scolaire Jail Al Amal',
      lessonTitle: 'La souris',
      niveau: 'CP',
      resumeText: longText,
    },
    null
  );
  assert.ok(longDoc.getNumberOfPages() >= 2, 'Long résumé should paginate cleanly across multiple pages');
});

