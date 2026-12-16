import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertProfAuthForWrite,
  AVATARS,
  buildGeminiQuizPrompt,
  buildParentShareMessage,
  buildParentWhatsAppProfMessage,
  buildParentWhatsAppProfUrl,
  computeDashboardStats,
  computeStudentStatsAndBadges,
  deduplicatePendingRequests,
  deriveProjectTitleFromSb3Filename,
  evaluateQuiz,
  filterLessonsForStudent,
  filterResultsForProf,
  filterScratchExercisesForStudent,
  filterScratchProjectsForProf,
  filterValidatedStudentsForProf,
  filterVisibleLessonsForStudent,
  findMatchingPendingRequest,
  findStudentByNomPrenom,
  formatAnneePrimaire,
  formatFirebaseAuthError,
  formatFirestoreMutationError,
  formatFrenchNumber,
  formatNiveauOptionLabel,
  formatProfStudentNames,
  generateStudentCode,
  getAvatarEmoji,
  getParentScopedChildData,
  getRobotixLevel,
  isExerciseVisibleForStudent,
  isLessonHiddenFromStudents,
  isLessonVisibleForStudent,
  isMobileOrInAppBrowser,
  isPopupBlockedAuthError,
  mapGeminiQuestionsToExerciseQuestions,
  mergeStudentBadges,
  normaliserClasse,
  normaliserCodeEcole,
  normaliserGroupe,
  normalizeQuestionPointsTo20,
  normalizeRequestName,
  normalizeSchoolCodeInput,
  parseGoogleGeminiHttpResponse,
  PROF_RECHERCHE_TIP,
  resolveRechercheLink,
  sanitizeFrenchNameInput,
  shouldFallbackToRedirectAuth,
  validateFirebaseConfig,
  validateProjectFileSize,
  validateRechercheUrl,
  validateSb3File,
  verifyParentChildLink,
  verifySchoolCode,
} from './robotixLogic';
import { GEMINI_MODEL, buildGoogleGeminiUrl } from './geminiClient';
import type {
  Atelier,
  Exercise,
  ExerciseQuestion,
  Lesson,
  Result,
  StudentRequest,
  School,
  ScratchExercise,
  ScratchProject,
  Student,
} from '../types';

test('AVATARS exposes only Fille and Garçon options', () => {
  assert.equal(AVATARS.length, 2);
  assert.deepEqual(
    AVATARS.map((a) => a.key),
    ['fille', 'garcon']
  );
  assert.equal(getAvatarEmoji('fille'), '👧');
  assert.equal(getAvatarEmoji('garcon'), '👦');
});

test('getRobotixLevel returns exact tiers and progress boundaries', () => {
  const l0 = getRobotixLevel(0);
  assert.equal(l0.nom, 'Apprenti');
  assert.equal(l0.pointsToNext, 51);

  const l50 = getRobotixLevel(50);
  assert.equal(l50.nom, 'Apprenti');
  assert.equal(l50.pointsToNext, 1);

  const l51 = getRobotixLevel(51);
  assert.equal(l51.nom, 'Roboticien');

  const l150 = getRobotixLevel(150);
  assert.equal(l150.nom, 'Roboticien');

  const l151 = getRobotixLevel(151);
  assert.equal(l151.nom, 'Super Roboticien');

  const l300 = getRobotixLevel(300);
  assert.equal(l300.nom, 'Super Roboticien');

  const l301 = getRobotixLevel(301);
  assert.equal(l301.nom, 'Maître Roboticien');
  assert.equal(l301.progressPercent, 100);
  assert.equal(l301.nextThreshold, null);
});

test('evaluateQuiz computes /20 score, accents-insensitive matching, and medals', () => {
  const questions: ExerciseQuestion[] = [
    {
      id: 'q1',
      question: 'Quel bloc lance un programme Scratch ?',
      type: 'QCM',
      choix: ['Drapeau vert', 'Carré rouge'],
      bonneReponse: 'Drapeau vert',
      explication: 'Le drapeau vert démarre le script !',
      points: 10,
    },
    {
      id: 'q2',
      question: 'Le personnage dans Scratch s’appelle un ...',
      type: 'Compléter',
      choix: [],
      bonneReponse: 'Lutin',
      explication: 'C’est le lutin !',
      points: 10,
    },
  ];

  const perfect = evaluateQuiz(questions, { q1: 'Drapeau vert', q2: '  lutin ' });
  assert.equal(perfect.scoreSur20, 20);
  assert.equal(perfect.medalBadgeId, 'badge_or');
  assert.ok(perfect.unlockedBadgeIds.includes('score_parfait'));

  const bronze = evaluateQuiz(questions, { q1: 'Drapeau vert', q2: 'robot' });
  assert.equal(bronze.scoreSur20, 10);
  assert.equal(bronze.medalBadgeId, 'badge_bronze');

  const zero = evaluateQuiz(questions, { q1: 'Carré rouge', q2: 'non' });
  assert.equal(zero.scoreSur20, 0);
  assert.equal(zero.medalBadgeId, null);
});

test('normalizeQuestionPointsTo20 sums exactly to 20', () => {
  const sample: ExerciseQuestion[] = Array.from({ length: 6 }, (_, i) => ({
    id: `q${i}`,
    question: `Q${i}`,
    type: 'Vrai/Faux',
    choix: ['Vrai', 'Faux'],
    bonneReponse: 'Vrai',
    explication: 'ok',
    points: 1,
  }));
  const normalized = normalizeQuestionPointsTo20(sample);
  const sum = Math.round(normalized.reduce((acc, q) => acc + q.points, 0) * 10) / 10;
  assert.equal(sum, 20);
});

test('verifySchoolCode matches case-insensitively and rejects invalid codes', () => {
  const schools: School[] = [
    { id: 'main', nomEcole: 'École Al Amal Fès', codeEcole: 'ROBOTIX-FEZ-2026' },
  ];
  assert.equal(verifySchoolCode(' robotix-fez-2026 ', schools)?.nomEcole, 'École Al Amal Fès');
  assert.equal(verifySchoolCode('MAUVAIS-CODE', schools), null);
  assert.equal(verifySchoolCode('', schools), null);
});

test('findStudentByNomPrenom finds validated students in normal or swapped order and rejects unknown students', () => {
  const students: Student[] = [
    {
      id: 's1',
      nom: 'El alami',
      prenom: 'Youssef',
      classe: 'CE2',
      groupe: 'Groupe B',
      avatar: 'garcon',
      points: 120,
      badges: ['badge_or'],
      derniereActivite: '2026-12-01',
    },
    {
      id: 's2',
      nom: 'Naji',
      prenom: 'Driss',
      classe: 'CP',
      groupe: 'Groupe A',
      avatar: 'garcon',
      points: 60,
      badges: [],
      derniereActivite: '2026-12-01',
    },
    {
      id: 's3',
      nom: 'Bennani',
      prenom: 'Éléna',
      classe: 'CM1',
      groupe: 'Groupe B',
      avatar: 'fille',
      points: 60,
      badges: [],
      derniereActivite: '2026-12-01',
    },
  ];

  assert.equal(findStudentByNomPrenom('Naji', 'Driss', students)?.id, 's2');
  assert.equal(findStudentByNomPrenom('Driss', 'Naji', students)?.id, 's2');
  assert.equal(findStudentByNomPrenom('  el   alami ', 'YOUSSEF', students)?.id, 's1');
  assert.equal(findStudentByNomPrenom('Youssef', 'El alami', students)?.id, 's1');
  assert.equal(findStudentByNomPrenom('Alami', 'Youssef El', students)?.id, 's1');
  assert.equal(findStudentByNomPrenom('bennani', 'elena', students)?.id, 's3');
  assert.equal(findStudentByNomPrenom('Inconnu', 'Youssef', students), null);
  assert.equal(findStudentByNomPrenom('', 'Youssef', students), null);
  assert.equal(findStudentByNomPrenom('El alami', '   ', students), null);
});

test('mergeStudentBadges unlocks rank badges automatically at thresholds', () => {
  const badges = mergeStudentBadges(['premier_pas'], ['badge_or'], 320);
  assert.ok(badges.includes('premier_pas'));
  assert.ok(badges.includes('badge_or'));
  assert.ok(badges.includes('niveau_roboticien'));
  assert.ok(badges.includes('niveau_super'));
  assert.ok(badges.includes('niveau_maitre'));
});

test('computeDashboardStats aggregates students, ateliers, and averages accurately', () => {
  const students: Student[] = [
    {
      id: 's1',
      nom: 'El Amrani',
      prenom: 'Youssef',
      classe: 'CE2',
      groupe: 'Groupe A',
      avatar: 'garcon',
      points: 120,
      badges: ['badge_or'],
      derniereActivite: '2026-12-01',
    },
    {
      id: 's2',
      nom: 'Bennani',
      prenom: 'Salma',
      classe: 'CM1',
      groupe: 'Groupe B',
      avatar: 'fille',
      points: 60,
      badges: [],
      derniereActivite: '2026-12-01',
    },
  ];
  const ateliers: Atelier[] = [
    {
      id: 'a1',
      photo_URL: 'data:image/jpeg;base64,abc',
      titre: 'Robot suiveur',
      description: 'Mon premier robot',
      nom: 'El Amrani',
      prenom: 'Youssef',
      classe: 'CE2',
      groupe: 'Groupe A',
      studentId: 's1',
      statut: 'publie',
      likes: 4,
      projetSemaine: true,
    },
    {
      id: 'a2',
      photo_URL: 'data:image/jpeg;base64,def',
      titre: 'Jeu Scratch',
      description: 'En attente',
      nom: 'Bennani',
      prenom: 'Salma',
      classe: 'CM1',
      groupe: 'Groupe B',
      studentId: 's2',
      statut: 'en_attente',
      likes: 0,
      projetSemaine: false,
    },
  ];
  const results: Result[] = [
    { id: 'r1', studentId: 's1', lessonId: 'l1', score: 18, date: '2026-12-01' },
    { id: 'r2', studentId: 's1', lessonId: 'l2', score: 14, date: '2026-12-01' },
    { id: 'r3', studentId: 's2', lessonId: 'l1', score: 16, date: '2026-12-01' },
  ];

  const stats = computeDashboardStats(students, ateliers, results);
  assert.equal(stats.totalEleves, 2);
  assert.equal(stats.totalAteliersPublies, 1);
  assert.equal(stats.totalAteliersEnAttente, 1);
  assert.equal(stats.moyenneScores, 16);
  assert.equal(stats.completedByStudent.s1, 2);
  assert.equal(stats.avgByStudent.s1, 16);
});

test('filterLessonsForStudent enforces codeEcole, classe, groupe (A/B/Tous), and search isolation', () => {
  const youssefCE2A: Student = {
    id: 'st-youssef',
    nom: 'El Amrani',
    prenom: 'Youssef',
    classe: 'CE2',
    groupe: 'Groupe A',
    codeEcole: 'ROBOTIX-FEZ-2026',
    avatar: 'garcon',
    points: 40,
    badges: [],
    derniereActivite: '2026-12-01',
  };

  const lessons: Lesson[] = [
    {
      id: 'l-ce2-a',
      codeEcole: 'ROBOTIX-FEZ-2026',
      classe: 'CE2',
      niveau: 'CE2',
      groupe: 'A',
      titre: 'Scratch Lutin Groupe A',
      contenu: 'Contenu A',
      resume: 'Contenu A',
      resumePDF_URL: '',
      statut: 'publie',
    },
    {
      id: 'l-ce2-tous',
      codeEcole: 'ROBOTIX-FEZ-2026',
      classe: 'CE2',
      niveau: 'CE2',
      groupe: 'Tous',
      titre: 'Scratch Boucles pour tous',
      contenu: 'Boucles',
      resume: 'Boucles',
      resumePDF_URL: '',
      statut: 'publie',
    },
    {
      id: 'l-ce2-b',
      codeEcole: 'ROBOTIX-FEZ-2026',
      classe: 'CE2',
      niveau: 'CE2',
      groupe: 'B',
      titre: 'Scratch Spécial Groupe B',
      contenu: 'Groupe B uniquement',
      resume: 'Groupe B uniquement',
      resumePDF_URL: '',
      statut: 'publie',
    },
    {
      id: 'l-cm1-tous',
      codeEcole: 'ROBOTIX-FEZ-2026',
      classe: 'CM1',
      niveau: 'CM1',
      groupe: 'Tous',
      titre: 'Capteurs Robot CM1 Scratch',
      contenu: 'CM1',
      resume: 'CM1',
      resumePDF_URL: '',
      statut: 'publie',
    },
    {
      id: 'l-autre-ecole',
      codeEcole: 'AUTRE-ECOLE-2026',
      classe: 'CE2',
      niveau: 'CE2',
      groupe: 'Tous',
      titre: 'Leçon Autre École',
      contenu: 'Autre',
      resume: 'Autre',
      resumePDF_URL: '',
      statut: 'publie',
    },
  ];

  const visible = filterLessonsForStudent(lessons, youssefCE2A, 'ROBOTIX-FEZ-2026');
  assert.deepEqual(
    visible.map((l) => l.id),
    ['l-ce2-a', 'l-ce2-tous']
  );

  // Searching for "CM1" or "Capteurs" or "Groupe B" must NEVER expose unauthorized lessons
  assert.deepEqual(
    filterLessonsForStudent(lessons, youssefCE2A, 'ROBOTIX-FEZ-2026', 'Capteurs'),
    []
  );
  assert.deepEqual(
    filterLessonsForStudent(lessons, youssefCE2A, 'ROBOTIX-FEZ-2026', 'Spécial Groupe B'),
    []
  );
  assert.deepEqual(
    filterLessonsForStudent(lessons, youssefCE2A, 'ROBOTIX-FEZ-2026', 'Boucles').map((l) => l.id),
    ['l-ce2-tous']
  );

  assert.equal(isLessonVisibleForStudent(lessons[2], youssefCE2A, 'ROBOTIX-FEZ-2026'), false);
  assert.equal(isLessonVisibleForStudent(lessons[3], youssefCE2A, 'ROBOTIX-FEZ-2026'), false);
  assert.equal(isLessonVisibleForStudent(lessons[4], youssefCE2A, 'ROBOTIX-FEZ-2026'), false);

  // Evaluation group filtering
  const evalGroupeB: Exercise = {
    id: 'ex-b',
    lessonId: 'l-ce2-tous',
    codeEcole: 'ROBOTIX-FEZ-2026',
    classe: 'CE2',
    groupe: 'B',
    titre: 'Éval B',
    type: 'evaluation',
    questions: [],
    statut: 'publie',
    totalSur20: 20,
  };
  const evalGroupeA: Exercise = {
    ...evalGroupeB,
    id: 'ex-a',
    groupe: 'A',
  };
  assert.equal(
    isExerciseVisibleForStudent(evalGroupeB, lessons[1], youssefCE2A, 'ROBOTIX-FEZ-2026'),
    false
  );
  assert.equal(
    isExerciseVisibleForStudent(evalGroupeA, lessons[1], youssefCE2A, 'ROBOTIX-FEZ-2026'),
    true
  );
});

test('filterResultsForProf filters evaluation and exercise results by classe, groupe, and type', () => {
  const students: Student[] = [
    {
      id: 's1',
      nom: 'Naji',
      prenom: 'Driss',
      classe: 'CP',
      groupe: 'Groupe A',
      avatar: 'garcon',
      points: 45,
      badges: [],
      derniereActivite: '2026-12-01',
    },
    {
      id: 's2',
      nom: 'El alami',
      prenom: 'Youssef',
      classe: 'CE2',
      groupe: 'Groupe B',
      avatar: 'garcon',
      points: 80,
      badges: [],
      derniereActivite: '2026-12-01',
    },
  ];
  const results: Result[] = [
    { id: 'r1', studentId: 's1', lessonId: 'l1', type: 'evaluation', score: 18, date: '2026-12-01' },
    { id: 'r2', studentId: 's1', lessonId: 'l1', type: 'exercice', score: 15, date: '2026-12-01' },
    { id: 'r3', studentId: 's2', lessonId: 'l2', type: 'evaluation', score: 19, date: '2026-12-01' },
  ];

  assert.equal(filterResultsForProf(results, students, 'Toutes', 'Tous').length, 3);
  assert.deepEqual(
    filterResultsForProf(results, students, 'CP', 'Groupe A', 'evaluation').map((r) => r.id),
    ['r1']
  );
  assert.deepEqual(
    filterResultsForProf(results, students, 'CE2', 'Groupe B').map((r) => r.id),
    ['r3']
  );
  assert.deepEqual(filterResultsForProf(results, students, 'CE2', 'Groupe A'), []);
});

test('validateProjectFileSize enforces Firestore document size limits with and without photo', () => {
  const okWithPhoto = validateProjectFileSize(300 * 1024, true);
  assert.equal(okWithPhoto.ok, true);
  assert.equal(okWithPhoto.maxKb, 480);

  const tooBigWithPhoto = validateProjectFileSize(520 * 1024, true);
  assert.equal(tooBigWithPhoto.ok, false);
  assert.ok(tooBigWithPhoto.error?.includes('480 Ko'));

  const okWithoutPhoto = validateProjectFileSize(600 * 1024, false);
  assert.equal(okWithoutPhoto.ok, true);
  assert.equal(okWithoutPhoto.maxKb, 650);

  const tooBigWithoutPhoto = validateProjectFileSize(700 * 1024, false);
  assert.equal(tooBigWithoutPhoto.ok, false);
  assert.ok(tooBigWithoutPhoto.error?.includes('650 Ko'));
});

test('validateSb3File accepts only .sb3 TurboWarp files within size limit and derives clean titles', () => {
  const valid = validateSb3File('mon-projet.sb3', 42 * 1024);
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.fileName, 'mon-projet.sb3');
    assert.equal(valid.sizeKb, 42);
  }

  const upper = validateSb3File('Robot_Jeu.SB3', 1024);
  assert.equal(upper.ok, true);

  for (const badName of ['photo.png', 'devoir.pdf', 'notes.txt', 'projet.sb2', '']) {
    const res = validateSb3File(badName, 1024);
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.error, 'Choisis un fichier .sb3 de TurboWarp');
    }
  }

  const empty = validateSb3File('vide.sb3', 0);
  assert.equal(empty.ok, false);

  const tooBig = validateSb3File('lourd.sb3', 750 * 1024);
  assert.equal(tooBig.ok, false);
  if (!tooBig.ok) {
    assert.ok(tooBig.error.includes('680 Ko'));
  }

  assert.equal(deriveProjectTitleFromSb3Filename('mon-projet.sb3'), 'mon-projet');
  assert.equal(deriveProjectTitleFromSb3Filename('CHAT_SAUTEUR.SB3'), 'CHAT_SAUTEUR');
  assert.equal(deriveProjectTitleFromSb3Filename(''), 'Mon projet TurboWarp');
});

test('filterScratchExercisesForStudent and filterScratchProjectsForProf isolate by school, class, and group', () => {
  const youssefCE2A: Student = {
    id: 'st-youssef',
    nom: 'El Amrani',
    prenom: 'Youssef',
    classe: 'CE2',
    groupe: 'Groupe A',
    codeEcole: 'ROBOTIX_2026',
    avatar: 'garcon',
    points: 40,
    badges: [],
    derniereActivite: '2026-12-01',
  };

  const scratchExercises: ScratchExercise[] = [
    {
      id: 'se1',
      titre: 'Faire avancer le chat',
      consigne: 'Utilise le bloc Avancer de 10 pas',
      classe: 'CE2',
      groupe: 'A',
      codeEcole: 'ROBOTIX_2026',
      lienExempleScratch: '',
      niveau: 'Facile',
    },
    {
      id: 'se2',
      titre: 'Défi CE2 Tous',
      consigne: 'Ajoute un son miaou',
      classe: 'CE2',
      groupe: 'Tous',
      codeEcole: 'ROBOTIX_2026',
      lienExempleScratch: '',
      niveau: 'Moyen',
    },
    {
      id: 'se3',
      titre: 'Défi CE2 Groupe B',
      consigne: 'Uniquement B',
      classe: 'CE2',
      groupe: 'B',
      codeEcole: 'ROBOTIX_2026',
      lienExempleScratch: '',
      niveau: 'Moyen',
    },
    {
      id: 'se4',
      titre: 'Défi CM1',
      consigne: 'Autre classe',
      classe: 'CM1',
      groupe: 'Tous',
      codeEcole: 'ROBOTIX_2026',
      lienExempleScratch: '',
      niveau: 'Difficile',
    },
  ];

  assert.deepEqual(
    filterScratchExercisesForStudent(scratchExercises, youssefCE2A, 'ROBOTIX_2026').map((e) => e.id),
    ['se1', 'se2']
  );

  const projects: ScratchProject[] = [
    {
      id: 'p1',
      eleveId: 'st-youssef',
      elevePrenom: 'Youssef',
      classe: 'CE2',
      codeEcole: 'ROBOTIX_2026',
      titre: 'mon-chat-qui-danse',
      fichier_nom: 'mon-chat-qui-danse.sb3',
      fichier_data: 'data:application/octet-stream;base64,UEsDBBQ=',
      dateCreation: '2026-12-01',
    },
    {
      id: 'p2',
      eleveId: 'st-driss',
      elevePrenom: 'Driss',
      classe: 'CP',
      codeEcole: 'ROBOTIX_2026',
      titre: 'mon-jeu-cp',
      fichier_nom: 'mon-jeu-cp.sb3',
      fichier_data: 'data:application/octet-stream;base64,UEsDBBQ=',
      dateCreation: '2026-12-01',
    },
    {
      id: 'p3',
      eleveId: 'st-autre',
      elevePrenom: 'Sami',
      classe: 'CE2',
      codeEcole: 'AUTRE_ECOLE',
      titre: 'autre-ecole',
      fichier_nom: 'autre-ecole.sb3',
      fichier_data: 'data:application/octet-stream;base64,UEsDBBQ=',
      dateCreation: '2026-12-01',
    },
  ];

  assert.deepEqual(
    filterScratchProjectsForProf(projects, 'ROBOTIX_2026', 'Toutes').map((p) => p.id),
    ['p1', 'p2']
  );
  assert.deepEqual(
    filterScratchProjectsForProf(projects, 'ROBOTIX_2026', 'CE2').map((p) => p.id),
    ['p1']
  );
});

test('assertProfAuthForWrite blocks Firestore writes when auth.currentUser is null and allows authenticated user', () => {
  assert.throws(
    () => assertProfAuthForWrite(null, 'création leçon'),
    /Authentification Professeur requise.*connectez-vous avec Google/
  );
  assert.throws(
    () => assertProfAuthForWrite(undefined, 'suppression élève'),
    /Authentification Professeur requise.*suppression élève/
  );

  const ok = assertProfAuthForWrite(
    { uid: 'prof-uid-1', email: 'mahfoud@ecole.ma' },
    'création leçon'
  );
  assert.equal(ok.uid, 'prof-uid-1');
  assert.equal(ok.email, 'mahfoud@ecole.ma');
});

test('isPopupBlockedAuthError triggers redirect fallback only for blocked/unsupported popups, never user close', () => {
  assert.equal(isPopupBlockedAuthError({ code: 'auth/popup-blocked' }), true);
  assert.equal(
    isPopupBlockedAuthError({ code: 'auth/operation-not-supported-in-this-environment' }),
    true
  );
  assert.equal(
    isPopupBlockedAuthError(new Error('Browser popup-blocked inside iframe')),
    true
  );
  assert.equal(isPopupBlockedAuthError({ code: 'auth/popup-closed-by-user' }), false);
  assert.equal(isPopupBlockedAuthError({ code: 'auth/cancelled-popup-request' }), false);
  assert.equal(isPopupBlockedAuthError({ code: 'auth/unauthorized-domain' }), false);
});

test('formatFirebaseAuthError and formatFirestoreMutationError return clear French messages', () => {
  assert.match(
    formatFirebaseAuthError({ code: 'auth/popup-closed-by-user' }),
    /fermée avant la fin/
  );
  assert.match(
    formatFirebaseAuthError(
      { code: 'auth/unauthorized-domain' },
      { currentHostname: 'mahfoud3.vercel.app' }
    ),
    /mahfoud3\.vercel\.app.*Authorized domains/
  );
  assert.match(
    formatFirebaseAuthError(
      { code: 'auth/internal-error' },
      {
        currentHostname: 'mahfoud3.vercel.app',
        authDomain: 'robotix-68abe.firebaseapp.com',
        projectId: 'robotix-68abe',
      }
    ),
    /auth\/internal-error.*mahfoud3\.vercel\.app.*https:\/\/robotix-68abe\.firebaseapp\.com\/__\/auth\/handler/
  );
  assert.match(
    formatFirebaseAuthError({ code: 'auth/web-storage-unsupported' }),
    /cookies/i
  );
  assert.match(
    formatFirestoreMutationError({ code: 'permission-denied' }, 'mise à jour leçon'),
    /Permission Firestore refusée \(mise à jour leçon\)/
  );
  assert.match(
    formatFirestoreMutationError(
      new Error("Authentification Professeur requise : connectez-vous avec Google"),
      'test'
    ),
    /connectez-vous avec Google/
  );
});

test('validateFirebaseConfig, isMobileOrInAppBrowser, and shouldFallbackToRedirectAuth prevent loops and validate project consistency', () => {
  assert.equal(
    validateFirebaseConfig({
      apiKey: 'AIzaSyB1V9Fi2XFaMdS7JnLjF8ieR1PUydHJcGQ',
      authDomain: 'robotix-68abe.firebaseapp.com',
      projectId: 'robotix-68abe',
      appId: '1:33256517444:web:ca2865be12bece0c77b111',
    }).ok,
    true
  );

  const mismatched = validateFirebaseConfig({
    apiKey: 'AIzaSyB1V9Fi2XFaMdS7JnLjF8ieR1PUydHJcGQ',
    authDomain: 'autre-projet.firebaseapp.com',
    projectId: 'robotix-68abe',
    appId: '1:33256517444:web:ca2865be12bece0c77b111',
  });
  assert.equal(mismatched.ok, false);

  assert.equal(
    isMobileOrInAppBrowser('Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36'),
    true
  );
  assert.equal(
    isMobileOrInAppBrowser('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36'),
    false
  );

  assert.equal(
    shouldFallbackToRedirectAuth({ code: 'auth/internal-error' }, { isMobile: true, redirectAlreadyAttempted: false }),
    true
  );
  assert.equal(
    shouldFallbackToRedirectAuth({ code: 'auth/internal-error' }, { isMobile: true, redirectAlreadyAttempted: true }),
    false
  );
  assert.equal(
    shouldFallbackToRedirectAuth({ code: 'auth/popup-closed-by-user' }, { inIframe: true, isMobile: true }),
    false
  );
});

test('generateStudentCode formats PRENOM-CLASSE-XXXX uppercase without accents or spaces', () => {
  assert.equal(generateStudentCode('Youssef', '6ème', [], 4821), 'YOUSSEF-6EME-4821');
  assert.equal(generateStudentCode('Salma', 'CE2', [], 9134), 'SALMA-CE2-9134');
  assert.equal(generateStudentCode('Éléna Marie', 'CM1', [], 2050), 'ELENAMARIE-CM1-2050');

  const randomCode = generateStudentCode('Driss', 'CP', ['DRISS-CP-1111']);
  assert.match(randomCode, /^DRISS-CP-\d{4}$/);
  assert.notEqual(randomCode, 'DRISS-CP-1111');
});

test('buildParentShareMessage formats exact parent share message', () => {
  assert.equal(
    buildParentShareMessage('Youssef', 'YOUSSEF-6EME-4821'),
    "Bonjour, voici le code secret de Youssef : YOUSSEF-6EME-4821. Entrez-le dans l'Espace Parent."
  );
});

test('buildParentWhatsAppProfMessage and buildParentWhatsAppProfUrl build dynamic WhatsApp link with encodeURIComponent', () => {
  const driss = { prenom: 'Driss', nom: 'Naji', classe: 'CP' as const };
  const expectedMsg =
    "Bonjour, je suis le parent de Driss Naji (CP). J'ai une question sur son suivi sur ROBOTIX.";
  assert.equal(buildParentWhatsAppProfMessage(driss), expectedMsg);
  assert.equal(
    buildParentWhatsAppProfUrl(driss),
    `https://wa.me/212635230749?text=${encodeURIComponent(expectedMsg)}`
  );

  const youssef = { prenom: 'Youssef', nom: 'El Amrani', classe: '6ème' as const };
  const expectedYoussefMsg =
    "Bonjour, je suis le parent de Youssef El Amrani (6ème). J'ai une question sur son suivi sur ROBOTIX.";
  assert.equal(buildParentWhatsAppProfMessage(youssef), expectedYoussefMsg);
  assert.equal(
    buildParentWhatsAppProfUrl(youssef),
    `https://wa.me/212635230749?text=${encodeURIComponent(expectedYoussefMsg)}`
  );
});

test('verifyParentChildLink validates codeEcole + codeEleve and isolates only the linked child', () => {
  const schools: School[] = [
    { id: 's-main', nomEcole: 'École Al Amal', codeEcole: 'ROBOTIX-FEZ-2026' },
  ];
  const students: Student[] = [
    {
      id: 'st-1',
      nom: 'El Amrani',
      prenom: 'Youssef',
      classe: '6ème',
      groupe: 'Groupe A',
      codeEcole: 'ROBOTIX-FEZ-2026',
      codeEleve: 'YOUSSEF-6EME-4821',
      avatar: 'garcon',
      points: 110,
      badges: ['badge_or'],
      derniereActivite: '2026-12-01',
    },
    {
      id: 'st-2',
      nom: 'Bennani',
      prenom: 'Salma',
      classe: 'CE2',
      groupe: 'Groupe B',
      codeEcole: 'ROBOTIX-FEZ-2026',
      codeEleve: 'SALMA-CE2-9134',
      avatar: 'fille',
      points: 75,
      badges: [],
      derniereActivite: '2026-12-01',
    },
  ];

  const ok = verifyParentChildLink({
    codeEcoleInput: ' robotix-fez-2026 ',
    codeEleveInput: ' youssef-6eme-4821 ',
    students,
    schools,
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.student?.id, 'st-1');

  const wrongChild = verifyParentChildLink({
    codeEcoleInput: 'ROBOTIX-FEZ-2026',
    codeEleveInput: 'YOUSSEF-6EME-9999',
    students,
    schools,
  });
  assert.equal(wrongChild.ok, false);
  assert.equal(wrongChild.error, 'Code incorrect, demande le code à ton Prof');

  const wrongSchool = verifyParentChildLink({
    codeEcoleInput: 'AUTRE-ECOLE',
    codeEleveInput: 'YOUSSEF-6EME-4821',
    students,
    schools,
  });
  assert.equal(wrongSchool.ok, false);
  assert.equal(wrongSchool.error, 'Code incorrect, demande le code à ton Prof');

  const scoped = getParentScopedChildData({
    eleveId: 'st-1',
    students,
    results: [
      { id: 'r1', studentId: 'st-1', lessonId: 'l1', score: 19, date: '2026-12-01' },
      { id: 'r2', studentId: 'st-2', lessonId: 'l1', score: 12, date: '2026-12-01' },
    ],
    scratchProjects: [
      {
        id: 'p1',
        eleveId: 'st-1',
        elevePrenom: 'Youssef',
        classe: '6ème',
        codeEcole: 'ROBOTIX-FEZ-2026',
        titre: 'robot-youssef',
        fichier_nom: 'robot-youssef.sb3',
        fichier_data: 'data:application/octet-stream;base64,UEsDBBQ=',
        dateCreation: '2026-12-01',
      },
      {
        id: 'p2',
        eleveId: 'st-2',
        elevePrenom: 'Salma',
        classe: 'CE2',
        codeEcole: 'ROBOTIX-FEZ-2026',
        titre: 'robot-salma',
        fichier_nom: 'robot-salma.sb3',
        fichier_data: 'data:application/octet-stream;base64,UEsDBBQ=',
        dateCreation: '2026-12-01',
      },
    ],
    ateliers: [],
  });
  assert.equal(scoped.child?.id, 'st-1');
  assert.deepEqual(
    scoped.results.map((r) => r.id),
    ['r1']
  );
  assert.deepEqual(
    scoped.scratchProjects.map((p) => p.id),
    ['p1']
  );
});

test('normaliserClasse, normaliserCodeEcole, and filterScratchExercisesForStudent match normalized values strictly', () => {
  assert.equal(normaliserClasse('6ème'), '6EME');
  assert.equal(normaliserClasse('6eme'), '6EME');
  assert.equal(normaliserClasse(' 6e '), '6EME');
  assert.equal(normaliserClasse('Sixième'), '6EME');
  assert.equal(normaliserClasse('ce1'), 'CE1');
  assert.equal(normaliserClasse(' CE 2 '), 'CE2');
  assert.equal(normaliserClasse('5e'), '5EME');
  assert.equal(normaliserClasse('4ème'), '4EME');
  assert.equal(normaliserClasse('3e'), '3EME');
  assert.equal(normaliserCodeEcole('  ecole-a  '), 'ECOLE-A');
  assert.equal(normaliserGroupe('Groupe A'), 'A');
  assert.equal(normaliserGroupe('Tous'), 'TOUS');
  assert.equal(normaliserGroupe(''), '');

  const eleve6eme: Student = {
    id: 'st-6eme',
    nom: 'Alaoui',
    prenom: 'Hiba',
    classe: '6ème',
    groupe: 'Groupe A',
    codeEcole: ' robotix_2026 ',
    avatar: 'fille',
    points: 0,
    badges: [],
    derniereActivite: '',
  };

  const eleveCE1: Student = {
    ...eleve6eme,
    id: 'st-ce1',
    prenom: 'Sami',
    classe: 'CE1',
  };

  const exercises: ScratchExercise[] = [
    {
      id: 'ex-6eme-variant',
      titre: 'TEST-6EME',
      consigne: 'Dessiner un carré',
      classe: '6eme' as unknown as ScratchExercise['classe'],
      groupe: 'Tous',
      codeEcole: 'ROBOTIX_2026',
      lienExempleScratch: '',
      niveau: 'Facile',
      nomProf: 'Prof. Mahfoud',
    },
    {
      id: 'ex-6eme-empty-grp',
      titre: 'Projet sans groupe',
      consigne: 'Consigne libre',
      classe: '6e' as unknown as ScratchExercise['classe'],
      groupe: '' as unknown as ScratchExercise['groupe'],
      codeEcole: 'ROBOTIX_2026 ',
      lienExempleScratch: '',
      niveau: 'Moyen',
    },
    {
      id: 'ex-6eme-groupe-b',
      titre: 'Projet Groupe B uniquement',
      consigne: 'B only',
      classe: '6ème',
      groupe: 'B',
      codeEcole: 'ROBOTIX_2026',
      lienExempleScratch: '',
      niveau: 'Difficile',
    },
    {
      id: 'ex-autre-ecole',
      titre: 'Autre école 6ème',
      consigne: 'Ne doit pas apparaître',
      classe: '6ème',
      groupe: 'Tous',
      codeEcole: 'AUTRE_ECOLE',
      lienExempleScratch: '',
      niveau: 'Facile',
    },
  ];

  assert.deepEqual(
    filterScratchExercisesForStudent(exercises, eleve6eme).map((e) => e.id),
    ['ex-6eme-variant', 'ex-6eme-empty-grp']
  );

  // Un élève de CE1 ne doit JAMAIS voir les projets 6ème
  assert.deepEqual(filterScratchExercisesForStudent(exercises, eleveCE1), []);

  // Élève avec groupe vide voit tous les projets de sa classe et son école
  const eleveGroupeVide: Student = {
    ...eleve6eme,
    groupe: '' as unknown as Student['groupe'],
  };
  assert.deepEqual(
    filterScratchExercisesForStudent(exercises, eleveGroupeVide).map((e) => e.id),
    ['ex-6eme-variant', 'ex-6eme-empty-grp', 'ex-6eme-groupe-b']
  );

  // Élève avec codeEcole vide et aucun fallback ne voit rien
  const eleveSansEcole: Student = {
    ...eleve6eme,
    codeEcole: '',
  };
  assert.deepEqual(filterScratchExercisesForStudent(exercises, eleveSansEcole), []);
});

test('GEMINI_MODEL and buildGoogleGeminiUrl target exclusively models/gemini-3.5-flash-lite', () => {
  assert.equal(GEMINI_MODEL, 'gemini-3.5-flash-lite');
  assert.equal(
    buildGoogleGeminiUrl('TEST_KEY'),
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=TEST_KEY'
  );
  const prompt = buildGeminiQuizPrompt('Les touches du clavier', 'CE1', 5, 'exercice');
  assert.ok(prompt.includes('Les touches du clavier'));
  assert.ok(prompt.includes('Niveau : CE1'));
  assert.ok(prompt.includes('Nombre : 5'));

  const evalPrompt10 = buildGeminiQuizPrompt(
    'Différence entre dossier et fichier',
    'CM1',
    10,
    'evaluation',
    'Informatique & Robotique',
    'Difficile'
  );
  assert.ok(evalPrompt10.includes('évaluation'));
  assert.ok(evalPrompt10.includes('Matière : Informatique & Robotique'));
  assert.ok(evalPrompt10.includes('Difficulté : Difficile'));
  assert.ok(evalPrompt10.includes('Nombre : 10'));
});

test('parseGoogleGeminiHttpResponse formats Google errors and parses candidate JSON cleanly', () => {
  const err404 = parseGoogleGeminiHttpResponse(404, false, 'NOT_FOUND');
  assert.equal(err404.ok, false);
  if (!err404.ok) {
    assert.equal(err404.error, 'Erreur Google - Code : 404 - NOT_FOUND');
  }

  const googleEnvelope = JSON.stringify({
    candidates: [
      {
        content: {
          parts: [
            {
              text: '```json\n{"questions":[{"question":"Quelle touche efface ?","options":["Entrée","Retour arrière","Espace","Maj"],"bonneReponse":1,"explication":"Retour arrière efface la lettre précédente."}]}\n```',
            },
          ],
        },
      },
    ],
  });

  const parsed = parseGoogleGeminiHttpResponse(200, true, googleEnvelope);
  assert.equal(parsed.ok, true);
  if (parsed.ok && !Array.isArray(parsed.data)) {
    const mapped = mapGeminiQuestionsToExerciseQuestions(
      Array.isArray(parsed.data.questions) ? parsed.data.questions : []
    );
    assert.equal(mapped.length, 1);
    assert.equal(mapped[0].bonneReponse, 'Retour arrière');
    assert.equal(mapped[0].points, 20);
  }
});

test('validateRechercheUrl accepts all https:// links and rejects empty or non-https links', () => {
  const validUrls = [
    'https://drive.google.com/file/d/1AbCdEfGhIjK/view?usp=sharing',
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtu.be/dQw4w9WgXcQ',
    'https://fr.wikipedia.org/wiki/Robotique',
    'https://www.exemple.com/recherche-souris',
    'https://vimeo.com/123456789',
    'https://www.dailymotion.com/video/x8abcde',
  ];

  for (const url of validUrls) {
    const res = validateRechercheUrl(`  ${url}  `);
    assert.equal(res.ok, true, `Should accept ${url}`);
    if (res.ok) {
      assert.equal(res.url, url);
    }
  }

  for (const bad of ['', '   ', 'http://exemple.com', 'www.youtube.com', 'javascript:alert(1)', 'not a url']) {
    const res = validateRechercheUrl(bad);
    assert.equal(res.ok, false, `Should reject ${bad}`);
  }
});

test('resolveRechercheLink detects Google Drive, YouTube, Vimeo, Dailymotion, and generic web sites accurately', () => {
  const drive = resolveRechercheLink(
    'https://drive.google.com/file/d/1XyZ_987-abcDEF/view?usp=sharing'
  );
  assert.equal(drive.kind, 'drive');
  assert.equal(drive.embedUrl, 'https://drive.google.com/file/d/1XyZ_987-abcDEF/preview');

  const ytWatch = resolveRechercheLink('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s');
  assert.equal(ytWatch.kind, 'youtube');
  assert.equal(ytWatch.embedUrl, 'https://www.youtube.com/embed/dQw4w9WgXcQ');

  const ytShort = resolveRechercheLink('https://youtu.be/abc123XYZ_-?si=demo');
  assert.equal(ytShort.kind, 'youtube');
  assert.equal(ytShort.embedUrl, 'https://www.youtube.com/embed/abc123XYZ_-');

  const ytShorts = resolveRechercheLink('https://www.youtube.com/shorts/shortId_999');
  assert.equal(ytShorts.kind, 'youtube');
  assert.equal(ytShorts.embedUrl, 'https://www.youtube.com/embed/shortId_999');

  const vimeo = resolveRechercheLink('https://vimeo.com/987654321');
  assert.equal(vimeo.kind, 'web');
  assert.equal(vimeo.embedUrl, 'https://player.vimeo.com/video/987654321');
  assert.equal(vimeo.originalUrl, 'https://vimeo.com/987654321');

  const dm = resolveRechercheLink('https://www.dailymotion.com/video/x8abcde');
  assert.equal(dm.kind, 'web');
  assert.equal(dm.embedUrl, 'https://geo.dailymotion.com/player.html?video=x8abcde');

  const wiki = resolveRechercheLink('https://fr.wikipedia.org/wiki/Souris_(informatique)');
  assert.equal(wiki.kind, 'web');
  assert.equal(wiki.embedUrl, 'https://fr.wikipedia.org/wiki/Souris_(informatique)');
  assert.equal(wiki.originalUrl, 'https://fr.wikipedia.org/wiki/Souris_(informatique)');
});

test('formatAnneePrimaire and PROF_RECHERCHE_TIP match Moroccan primary year labels and exact tip copy', () => {
  assert.equal(formatAnneePrimaire('CP'), '1ère année');
  assert.equal(formatAnneePrimaire('CE1'), '2ème année');
  assert.equal(formatAnneePrimaire('CE2'), '3ème année');
  assert.equal(formatAnneePrimaire('CM1'), '4ème année');
  assert.equal(formatAnneePrimaire('CM2'), '5ème année');
  assert.equal(formatAnneePrimaire('6ème'), '6ème année');
  assert.equal(formatNiveauOptionLabel('CE2'), '3ème année (CE2)');
  assert.equal(
    PROF_RECHERCHE_TIP,
    "Astuce : Pour Google Drive, mets ta vidéo en 'Toute personne ayant le lien peut voir' sinon les élèves verront 'Demande d'accès'. Pour YouTube, mets ta vidéo en 'Non répertoriée' ou 'Publique'."
  );
});

test('masquee flag hides lessons from students without deleting them and restores visibility when unhidden', () => {
  const eleve: Student = {
    id: 'st-1',
    nom: 'Naji',
    prenom: 'Driss',
    classe: 'CE2',
    groupe: 'Groupe A',
    codeEcole: 'ROBOTIX-2026',
    avatar: 'garcon',
    points: 20,
    badges: [],
    derniereActivite: '2026-12-03',
  };

  const visibleLesson: Lesson = {
    id: 'l-visible',
    codeEcole: 'ROBOTIX-2026',
    classe: 'CE2',
    niveau: 'CE2',
    groupe: 'Tous',
    titre: 'Leçon 1 : Scratch',
    contenu: 'Résumé intact',
    resume: 'Résumé intact',
    resumePDF_URL: '',
    recherche_URL: 'https://youtu.be/dQw4w9WgXcQ',
    masquee: false,
    statut: 'publie',
  };

  const hiddenLesson: Lesson = {
    ...visibleLesson,
    id: 'l-hidden',
    titre: 'Leçon 2 : Masquée',
    masquee: true,
  };

  const defaultLesson: Lesson = {
    ...visibleLesson,
    id: 'l-default',
    titre: 'Leçon 3 : Sans champ masquee',
    masquee: undefined,
  };

  assert.equal(isLessonHiddenFromStudents(visibleLesson), false);
  assert.equal(isLessonHiddenFromStudents(hiddenLesson), true);
  assert.equal(isLessonHiddenFromStudents(defaultLesson), false);

  assert.deepEqual(
    filterVisibleLessonsForStudent([visibleLesson, hiddenLesson, defaultLesson]).map((l) => l.id),
    ['l-visible', 'l-default']
  );

  assert.deepEqual(
    filterLessonsForStudent([visibleLesson, hiddenLesson, defaultLesson], eleve, 'ROBOTIX-2026').map(
      (l) => l.id
    ),
    ['l-visible', 'l-default']
  );

  // Remettre sur "Afficher" restaure immédiatement la leçon avec son résumé et sa recherche
  const restored: Lesson = { ...hiddenLesson, masquee: false };
  assert.equal(isLessonVisibleForStudent(restored, eleve, 'ROBOTIX-2026'), true);
  assert.equal(restored.resume, 'Résumé intact');
  assert.equal(restored.recherche_URL, 'https://youtu.be/dQw4w9WgXcQ');
});

test('filterValidatedStudentsForProf filters live by name, first name, class, student code, and combined class dropdown', () => {
  const roster: Student[] = [
    {
      id: 'st-aya-cp',
      nom: 'Benali',
      prenom: 'Aya',
      classe: 'CP',
      groupe: 'Groupe A',
      codeEleve: 'AYA-CP-4821',
      avatar: 'fille',
      points: 40,
      badges: [],
      derniereActivite: '2026-12-03',
    },
    {
      id: 'st-aya-ce2',
      nom: 'El Idrissi',
      prenom: 'Aya',
      classe: 'CE2',
      groupe: 'Groupe B',
      codeEleve: 'AYA-CE2-9012',
      avatar: 'fille',
      points: 65,
      badges: [],
      derniereActivite: '2026-12-03',
    },
    {
      id: 'st-youssef-cp',
      nom: 'Amrani',
      prenom: 'Youssef',
      classe: 'CP',
      groupe: 'Groupe A',
      codeEleve: 'YOUSSEF-CP-7733',
      avatar: 'garcon',
      points: 30,
      badges: [],
      derniereActivite: '2026-12-03',
    },
  ];

  // Recherche "Aya" -> uniquement les 2 Aya
  assert.deepEqual(
    filterValidatedStudentsForProf(roster, { searchQuery: 'Aya' }).map((s) => s.id),
    ['st-aya-cp', 'st-aya-ce2']
  );

  // Recherche par nom de famille (insensible à la casse)
  assert.deepEqual(
    filterValidatedStudentsForProf(roster, { searchQuery: 'amrani' }).map((s) => s.id),
    ['st-youssef-cp']
  );

  // Recherche par code élève / numéro
  assert.deepEqual(
    filterValidatedStudentsForProf(roster, { searchQuery: '9012' }).map((s) => s.id),
    ['st-aya-ce2']
  );

  // Recherche par libellé d'année primaire
  assert.deepEqual(
    filterValidatedStudentsForProf(roster, { searchQuery: '3ème année' }).map((s) => s.id),
    ['st-aya-ce2']
  );

  // Filtre classe seul (CP)
  assert.deepEqual(
    filterValidatedStudentsForProf(roster, { classe: 'CP' }).map((s) => s.id),
    ['st-aya-cp', 'st-youssef-cp']
  );

  // Recherche + filtre classe combinés ("Aya" + CP)
  assert.deepEqual(
    filterValidatedStudentsForProf(roster, { searchQuery: 'Aya', classe: 'CP' }).map((s) => s.id),
    ['st-aya-cp']
  );

  // Aucun résultat -> tableau vide
  assert.deepEqual(
    filterValidatedStudentsForProf(roster, { searchQuery: 'InconnuXYZ' }),
    []
  );

  // Effacer -> tout le monde réapparaît, trié alphabétiquement sur le nom français MAJUSCULE
  assert.deepEqual(
    filterValidatedStudentsForProf(roster, { searchQuery: '', classe: 'Toutes', groupe: 'Tous' }).map((s) => s.id),
    ['st-aya-cp', 'st-aya-ce2', 'st-youssef-cp']
  );
});

test('sanitizeFrenchNameInput auto-uppercases letters, strips digits/symbols/accents, and works on paste', () => {
  assert.equal(sanitizeFrenchNameInput('aya benali'), 'AYA BENALI');
  assert.equal(sanitizeFrenchNameInput('aya123!@# benali_45'), 'AYA BENALI');
  assert.equal(sanitizeFrenchNameInput('Élodie François-2026'), 'ELODIE FRANCOIS');
  assert.equal(sanitizeFrenchNameInput('   youssef   el amrani  '), ' YOUSSEF EL AMRANI ');
  assert.equal(sanitizeFrenchNameInput('آية 123'), ' ');
});

test('formatProfStudentNames formats UPPERCASE French full name and optional Arabic name cleanly', () => {
  const withArabic = formatProfStudentNames({
    prenom: 'aya',
    nom: 'benali',
    prenomArabe: 'آية',
    nomArabe: 'بنعلي',
  });
  assert.equal(withArabic.frenchFullName, 'AYA BENALI');
  assert.equal(withArabic.arabicFullName, 'آية بنعلي');

  const frenchOnly = formatProfStudentNames({
    prenom: 'Driss',
    nom: 'Naji',
  });
  assert.equal(frenchOnly.frenchFullName, 'DRISS NAJI');
  assert.equal(frenchOnly.arabicFullName, '');
});

test('computeStudentStatsAndBadges computes exact points (20+20+4=44), comma average (14,7/20), and real badges without inflation', () => {
  const mohammed: Student = {
    id: 'st-mohammed',
    nom: 'JADRANE',
    prenom: 'MOHAMMED',
    classe: 'CM2',
    groupe: 'Groupe A',
    avatar: 'garcon',
    points: 170, // Ancienne valeur gonflée à corriger
    badges: [
      'premier_pas',
      'badge_or',
      'score_parfait',
      'niveau_roboticien',
      'constructeur',
      'etoile_semaine',
      'niveau_super',
    ],
    derniereActivite: '2026-12-14',
  };

  const results: Result[] = [
    {
      id: 'res-1',
      studentId: 'st-mohammed',
      lessonId: 'l-1',
      titre: 'Introduction de Scratch',
      type: 'exercice',
      score: 20,
      date: '2026-12-14T10:00:00.000Z',
    },
    {
      id: 'res-2',
      studentId: 'st-mohammed',
      lessonId: 'l-2',
      titre: 'Interface Scratch',
      type: 'evaluation',
      score: 20,
      date: '2026-12-14T11:00:00.000Z',
    },
    {
      id: 'res-3',
      studentId: 'st-mohammed',
      lessonId: 'l-3',
      titre: 'Les blocs de Scratch',
      type: 'exercice',
      score: 4,
      date: '2026-12-14T12:00:00.000Z',
    },
  ];

  const summary = computeStudentStatsAndBadges(
    mohammed,
    results,
    [],
    [],
    '2026-12-14T13:00:00.000Z'
  );

  assert.equal(summary.totalPoints, 44);
  assert.equal(formatFrenchNumber(summary.totalPoints), '44');
  assert.equal(summary.averageSur20, 14.7);
  assert.equal(summary.formattedAverage, '14,7/20');
  assert.equal(summary.levelInfo.nom, 'Apprenti');
  assert.deepEqual(summary.unlockedBadgeIds, ['premier_pas', 'badge_or', 'score_parfait']);
  assert.equal(summary.unlockedBadges.length, 3);

  const scratchBadge = summary.lockedBadges.find((b) => b.id === 'projet_scratch');
  assert.ok(scratchBadge);
  assert.equal(scratchBadge.unlocked, false);
  assert.equal(scratchBadge.lockedReason, 'Projet non réalisé');
});

test('computeStudentStatsAndBadges revokes atelier badges immediately when atelier is deleted', () => {
  const student: Student = {
    id: 'st-1',
    nom: 'EL ALAMI',
    prenom: 'YOUSSEF',
    classe: 'CE2',
    groupe: 'Groupe A',
    avatar: 'garcon',
    points: 0,
    badges: [],
    derniereActivite: '2026-12-14',
  };

  const featuredAtelier: Atelier = {
    id: 'at-1',
    photo_URL: 'data:image/png;base64,abc',
    titre: 'Robot suiveur',
    description: 'Projet',
    nom: 'EL ALAMI',
    prenom: 'YOUSSEF',
    classe: 'CE2',
    groupe: 'Groupe A',
    studentId: 'st-1',
    statut: 'publie',
    likes: 3,
    projetSemaine: true,
    createdAt: '2026-12-14T09:00:00.000Z',
  };

  const withAtelier = computeStudentStatsAndBadges(student, [], [featuredAtelier], []);
  assert.ok(withAtelier.unlockedBadgeIds.includes('constructeur'));
  assert.ok(withAtelier.unlockedBadgeIds.includes('etoile_semaine'));

  // Suppression de l'atelier -> retrait automatique immédiat des 2 badges
  const afterDelete = computeStudentStatsAndBadges(student, [], [], []);
  assert.equal(afterDelete.unlockedBadgeIds.includes('constructeur'), false);
  assert.equal(afterDelete.unlockedBadgeIds.includes('etoile_semaine'), false);
});

test('computeStudentStatsAndBadges enforces Projet Scratch badge lock states strictly', () => {
  const student: Student = {
    id: 'st-scratch',
    nom: 'BENNANI',
    prenom: 'SALMA',
    classe: 'CM1',
    groupe: 'Groupe B',
    avatar: 'fille',
    points: 0,
    badges: [],
    derniereActivite: '2026-12-14',
  };

  // 1. Aucun projet
  const none = computeStudentStatsAndBadges(student, [], [], []);
  const noneBadge = none.badgeStatuses.find((b) => b.id === 'projet_scratch')!;
  assert.equal(noneBadge.unlocked, false);
  assert.equal(noneBadge.lockedReason, 'Projet non réalisé');

  // 2. Projet soumis, en attente
  const pendingProj: ScratchProject = {
    id: 'sp-1',
    eleveId: 'st-scratch',
    elevePrenom: 'SALMA',
    classe: 'CM1',
    codeEcole: 'ECOLE',
    titre: 'Mon jeu',
    dateCreation: '2026-12-14T10:00:00.000Z',
    statutEvaluation: '',
  };
  const pending = computeStudentStatsAndBadges(student, [], [], [pendingProj]);
  const pendingBadge = pending.badgeStatuses.find((b) => b.id === 'projet_scratch')!;
  assert.equal(pendingBadge.unlocked, false);
  assert.equal(pendingBadge.lockedReason, 'En attente de validation du professeur');

  // 3. Validé 'bravo' -> débloqué avec date
  const approvedProj: ScratchProject = { ...pendingProj, statutEvaluation: 'bravo' };
  const approved = computeStudentStatsAndBadges(student, [], [], [approvedProj]);
  const approvedBadge = approved.badgeStatuses.find((b) => b.id === 'projet_scratch')!;
  assert.equal(approvedBadge.unlocked, true);
  assert.equal(approvedBadge.unlockedAt, '2026-12-14T10:00:00.000Z');

  // 4. Refusé 'a_refaire' -> verrouillé
  const refusedProj: ScratchProject = { ...pendingProj, statutEvaluation: 'a_refaire' };
  const refused = computeStudentStatsAndBadges(student, [], [], [refusedProj]);
  const refusedBadge = refused.badgeStatuses.find((b) => b.id === 'projet_scratch')!;
  assert.equal(refusedBadge.unlocked, false);
  assert.match(refusedBadge.lockedReason, /refusé/i);
});

test('computeStudentStatsAndBadges recalculates totals, medals, and rank thresholds on grade edit/delete and evaluateQuiz uses exact score', () => {
  const student: Student = {
    id: 'st-calc',
    nom: 'NAJI',
    prenom: 'DRISS',
    classe: 'CP',
    groupe: 'Groupe A',
    avatar: 'garcon',
    points: 0,
    badges: [],
    derniereActivite: '2026-12-14',
  };

  const initialResults: Result[] = [
    { id: 'r1', studentId: 'st-calc', lessonId: 'l1', score: 20, type: 'exercice', date: '2026-12-14' },
    { id: 'r2', studentId: 'st-calc', lessonId: 'l2', score: 20, type: 'evaluation', date: '2026-12-14' },
    { id: 'r3', studentId: 'st-calc', lessonId: 'l3', score: 4, type: 'exercice', date: '2026-12-14' },
  ];

  // Édition de la note 4 -> 12 : total = 52 (> 50 => Rang Roboticien débloqué + Médaille d'Argent)
  const edited = initialResults.map((r) => (r.id === 'r3' ? { ...r, score: 12 } : r));
  const afterEdit = computeStudentStatsAndBadges(student, edited, [], []);
  assert.equal(afterEdit.totalPoints, 52);
  assert.equal(afterEdit.formattedAverage, '17,3/20');
  assert.equal(afterEdit.levelInfo.nom, 'Roboticien');
  assert.ok(afterEdit.unlockedBadgeIds.includes('badge_argent'));
  assert.ok(afterEdit.unlockedBadgeIds.includes('niveau_roboticien'));

  // Suppression des deux 20 -> reste 12 => score_parfait et niveau_roboticien retirés
  const afterDelete = computeStudentStatsAndBadges(student, [edited[2]], [], []);
  assert.equal(afterDelete.totalPoints, 12);
  assert.equal(afterDelete.formattedAverage, '12/20');
  assert.equal(afterDelete.levelInfo.nom, 'Apprenti');
  assert.equal(afterDelete.unlockedBadgeIds.includes('score_parfait'), false);
  assert.equal(afterDelete.unlockedBadgeIds.includes('niveau_roboticien'), false);

  // Seuils de rang exacts (> 50, > 150, > 300)
  const rank50 = mergeStudentBadges([], [], 50);
  assert.equal(rank50.includes('niveau_roboticien'), false);
  const rank51 = mergeStudentBadges([], [], 51);
  assert.equal(rank51.includes('niveau_roboticien'), true);
  assert.equal(rank51.includes('niveau_super'), false);
  const rank151 = mergeStudentBadges([], [], 151);
  assert.equal(rank151.includes('niveau_super'), true);
  const rank301 = mergeStudentBadges([], [], 301);
  assert.equal(rank301.includes('niveau_maitre'), true);

  // evaluateQuiz n'ajoute pas de points artificiels
  const q: ExerciseQuestion[] = [
    {
      id: 'q1',
      question: 'Test',
      type: 'QCM',
      choix: ['A', 'B'],
      bonneReponse: 'A',
      explication: 'A',
      points: 20,
    },
  ];
  const quizOk = evaluateQuiz(q, { q1: 'A' });
  assert.equal(quizOk.earnedXp, 20);
  const quizZero = evaluateQuiz(q, { q1: 'B' });
  assert.equal(quizZero.earnedXp, 0);
});

test('normalizeRequestName, normalizeSchoolCodeInput, and findMatchingPendingRequest prevent duplicate pending student requests', () => {
  assert.equal(normalizeRequestName('  BENALI  '), 'benali');
  assert.equal(normalizeSchoolCodeInput('  robotix-fez-2026 '), 'ROBOTIX-FEZ-2026');

  const existing: StudentRequest[] = [
    {
      id: 'req-1',
      nom: 'benali',
      prenom: 'aya',
      classe: 'CE2',
      groupe: 'Groupe A',
      avatar: 'fille',
      codeEcole: 'ROBOTIX-FEZ-2026',
      statut: 'en_attente',
      createdAt: '2026-12-16T09:00:00.000Z',
    },
    {
      id: 'req-accepted',
      nom: 'idrissi',
      prenom: 'sami',
      classe: 'CM1',
      groupe: 'Groupe B',
      avatar: 'garcon',
      codeEcole: 'ROBOTIX-FEZ-2026',
      statut: 'accepte',
      createdAt: '2026-12-16T08:00:00.000Z',
    },
  ];

  // Même élève en majuscules / espaces -> trouvé
  const duplicate = findMatchingPendingRequest(existing, {
    nom: ' BENALI ',
    prenom: 'AYA',
    classe: 'CE2',
  });
  assert.equal(duplicate?.id, 'req-1');

  // Classe différente -> non bloqué
  assert.equal(
    findMatchingPendingRequest(existing, {
      nom: 'benali',
      prenom: 'aya',
      classe: 'CM1',
    }),
    null
  );

  // Ancienne demande acceptée -> non considérée comme en attente
  assert.equal(
    findMatchingPendingRequest(existing, {
      nom: 'idrissi',
      prenom: 'sami',
      classe: 'CM1',
    }),
    null
  );
});

test('deduplicatePendingRequests groups duplicate requests by nom + prenom + classe for Prof view', () => {
  const requests: StudentRequest[] = [
    {
      id: 'r1',
      nom: 'benali',
      prenom: 'aya',
      classe: 'CE2',
      groupe: 'Groupe A',
      avatar: 'fille',
      codeEcole: 'ROBOTIX-FEZ-2026',
      statut: 'en_attente',
      createdAt: '2026-12-16T10:02:00.000Z',
    },
    {
      id: 'r2',
      nom: ' BENALI ',
      prenom: 'AYA',
      classe: 'CE2',
      groupe: 'Groupe A',
      avatar: 'fille',
      codeEcole: 'ROBOTIX-FEZ-2026',
      createdAt: '2026-12-16T10:01:00.000Z',
    },
    {
      id: 'r3',
      nom: 'benali',
      prenom: 'aya',
      classe: 'CM1',
      groupe: 'Groupe B',
      avatar: 'fille',
      codeEcole: 'ROBOTIX-FEZ-2026',
      statut: 'en_attente',
      createdAt: '2026-12-16T10:00:00.000Z',
    },
    {
      id: 'r4',
      nom: 'alami',
      prenom: 'youssef',
      classe: 'CE2',
      groupe: 'Groupe A',
      avatar: 'garcon',
      codeEcole: 'ROBOTIX-FEZ-2026',
      statut: 'en_attente',
      createdAt: '2026-12-16T09:59:00.000Z',
    },
  ];

  const grouped = deduplicatePendingRequests(requests);
  assert.equal(grouped.length, 3);
  assert.equal(grouped[0].id, 'r1');
  assert.deepEqual(grouped[0].duplicateIds, ['r1', 'r2']);
  assert.equal(grouped[0].duplicateCount, 2);
  assert.equal(grouped[1].id, 'r3');
  assert.equal(grouped[2].id, 'r4');
});

