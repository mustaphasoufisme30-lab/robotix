import { useEffect, useState, useCallback, useRef } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  requireProfUserForWrite,
  testFirestoreConnection,
  verifyAuthorizedProfUser,
} from '../firebase';
import type {
  AiQuotaConfig,
  Atelier,
  AvatarKey,
  Exercise,
  ExerciseQuestion,
  GroupeClasse,
  Lesson,
  NiveauClasse,
  ParentAccount,
  PublicationStatut,
  Result,
  School,
  ScratchDifficulty,
  ScratchExercise,
  ScratchFeedbackStatus,
  ScratchProject,
  Student,
  StudentAiQuota,
  StudentRequest,
  TargetGroupe,
} from '../types';
import {
  DEFAULT_DAILY_AI_QUOTA,
  clampDailyQuotaLimit,
  getCasablancaDateKey,
} from '../utils/aiQuotaLogic';
import {
  computeStudentStatsAndBadges,
  findMatchingPendingRequest,
  formatFirestoreMutationError,
  generateStudentCode,
  normalizeRequestName,
  normalizeSchoolCodeInput,
  normalizeTargetGroup,
} from '../utils/robotixLogic';
import { clampString, sanitizeSafeUrl } from '../utils/security';
import type { GameSlug, PrimaireJeuSetting } from '../games/engine/types';
import {
  GAME_SLUGS,
  clampXpThreshold,
  mergeJeuxSettingsMap,
  normalizeJeuSetting,
} from '../games/engine/unlockLogic';
import {
  JEUX_SETTINGS_LOCAL_KEY,
  loadLocalJeuxSettings,
  saveLocalJeuxSettings,
} from '../games/engine/saveManager';

export interface RobotixDataState {
  schools: School[];
  requests: StudentRequest[];
  students: Student[];
  parents: ParentAccount[];
  lessons: Lesson[];
  exercises: Exercise[];
  results: Result[];
  ateliers: Atelier[];
  scratchExercises: ScratchExercise[];
  scratchProjects: ScratchProject[];
  loading: boolean;
  firestoreWarning: string | null;
  mutationError: string | null;
}

export function useRobotixData() {
  const [schools, setSchools] = useState<School[]>([]);
  const [requests, setRequests] = useState<StudentRequest[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [parents, setParents] = useState<ParentAccount[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [ateliers, setAteliers] = useState<Atelier[]>([]);
  const [scratchExercises, setScratchExercises] = useState<ScratchExercise[]>([]);
  const [scratchProjects, setScratchProjects] = useState<ScratchProject[]>([]);
  const [aiQuotaConfig, setAiQuotaConfig] = useState<AiQuotaConfig>({
    id: 'assistant_quota',
    defaultDailyLimit: DEFAULT_DAILY_AI_QUOTA,
  });
  const [studentAiQuotas, setStudentAiQuotas] = useState<StudentAiQuota[]>([]);
  const [primaireJeuxSettings, setPrimaireJeuxSettings] = useState<
    Record<GameSlug, PrimaireJeuSetting>
  >(() => loadLocalJeuxSettings());
  const [loadedFlags, setLoadedFlags] = useState({
    schools: false,
    students: false,
    requests: false,
    results: false,
    ateliers: false,
    scratchProjects: false,
  });
  const [firestoreWarning, setFirestoreWarning] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);

  const requestsRef = useRef<StudentRequest[]>([]);
  const studentsRef = useRef<Student[]>([]);
  const resultsRef = useRef<Result[]>([]);
  const ateliersRef = useRef<Atelier[]>([]);
  const scratchProjectsRef = useRef<ScratchProject[]>([]);
  const syncedSignatureRef = useRef<Map<string, string>>(new Map());

  requestsRef.current = requests;
  studentsRef.current = students;
  resultsRef.current = results;
  ateliersRef.current = ateliers;
  scratchProjectsRef.current = scratchProjects;

  const clearMutationError = useCallback(() => {
    setMutationError(null);
  }, []);

  useEffect(() => {
    let active = true;
    testFirestoreConnection().then((res) => {
      if (active && !res.ok && res.message) {
        setFirestoreWarning(res.message);
      }
    });

    const handleSnapError = (colName: string) => (err: unknown) => {
      const info = handleFirestoreError(err, OperationType.LIST, colName);
      if (colName === 'requests') {
        if (active) {
          setLoadedFlags((prev) => ({ ...prev, requests: true }));
        }
        if (!auth.currentUser || auth.currentUser.isAnonymous) {
          return;
        }
      }
      if (active && info.error.toLowerCase().includes('permission')) {
        setFirestoreWarning(
          'Accès Firestore refusé par les règles de sécurité du projet robotix-68abe. Active les règles de lecture/écriture Firestore dans ta console Firebase.'
        );
      }
    };

    const unsubSchools = onSnapshot(
      collection(db, 'schools'),
      (snap) => {
        setSchools(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              nomEcole: String(data.nomEcole ?? ''),
              codeEcole: String(data.codeEcole ?? ''),
            };
          })
        );
        setLoadedFlags((prev) => ({ ...prev, schools: true }));
      },
      handleSnapError('schools')
    );

    const unsubRequests = onSnapshot(
      collection(db, 'requests'),
      (snap) => {
        const list: StudentRequest[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            nom: String(data.nom ?? ''),
            prenom: String(data.prenom ?? ''),
            nomArabe: typeof data.nomArabe === 'string' && data.nomArabe.trim() ? data.nomArabe.trim() : undefined,
            prenomArabe:
              typeof data.prenomArabe === 'string' && data.prenomArabe.trim()
                ? data.prenomArabe.trim()
                : undefined,
            classe: (data.classe as NiveauClasse) ?? 'CP',
            groupe: (data.groupe as GroupeClasse) ?? 'Groupe A',
            avatar: (data.avatar === 'fille' ? 'fille' : 'garcon') as AvatarKey,
            codeEcole: String(data.codeEcole ?? ''),
            codeEleve:
              typeof data.codeEleve === 'string' && data.codeEleve.trim()
                ? data.codeEleve.trim().toUpperCase()
                : undefined,
            statut:
              data.statut === 'accepte' || data.statut === 'refuse'
                ? data.statut
                : 'en_attente',
            dateDemande: data.dateDemande,
            createdAt: String(data.createdAt ?? new Date().toISOString()),
          };
        });
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        requestsRef.current = list;
        setRequests(list);
        setLoadedFlags((prev) => ({ ...prev, requests: true }));
      },
      handleSnapError('requests')
    );

    const unsubStudents = onSnapshot(
      collection(db, 'students'),
      (snap) => {
        const list: Student[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            nom: String(data.nom ?? ''),
            prenom: String(data.prenom ?? ''),
            nomArabe: typeof data.nomArabe === 'string' && data.nomArabe.trim() ? data.nomArabe.trim() : undefined,
            prenomArabe:
              typeof data.prenomArabe === 'string' && data.prenomArabe.trim()
                ? data.prenomArabe.trim()
                : undefined,
            classe: (data.classe as NiveauClasse) ?? 'CP',
            groupe: (data.groupe as GroupeClasse) ?? 'Groupe A',
            codeEcole: String(data.codeEcole ?? ''),
            codeEleve:
              typeof data.codeEleve === 'string' && data.codeEleve.trim()
                ? data.codeEleve.trim().toUpperCase()
                : undefined,
            parentId:
              typeof data.parentId === 'string' && data.parentId.trim()
                ? data.parentId.trim()
                : undefined,
            parentNom:
              typeof data.parentNom === 'string' && data.parentNom.trim()
                ? data.parentNom.trim()
                : undefined,
            avatar: (data.avatar === 'fille' ? 'fille' : 'garcon') as AvatarKey,
            points: Number(data.points ?? 0),
            badges: Array.isArray(data.badges) ? data.badges.map(String) : [],
            badgeDates:
              data.badgeDates && typeof data.badgeDates === 'object'
                ? Object.fromEntries(
                    Object.entries(data.badgeDates as Record<string, unknown>).map(([k, v]) => [
                      k,
                      String(v ?? ''),
                    ])
                  )
                : undefined,
            derniereActivite: String(data.derniereActivite ?? ''),
          };
        });
        list.sort((a, b) => b.points - a.points);
        studentsRef.current = list;
        setStudents(list);
        setLoadedFlags((prev) => ({ ...prev, students: true }));
      },
      handleSnapError('students')
    );

    const unsubParents = onSnapshot(
      collection(db, 'parents'),
      (snap) => {
        const list: ParentAccount[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            nom: String(data.nom ?? ''),
            codeEcole: String(data.codeEcole ?? ''),
            eleveId: String(data.eleveId ?? ''),
            codeEleve: String(data.codeEleve ?? ''),
            createdAt: String(data.createdAt ?? ''),
          };
        });
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setParents(list);
      },
      handleSnapError('parents')
    );

    const unsubLessons = onSnapshot(
      collection(db, 'lessons'),
      (snap) => {
        const list: Lesson[] = snap.docs.map((d) => {
          const data = d.data();
          const classe = ((data.classe ?? data.niveau) as NiveauClasse) ?? 'CP';
          const resumeText = String(data.resume ?? data.contenu ?? '');
          return {
            id: d.id,
            codeEcole: String(data.codeEcole ?? ''),
            classe,
            niveau: classe,
            groupe: normalizeTargetGroup(typeof data.groupe === 'string' ? data.groupe : 'Tous'),
            titre: String(data.titre ?? ''),
            contenu: String(data.contenu ?? resumeText),
            resume: resumeText,
            resumeBrouillon:
              typeof data.resumeBrouillon === 'string' ? data.resumeBrouillon : undefined,
            resumePDF_URL: String(data.resumePDF_URL ?? ''),
            resumeFileName: typeof data.resumeFileName === 'string' ? data.resumeFileName : '',
            resumeFileType: (data.resumeFileType as Lesson['resumeFileType']) ?? '',
            recherche_URL: typeof data.recherche_URL === 'string' ? data.recherche_URL : '',
            masquee: data.masquee === true,
            statut: (data.statut as PublicationStatut) ?? 'brouillon',
            createdAt: String(data.createdAt ?? ''),
          };
        });
        list.sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? ''));
        setLessons(list);
      },
      handleSnapError('lessons')
    );

    const unsubExercises = onSnapshot(
      collection(db, 'exercises'),
      (snap) => {
        const list: Exercise[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            lessonId: String(data.lessonId ?? ''),
            codeEcole: typeof data.codeEcole === 'string' ? data.codeEcole : undefined,
            classe: (data.classe ?? data.niveau) as NiveauClasse | undefined,
            groupe:
              typeof data.groupe === 'string' ? normalizeTargetGroup(data.groupe) : undefined,
            titre: typeof data.titre === 'string' ? data.titre : undefined,
            contenu: typeof data.contenu === 'string' ? data.contenu : undefined,
            type: data.type === 'evaluation' ? 'evaluation' : 'exercice',
            questions: Array.isArray(data.questions)
              ? (data.questions as ExerciseQuestion[])
              : [],
            fichier_URL: typeof data.fichier_URL === 'string' ? data.fichier_URL : '',
            fichier_nom: typeof data.fichier_nom === 'string' ? data.fichier_nom : '',
            fichier_type: (data.fichier_type as Exercise['fichier_type']) ?? '',
            statut: (data.statut as PublicationStatut) ?? 'brouillon',
            totalSur20: Number(data.totalSur20 ?? 20),
            updatedAt: String(data.updatedAt ?? ''),
          };
        });
        setExercises(list);
      },
      handleSnapError('exercises')
    );

    const unsubResults = onSnapshot(
      collection(db, 'results'),
      (snap) => {
        const list: Result[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            studentId: String(data.studentId ?? ''),
            lessonId: String(data.lessonId ?? ''),
            titre: typeof data.titre === 'string' && data.titre.trim() ? data.titre.trim() : undefined,
            codeEcole: typeof data.codeEcole === 'string' ? data.codeEcole : undefined,
            classe: (data.classe as NiveauClasse | undefined) ?? undefined,
            groupe: (data.groupe as GroupeClasse | undefined) ?? undefined,
            type: data.type === 'evaluation' ? 'evaluation' : 'exercice',
            score: Number(data.score ?? 0),
            date: String(data.date ?? ''),
            badgeGagne: typeof data.badgeGagne === 'string' ? data.badgeGagne : undefined,
            answers:
              data.answers && typeof data.answers === 'object'
                ? (data.answers as Record<string, string>)
                : undefined,
          };
        });
        list.sort((a, b) => b.date.localeCompare(a.date));
        resultsRef.current = list;
        setResults(list);
        setLoadedFlags((prev) => ({ ...prev, results: true }));
      },
      handleSnapError('results')
    );

    const unsubAteliers = onSnapshot(
      collection(db, 'ateliers'),
      (snap) => {
        const list: Atelier[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            photo_URL: String(data.photo_URL ?? ''),
            fichier_URL: typeof data.fichier_URL === 'string' ? data.fichier_URL : '',
            fichier_nom: typeof data.fichier_nom === 'string' ? data.fichier_nom : '',
            fichier_taille_ko:
              typeof data.fichier_taille_ko === 'number' ? data.fichier_taille_ko : undefined,
            titre: String(data.titre ?? ''),
            description: String(data.description ?? ''),
            nom: String(data.nom ?? ''),
            prenom: String(data.prenom ?? ''),
            classe: (data.classe as NiveauClasse) ?? 'CP',
            groupe: (data.groupe as GroupeClasse) ?? 'Groupe A',
            studentId: String(data.studentId ?? ''),
            statut: data.statut === 'publie' ? 'publie' : 'en_attente',
            likes: Number(data.likes ?? 0),
            likedBy: Array.isArray(data.likedBy) ? data.likedBy.map(String) : [],
            projetSemaine: Boolean(data.projetSemaine),
            createdAt: String(data.createdAt ?? ''),
          };
        });
        list.sort((a, b) => {
          if (a.projetSemaine !== b.projetSemaine) return a.projetSemaine ? -1 : 1;
          return (b.createdAt ?? '').localeCompare(a.createdAt ?? '');
        });
        ateliersRef.current = list;
        setAteliers(list);
        setLoadedFlags((prev) => ({ ...prev, ateliers: true }));
      },
      handleSnapError('ateliers')
    );

    const unsubScratchExercises = onSnapshot(
      collection(db, 'exercices_scratch'),
      (snap) => {
        const list: ScratchExercise[] = snap.docs.map((d) => {
          const data = d.data();
          const rawNiveau = String(data.niveau ?? 'Facile');
          const niveau: ScratchDifficulty =
            rawNiveau === 'Moyen' || rawNiveau === 'Difficile' ? rawNiveau : 'Facile';
          return {
            id: d.id,
            titre: String(data.titre ?? ''),
            consigne: String(data.consigne ?? ''),
            classe: (data.classe as NiveauClasse) ?? 'CP',
            groupe: normalizeTargetGroup(typeof data.groupe === 'string' ? data.groupe : 'Tous'),
            codeEcole: String(data.codeEcole ?? ''),
            lienExempleScratch: String(data.lienExempleScratch ?? ''),
            niveau,
            nomProf:
              typeof data.nomProf === 'string' && data.nomProf.trim()
                ? data.nomProf.trim()
                : undefined,
            createdAt: String(data.createdAt ?? ''),
          };
        });
        list.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
        setScratchExercises(list);
      },
      handleSnapError('exercices_scratch')
    );

    const unsubScratchProjects = onSnapshot(
      collection(db, 'projets_scratch'),
      (snap) => {
        const list: ScratchProject[] = snap.docs.map((d) => {
          const data = d.data();
          const rawStatut = String(data.statutEvaluation ?? '');
          const statutEvaluation: ScratchFeedbackStatus =
            rawStatut === 'bravo' || rawStatut === 'a_refaire' ? rawStatut : '';
          return {
            id: d.id,
            eleveId: String(data.eleveId ?? ''),
            elevePrenom: String(data.elevePrenom ?? ''),
            eleveNom: typeof data.eleveNom === 'string' ? data.eleveNom : '',
            classe: (data.classe as NiveauClasse) ?? 'CP',
            groupe: (data.groupe as GroupeClasse | undefined) ?? undefined,
            codeEcole: String(data.codeEcole ?? ''),
            titre: String(data.titre ?? ''),
            fichier_nom: typeof data.fichier_nom === 'string' ? data.fichier_nom : '',
            fichier_data: typeof data.fichier_data === 'string' ? data.fichier_data : '',
            fichier_taille_ko:
              typeof data.fichier_taille_ko === 'number' ? data.fichier_taille_ko : undefined,
            lienProjet: typeof data.lienProjet === 'string' ? data.lienProjet : '',
            dateCreation: String(data.dateCreation ?? ''),
            exerciceId: typeof data.exerciceId === 'string' ? data.exerciceId : undefined,
            note: typeof data.note === 'string' ? data.note : '',
            statutEvaluation,
            commentaireProf:
              typeof data.commentaireProf === 'string' ? data.commentaireProf : '',
          };
        });
        list.sort((a, b) => (b.dateCreation ?? '').localeCompare(a.dateCreation ?? ''));
        scratchProjectsRef.current = list;
        setScratchProjects(list);
        setLoadedFlags((prev) => ({ ...prev, scratchProjects: true }));
      },
      handleSnapError('projets_scratch')
    );

    const unsubAiSettings = onSnapshot(
      doc(db, 'ai_settings', 'assistant_quota'),
      (snap) => {
        if (!snap.exists()) {
          setAiQuotaConfig({
            id: 'assistant_quota',
            defaultDailyLimit: DEFAULT_DAILY_AI_QUOTA,
          });
          return;
        }
        const data = snap.data();
        setAiQuotaConfig({
          id: snap.id,
          defaultDailyLimit: clampDailyQuotaLimit(data.defaultDailyLimit, DEFAULT_DAILY_AI_QUOTA),
          updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
          updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
        });
      },
      (err) => {
        if (auth.currentUser && !auth.currentUser.isAnonymous) {
          handleFirestoreError(err, OperationType.GET, 'ai_settings/assistant_quota');
        }
      }
    );

    const unsubAiQuotas = onSnapshot(
      collection(db, 'ai_quotas'),
      (snap) => {
        const list: StudentAiQuota[] = snap.docs.map((d) => {
          const data = d.data();
          const customRaw = data.customLimit;
          const hasCustom =
            customRaw !== null &&
            customRaw !== undefined &&
            Number.isFinite(Number(customRaw));
          return {
            id: d.id,
            studentId: String(data.studentId ?? d.id),
            firebaseUid: typeof data.firebaseUid === 'string' ? data.firebaseUid : undefined,
            studentName: typeof data.studentName === 'string' ? data.studentName : undefined,
            dateKey: String(data.dateKey ?? ''),
            used: Math.max(0, Math.trunc(Number(data.used ?? 0) || 0)),
            customLimit: hasCustom ? clampDailyQuotaLimit(customRaw) : null,
            lastUsedAt: typeof data.lastUsedAt === 'string' && data.lastUsedAt.trim() ? data.lastUsedAt : undefined,
            updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
          };
        });
        setStudentAiQuotas(list);
      },
      (err) => {
        if (auth.currentUser && !auth.currentUser.isAnonymous) {
          handleFirestoreError(err, OperationType.LIST, 'ai_quotas');
        }
      }
    );

    const unsubJeuxSettings = onSnapshot(
      collection(db, 'primaire_jeux_settings'),
      (snap) => {
        if (snap.empty) return;
        const incoming: Partial<Record<string, Partial<PrimaireJeuSetting>>> = {};
        snap.docs.forEach((d) => {
          const data = d.data();
          incoming[d.id] = {
            id: d.id as GameSlug,
            locked: typeof data.locked === 'boolean' ? data.locked : undefined,
            xpThreshold:
              data.xpThreshold !== undefined ? Number(data.xpThreshold) : undefined,
            updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null,
            updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : null,
          };
        });
        const merged = mergeJeuxSettingsMap(incoming);
        setPrimaireJeuxSettings(merged);
        saveLocalJeuxSettings(merged);
      },
      () => {
        // Fallback silencieux sur localStorage tant que les règles Firestore ne sont pas encore déployées
      }
    );

    const handleStorageSync = (e: StorageEvent) => {
      if (e.key === JEUX_SETTINGS_LOCAL_KEY) {
        setPrimaireJeuxSettings(loadLocalJeuxSettings());
      }
    };
    window.addEventListener('storage', handleStorageSync);

    return () => {
      active = false;
      window.removeEventListener('storage', handleStorageSync);
      unsubSchools();
      unsubRequests();
      unsubStudents();
      unsubParents();
      unsubLessons();
      unsubExercises();
      unsubResults();
      unsubAteliers();
      unsubScratchExercises();
      unsubScratchProjects();
      unsubAiSettings();
      unsubAiQuotas();
      unsubJeuxSettings();
    };
  }, []);

  // --- SYNCHRONISATION AUTOMATIQUE POINTS & BADGES ÉLÈVES ---

  const syncStudentDocFromState = useCallback(
    async (
      studentId: string,
      override?: {
        results?: Result[];
        ateliers?: Atelier[];
        scratchProjects?: ScratchProject[];
        derniereActivite?: string;
      }
    ) => {
      const student = studentsRef.current.find((s) => s.id === studentId);
      if (!student) return;
      const nextResults = override?.results ?? resultsRef.current;
      const nextAteliers = override?.ateliers ?? ateliersRef.current;
      const nextScratch = override?.scratchProjects ?? scratchProjectsRef.current;
      const summary = computeStudentStatsAndBadges(
        student,
        nextResults,
        nextAteliers,
        nextScratch
      );
      const payload: Record<string, unknown> = {
        points: summary.totalPoints,
        badges: summary.unlockedBadgeIds,
        badgeDates: summary.badgeDates,
      };
      if (override?.derniereActivite) {
        payload.derniereActivite = override.derniereActivite;
      }
      const sig = JSON.stringify({
        p: summary.totalPoints,
        b: summary.unlockedBadgeIds,
      });
      syncedSignatureRef.current.set(student.id, sig);
      await updateDoc(doc(db, 'students', student.id), payload);
    },
    []
  );

  // Réconcilie les anciens profils désynchronisés dès qu'un Professeur authentifié charge les données
  useEffect(() => {
    if (
      !auth.currentUser ||
      auth.currentUser.isAnonymous ||
      !auth.currentUser.emailVerified ||
      !loadedFlags.students ||
      !loadedFlags.results ||
      !loadedFlags.ateliers ||
      !loadedFlags.scratchProjects
    ) {
      return;
    }

    for (const student of students) {
      const summary = computeStudentStatsAndBadges(
        student,
        results,
        ateliers,
        scratchProjects
      );
      const storedBadges = [...(student.badges ?? [])].sort().join(',');
      const realBadges = [...summary.unlockedBadgeIds].sort().join(',');
      const pointsMismatch =
        Math.abs((Number(student.points) || 0) - summary.totalPoints) > 0.05;
      const badgesMismatch = storedBadges !== realBadges;
      if (!pointsMismatch && !badgesMismatch) continue;

      const sig = JSON.stringify({
        p: summary.totalPoints,
        b: summary.unlockedBadgeIds,
      });
      if (syncedSignatureRef.current.get(student.id) === sig) continue;
      syncedSignatureRef.current.set(student.id, sig);

      updateDoc(doc(db, 'students', student.id), {
        points: summary.totalPoints,
        badges: summary.unlockedBadgeIds,
        badgeDates: summary.badgeDates,
      }).catch(() => {
        syncedSignatureRef.current.delete(student.id);
      });
    }
  }, [
    students,
    results,
    ateliers,
    scratchProjects,
    loadedFlags.students,
    loadedFlags.results,
    loadedFlags.ateliers,
    loadedFlags.scratchProjects,
  ]);

  // --- MUTATIONS ---

  const saveSchool = useCallback(
    async (nomEcole: string, codeEcole: string, existingId?: string) => {
      const id = existingId || 'ecole_principale';
      setMutationError(null);
      try {
        requireProfUserForWrite('enregistrement école');
        const payload: Record<string, unknown> = {
          nomEcole: clampString(nomEcole, 140),
          codeEcole: clampString(codeEcole, 40).toUpperCase(),
        };
        await setDoc(doc(db, 'schools', id), payload, { merge: true });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `schools/${id}`);
        setMutationError(formatFirestoreMutationError(error, 'enregistrement école'));
        throw error;
      }
    },
    []
  );

  const createStudentRequest = useCallback(
    async (
      payload: Omit<StudentRequest, 'id' | 'createdAt' | 'codeEleve'>
    ): Promise<{ requestId: string; alreadyPending: boolean }> => {
      setMutationError(null);
      try {
        const nomNormalise = normalizeRequestName(payload.nom);
        const prenomNormalise = normalizeRequestName(payload.prenom);
        const codeEcoleNormalise = normalizeSchoolCodeInput(payload.codeEcole);
        const cleanNomArabe = payload.nomArabe?.trim() || '';
        const cleanPrenomArabe = payload.prenomArabe?.trim() || '';

        const existingQuery = query(
          collection(db, 'requests'),
          where('nom', '==', nomNormalise),
          where('prenom', '==', prenomNormalise),
          where('classe', '==', payload.classe),
          where('statut', '==', 'en_attente'),
          limit(5)
        );

        let existingRequestId: string | null = null;
        try {
          const existingSnap = await getDocs(existingQuery);
          if (!existingSnap.empty) {
            existingRequestId = existingSnap.docs[0].id;
          }
        } catch {
          // Si les règles limitent la requête côté invité, on vérifie le cache temps réel ci-dessous
        }

        if (!existingRequestId) {
          const memoryMatch = findMatchingPendingRequest(requestsRef.current, {
            nom: nomNormalise,
            prenom: prenomNormalise,
            classe: payload.classe,
          });
          if (memoryMatch) {
            existingRequestId = memoryMatch.id;
          }
        }

        if (existingRequestId) {
          return { requestId: existingRequestId, alreadyPending: true };
        }

        const autoCode = generateStudentCode(prenomNormalise.toUpperCase(), payload.classe);
        const ref = await addDoc(collection(db, 'requests'), {
          ...payload,
          nom: nomNormalise,
          prenom: prenomNormalise,
          nomArabe: cleanNomArabe,
          prenomArabe: cleanPrenomArabe,
          codeEcole: codeEcoleNormalise,
          codeEleve: autoCode,
          statut: 'en_attente',
          dateDemande: serverTimestamp(),
          createdAt: new Date().toISOString(),
        });
        return { requestId: ref.id, alreadyPending: false };
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'requests');
        setMutationError(formatFirestoreMutationError(error, "envoi de demande d'inscription"));
        throw error;
      }
    },
    []
  );

  const acceptStudentRequest = useCallback(
    async (
      request: StudentRequest,
      existingCodes: string[] = [],
      duplicateIds: string[] = []
    ) => {
      setMutationError(null);
      try {
        requireProfUserForWrite('validation élève');
        const cleanNom = request.nom.trim().toUpperCase();
        const cleanPrenom = request.prenom.trim().toUpperCase();
        const codeEleve =
          request.codeEleve?.trim().toUpperCase() ||
          generateStudentCode(cleanPrenom, request.classe, existingCodes);
        // On réutilise l'ID de la demande comme studentId pour la bascule instantanée côté élève
        await setDoc(doc(db, 'students', request.id), {
          nom: cleanNom,
          prenom: cleanPrenom,
          nomArabe: request.nomArabe?.trim() || '',
          prenomArabe: request.prenomArabe?.trim() || '',
          classe: request.classe,
          groupe: request.groupe,
          codeEcole: request.codeEcole,
          codeEleve,
          points: 0,
          badges: [],
          avatar: request.avatar,
          derniereActivite: new Date().toISOString(),
        });
        const idsToDelete = Array.from(new Set([request.id, ...duplicateIds])).filter(Boolean);
        await Promise.allSettled(idsToDelete.map((id) => deleteDoc(doc(db, 'requests', id))));
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `students/${request.id}`);
        setMutationError(formatFirestoreMutationError(error, 'validation élève'));
        throw error;
      }
    },
    []
  );

  const ensureStudentCode = useCallback(
    async (student: Student, existingCodes: string[] = []): Promise<string> => {
      if (student.codeEleve && student.codeEleve.trim()) {
        return student.codeEleve.trim().toUpperCase();
      }
      requireProfUserForWrite('génération code élève');
      const nextCode = generateStudentCode(student.prenom, student.classe, existingCodes);
      try {
        await updateDoc(doc(db, 'students', student.id), {
          codeEleve: nextCode,
        });
        return nextCode;
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `students/${student.id}`);
        throw error;
      }
    },
    []
  );

  const regenerateStudentCode = useCallback(
    async (student: Student, existingCodes: string[] = []): Promise<string> => {
      const taken = [...existingCodes, student.codeEleve ?? ''].filter(Boolean);
      const nextCode = generateStudentCode(student.prenom, student.classe, taken);
      setMutationError(null);
      try {
        requireProfUserForWrite('régénération code élève');
        await updateDoc(doc(db, 'students', student.id), {
          codeEleve: nextCode,
        });
        if (student.parentId) {
          await updateDoc(doc(db, 'parents', student.parentId), {
            codeEleve: nextCode,
          }).catch(() => {});
        }
        return nextCode;
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `students/${student.id}`);
        setMutationError(formatFirestoreMutationError(error, 'régénération code élève'));
        throw error;
      }
    },
    []
  );

  const linkParentToStudent = useCallback(
    async (params: {
      parentNom: string;
      codeEcole: string;
      student: Student;
    }): Promise<string> => {
      const cleanNom = params.parentNom.trim();
      const cleanSchool = params.codeEcole.trim().toUpperCase();
      const cleanCodeEleve = (params.student.codeEleve ?? '').trim().toUpperCase();
      setMutationError(null);
      try {
        const parentRef = await addDoc(collection(db, 'parents'), {
          nom: cleanNom,
          codeEcole: cleanSchool,
          eleveId: params.student.id,
          codeEleve: cleanCodeEleve,
          createdAt: new Date().toISOString(),
        });
        await updateDoc(doc(db, 'students', params.student.id), {
          parentId: parentRef.id,
          parentNom: cleanNom,
        });
        return parentRef.id;
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'parents');
        setMutationError(formatFirestoreMutationError(error, 'liaison compte parent'));
        throw error;
      }
    },
    []
  );

  const refuseStudentRequest = useCallback(
    async (requestId: string, duplicateIds: string[] = []) => {
      setMutationError(null);
      try {
        requireProfUserForWrite('refus demande élève');
        const idsToDelete = Array.from(new Set([requestId, ...duplicateIds])).filter(Boolean);
        await Promise.all(idsToDelete.map((id) => deleteDoc(doc(db, 'requests', id))));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `requests/${requestId}`);
        setMutationError(formatFirestoreMutationError(error, 'refus demande élève'));
        throw error;
      }
    },
    []
  );

  const deleteStudent = useCallback(async (studentId: string) => {
    setMutationError(null);
    try {
      requireProfUserForWrite('suppression élève');
      await deleteDoc(doc(db, 'students', studentId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `students/${studentId}`);
      setMutationError(formatFirestoreMutationError(error, 'suppression élève'));
      throw error;
    }
  }, []);

  const createLesson = useCallback(
    async (
      titre: string,
      classe: NiveauClasse,
      groupe: TargetGroupe,
      codeEcole: string
    ): Promise<string> => {
      setMutationError(null);
      try {
        requireProfUserForWrite('création leçon');
        const ref = await addDoc(collection(db, 'lessons'), {
          codeEcole: codeEcole.trim().toUpperCase(),
          classe,
          niveau: classe,
          groupe: normalizeTargetGroup(groupe),
          titre: titre.trim(),
          contenu: '',
          resume: '',
          resumeBrouillon: '',
          resumePDF_URL: '',
          resumeFileName: '',
          resumeFileType: '',
          recherche_URL: '',
          masquee: false,
          statut: 'brouillon',
          createdAt: new Date().toISOString(),
        });
        return ref.id;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'lessons');
        setMutationError(formatFirestoreMutationError(error, 'création leçon'));
        throw error;
      }
    },
    []
  );

  const updateLesson = useCallback(async (lessonId: string, patch: Partial<Lesson>) => {
    setMutationError(null);
    try {
      requireProfUserForWrite('mise à jour leçon');
      const cleanPatch: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(patch)) {
        if (v !== undefined && k !== 'id') {
          cleanPatch[k] = v;
        }
      }
      if (patch.classe && !patch.niveau) cleanPatch.niveau = patch.classe;
      if (patch.niveau && !patch.classe) cleanPatch.classe = patch.niveau;
      if (patch.resume !== undefined && patch.contenu === undefined) {
        cleanPatch.contenu = patch.resume;
      }
      if (patch.contenu !== undefined && patch.resume === undefined) {
        cleanPatch.resume = patch.contenu;
      }
      if (patch.groupe) {
        cleanPatch.groupe = normalizeTargetGroup(patch.groupe);
      }
      await updateDoc(doc(db, 'lessons', lessonId), cleanPatch);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `lessons/${lessonId}`);
      setMutationError(formatFirestoreMutationError(error, 'mise à jour leçon'));
      throw error;
    }
  }, []);

  const deleteLesson = useCallback(async (lessonId: string) => {
    setMutationError(null);
    try {
      requireProfUserForWrite('suppression leçon');
      await deleteDoc(doc(db, 'lessons', lessonId));
      await Promise.allSettled([
        deleteDoc(doc(db, 'exercises', `${lessonId}_exercice`)),
        deleteDoc(doc(db, 'exercises', `${lessonId}_evaluation`)),
      ]);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `lessons/${lessonId}`);
      setMutationError(formatFirestoreMutationError(error, 'suppression leçon'));
      throw error;
    }
  }, []);

  const saveExerciseDoc = useCallback(
    async (
      lessonId: string,
      type: 'exercice' | 'evaluation',
      questions: ExerciseQuestion[],
      statut: PublicationStatut,
      meta: {
        codeEcole: string;
        classe: NiveauClasse;
        groupe: TargetGroupe;
        titre: string;
        contenu?: string;
        fichier_URL?: string;
        fichier_nom?: string;
        fichier_type?: 'pdf' | 'image' | 'url' | '';
      }
    ) => {
      const docId = `${lessonId}_${type}`;
      setMutationError(null);
      try {
        requireProfUserForWrite(`enregistrement ${type}`);
        await setDoc(doc(db, 'exercises', docId), {
          lessonId,
          codeEcole: meta.codeEcole.trim().toUpperCase(),
          classe: meta.classe,
          groupe: normalizeTargetGroup(meta.groupe),
          titre: meta.titre.trim(),
          contenu:
            meta.contenu ??
            (questions.length > 0
              ? questions.map((q, idx) => `${idx + 1}. ${q.question}`).join('\n')
              : meta.fichier_nom || ''),
          type,
          questions,
          fichier_URL: meta.fichier_URL ?? '',
          fichier_nom: meta.fichier_nom ?? '',
          fichier_type: meta.fichier_type ?? '',
          statut,
          totalSur20: 20,
          updatedAt: new Date().toISOString(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `exercises/${docId}`);
        setMutationError(formatFirestoreMutationError(error, `enregistrement ${type}`));
        throw error;
      }
    },
    []
  );

  const deleteExerciseDoc = useCallback(
    async (lessonId: string, type: 'exercice' | 'evaluation') => {
      const docId = `${lessonId}_${type}`;
      setMutationError(null);
      try {
        requireProfUserForWrite(`suppression ${type}`);
        await deleteDoc(doc(db, 'exercises', docId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `exercises/${docId}`);
        setMutationError(formatFirestoreMutationError(error, `suppression ${type}`));
        throw error;
      }
    },
    []
  );

  const recordQuizResult = useCallback(
    async (params: {
      student: Student;
      lessonId: string;
      type: 'exercice' | 'evaluation';
      scoreSur20: number;
      earnedXp: number;
      unlockedBadgeIds: string[];
      medalLabel?: string;
      answers?: Record<string, string>;
    }) => {
      const now = new Date().toISOString();
      const safeScore = Math.max(0, Math.min(20, Math.round(params.scoreSur20 * 10) / 10));
      setMutationError(null);
      try {
        const docRef = await addDoc(collection(db, 'results'), {
          studentId: params.student.id,
          lessonId: params.lessonId,
          codeEcole: params.student.codeEcole ?? '',
          classe: params.student.classe,
          groupe: params.student.groupe,
          type: params.type,
          score: safeScore,
          date: now,
          badgeGagne: params.medalLabel ?? '',
          answers: params.answers ?? {},
        });

        const nextResults: Result[] = [
          {
            id: docRef.id,
            studentId: params.student.id,
            lessonId: params.lessonId,
            codeEcole: params.student.codeEcole ?? '',
            classe: params.student.classe,
            groupe: params.student.groupe,
            type: params.type,
            score: safeScore,
            date: now,
            badgeGagne: params.medalLabel ?? '',
            answers: params.answers ?? {},
          },
          ...resultsRef.current,
        ];
        await syncStudentDocFromState(params.student.id, {
          results: nextResults,
          derniereActivite: now,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'results');
        setMutationError(formatFirestoreMutationError(error, 'enregistrement résultat'));
        throw error;
      }
    },
    [syncStudentDocFromState]
  );

  const addManualResult = useCallback(
    async (params: {
      student: Student;
      lessonId?: string;
      titre: string;
      type: 'exercice' | 'evaluation';
      score: number;
    }) => {
      const now = new Date().toISOString();
      const safeScore = Math.max(0, Math.min(20, Math.round((Number(params.score) || 0) * 10) / 10));
      const cleanTitle = params.titre.trim() || 'Activité ROBOTIX';
      setMutationError(null);
      try {
        requireProfUserForWrite('ajout note');
        const docRef = await addDoc(collection(db, 'results'), {
          studentId: params.student.id,
          lessonId: params.lessonId ?? '',
          titre: cleanTitle,
          codeEcole: params.student.codeEcole ?? '',
          classe: params.student.classe,
          groupe: params.student.groupe,
          type: params.type,
          score: safeScore,
          date: now,
        });

        const nextResults: Result[] = [
          {
            id: docRef.id,
            studentId: params.student.id,
            lessonId: params.lessonId ?? '',
            titre: cleanTitle,
            codeEcole: params.student.codeEcole ?? '',
            classe: params.student.classe,
            groupe: params.student.groupe,
            type: params.type,
            score: safeScore,
            date: now,
          },
          ...resultsRef.current,
        ];
        await syncStudentDocFromState(params.student.id, {
          results: nextResults,
          derniereActivite: now,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'results');
        setMutationError(formatFirestoreMutationError(error, 'ajout note'));
        throw error;
      }
    },
    [syncStudentDocFromState]
  );

  const updateResultScore = useCallback(
    async (params: {
      resultId: string;
      score: number;
      titre?: string;
      type?: 'exercice' | 'evaluation';
    }) => {
      const safeScore = Math.max(0, Math.min(20, Math.round((Number(params.score) || 0) * 10) / 10));
      const target = resultsRef.current.find((r) => r.id === params.resultId);
      setMutationError(null);
      try {
        requireProfUserForWrite('modification note');
        const patch: Record<string, unknown> = { score: safeScore };
        if (params.titre !== undefined) {
          patch.titre = params.titre.trim();
        }
        if (params.type !== undefined) {
          patch.type = params.type;
        }
        await updateDoc(doc(db, 'results', params.resultId), patch);
        if (target?.studentId) {
          const nextResults = resultsRef.current.map((r) =>
            r.id === params.resultId
              ? {
                  ...r,
                  score: safeScore,
                  titre: params.titre !== undefined ? params.titre.trim() : r.titre,
                  type: params.type ?? r.type,
                }
              : r
          );
          await syncStudentDocFromState(target.studentId, { results: nextResults });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `results/${params.resultId}`);
        setMutationError(formatFirestoreMutationError(error, 'modification note'));
        throw error;
      }
    },
    [syncStudentDocFromState]
  );

  const deleteResult = useCallback(
    async (resultId: string) => {
      const target = resultsRef.current.find((r) => r.id === resultId);
      setMutationError(null);
      try {
        requireProfUserForWrite('suppression résultat');
        await deleteDoc(doc(db, 'results', resultId));
        if (target?.studentId) {
          const nextResults = resultsRef.current.filter((r) => r.id !== resultId);
          await syncStudentDocFromState(target.studentId, { results: nextResults });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `results/${resultId}`);
        setMutationError(formatFirestoreMutationError(error, 'suppression résultat'));
        throw error;
      }
    },
    [syncStudentDocFromState]
  );

  const createAtelier = useCallback(
    async (payload: {
      photo_URL: string;
      fichier_URL?: string;
      fichier_nom?: string;
      fichier_taille_ko?: number;
      titre: string;
      description: string;
      student: Student;
    }) => {
      setMutationError(null);
      try {
        const safePhoto = sanitizeSafeUrl(payload.photo_URL, {
          allowSafeDataUrl: true,
          allowRelativePath: false,
        });
        const safeFile = sanitizeSafeUrl(payload.fichier_URL ?? '', {
          allowSafeDataUrl: true,
          allowBinaryDownloadDataUrl: true,
          allowRelativePath: false,
        });
        await addDoc(collection(db, 'ateliers'), {
          photo_URL: safePhoto,
          fichier_URL: safeFile,
          fichier_nom: clampString(payload.fichier_nom ?? '', 180),
          fichier_taille_ko: payload.fichier_taille_ko ?? 0,
          titre: clampString(payload.titre, 140),
          description: clampString(payload.description, 2000),
          nom: clampString(payload.student.nom, 80),
          prenom: clampString(payload.student.prenom, 80),
          classe: payload.student.classe,
          groupe: payload.student.groupe,
          studentId: payload.student.id,
          statut: 'en_attente',
          likes: 0,
          likedBy: [],
          projetSemaine: false,
          createdAt: new Date().toISOString(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'ateliers');
        setMutationError(formatFirestoreMutationError(error, 'envoi atelier'));
        throw error;
      }
    },
    []
  );

  const publishAtelier = useCallback(
    async (atelier: Atelier, _studentList: Student[]) => {
      setMutationError(null);
      try {
        requireProfUserForWrite('publication atelier');
        await updateDoc(doc(db, 'ateliers', atelier.id), { statut: 'publie' });
        const nextAteliers = ateliersRef.current.map((a) =>
          a.id === atelier.id ? { ...a, statut: 'publie' as const } : a
        );
        await syncStudentDocFromState(atelier.studentId, {
          ateliers: nextAteliers,
          derniereActivite: new Date().toISOString(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `ateliers/${atelier.id}`);
        setMutationError(formatFirestoreMutationError(error, 'publication atelier'));
        throw error;
      }
    },
    [syncStudentDocFromState]
  );

  const deleteAtelier = useCallback(
    async (atelierId: string) => {
      const target = ateliersRef.current.find((a) => a.id === atelierId);
      setMutationError(null);
      try {
        requireProfUserForWrite('suppression atelier');
        await deleteDoc(doc(db, 'ateliers', atelierId));
        if (target?.studentId) {
          const nextAteliers = ateliersRef.current.filter((a) => a.id !== atelierId);
          await syncStudentDocFromState(target.studentId, { ateliers: nextAteliers });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `ateliers/${atelierId}`);
        setMutationError(formatFirestoreMutationError(error, 'suppression atelier'));
        throw error;
      }
    },
    [syncStudentDocFromState]
  );

  const toggleAtelierLike = useCallback(async (atelier: Atelier, actorId: string) => {
    setMutationError(null);
    try {
      const currentLikedBy = Array.isArray(atelier.likedBy) ? atelier.likedBy : [];
      const alreadyLiked = currentLikedBy.includes(actorId);
      const nextLikedBy = alreadyLiked
        ? currentLikedBy.filter((id) => id !== actorId)
        : [...currentLikedBy, actorId];
      const nextLikes = Math.max(0, alreadyLiked ? atelier.likes - 1 : atelier.likes + 1);
      await updateDoc(doc(db, 'ateliers', atelier.id), {
        likes: nextLikes,
        likedBy: nextLikedBy,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `ateliers/${atelier.id}`);
      setMutationError(formatFirestoreMutationError(error, 'mention J’aime atelier'));
      throw error;
    }
  }, []);

  const toggleProjetSemaine = useCallback(
    async (atelier: Atelier, _studentList: Student[]) => {
      setMutationError(null);
      try {
        requireProfUserForWrite('projet de la semaine');
        const nextValue = !atelier.projetSemaine;
        await updateDoc(doc(db, 'ateliers', atelier.id), {
          projetSemaine: nextValue,
        });
        const nextAteliers = ateliersRef.current.map((a) =>
          a.id === atelier.id ? { ...a, projetSemaine: nextValue } : a
        );
        await syncStudentDocFromState(atelier.studentId, {
          ateliers: nextAteliers,
          derniereActivite: nextValue ? new Date().toISOString() : undefined,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `ateliers/${atelier.id}`);
        setMutationError(formatFirestoreMutationError(error, 'projet de la semaine'));
        throw error;
      }
    },
    [syncStudentDocFromState]
  );

  const createScratchExercise = useCallback(
    async (payload: {
      titre: string;
      consigne: string;
      classe: NiveauClasse;
      groupe: TargetGroupe;
      codeEcole: string;
      lienExempleScratch: string;
      niveau: ScratchDifficulty;
      nomProf?: string;
    }) => {
      setMutationError(null);
      try {
        requireProfUserForWrite('création exercice Scratch');
        await addDoc(collection(db, 'exercices_scratch'), {
          titre: payload.titre.trim(),
          consigne: payload.consigne.trim(),
          classe: payload.classe,
          groupe: normalizeTargetGroup(payload.groupe),
          codeEcole: payload.codeEcole.trim().toUpperCase(),
          lienExempleScratch: '',
          niveau: payload.niveau,
          nomProf: payload.nomProf?.trim() || 'Prof. Mahfoud',
          createdAt: new Date().toISOString(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'exercices_scratch');
        setMutationError(formatFirestoreMutationError(error, 'création exercice Scratch'));
        throw error;
      }
    },
    []
  );

  const deleteScratchExercise = useCallback(async (exerciseId: string) => {
    setMutationError(null);
    try {
      requireProfUserForWrite('suppression exercice Scratch');
      await deleteDoc(doc(db, 'exercices_scratch', exerciseId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `exercices_scratch/${exerciseId}`);
      setMutationError(formatFirestoreMutationError(error, 'suppression exercice Scratch'));
      throw error;
    }
  }, []);

  const saveScratchProject = useCallback(
    async (payload: {
      student: Student;
      codeEcole: string;
      titre: string;
      fichier_nom: string;
      fichier_data: string;
      fichier_taille_ko: number;
      exerciceId?: string;
    }) => {
      setMutationError(null);
      try {
        await addDoc(collection(db, 'projets_scratch'), {
          eleveId: payload.student.id,
          elevePrenom: clampString(payload.student.prenom, 80),
          eleveNom: clampString(payload.student.nom, 80),
          classe: payload.student.classe,
          groupe: payload.student.groupe,
          codeEcole: clampString(payload.student.codeEcole || payload.codeEcole || '', 40).toUpperCase(),
          titre: clampString(payload.titre, 180),
          fichier_nom: clampString(payload.fichier_nom, 180),
          fichier_data: sanitizeSafeUrl(payload.fichier_data, {
            allowBinaryDownloadDataUrl: true,
            allowSafeDataUrl: true,
            allowRelativePath: false,
          }),
          fichier_taille_ko: payload.fichier_taille_ko,
          dateCreation: new Date().toISOString(),
          exerciceId: clampString(payload.exerciceId ?? '', 128),
          note: '',
          statutEvaluation: '',
          commentaireProf: '',
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'projets_scratch');
        setMutationError(formatFirestoreMutationError(error, 'envoi fichier .sb3'));
        throw error;
      }
    },
    []
  );

  const reviewScratchProject = useCallback(
    async (
      projectId: string,
      review: {
        note: string;
        statutEvaluation: ScratchFeedbackStatus;
        commentaireProf: string;
      }
    ) => {
      const target = scratchProjectsRef.current.find((p) => p.id === projectId);
      setMutationError(null);
      try {
        requireProfUserForWrite('correction projet Scratch');
        await updateDoc(doc(db, 'projets_scratch', projectId), {
          note: review.note.trim(),
          statutEvaluation: review.statutEvaluation,
          commentaireProf: review.commentaireProf.trim(),
        });
        if (target?.eleveId) {
          const nextScratch = scratchProjectsRef.current.map((p) =>
            p.id === projectId
              ? {
                  ...p,
                  note: review.note.trim(),
                  statutEvaluation: review.statutEvaluation,
                  commentaireProf: review.commentaireProf.trim(),
                }
              : p
          );
          await syncStudentDocFromState(target.eleveId, {
            scratchProjects: nextScratch,
            derniereActivite:
              review.statutEvaluation === 'bravo' ? new Date().toISOString() : undefined,
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `projets_scratch/${projectId}`);
        setMutationError(formatFirestoreMutationError(error, 'correction projet Scratch'));
        throw error;
      }
    },
    [syncStudentDocFromState]
  );

  const deleteScratchProject = useCallback(
    async (projectId: string) => {
      const target = scratchProjectsRef.current.find((p) => p.id === projectId);
      setMutationError(null);
      try {
        requireProfUserForWrite('suppression projet Scratch');
        await deleteDoc(doc(db, 'projets_scratch', projectId));
        if (target?.eleveId) {
          const nextScratch = scratchProjectsRef.current.filter((p) => p.id !== projectId);
          await syncStudentDocFromState(target.eleveId, { scratchProjects: nextScratch });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `projets_scratch/${projectId}`);
        setMutationError(formatFirestoreMutationError(error, 'suppression projet Scratch'));
        throw error;
      }
    },
    [syncStudentDocFromState]
  );

  const saveGlobalAiDailyLimit = useCallback(async (newLimit: number) => {
    setMutationError(null);
    try {
      const prof = requireProfUserForWrite('modification du quota journalier IA');
      const roleCheck = await verifyAuthorizedProfUser(auth.currentUser);
      if (!roleCheck.authorized || roleCheck.role !== 'admin') {
        throw new Error("Seul l'Administrateur peut modifier le quota journalier de l'Assistant IA.");
      }
      const clamped = clampDailyQuotaLimit(newLimit, DEFAULT_DAILY_AI_QUOTA);
      await setDoc(
        doc(db, 'ai_settings', 'assistant_quota'),
        {
          defaultDailyLimit: clamped,
          updatedAt: new Date().toISOString(),
          updatedBy: prof.email,
        },
        { merge: true }
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'ai_settings/assistant_quota');
      setMutationError(formatFirestoreMutationError(error, 'modification du quota journalier IA'));
      throw error;
    }
  }, []);

  const saveStudentAiCustomLimit = useCallback(
    async (studentId: string, customLimit: number | null) => {
      setMutationError(null);
      try {
        requireProfUserForWrite('modification du quota IA élève');
        const roleCheck = await verifyAuthorizedProfUser(auth.currentUser);
        if (!roleCheck.authorized || roleCheck.role !== 'admin') {
          throw new Error("Seul l'Administrateur peut modifier le quota individuel d'un élève.");
        }
        const student = studentsRef.current.find((s) => s.id === studentId);
        const nowIso = new Date().toISOString();
        const todayKey = getCasablancaDateKey();
        const payload: Record<string, unknown> = {
          studentId,
          studentName: student ? `${student.prenom} ${student.nom}`.trim() : studentId,
          customLimit:
            customLimit === null ? null : clampDailyQuotaLimit(customLimit, DEFAULT_DAILY_AI_QUOTA),
          updatedAt: nowIso,
        };
        const existingQuota = studentAiQuotas.find((q) => q.studentId === studentId || q.id === studentId);
        if (!existingQuota) {
          payload.dateKey = todayKey;
          payload.used = 0;
        }
        await setDoc(doc(db, 'ai_quotas', studentId), payload, { merge: true });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `ai_quotas/${studentId}`);
        setMutationError(formatFirestoreMutationError(error, 'modification du quota IA élève'));
        throw error;
      }
    },
    [studentAiQuotas]
  );

  const recordStudentAiUsage = useCallback(
    async (student: Student, used: number, nowIso: string = new Date().toISOString()) => {
      if (!student?.id) return;
      try {
        const todayKey = getCasablancaDateKey(new Date(nowIso));
        const cleanUsed = Math.max(0, Math.trunc(Number(used) || 0));
        await setDoc(
          doc(db, 'ai_quotas', student.id),
          {
            studentId: student.id,
            studentName: `${student.prenom} ${student.nom}`.trim() || student.id,
            dateKey: todayKey,
            used: cleanUsed,
            lastUsedAt: nowIso,
            updatedAt: nowIso,
          },
          { merge: true }
        );
      } catch {
        // Fallback silencieux : le quota localStorage reste actif sans bloquer l'élève
      }
    },
    []
  );

  const savePrimaireJeuSetting = useCallback(
    async (
      gameId: GameSlug,
      patch: Partial<Pick<PrimaireJeuSetting, 'locked' | 'xpThreshold'>>
    ) => {
      const nowIso = new Date().toISOString();
      const updatedBy = auth.currentUser?.email ?? 'prof';
      let nextItem: PrimaireJeuSetting | null = null;
      setPrimaireJeuxSettings((prev) => {
        const current = prev[gameId] ?? normalizeJeuSetting(gameId, null);
        nextItem = {
          id: gameId,
          locked: typeof patch.locked === 'boolean' ? patch.locked : current.locked,
          xpThreshold:
            patch.xpThreshold !== undefined
              ? clampXpThreshold(patch.xpThreshold)
              : current.xpThreshold,
          updatedAt: nowIso,
          updatedBy,
        };
        const nextMap = { ...prev, [gameId]: nextItem };
        saveLocalJeuxSettings(nextMap);
        return nextMap;
      });
      if (!nextItem) return;
      try {
        await setDoc(doc(db, 'primaire_jeux_settings', gameId), nextItem, { merge: true });
      } catch {
        // La sauvegarde locale reste active si Firestore n'a pas encore les nouvelles règles déployées
      }
    },
    []
  );

  const bulkUpdatePrimaireJeuxSettings = useCallback(async (locked: boolean) => {
    const nowIso = new Date().toISOString();
    const updatedBy = auth.currentUser?.email ?? 'prof';
    let nextMapSnapshot: Record<GameSlug, PrimaireJeuSetting> | null = null;
    setPrimaireJeuxSettings((prev) => {
      const next = { ...prev };
      for (const slug of GAME_SLUGS) {
        const cur = next[slug] ?? normalizeJeuSetting(slug, null);
        next[slug] = {
          ...cur,
          locked,
          updatedAt: nowIso,
          updatedBy,
        };
      }
      saveLocalJeuxSettings(next);
      nextMapSnapshot = next;
      return next;
    });
    if (!nextMapSnapshot) return;
    await Promise.allSettled(
      GAME_SLUGS.map((slug) =>
        setDoc(doc(db, 'primaire_jeux_settings', slug), nextMapSnapshot![slug], {
          merge: true,
        })
      )
    );
  }, []);

  const loading = !(loadedFlags.schools && loadedFlags.students && loadedFlags.requests);

  return {
    schools,
    requests,
    students,
    parents,
    lessons,
    exercises,
    results,
    ateliers,
    scratchExercises,
    scratchProjects,
    aiQuotaConfig,
    studentAiQuotas,
    primaireJeuxSettings,
    loading,
    firestoreWarning,
    mutationError,
    clearMutationError,
    saveSchool,
    createStudentRequest,
    acceptStudentRequest,
    ensureStudentCode,
    regenerateStudentCode,
    linkParentToStudent,
    refuseStudentRequest,
    deleteStudent,
    createLesson,
    updateLesson,
    deleteLesson,
    saveExerciseDoc,
    deleteExerciseDoc,
    recordQuizResult,
    addManualResult,
    updateResultScore,
    deleteResult,
    createAtelier,
    publishAtelier,
    deleteAtelier,
    toggleAtelierLike,
    toggleProjetSemaine,
    createScratchExercise,
    deleteScratchExercise,
    saveScratchProject,
    reviewScratchProject,
    deleteScratchProject,
    saveGlobalAiDailyLimit,
    saveStudentAiCustomLimit,
    recordStudentAiUsage,
    savePrimaireJeuSetting,
    bulkUpdatePrimaireJeuxSettings,
  };
}
