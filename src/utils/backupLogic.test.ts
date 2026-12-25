import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Student } from '../types';
import {
  BACKUP_CSV_HEADERS,
  buildBackupCsvFromStudents,
  buildBackupDocumentPayload,
  buildBackupRestoreLogMessage,
  computeRestorePlan,
  formatBackupCsvFilename,
  formatDailyBackupDocId,
  parseBackupCsv,
} from './backupLogic';

function makeStudent(overrides: Partial<Student> & { id: string }): Student {
  return {
    nom: 'Benali',
    prenom: 'Ahmed',
    classe: 'CM2',
    groupe: 'Groupe A',
    avatar: 'garcon',
    points: 120,
    badges: ['premier_pas', 'badge_or'],
    derniereActivite: '2026-12-25T08:00:00.000Z',
    ...overrides,
  };
}

describe('Backup CSV & Restore Logic', () => {
  it('exports mandatory columns in exact order, without any email, and formats filename properly', () => {
    const now = new Date(2026, 11, 25, 8, 30, 0);
    assert.equal(formatBackupCsvFilename(now), 'sauvegarde_XP_2026-12-25_08-30.csv');
    assert.equal(formatDailyBackupDocId(now), 'backup_2026-12-25');

    const studentWithEmailField = {
      ...makeStudent({ id: 'abc123', points: 120, badges: ['badge1', 'badge2'] }),
      email: 'secret@school.ma',
    } as Student;

    const csv = buildBackupCsvFromStudents([studentWithEmailField], now);
    const lines = csv.split('\r\n');
    assert.equal(lines[0], BACKUP_CSV_HEADERS.join(','));
    assert.equal(
      lines[0],
      'studentId,nom,prenom,classe,totalXP,badges,niveau,dateSauvegarde'
    );
    assert.equal(csv.toLowerCase().includes('email'), false);
    assert.equal(csv.includes('secret@school.ma'), false);
    assert.equal(lines[1], 'abc123,Benali,Ahmed,CM2,120,badge1;badge2,Niveau 2,2026-12-25');
  });

  it('builds internal backup payload strictly without email fields', () => {
    const now = new Date(2026, 11, 25, 9, 15, 0);
    const dirty = {
      ...makeStudent({ id: 's1', nom: 'El Idrissi', prenom: 'Sara', points: 165 }),
      email: 'sara@example.com',
    } as Student;

    const payload = buildBackupDocumentPayload([dirty], {
      date: now,
      source: 'auto',
      createdByUid: 'prof_123',
    });

    assert.equal(payload.dateSauvegarde, '2026-12-25');
    assert.equal(payload.studentCount, 1);
    assert.equal(payload.totalXPSum, 165);
    assert.equal(payload.students[0].niveau, 'Niveau 3');
    assert.equal(JSON.stringify(payload).includes('sara@example.com'), false);
    assert.equal('email' in (payload.students[0] as unknown as Record<string, unknown>), false);
  });

  it('round-trips CSV export and parse including UTF-8 BOM and semicolon Excel delimiter', () => {
    const now = new Date(2026, 11, 25, 8, 30, 0);
    const students = [
      makeStudent({ id: 'id_1', nom: 'Benali', prenom: 'Ahmed', points: 120, badges: ['b1', 'b2'] }),
      makeStudent({ id: 'id_2', nom: 'Benali', prenom: 'Ahmed', points: 95, badges: ['b1'] }),
    ];
    const csv = '\uFEFF' + buildBackupCsvFromStudents(students, now);
    const parsed = parseBackupCsv(csv);
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.equal(parsed.rows.length, 2);
      assert.equal(parsed.sourceDate, '2026-12-25');
      assert.equal(parsed.sampleSummary, 'Ahmed Benali - 120 XP, Ahmed Benali - 95 XP');
    }

    const semiParsed = parseBackupCsv(
      'studentId;nom;prenom;classe;totalXP;badges;niveau;dateSauvegarde\n' +
        'id_1;Benali;Ahmed;5A;120,5;"b1;b2";Niveau 2;2026-12-25'
    );
    assert.equal(semiParsed.ok, true);
    if (semiParsed.ok) {
      assert.equal(semiParsed.delimiter, ';');
      assert.equal(semiParsed.rows[0].totalXP, 120.5);
      assert.deepEqual(semiParsed.rows[0].badges, ['b1', 'b2']);
    }
  });

  it('rejects CSV containing an email column or missing studentId or negative XP', () => {
    const emailCsv =
      'studentId,nom,prenom,classe,email,totalXP,badges,niveau,dateSauvegarde\n' +
      'id_1,Benali,Ahmed,5A,a@b.c,120,b1,Niveau 2,2026-12-25';
    assert.equal(parseBackupCsv(emailCsv).ok, false);

    const noIdCsv =
      'studentId,nom,prenom,classe,totalXP,badges,niveau,dateSauvegarde\n' +
      ',Benali,Ahmed,5A,120,b1,Niveau 2,2026-12-25';
    assert.equal(parseBackupCsv(noIdCsv).ok, false);

    const negXpCsv =
      'studentId,nom,prenom,classe,totalXP,badges,niveau,dateSauvegarde\n' +
      'id_1,Benali,Ahmed,5A,-10,b1,Niveau 1,2026-12-25';
    assert.equal(parseBackupCsv(negXpCsv).ok, false);
  });

  it('matches students strictly by studentId (never by name), flags missing students, and leaves absent students untouched', () => {
    const existing = [
      makeStudent({ id: 'id_a', nom: 'Benali', prenom: 'Ahmed', points: 10 }),
      makeStudent({ id: 'id_b', nom: 'Benali', prenom: 'Ahmed', points: 5 }),
      makeStudent({ id: 'id_keep', nom: 'Ziani', prenom: 'Lina', points: 80 }),
    ];

    const parsed = parseBackupCsv(
      'studentId,nom,prenom,classe,totalXP,badges,niveau,dateSauvegarde\n' +
        'id_b,Benali,Ahmed,CM2,95,badge1,Niveau 2,2026-12-24\n' +
        'id_deleted,Benali,Ahmed,CM2,40,badge1,Niveau 1,2026-12-24'
    );
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    const plan = computeRestorePlan(parsed.rows, existing);
    assert.equal(plan.toUpdate.length, 1);
    assert.equal(plan.toUpdate[0].studentId, 'id_b');
    assert.equal(plan.toUpdate[0].previousXP, 5);
    assert.equal(plan.toUpdate[0].restoredXP, 95);
    assert.equal(plan.toUpdate[0].changed, true);

    assert.equal(plan.missing.length, 1);
    assert.equal(plan.missing[0].studentId, 'id_deleted');
    assert.equal(plan.missing[0].displayLabel, 'Ahmed Benali');

    // id_a and id_keep are untouched (never deleted, never overwritten by name)
    assert.equal(plan.untouchedCount, 2);

    assert.equal(
      buildBackupRestoreLogMessage('2026-12-24'),
      'Restauration depuis sauvegarde du 2026-12-24 par le prof'
    );
  });
});
