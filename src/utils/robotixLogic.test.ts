import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AVATARS,
  buildGeminiQuizPrompt,
  buildParentShareMessage,
  buildTurboWarpEmbedUrl,
  computeDashboardStats,
  evaluateQuiz,
  extractScratchProjectId,
  filterLessonsForStudent,
  filterResultsForProf,
  filterScratchExercisesForStudent,
  filterScratchProjectsForProf,
  findStudentByNomPrenom,
  generateStudentCode,
  getAvatarEmoji,
  getParentScopedChildData,
  getRobotixLevel,
  isExerciseVisibleForStudent,
  isLessonVisibleForStudent,
  mapGeminiQuestionsToExerciseQuestions,
  mergeStudentBadges,
  normaliserClasse,
  normaliserCodeEcole,
  normaliserGroupe,
  normalizeQuestionPointsTo20,
  normalizeScratchProjectUrl,
  parseGoogleGeminiHttpResponse,
  SCRATCH_EDITOR_EMBED_URL,
  validateProfCodeChange,
  validateProjectFileSize,
  verifyParentChildLink,
  verifySchoolCode,
} from './robotixLogic';
import type {
  Atelier,
  Exercise,
  ExerciseQuestion,
  Lesson,
  Result,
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

test('extractScratchProjectId and buildTurboWarpEmbedUrl parse raw IDs, Scratch URLs, and TurboWarp URLs', () => {
  assert.equal(extractScratchProjectId('12345678'), '12345678');
  assert.equal(extractScratchProjectId('https://scratch.mit.edu/projects/123456/'), '123456');
  assert.equal(extractScratchProjectId('scratch.mit.edu/projects/987654321/editor'), '987654321');
  assert.equal(extractScratchProjectId('https://turbowarp.org/55544433/embed'), '55544433');
  assert.equal(extractScratchProjectId('not-a-project'), null);

  assert.equal(
    buildTurboWarpEmbedUrl('https://scratch.mit.edu/projects/123456'),
    'https://turbowarp.org/123456/embed'
  );
  assert.equal(buildTurboWarpEmbedUrl(''), SCRATCH_EDITOR_EMBED_URL);
  assert.equal(
    normalizeScratchProjectUrl('123456'),
    'https://scratch.mit.edu/projects/123456'
  );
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
      lienExempleScratch: '123456',
      niveau: 'Facile',
    },
    {
      id: 'se2',
      titre: 'Défi CE2 Tous',
      consigne: 'Ajoute un son miaou',
      classe: 'CE2',
      groupe: 'Tous',
      codeEcole: 'ROBOTIX_2026',
      lienExempleScratch: '654321',
      niveau: 'Moyen',
    },
    {
      id: 'se3',
      titre: 'Défi CE2 Groupe B',
      consigne: 'Uniquement B',
      classe: 'CE2',
      groupe: 'B',
      codeEcole: 'ROBOTIX_2026',
      lienExempleScratch: '111222',
      niveau: 'Moyen',
    },
    {
      id: 'se4',
      titre: 'Défi CM1',
      consigne: 'Autre classe',
      classe: 'CM1',
      groupe: 'Tous',
      codeEcole: 'ROBOTIX_2026',
      lienExempleScratch: '999888',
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
      titre: 'Mon chat qui danse',
      lienProjet: 'https://scratch.mit.edu/projects/123456',
      dateCreation: '2026-12-01',
    },
    {
      id: 'p2',
      eleveId: 'st-driss',
      elevePrenom: 'Driss',
      classe: 'CP',
      codeEcole: 'ROBOTIX_2026',
      titre: 'Mon jeu CP',
      lienProjet: 'https://scratch.mit.edu/projects/222333',
      dateCreation: '2026-12-01',
    },
    {
      id: 'p3',
      eleveId: 'st-autre',
      elevePrenom: 'Sami',
      classe: 'CE2',
      codeEcole: 'AUTRE_ECOLE',
      titre: 'Autre école',
      lienProjet: 'https://scratch.mit.edu/projects/444555',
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

test('validateProfCodeChange verifies current code, minimum length, and confirmation', () => {
  assert.equal(
    validateProfCodeChange({
      currentInput: '0000',
      expectedCode: '1234',
      newCode: '5678',
      confirmCode: '5678',
    }).ok,
    false
  );
  assert.equal(
    validateProfCodeChange({
      currentInput: '1234',
      expectedCode: '1234',
      newCode: '12',
      confirmCode: '12',
    }).ok,
    false
  );
  assert.equal(
    validateProfCodeChange({
      currentInput: '1234',
      expectedCode: '1234',
      newCode: '5678',
      confirmCode: '9999',
    }).ok,
    false
  );
  const valid = validateProfCodeChange({
    currentInput: ' 1234 ',
    expectedCode: '1234',
    newCode: ' 2026 ',
    confirmCode: '2026',
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.nextCode, '2026');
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
        titre: 'Robot Youssef',
        lienProjet: 'https://scratch.mit.edu/projects/123456',
        dateCreation: '2026-12-01',
      },
      {
        id: 'p2',
        eleveId: 'st-2',
        elevePrenom: 'Salma',
        classe: 'CE2',
        codeEcole: 'ROBOTIX-FEZ-2026',
        titre: 'Robot Salma',
        lienProjet: 'https://scratch.mit.edu/projects/654321',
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
      lienExempleScratch: '123456',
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

test('buildGeminiQuizPrompt formats exact Google Gemini JSON prompt', () => {
  const prompt = buildGeminiQuizPrompt('Les touches du clavier', 'CE1', 5);
  assert.equal(
    prompt,
    'Réponds UNIQUEMENT en JSON valide, sans ```, sans texte avant. Format : {"questions": [{"question": "...", "options": ["A","B","C","D"], "bonneReponse": 0, "explication": "..."}]} Leçon : Les touches du clavier, Niveau : CE1, Nombre : 5'
  );
});

test('parseGoogleGeminiHttpResponse formats Google HTTP errors and extracts candidate JSON cleanly', () => {
  const err404 = parseGoogleGeminiHttpResponse(
    404,
    false,
    'The page could not be found NOT_FOUND'
  );
  assert.equal(err404.ok, false);
  if (!err404.ok) {
    assert.equal(
      err404.error,
      'Erreur Google - Code : 404 - The page could not be found NOT_FOUND'
    );
  }

  const badText = parseGoogleGeminiHttpResponse(
    200,
    true,
    'The page returned plain text instead of JSON'
  );
  assert.equal(badText.ok, false);
  if (!badText.ok) {
    assert.ok(badText.error.startsWith('Erreur Google - Code : 200 -'));
  }

  const googleEnvelope = JSON.stringify({
    candidates: [
      {
        content: {
          parts: [
            {
              text: '```json\n{"questions":[{"question":"Quelle touche efface ?","options":["Entrée","Retour arrière","Espace","Maj"],"bonneReponse":1,"explication":"Retour arrière efface le caractère précédent."}]}\n```',
            },
          ],
        },
      },
    ],
  });

  const parsed = parseGoogleGeminiHttpResponse(200, true, googleEnvelope);
  assert.equal(parsed.ok, true);
  if (parsed.ok && !Array.isArray(parsed.data)) {
    assert.ok(Array.isArray(parsed.data.questions));
    assert.equal(parsed.data.questions.length, 1);
  }
});

test('mapGeminiQuestionsToExerciseQuestions converts exact Gemini index format and balances points to 20', () => {
  const mapped = mapGeminiQuestionsToExerciseQuestions([
    {
      question: 'Quel bloc démarre Scratch ?',
      options: ['Drapeau vert', 'Carré rouge', 'Rond bleu', 'Triangle'],
      bonneReponse: 0,
      explication: 'Le drapeau vert démarre le script.',
    },
    {
      question: 'Quel bloc fait bouger le lutin ?',
      options: ['Attendre', 'Avancer de 10 pas', 'Dire bonjour', 'Jouer un son'],
      bonneReponse: 1,
      explication: 'Avancer de 10 pas déplace le lutin.',
    },
  ]);

  assert.equal(mapped.length, 2);
  assert.equal(mapped[0].bonneReponse, 'Drapeau vert');
  assert.equal(mapped[1].bonneReponse, 'Avancer de 10 pas');
  assert.deepEqual(mapped[0].choix, ['Drapeau vert', 'Carré rouge', 'Rond bleu', 'Triangle']);
  const total = mapped.reduce((acc, q) => acc + q.points, 0);
  assert.equal(total, 20);
});

