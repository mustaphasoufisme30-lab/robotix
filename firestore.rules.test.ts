/**
 * Suite de tests des règles de sécurité Firestore (`firestore.rules`)
 * pour les 4 rôles (non authentifié, élève, professeur, administrateur)
 * et les 12 charges d'attaque ("Dirty Dozen").
 *
 * Exécution locale avec Firebase Emulator Suite (nécessite Java JRE >= 17) :
 *   firebase emulators:exec --only firestore "npx tsx --test firestore.rules.test.ts"
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, getDocs, collection, setDoc, updateDoc } from 'firebase/firestore';

const PROJECT_ID = 'robotix-68abe';
const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');

async function isEmulatorReachable(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 800);
    await fetch('http://127.0.0.1:8080/', { signal: controller.signal });
    clearTimeout(timer);
    return true;
  } catch {
    return false;
  }
}

describe('Firestore Security Rules (ROBOTIX)', async () => {
  const emulatorUp = await isEmulatorReachable();

  if (!emulatorUp) {
    it('SKIPPED live emulator assertions (Java/Firestore Emulator not running on 127.0.0.1:8080)', () => {
      assert.ok(fs.existsSync(RULES_PATH), 'firestore.rules must exist on disk');
    });
    return;
  }

  let testEnv: RulesTestEnvironment;

  before(async () => {
    const rules = fs.readFileSync(RULES_PATH, 'utf8');
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: { rules, host: '127.0.0.1', port: 8080 },
    });
  });

  after(async () => {
    await testEnv.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'schools', 'ecole_principale'), {
        nomEcole: 'Groupe Scolaire Jail Al Amal - Fès',
        codeEcole: 'ROBOTIX-FEZ-2026',
      });
      await setDoc(doc(db, 'professors', 'prof_1'), {
        email: 'prof.test@robotix.ma',
        role: 'prof',
        grantedAt: '2026-12-01T00:00:00.000Z',
      });
      await setDoc(doc(db, 'students', 'student_1'), {
        nom: 'JADRANE',
        prenom: 'MOHAMMED',
        classe: 'CM2',
        groupe: 'Groupe A',
        codeEcole: 'ROBOTIX-FEZ-2026',
        codeEleve: 'MOHAMMED-CM2-9149',
        avatar: 'garcon',
        points: 44,
        badges: ['premier_pas'],
        derniereActivite: '2026-12-14T10:00:00.000Z',
      });
      await setDoc(doc(db, 'students', 'student_2'), {
        nom: 'BENALI',
        prenom: 'AYA',
        classe: 'CE2',
        groupe: 'Groupe A',
        codeEcole: 'ROBOTIX-FEZ-2026',
        codeEleve: 'AYA-CE2-1111',
        avatar: 'fille',
        points: 20,
        badges: [],
        derniereActivite: '2026-12-14T10:00:00.000Z',
      });
      await setDoc(doc(db, 'lessons', 'lesson_pub'), {
        codeEcole: 'ROBOTIX-FEZ-2026',
        classe: 'CM2',
        niveau: 'CM2',
        groupe: 'Tous',
        titre: 'Les capteurs Thymio',
        statut: 'publie',
        masquee: false,
      });
      await setDoc(doc(db, 'lessons', 'lesson_draft'), {
        codeEcole: 'ROBOTIX-FEZ-2026',
        classe: 'CM2',
        niveau: 'CM2',
        groupe: 'Tous',
        titre: 'Évaluation secrète',
        statut: 'brouillon',
        masquee: false,
      });
      await setDoc(doc(db, 'results', 'res_1'), {
        studentId: 'student_1',
        lessonId: 'lesson_pub',
        type: 'exercice',
        score: 20,
        date: '2026-12-14T10:00:00.000Z',
      });
      await setDoc(doc(db, 'results', 'res_2'), {
        studentId: 'student_2',
        lessonId: 'lesson_pub',
        type: 'exercice',
        score: 18,
        date: '2026-12-14T10:00:00.000Z',
      });
    });
  });

  it('1. Unauthenticated user is denied reads on students/results/lessons and writes on lessons', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anonDb, 'students', 'student_1')));
    await assertFails(getDocs(collection(anonDb, 'students')));
    await assertFails(getDocs(collection(anonDb, 'results')));
    await assertFails(getDoc(doc(anonDb, 'lessons', 'lesson_pub')));
    await assertFails(
      setDoc(doc(anonDb, 'lessons', 'evil_lesson'), {
        codeEcole: 'ROBOTIX-FEZ-2026',
        classe: 'CM2',
        niveau: 'CM2',
        groupe: 'Tous',
        titre: 'XSS',
        statut: 'publie',
      })
    );
  });

  it('2. Random Gmail user with verified email (no prof/admin claim or doc) is denied Prof privileges', async () => {
    const randomDb = testEnv
      .authenticatedContext('random_gmail', {
        email: 'hacker@gmail.com',
        email_verified: true,
      })
      .firestore();

    await assertFails(getDocs(collection(randomDb, 'students')));
    await assertFails(
      setDoc(doc(randomDb, 'admins', 'random_gmail'), {
        email: 'hacker@gmail.com',
        role: 'admin',
        grantedAt: '2026-12-14T00:00:00.000Z',
      })
    );
    await assertFails(
      setDoc(doc(randomDb, 'lessons', 'hacked_lesson'), {
        codeEcole: 'ROBOTIX-FEZ-2026',
        classe: 'CM2',
        niveau: 'CM2',
        groupe: 'Tous',
        titre: 'Hacked',
        statut: 'publie',
      })
    );
  });

  it('3. Student cannot read other students, tamper points/badges, or alter results', async () => {
    const studentDb = testEnv
      .authenticatedContext('stu_uid_1', {
        role: 'student',
        studentId: 'student_1',
      })
      .firestore();

    await assertSucceeds(getDoc(doc(studentDb, 'students', 'student_1')));
    await assertFails(getDoc(doc(studentDb, 'students', 'student_2')));
    await assertFails(getDocs(collection(studentDb, 'students')));

    // Student CAN update their own avatar
    await assertSucceeds(
      updateDoc(doc(studentDb, 'students', 'student_1'), {
        avatar: 'fille',
      })
    );

    // Student CANNOT inflate points or inject badges
    await assertFails(
      updateDoc(doc(studentDb, 'students', 'student_1'), {
        points: 9999,
      })
    );
    await assertFails(
      updateDoc(doc(studentDb, 'students', 'student_1'), {
        badges: ['super_roboticien'],
      })
    );

    // Student CANNOT modify or delete existing results, nor read student_2 results
    await assertFails(getDoc(doc(studentDb, 'results', 'res_2')));
    await assertFails(updateDoc(doc(studentDb, 'results', 'res_1'), { score: 20 }));
    await assertFails(deleteDoc(doc(studentDb, 'results', 'res_1')));

    // Student CANNOT read draft lessons
    await assertSucceeds(getDoc(doc(studentDb, 'lessons', 'lesson_pub')));
    await assertFails(getDoc(doc(studentDb, 'lessons', 'lesson_draft')));
  });

  it('4. Rejects javascript: XSS URLs and out-of-range scores even for Prof', async () => {
    const profDb = testEnv
      .authenticatedContext('prof_1', {
        email: 'prof.test@robotix.ma',
        email_verified: true,
        role: 'prof',
      })
      .firestore();

    await assertFails(
      setDoc(doc(profDb, 'lessons', 'xss_lesson'), {
        codeEcole: 'ROBOTIX-FEZ-2026',
        classe: 'CM2',
        niveau: 'CM2',
        groupe: 'Tous',
        titre: 'XSS Test',
        recherche_URL: 'javascript:alert(1)',
        statut: 'publie',
      })
    );

    await assertFails(
      setDoc(doc(profDb, 'results', 'bad_score'), {
        studentId: 'student_1',
        score: 99,
        date: '2026-12-14T10:00:00.000Z',
      })
    );
  });

  it('5. Prof and Bootstrap Admin have full authorized pedagogical control; Prof cannot elevate Admin', async () => {
    const profDb = testEnv
      .authenticatedContext('prof_1', {
        email: 'prof.test@robotix.ma',
        email_verified: true,
        role: 'prof',
      })
      .firestore();

    await assertSucceeds(getDocs(collection(profDb, 'students')));
    await assertSucceeds(
      updateDoc(doc(profDb, 'results', 'res_1'), { score: 19 })
    );
    await assertFails(
      setDoc(doc(profDb, 'admins', 'prof_1'), {
        email: 'prof.test@robotix.ma',
        role: 'admin',
        grantedAt: '2026-12-14T00:00:00.000Z',
      })
    );

    const adminDb = testEnv
      .authenticatedContext('admin_uid', {
        email: 'mustaphasoufisme@gmail.com',
        email_verified: true,
      })
      .firestore();

    await assertSucceeds(
      setDoc(doc(adminDb, 'professors', 'prof_2'), {
        email: 'colleague@robotix.ma',
        role: 'prof',
        grantedAt: '2026-12-14T00:00:00.000Z',
      })
    );
  });

  it('6. Students cannot modify ai_quotas or ai_settings; only Admin can adjust daily limits', async () => {
    const studentDb = testEnv
      .authenticatedContext('stu_uid_1', {
        role: 'student',
        studentId: 'student_1',
      })
      .firestore();

    await assertFails(
      setDoc(doc(studentDb, 'ai_quotas', 'student_1'), {
        studentId: 'student_1',
        dateKey: '2026-12-16',
        used: 0,
      })
    );
    await assertFails(
      setDoc(doc(studentDb, 'ai_settings', 'assistant_quota'), {
        defaultDailyLimit: 99,
      })
    );

    const adminDb = testEnv
      .authenticatedContext('admin_uid', {
        email: 'mustaphasoufisme@gmail.com',
        email_verified: true,
      })
      .firestore();

    await assertSucceeds(
      setDoc(doc(adminDb, 'ai_settings', 'assistant_quota'), {
        defaultDailyLimit: 8,
        updatedAt: '2026-12-16T08:00:00.000Z',
        updatedBy: 'mustaphasoufisme@gmail.com',
      })
    );
  });

  it('7. student_auth and notes_informatique are strictly locked to Prof/Admin (zero direct student/public access)', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    const studentDb = testEnv
      .authenticatedContext('stu_uid_1', {
        role: 'student',
        studentId: 'student_1',
      })
      .firestore();
    const profDb = testEnv
      .authenticatedContext('prof_1', {
        email: 'prof.test@robotix.ma',
        email_verified: true,
        role: 'prof',
      })
      .firestore();

    await assertSucceeds(
      setDoc(doc(profDb, 'student_auth', 'student_1'), {
        eleveId: 'student_1',
        username: 'benali.aya',
        nom: 'BENALI',
        prenom: 'AYA',
        classe: 'CM2',
        groupe: 'Groupe A',
        avatar: 'fille',
        code_secret_hash: null,
        must_change_code_secret: true,
        failed_attempts: 0,
        locked_until: null,
        updatedAt: '2026-12-21T10:00:00.000Z',
      })
    );

    await assertSucceeds(
      setDoc(doc(profDb, 'notes_informatique', 'student_1_S1'), {
        eleveId: 'student_1',
        semestre: 1,
        controle1: 15,
        controle2: 12.5,
        moyenne: 13.75,
        updatedAt: '2026-12-21T10:00:00.000Z',
        updatedBy: 'prof.test@robotix.ma',
        historique: [
          {
            id: 'h1',
            field: 'controle1',
            oldValue: null,
            newValue: 15,
            modifiedBy: 'prof.test@robotix.ma',
            modifiedAt: '2026-12-21T10:00:00.000Z',
          },
        ],
      })
    );

    // Unauthenticated & student direct reads/writes must be rejected
    await assertFails(getDoc(doc(anonDb, 'student_auth', 'student_1')));
    await assertFails(getDoc(doc(studentDb, 'student_auth', 'student_1')));
    await assertFails(getDocs(collection(studentDb, 'student_auth')));
    await assertFails(getDoc(doc(anonDb, 'notes_informatique', 'student_1_S1')));
    await assertFails(getDoc(doc(studentDb, 'notes_informatique', 'student_1_S1')));
    await assertFails(getDocs(collection(studentDb, 'notes_informatique')));
    await assertFails(
      updateDoc(doc(studentDb, 'notes_informatique', 'student_1_S1'), { controle1: 20 })
    );

    // Out-of-range grade (>20) must be rejected even for Prof
    await assertFails(
      setDoc(doc(profDb, 'notes_informatique', 'student_1_S2'), {
        eleveId: 'student_1',
        semestre: 2,
        controle1: 25,
        controle2: null,
        moyenne: null,
        updatedAt: '2026-12-21T10:00:00.000Z',
        updatedBy: 'prof.test@robotix.ma',
        historique: [],
      })
    );
  });
});

