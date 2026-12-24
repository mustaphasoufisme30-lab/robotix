import test from 'node:test';
import assert from 'node:assert/strict';
import type { Atelier, Result, ScratchProject, Student } from '../types';
import {
  buildDuplicateStudentKey,
  findDuplicateStudentGroups,
  formatDuplicatesSummaryLabel,
  normalizeDuplicateText,
} from './duplicateStudentsLogic';

function makeStudent(partial: Partial<Student> & Pick<Student, 'id' | 'nom' | 'prenom' | 'classe'>): Student {
  return {
    groupe: 'Groupe A',
    avatar: 'garcon',
    points: 0,
    badges: [],
    derniereActivite: '2026-10-01T10:00:00.000Z',
    ...partial,
  };
}

test('normalizeDuplicateText and buildDuplicateStudentKey ignore case, accents, and extra spaces', () => {
  assert.equal(normalizeDuplicateText('  ÉLÈVE   Benalî  '), 'eleve benali');
  const a = makeStudent({ id: '1', nom: 'El Hani', prenom: 'Sahar', classe: 'CP' });
  const b = makeStudent({ id: '2', nom: '  el   háni ', prenom: 'sàhar', classe: 'CP' });
  const c = makeStudent({ id: '3', nom: 'El Hani', prenom: 'Sahar', classe: 'CE1' });
  assert.equal(buildDuplicateStudentKey(a), buildDuplicateStudentKey(b));
  assert.notEqual(buildDuplicateStudentKey(a), buildDuplicateStudentKey(c));
});

test('findDuplicateStudentGroups keeps only groups of 2+, sorts by XP desc, and protects active accounts', () => {
  const students: Student[] = [
    makeStudent({ id: 's_zero', nom: 'Benali', prenom: 'Amine', classe: 'CM1', points: 0 }),
    makeStudent({ id: 's_active', nom: '  benalí ', prenom: 'AMINE', classe: 'CM1', points: 42 }),
    makeStudent({ id: 's_sub', nom: 'Benali', prenom: 'Amine', classe: 'CM1', points: 0 }),
    makeStudent({ id: 's_unique', nom: 'Unique', prenom: 'Sara', classe: 'CM1', points: 10 }),
    makeStudent({ id: 's_res_only', nom: 'Idrissi', prenom: 'Lina', classe: 'CE2', points: 0 }),
    makeStudent({ id: 's_idrissi_zero', nom: 'Idrissi', prenom: 'Lina', classe: 'CE2', points: 0 }),
  ];

  const results: Result[] = [
    { id: 'r1', studentId: 's_active', lessonId: 'l1', score: 20, date: '2026-10-02T10:00:00.000Z' },
    { id: 'r2', studentId: 's_res_only', lessonId: 'l1', score: 0, date: '2026-10-03T10:00:00.000Z' },
  ];

  const ateliers: Atelier[] = [
    {
      id: 'a1',
      photo_URL: '',
      titre: 'Projet',
      description: 'desc',
      nom: 'Benali',
      prenom: 'Amine',
      classe: 'CM1',
      groupe: 'Groupe A',
      studentId: 's_sub',
      statut: 'publie',
      likes: 0,
      projetSemaine: false,
    },
  ];

  const scratchProjects: ScratchProject[] = [];

  const analysis = findDuplicateStudentGroups(students, results, ateliers, scratchProjects);
  assert.equal(analysis.totalDuplicateGroups, 2);
  assert.equal(analysis.totalDeletableZeroXpCount, 2);

  const benaliGroup = analysis.groups.find((g) => g.key === 'benali|amine|cm1');
  assert.ok(benaliGroup);
  assert.equal(benaliGroup.entries.length, 3);
  assert.equal(benaliGroup.entries[0].student.id, 's_active');
  assert.equal(benaliGroup.entries[0].xp, 42);
  assert.equal(benaliGroup.entries[0].isTopXp, true);
  assert.equal(benaliGroup.entries[0].canDelete, false);

  const subEntry = benaliGroup.entries.find((e) => e.student.id === 's_sub');
  assert.ok(subEntry);
  assert.equal(subEntry.submissionsCount, 1);
  assert.equal(subEntry.canDelete, false);

  const zeroEntry = benaliGroup.entries.find((e) => e.student.id === 's_zero');
  assert.ok(zeroEntry);
  assert.equal(zeroEntry.canDelete, true);

  const idrissiGroup = analysis.groups.find((g) => g.displayName.toLowerCase().includes('idrissi'));
  assert.ok(idrissiGroup);
  assert.equal(idrissiGroup.entries.find((e) => e.student.id === 's_res_only')?.canDelete, false);
  assert.equal(idrissiGroup.entries.find((e) => e.student.id === 's_idrissi_zero')?.canDelete, true);

  assert.equal(
    formatDuplicatesSummaryLabel(analysis.totalDuplicateGroups, analysis.totalDeletableZeroXpCount),
    '2 groupes en doublon - 2 comptes à 0 XP à supprimer'
  );
  assert.equal(
    formatDuplicatesSummaryLabel(1, 1),
    '1 groupe en doublon - 1 compte à 0 XP à supprimer'
  );
});
