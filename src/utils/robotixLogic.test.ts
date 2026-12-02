import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AVATARS,
  computeDashboardStats,
  evaluateQuiz,
  findStudentByNomPrenom,
  getAvatarEmoji,
  getRobotixLevel,
  mergeStudentBadges,
  normalizeQuestionPointsTo20,
  verifySchoolCode,
} from './robotixLogic';
import type { Atelier, ExerciseQuestion, Result, School, Student } from '../types';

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
