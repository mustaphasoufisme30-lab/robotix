import test from 'node:test';
import assert from 'node:assert/strict';
import type { Exercise, Lesson, Result } from '../types';
import {
  computeLessonAvailability,
  computeLessonProgress,
  computeLessonsDashboardStats,
  filterLessonsForLms,
  formatLessonNumber,
  getLessonIllustrationPath,
  loadConsultedByStudent,
  markRubricConsulted,
} from './lessonProgress';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
}

const sampleLesson: Lesson = {
  id: 'l-souris',
  codeEcole: 'ROBOTIX-2026',
  classe: 'CP',
  niveau: 'CP',
  groupe: 'Tous',
  titre: 'La souris',
  contenu: 'La souris permet de déplacer le curseur sur l’écran.',
  resume: 'La souris permet de déplacer le curseur sur l’écran.',
  resumePDF_URL: '',
  recherche_URL: 'https://fr.wikipedia.org/wiki/Souris_(informatique)',
  statut: 'publie',
};

const sampleEx: Exercise = {
  id: 'l-souris_exercice',
  lessonId: 'l-souris',
  type: 'exercice',
  questions: [
    {
      id: 'q1',
      question: 'Q1',
      type: 'QCM',
      choix: ['A', 'B'],
      bonneReponse: 'A',
      explication: '',
      points: 10,
    },
    {
      id: 'q2',
      question: 'Q2',
      type: 'QCM',
      choix: ['A', 'B'],
      bonneReponse: 'B',
      explication: '',
      points: 10,
    },
    {
      id: 'q3',
      question: 'Q3',
      type: 'Vrai/Faux',
      choix: ['Vrai', 'Faux'],
      bonneReponse: 'Vrai',
      explication: '',
      points: 10,
    },
  ],
  statut: 'publie',
  totalSur20: 20,
};

const sampleEv: Exercise = {
  id: 'l-souris_evaluation',
  lessonId: 'l-souris',
  type: 'evaluation',
  questions: [
    {
      id: 'e1',
      question: 'E1',
      type: 'QCM',
      choix: ['A', 'B'],
      bonneReponse: 'A',
      explication: '',
      points: 20,
    },
  ],
  statut: 'publie',
  totalSur20: 20,
};

test('formatLessonNumber pads single digits with leading zero', () => {
  assert.equal(formatLessonNumber(0), '01');
  assert.equal(formatLessonNumber(1), '02');
  assert.equal(formatLessonNumber(9), '10');
});

test('computeLessonProgress never marks available rubrics as completed before real activity', () => {
  const avail = computeLessonAvailability(sampleLesson, sampleEx, sampleEv);
  assert.equal(avail.availableCount, 4);
  assert.equal(avail.exerciceQuestionCount, 3);
  assert.equal(avail.evaluationQuestionCount, 1);

  const initial = computeLessonProgress({
    lesson: sampleLesson,
    exercice: sampleEx,
    evaluation: sampleEv,
    results: [],
    studentId: 'st-1',
    consulted: {},
  });
  assert.equal(initial.completedCount, 0);
  assert.equal(initial.percent, 0);
  assert.equal(initial.isLessonCompleted, false);
  assert.equal(initial.ctaMode, 'start');
  assert.equal(initial.nextTab, 'resume');
});

test('computeLessonProgress advances CTA strictly in pedagogical order (resume -> exercice -> evaluation -> recherche -> review)', () => {
  const afterResume = computeLessonProgress({
    lesson: sampleLesson,
    exercice: sampleEx,
    evaluation: sampleEv,
    results: [],
    studentId: 'st-1',
    consulted: { resume: true },
  });
  assert.equal(afterResume.completedCount, 1);
  assert.equal(afterResume.ctaMode, 'continue');
  assert.equal(afterResume.nextTab, 'exercice');

  const resultsExOnly: Result[] = [
    { id: 'r1', studentId: 'st-1', lessonId: 'l-souris', type: 'exercice', score: 18, date: '2026-12-10' },
  ];
  const afterEx = computeLessonProgress({
    lesson: sampleLesson,
    exercice: sampleEx,
    evaluation: sampleEv,
    results: resultsExOnly,
    studentId: 'st-1',
    consulted: { resume: true },
  });
  assert.equal(afterEx.completedCount, 2);
  assert.equal(afterEx.nextTab, 'evaluation');

  const resultsBoth: Result[] = [
    ...resultsExOnly,
    { id: 'r2', studentId: 'st-1', lessonId: 'l-souris', type: 'evaluation', score: 20, date: '2026-12-10' },
  ];
  const afterEv = computeLessonProgress({
    lesson: sampleLesson,
    exercice: sampleEx,
    evaluation: sampleEv,
    results: resultsBoth,
    studentId: 'st-1',
    consulted: { resume: true },
  });
  assert.equal(afterEv.completedCount, 3);
  assert.equal(afterEv.nextTab, 'recherche');

  const allDone = computeLessonProgress({
    lesson: sampleLesson,
    exercice: sampleEx,
    evaluation: sampleEv,
    results: resultsBoth,
    studentId: 'st-1',
    consulted: { resume: true, recherche: true },
  });
  assert.equal(allDone.completedCount, 4);
  assert.equal(allDone.percent, 100);
  assert.equal(allDone.isLessonCompleted, true);
  assert.equal(allDone.ctaMode, 'review');
  assert.equal(allDone.nextTab, 'resume');
});

test('computeLessonsDashboardStats aggregates real totals, published, completed, and remaining lessons', () => {
  const draftLesson: Lesson = {
    ...sampleLesson,
    id: 'l-clavier',
    titre: 'Le clavier',
    statut: 'brouillon',
    recherche_URL: '',
  };

  const results: Result[] = [
    { id: 'r1', studentId: 'st-1', lessonId: 'l-souris', type: 'exercice', score: 16, date: '2026-12-10' },
    { id: 'r2', studentId: 'st-1', lessonId: 'l-souris', type: 'evaluation', score: 18, date: '2026-12-10' },
  ];

  const stats = computeLessonsDashboardStats({
    lessons: [sampleLesson, draftLesson],
    exercises: [sampleEx, sampleEv],
    results,
    studentId: 'st-1',
    consultedByLesson: {
      'l-souris': { resume: true, recherche: true },
    },
  });

  assert.equal(stats.totalLessons, 2);
  assert.equal(stats.publishedLessons, 1);
  assert.equal(stats.completedLessons, 1);
  assert.equal(stats.inProgressLessons, 0);
  assert.equal(stats.remainingLessons, 1);
  assert.equal(stats.overallPercent, 50);
  assert.equal(stats.availableEvaluationsCount, 1);
});

test('filterLessonsForLms enforces admin-only draft access and filters by level, year, group, status, availability, and search', () => {
  const draftClavier: Lesson = {
    ...sampleLesson,
    id: 'l-clavier',
    classe: 'CE1',
    niveau: 'CE1',
    groupe: 'A',
    titre: 'Le clavier',
    statut: 'brouillon',
    recherche_URL: '',
  };

  // Student view MUST exclude drafts even if statusFilter === 'brouillon'
  const studentList = filterLessonsForLms({
    lessons: [sampleLesson, draftClavier],
    exercises: [sampleEx, sampleEv],
    isProfMode: false,
    levelFilter: 'Toutes',
    yearFilter: 'Toutes',
    groupFilter: 'Tous',
    statusFilter: 'brouillon',
    availabilityFilter: 'avec_evaluation',
    searchQuery: '',
  });
  assert.deepEqual(
    studentList.map((l) => l.id),
    ['l-souris']
  );

  // Prof view can filter specifically for drafts
  const profDrafts = filterLessonsForLms({
    lessons: [sampleLesson, draftClavier],
    exercises: [sampleEx, sampleEv],
    isProfMode: true,
    levelFilter: 'Toutes',
    yearFilter: '2ème année',
    groupFilter: 'A',
    statusFilter: 'brouillon',
    availabilityFilter: 'toutes',
    searchQuery: 'clavier',
  });
  assert.deepEqual(
    profDrafts.map((l) => l.id),
    ['l-clavier']
  );
});

test('getLessonIllustrationPath resolves dedicated 3D topic illustrations', () => {
  assert.ok(getLessonIllustrationPath('La souris').includes('lms_lesson_mouse'));
  assert.ok(getLessonIllustrationPath('Le clavier').includes('lms_lesson_keyboard'));
  assert.ok(getLessonIllustrationPath('Scratch 1 : Le lutin').includes('lms_lesson_scratch'));
  assert.ok(getLessonIllustrationPath('Mon robot autonome').includes('lms_lesson_robotics'));
});

test('markRubricConsulted persists per-student resume and recherche consultations', () => {
  const store = createMemoryStorage();
  assert.deepEqual(loadConsultedByStudent('st-1', store), {});

  markRubricConsulted('st-1', 'l-souris', 'resume', store);
  assert.deepEqual(loadConsultedByStudent('st-1', store), {
    'l-souris': { resume: true },
  });

  markRubricConsulted('st-1', 'l-souris', 'recherche', store);
  assert.deepEqual(loadConsultedByStudent('st-1', store), {
    'l-souris': { resume: true, recherche: true },
  });
  assert.deepEqual(loadConsultedByStudent('st-2', store), {});
});
