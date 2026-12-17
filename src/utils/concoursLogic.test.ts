import test from 'node:test';
import assert from 'node:assert/strict';
import type { Result, Student } from '../types';
import {
  buildConcoursClassLeaderboards,
  formatConcoursStudentFullName,
  getPodiumMedalEmoji,
  normalizeConcoursClassKey,
  resolveStudentConcoursPoints,
} from './concoursLogic';

function makeStudent(overrides: Partial<Student> & Pick<Student, 'id' | 'nom' | 'prenom'>): Student {
  return {
    id: overrides.id,
    nom: overrides.nom,
    prenom: overrides.prenom,
    classe: overrides.classe ?? 'CM2',
    groupe: overrides.groupe ?? 'Groupe A',
    avatar: overrides.avatar ?? 'garcon',
    points: overrides.points ?? 0,
    badges: overrides.badges ?? [],
    derniereActivite: overrides.derniereActivite ?? '2026-12-17T09:00:00.000Z',
  };
}

test('normalizeConcoursClassKey maps case/accent class variants to canonical CLASSES', () => {
  assert.equal(normalizeConcoursClassKey('Cp'), 'CP');
  assert.equal(normalizeConcoursClassKey('ce1'), 'CE1');
  assert.equal(normalizeConcoursClassKey('ce2'), 'CE2');
  assert.equal(normalizeConcoursClassKey('cm1'), 'CM1');
  assert.equal(normalizeConcoursClassKey('cm2'), 'CM2');
  assert.equal(normalizeConcoursClassKey('6éme'), '6ème');
  assert.equal(normalizeConcoursClassKey('6eme'), '6ème');
  assert.equal(normalizeConcoursClassKey('6ème'), '6ème');
  assert.equal(normalizeConcoursClassKey('unknown'), null);
});

test('buildConcoursClassLeaderboards excludes 0-pt students from Top 3 podium and places them at bottom of full ranking', () => {
  const students: Student[] = [
    makeStudent({ id: 's1', nom: 'JADRANE', prenom: 'MOHAMMED', classe: 'CM2', points: 84 }),
    makeStudent({ id: 's2', nom: 'ALAMI', prenom: 'ZINEB', classe: 'CM2', points: 48 }),
    makeStudent({ id: 's3', nom: 'BEKKALI', prenom: 'ADAM', classe: 'CM2', points: 36 }),
    makeStudent({ id: 's4', nom: 'TAZI', prenom: 'SALMA', classe: 'CM2', points: 18 }),
    makeStudent({ id: 's4b', nom: 'BAID', prenom: 'SARA', classe: 'CM2', points: 0 }),
    // CM1: 1 student with points > 0 and 1 student with 0 pts
    makeStudent({ id: 's5', nom: 'LACHGAR', prenom: 'IMRANE', classe: 'CM1', points: 40 }),
    makeStudent({ id: 's6', nom: 'MEKOUAR', prenom: 'ALAE', classe: 'CM1', points: 0 }),
    // CP: all students have 0 or missing points -> empty podium!
    makeStudent({ id: 's7', nom: 'AMR', prenom: 'EL MAAROUFI', classe: 'CP', points: 0 }),
    makeStudent({
      id: 's8',
      nom: 'BEKKALI',
      prenom: 'NADA',
      classe: 'CP',
      points: undefined as unknown as number,
    }),
    makeStudent({ id: 's9', nom: 'BENALI', prenom: 'OMAR', classe: '6ème', points: 92 }),
  ];

  const boards = buildConcoursClassLeaderboards(students);
  assert.deepEqual(
    boards.map((b) => b.classe),
    ['CP', 'CE1', 'CE2', 'CM1', 'CM2', '6ème']
  );

  // CM2 podium: Top 3 out of 4 scored students, plus 0-pt student at bottom of allRanked
  const cm2 = boards.find((b) => b.classe === 'CM2')!;
  assert.equal(cm2.totalStudents, 5);
  assert.equal(cm2.scoredStudentsCount, 4);
  assert.equal(cm2.top3.length, 3);
  assert.equal(cm2.allRanked.length, 5);
  assert.equal(cm2.top3[0].rank, 1);
  assert.equal(formatConcoursStudentFullName(cm2.top3[0].student), 'JADRANE MOHAMMED');
  assert.equal(cm2.top3[0].points, 84);
  assert.equal(cm2.top3[1].points, 48);
  assert.equal(cm2.top3[2].points, 36);
  assert.equal(cm2.allRanked[3].rank, 4);
  assert.equal(cm2.allRanked[3].points, 18);
  assert.equal(cm2.allRanked[3].hasScore, true);
  assert.equal(cm2.allRanked[4].student.id, 's4b');
  assert.equal(cm2.allRanked[4].points, 0);
  assert.equal(cm2.allRanked[4].hasScore, false);

  // CM1: only 1 student > 0 -> Top 3 podium contains ONLY that 1 student (not the 0-pt student)
  const cm1 = boards.find((b) => b.classe === 'CM1')!;
  assert.equal(cm1.scoredStudentsCount, 1);
  assert.equal(cm1.totalStudents, 2);
  assert.equal(cm1.top3.length, 1);
  assert.equal(cm1.top3[0].student.id, 's5');
  assert.equal(cm1.allRanked[0].hasScore, true);
  assert.equal(cm1.allRanked[1].student.id, 's6');
  assert.equal(cm1.allRanked[1].hasScore, false);

  // CP: all students have 0 or missing points -> no podium at all
  const cp = boards.find((b) => b.classe === 'CP')!;
  assert.equal(cp.totalStudents, 2);
  assert.equal(cp.scoredStudentsCount, 0);
  assert.equal(cp.top3.length, 0);

  // Empty classes (e.g. CE1) have 0 students and 0 scoredStudentsCount
  const ce1 = boards.find((b) => b.classe === 'CE1')!;
  assert.equal(ce1.top3.length, 0);
  assert.equal(ce1.scoredStudentsCount, 0);
  assert.equal(ce1.totalStudents, 0);

  // Medal helpers
  assert.equal(getPodiumMedalEmoji(1), '🥇');
  assert.equal(getPodiumMedalEmoji(2), '🥈');
  assert.equal(getPodiumMedalEmoji(3), '🥉');
  assert.equal(getPodiumMedalEmoji(4), '');
});

test('resolveStudentConcoursPoints updates immediately when a new grade is added in results', () => {
  const zineb = makeStudent({ id: 's_zineb', nom: 'ALAMI', prenom: 'ZINEB', classe: 'CM2', points: 48 });
  const initialResults: Result[] = [
    { id: 'r1', studentId: 's_zineb', lessonId: 'l1', score: 16, date: '2026-12-10' },
    { id: 'r2', studentId: 's_zineb', lessonId: 'l2', score: 16, date: '2026-12-12' },
    { id: 'r3', studentId: 's_zineb', lessonId: 'l3', score: 16, date: '2026-12-14' },
  ];
  assert.equal(resolveStudentConcoursPoints(zineb, initialResults), 48);

  // Prof adds a new grade of 20 -> points jump to 68 automatically even before student.points doc roundtrips
  const updatedResults: Result[] = [
    ...initialResults,
    { id: 'r4', studentId: 's_zineb', lessonId: 'l4', score: 20, date: '2026-12-17' },
  ];
  assert.equal(resolveStudentConcoursPoints(zineb, updatedResults), 68);
});
