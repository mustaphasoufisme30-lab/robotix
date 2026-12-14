import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SCRATCH_CORRECTED_EXERCISES,
  SCRATCH_COURSE_MODULES,
  SCRATCH_LEVEL_META,
} from '../data/scratchCurriculum';
import { SCRATCH_PALETTE, collectScriptCategories } from './scratchBlocks';
import {
  computeScratchProgressStats,
  loadScratchCourseProgress,
  saveScratchCourseProgress,
  toggleModuleCompleted,
} from './scratchCourseProgress';
import { buildScratchCorrectionPdfDoc, buildScratchModulePdfDoc } from './scratchPdf';

test('Course curriculum contains all 10 required modules with complete pedagogical fields', () => {
  assert.equal(SCRATCH_COURSE_MODULES.length, 10);

  const expectedTitles = [
    'Découvrir Scratch',
    'Les mouvements',
    'Apparence et costumes',
    'Sons et événements',
    'Les boucles',
    'Conditions et opérateurs',
    'Variables',
    'Capteurs',
    'Listes et messages',
    'Projets pratiques',
  ];

  SCRATCH_COURSE_MODULES.forEach((mod, idx) => {
    assert.equal(mod.number, idx + 1);
    assert.equal(mod.title, expectedTitles[idx]);
    assert.ok(mod.objectives.length >= 3);
    assert.ok(mod.topics.length >= 4);
    assert.ok(mod.exampleScripts.length >= 1);
    assert.ok(mod.steps.length >= 3);
    assert.ok(mod.applicationExercise.prompt.length > 20);
    assert.ok(mod.correction.explanationSteps.length >= 2);
    assert.ok(mod.correction.scripts.length >= 1);
  });
});

test('Corrected exercises cover all 3 levels and all 10 required exercises', () => {
  assert.equal(SCRATCH_CORRECTED_EXERCISES.length, 10);

  const debutant = SCRATCH_CORRECTED_EXERCISES.filter((e) => e.level === 'debutant');
  const intermediaire = SCRATCH_CORRECTED_EXERCISES.filter((e) => e.level === 'intermediaire');
  const avance = SCRATCH_CORRECTED_EXERCISES.filter((e) => e.level === 'avance');

  assert.equal(debutant.length, 4);
  assert.equal(intermediaire.length, 3);
  assert.equal(avance.length, 3);

  assert.ok(SCRATCH_LEVEL_META.debutant.title.includes('Débutant'));
  assert.ok(SCRATCH_LEVEL_META.intermediaire.title.includes('Intermédiaire'));
  assert.ok(SCRATCH_LEVEL_META.avance.title.includes('Avancé'));

  SCRATCH_CORRECTED_EXERCISES.forEach((ex, idx) => {
    assert.equal(ex.number, idx + 1);
    assert.ok(ex.objective.length > 10);
    assert.ok(ex.statement.length > 15);
    assert.ok(ex.instructions.length >= 3);
    assert.ok(ex.correctionScripts.length >= 1);
    assert.ok(ex.pedagogicalExplanation.length >= 2);
    assert.ok(ex.expectedResult.length > 10);

    const usedCats = collectScriptCategories(ex.correctionScripts);
    assert.ok(usedCats.length >= 2);
    usedCats.forEach((cat) => {
      assert.ok(SCRATCH_PALETTE[cat].fill.startsWith('#'));
    });
  });
});

test('Course progress helper tracks completion, stats, and localStorage persistence', () => {
  const memory = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => {
      memory.set(k, v);
    },
  };

  let progress = loadScratchCourseProgress('eleve-1', mockStorage);
  assert.deepEqual(progress.completedModuleIds, []);

  progress = toggleModuleCompleted(progress, 'module-1', true);
  progress = toggleModuleCompleted(progress, 'module-2', true);
  saveScratchCourseProgress(progress, 'eleve-1', mockStorage);

  const reloaded = loadScratchCourseProgress('eleve-1', mockStorage);
  assert.deepEqual(reloaded.completedModuleIds, ['module-1', 'module-2']);
  assert.equal(reloaded.lastModuleId, 'module-2');

  const stats = computeScratchProgressStats(reloaded.completedModuleIds, 10);
  assert.equal(stats.completedCount, 2);
  assert.equal(stats.totalCount, 10);
  assert.equal(stats.percent, 20);
});

test('buildScratchCorrectionPdfDoc generates valid A4 PDF with official header, teacher, and page numbering', () => {
  const ex10 = SCRATCH_CORRECTED_EXERCISES[9];
  const doc = buildScratchCorrectionPdfDoc(ex10, {
    schoolName: 'École Jall Al Amal - ROBOTIX',
    logo: null,
    scriptImage: null,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  // A4 dimensions in mm (~210 x 297)
  assert.ok(Math.abs(pageWidth - 210) < 1);
  assert.ok(Math.abs(pageHeight - 297) < 1);

  const totalPages = doc.getNumberOfPages();
  assert.ok(totalPages >= 1);

  const rawPdf = doc.output('arraybuffer');
  assert.ok(rawPdf.byteLength > 2000);

  const textDump = new TextDecoder('latin1').decode(rawPdf);
  assert.ok(textDump.includes('Formation Scratch'));
  assert.ok(textDump.includes('MAHFOUD Mustapha'));
  assert.ok(textDump.includes(`Page 1 / ${totalPages}`));
});

test('buildScratchModulePdfDoc generates valid A4 PDF for course modules with school header, module title, and Prof MAHFOUD Mustapha', () => {
  const mod1 = SCRATCH_COURSE_MODULES[0];
  const doc = buildScratchModulePdfDoc(mod1, {
    schoolName: 'École Jall Al Amal - ROBOTIX',
    logo: null,
    exampleScriptImage: null,
    correctionScriptImage: null,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  assert.ok(Math.abs(pageWidth - 210) < 1);
  assert.ok(Math.abs(pageHeight - 297) < 1);

  const totalPages = doc.getNumberOfPages();
  assert.ok(totalPages >= 1);

  const rawPdf = doc.output('arraybuffer');
  assert.ok(rawPdf.byteLength > 2000);

  const textDump = new TextDecoder('latin1').decode(rawPdf);
  assert.ok(textDump.includes('Formation Scratch - Informatique - Cours'));
  assert.ok(textDump.includes('Prof : MAHFOUD Mustapha'));
  assert.ok(textDump.includes('Module 1'));
  assert.ok(textDump.includes('Objectifs'));
  assert.ok(textDump.includes(`Page 1 / ${totalPages}`));

  const mod10 = SCRATCH_COURSE_MODULES[9];
  const doc10 = buildScratchModulePdfDoc(mod10, {
    schoolName: 'École Jall Al Amal - ROBOTIX',
  });
  const textDump10 = new TextDecoder('latin1').decode(doc10.output('arraybuffer'));
  assert.ok(textDump10.includes('Module 10'));
  assert.ok(textDump10.includes('Prof : MAHFOUD Mustapha'));
});
