import { useEffect, useState, useCallback, useRef } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  type QueryDocumentSnapshot,
  type DocumentData,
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
import { clampString, isPinnedBootstrapAdmin, sanitizeSafeUrl } from '../utils/security';
import {
  MAX_BACKUP_PAYLOAD_BYTES,
  buildBackupDocumentPayload,
  buildBackupRestoreLogMessage,
  formatDailyBackupDocId,
  formatManualBackupDocId,
  normalizeSafeXp,
  type BackupCsvRow,
  type BackupDocument,
  type BackupStudentSnapshot,
  type XpLogEntry,
} from '../utils/backupLogic';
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

export const STUDENTS_PAGE_SIZE = 20;
const LEADERBOARD_STUDENTS_LIMIT = 300;
const LEADERBOARD_RESULTS_LIMIT = 500;

export interface UseRobotixDataOptions {
  /** ID de l'élève connecté : seul document autorisé à garder 1 onSnapshot actif. */
  activeStudentId?: string | null;
  /** Vrai lorsque le professeur / admin est authentifié. */
  isProfAuthenticated?: boolean;
  /** ID d'un parent connecté (déclenche une lecture unique des données élève liées). */
  activeParentId?: string | null;
  /** Vrai lorsque la page de classement public (/concours) est ouverte. */
  includeLeaderboard?: boolean;
}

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

function mapSchoolDoc(id: string, data: DocumentData): School {
  return {
    id,
    nomEcole: String(data.nomEcole ?? ''),
    codeEcole: String(data.codeEcole ?? ''),
  };
}

function mapRequestDoc(id: string, data: DocumentData): StudentRequest {
  return {
    id,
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
      data.statut === 'accepte' || data.statut === 'refuse' ? data.statut : 'en_attente',
    dateDemande: data.dateDemande,
    createdAt: String(data.createdAt ?? new Date().toISOString()),
  };
}

function mapStudentDoc(id: string, data: DocumentData): Student {
  return {
    id,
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
      typeof data.parentId === 'string' && data.parentId.trim() ? data.parentId.trim() : undefined,
    parentNom:
      typeof data.parentNom === 'string' && data.parentNom.trim() ? data.parentNom.trim() : undefined,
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
    username:
      typeof data.username === 'string' && data.username.trim() ? data.username.trim() : undefined,
    createdAt:
      typeof data.createdAt === 'string' && data.createdAt.trim()
        ? data.createdAt.trim()
        : undefined,
  };
}

function mapParentDoc(id: string, data: DocumentData): ParentAccount {
  return {
    id,
    nom: String(data.nom ?? ''),
    codeEcole: String(data.codeEcole ?? ''),
    eleveId: String(data.eleveId ?? ''),
    codeEleve: String(data.codeEleve ?? ''),
    createdAt: String(data.createdAt ?? ''),
  };
}

function mapLessonDoc(id: string, data: DocumentData): Lesson {
  const classe = ((data.classe ?? data.niveau) as NiveauClasse) ?? 'CP';
  const resumeText = String(data.resume ?? data.contenu ?? '');
  return {
    id,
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
}

function mapExerciseDoc(id: string, data: DocumentData): Exercise {
  return {
    id,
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
}

function mapResultDoc(id: string, data: DocumentData): Result {
  return {
    id,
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
}

function mapAtelierDoc(id: string, data: DocumentData): Atelier {
  return {
    id,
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
}

function mapScratchExerciseDoc(id: string, data: DocumentData): ScratchExercise {
  const rawNiveau = String(data.niveau ?? 'Facile');
  const niveau: ScratchDifficulty =
    rawNiveau === 'Moyen' || rawNiveau === 'Difficile' ? rawNiveau : 'Facile';
  return {
    id,
    titre: String(data.titre ?? ''),
    consigne: String(data.consigne ?? ''),
    classe: (data.classe as NiveauClasse) ?? 'CP',
    groupe: normalizeTargetGroup(typeof data.groupe === 'string' ? data.groupe : 'Tous'),
    codeEcole: String(data.codeEcole ?? ''),
    lienExempleScratch: String(data.lienExempleScratch ?? ''),
    niveau,
    nomProf:
      typeof data.nomProf === 'string' && data.nomProf.trim() ? data.nomProf.trim() : undefined,
    createdAt: String(data.createdAt ?? ''),
  };
}

function mapScratchProjectDoc(id: string, data: DocumentData): ScratchProject {
  const rawStatut = String(data.statutEvaluation ?? '');
  const statutEvaluation: ScratchFeedbackStatus =
    rawStatut === 'bravo' || rawStatut === 'a_refaire' ? rawStatut : '';
  return {
    id,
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
}

function mapAiQuotaDoc(id: string, data: DocumentData): StudentAiQuota {
  const customRaw = data.customLimit;
  const hasCustom =
    customRaw !== null && customRaw !== undefined && Number.isFinite(Number(customRaw));
  return {
    id,
    studentId: String(data.studentId ?? id),
    firebaseUid: typeof data.firebaseUid === 'string' ? data.firebaseUid : undefined,
    studentName: typeof data.studentName === 'string' ? data.studentName : undefined,
    dateKey: String(data.dateKey ?? ''),
    used: Math.max(0, Math.trunc(Number(data.used ?? 0) || 0)),
    customLimit: hasCustom ? clampDailyQuotaLimit(customRaw) : null,
    lastUsedAt:
      typeof data.lastUsedAt === 'string' && data.lastUsedAt.trim()
        ? data.lastUsedAt
        : undefined,
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
  };
}

function sortStudentsDesc(list: Student[]): Student[] {
  return [...list].sort((a, b) => b.points - a.points);
}

function sortAteliers(list: Atelier[]): Atelier[] {
  return [...list].sort((a, b) => {
    if (a.projetSemaine !== b.projetSemaine) return a.projetSemaine ? -1 : 1;
    return (b.createdAt ?? '').localeCompare(a.createdAt ?? '');
  });
}

function mergeStudentIntoList(list: Student[], next: Student): Student[] {
  const exists = list.some((s) => s.id === next.id);
  const updated = exists ? list.map((s) => (s.id === next.id ? next : s)) : [...list, next];
  return sortStudentsDesc(updated);
}

export function useRobotixData(options: UseRobotixDataOptions = {}) {
  const activeStudentId = options.activeStudentId ?? null;
  const isProfAuthenticated = Boolean(options.isProfAuthenticated);
  const activeParentId = options.activeParentId ?? null;
  const includeLeaderboard = Boolean(options.includeLeaderboard);

  const loadScope: 'public' | 'student' | 'parent' | 'prof' = isProfAuthenticated
    ? 'prof'
    : activeStudentId
      ? 'student'
      : activeParentId
        ? 'parent'
        : 'public';

  const [schools, setSchools] = useState<School[]>([]);
  const [requests, setRequests] = useState<StudentRequest[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [activeStudentProfile, setActiveStudentProfile] = useState<Student | null>(null);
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
  const [hasMoreStudents, setHasMoreStudents] = useState(false);
  const [loadingMoreStudents, setLoadingMoreStudents] = useState(false);
  const [totalStudentsCount, setTotalStudentsCount] = useState<number | null>(null);
  const [leaderboardStudents, setLeaderboardStudents] = useState<Student[]>([]);
  const [leaderboardResults, setLeaderboardResults] = useState<Result[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardError, setLeaderboardError] = useState<string | null>(null);
  const [leaderboardReloadNonce, setLeaderboardReloadNonce] = useState(0);
  const [firestoreWarning, setFirestoreWarning] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [backups, setBackups] = useState<BackupDocument[]>([]);
  const [xpLogs, setXpLogs] = useState<XpLogEntry[]>([]);
  const [backupsLoading, setBackupsLoading] = useState(false);
  const [backupsError, setBackupsError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const requestsRef = useRef<StudentRequest[]>([]);
  const studentsRef = useRef<Student[]>([]);
  const resultsRef = useRef<Result[]>([]);
  const ateliersRef = useRef<Atelier[]>([]);
  const scratchProjectsRef = useRef<ScratchProject[]>([]);
  const lastStudentCursorRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const syncedSignatureRef = useRef<Map<string, string>>(new Map());
  const loadedScopesRef = useRef<Set<string>>(new Set());
  const leaderboardLoadedKeyRef = useRef<string | null>(null);
  const connectionCheckedRef = useRef(false);
  const autoBackupCheckedDateRef = useRef<string | null>(null);

  requestsRef.current = requests;
  studentsRef.current = students;
  resultsRef.current = results;
  ateliersRef.current = ateliers;
  scratchProjectsRef.current = scratchProjects;

  const clearMutationError = useCallback(() => {
    setMutationError(null);
  }, []);

  const refreshData = useCallback(() => {
    loadedScopesRef.current.clear();
    leaderboardLoadedKeyRef.current = null;
    lastStudentCursorRef.current = null;
    setReloadNonce((n) => n + 1);
  }, []);

  const refreshLeaderboard = useCallback(() => {
    leaderboardLoadedKeyRef.current = null;
    setLeaderboardError(null);
    setLeaderboardReloadNonce((n) => n + 1);
  }, []);

  // --- CHARGEMENT UNIQUE (getDoc / getDocs) : ZERO onSnapshot DE COLLECTION ---
  useEffect(() => {
    const scopeKey = `${loadScope}:${activeStudentId ?? ''}:${activeParentId ?? ''}:${reloadNonce}`;
    if (loadedScopesRef.current.has(scopeKey)) return;
    loadedScopesRef.current.add(scopeKey);

    let active = true;
    let completed = false;

    const handleReadError = (colName: string, err: unknown) => {
      const info = handleFirestoreError(err, OperationType.LIST, colName);
      if (colName === 'requests' || colName === 'ai_quotas' || colName === 'ai_settings/assistant_quota') {
        if (!auth.currentUser || auth.currentUser.isAnonymous) return;
      }
      if (active && info.error.toLowerCase().includes('permission')) {
        setFirestoreWarning(
          'Accès Firestore refusé par les règles de sécurité du projet robotix-68abe. Vérifie les règles Firestore dans la console Firebase.'
        );
      }
    };

    const loadOnce = async () => {
      if (!connectionCheckedRef.current) {
        connectionCheckedRef.current = true;
        testFirestoreConnection()
          .then((res) => {
            if (active && !res.ok && res.message) setFirestoreWarning(res.message);
          })
          .catch(() => {});
      }

      // 1. Données publiques légères (chargées une seule fois)
      const [schoolsRes, jeuxRes] = await Promise.allSettled([
        getDocs(query(collection(db, 'schools'), limit(5))),
        getDocs(query(collection(db, 'primaire_jeux_settings'), limit(10))),
      ]);

      if (!active) return;

      if (schoolsRes.status === 'fulfilled') {
        setSchools(schoolsRes.value.docs.map((d) => mapSchoolDoc(d.id, d.data())));
      } else {
        handleReadError('schools', schoolsRes.reason);
      }
      if (jeuxRes.status === 'fulfilled' && !jeuxRes.value.empty) {
        const incoming: Partial<Record<string, Partial<PrimaireJeuSetting>>> = {};
        jeuxRes.value.docs.forEach((d) => {
          const data = d.data();
          incoming[d.id] = {
            id: d.id as GameSlug,
            locked: typeof data.locked === 'boolean' ? data.locked : undefined,
            xpThreshold: data.xpThreshold !== undefined ? Number(data.xpThreshold) : undefined,
            updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null,
            updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : null,
          };
        });
        const merged = mergeJeuxSettingsMap(incoming);
        setPrimaireJeuxSettings(merged);
        saveLocalJeuxSettings(merged);
      }

      if (loadScope === 'public') {
        // Sur l'accueil / connexion / jeux : 0 lecture de students, results, requests, parents !
        const ateliersRes = await Promise.allSettled([
          getDocs(query(collection(db, 'ateliers'), where('statut', '==', 'publie'), limit(20))),
        ]);
        if (!active) return;
        if (ateliersRes[0].status === 'fulfilled') {
          const list = sortAteliers(
            ateliersRes[0].value.docs.map((d) => mapAtelierDoc(d.id, d.data()))
          );
          ateliersRef.current = list;
          setAteliers(list);
        }
        setLoadedFlags((prev) => ({
          ...prev,
          schools: true,
          students: true,
          requests: true,
          ateliers: true,
        }));
        completed = true;
        return;
      }

      // 2. Données élève / parent : lecture UNIQUE bornée (aucun listener temps réel de collection)
      if (loadScope === 'student' || loadScope === 'parent') {
        const [
          studentsRes,
          lessonsRes,
          exercisesRes,
          resultsRes,
          ateliersRes,
          scratchExRes,
          scratchProjRes,
          aiSettingsRes,
        ] = await Promise.allSettled([
          getDocs(query(collection(db, 'students'), limit(STUDENTS_PAGE_SIZE))),
          getDocs(query(collection(db, 'lessons'), where('statut', '==', 'publie'), limit(80))),
          getDocs(query(collection(db, 'exercises'), where('statut', '==', 'publie'), limit(120))),
          getDocs(query(collection(db, 'results'), limit(120))),
          getDocs(query(collection(db, 'ateliers'), where('statut', '==', 'publie'), limit(40))),
          getDocs(query(collection(db, 'exercices_scratch'), limit(50))),
          getDocs(query(collection(db, 'projets_scratch'), limit(80))),
          getDoc(doc(db, 'ai_settings', 'assistant_quota')),
        ]);

        if (!active) return;

        if (studentsRes.status === 'fulfilled') {
          const mapped = sortStudentsDesc(
            studentsRes.value.docs.map((d) => mapStudentDoc(d.id, d.data()))
          );
          studentsRef.current = mapped;
          setStudents(mapped);
          lastStudentCursorRef.current =
            studentsRes.value.docs[studentsRes.value.docs.length - 1] ?? null;
          setHasMoreStudents(studentsRes.value.docs.length === STUDENTS_PAGE_SIZE);
        }
        if (lessonsRes.status === 'fulfilled') {
          const list = lessonsRes.value.docs
            .map((d) => mapLessonDoc(d.id, d.data()))
            .sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? ''));
          setLessons(list);
        }
        if (exercisesRes.status === 'fulfilled') {
          setExercises(exercisesRes.value.docs.map((d) => mapExerciseDoc(d.id, d.data())));
        }
        if (resultsRes.status === 'fulfilled') {
          const list = resultsRes.value.docs
            .map((d) => mapResultDoc(d.id, d.data()))
            .sort((a, b) => b.date.localeCompare(a.date));
          resultsRef.current = list;
          setResults(list);
        }
        if (ateliersRes.status === 'fulfilled') {
          const list = sortAteliers(
            ateliersRes.value.docs.map((d) => mapAtelierDoc(d.id, d.data()))
          );
          ateliersRef.current = list;
          setAteliers(list);
        }
        if (scratchExRes.status === 'fulfilled') {
          const list = scratchExRes.value.docs
            .map((d) => mapScratchExerciseDoc(d.id, d.data()))
            .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
          setScratchExercises(list);
        }
        if (scratchProjRes.status === 'fulfilled') {
          const list = scratchProjRes.value.docs
            .map((d) => mapScratchProjectDoc(d.id, d.data()))
            .sort((a, b) => (b.dateCreation ?? '').localeCompare(a.dateCreation ?? ''));
          scratchProjectsRef.current = list;
          setScratchProjects(list);
        }
        if (aiSettingsRes.status === 'fulfilled' && aiSettingsRes.value.exists()) {
          const data = aiSettingsRes.value.data();
          setAiQuotaConfig({
            id: aiSettingsRes.value.id,
            defaultDailyLimit: clampDailyQuotaLimit(data.defaultDailyLimit, DEFAULT_DAILY_AI_QUOTA),
            updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
            updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
          });
        }
        if (loadScope === 'parent' && activeParentId) {
          try {
            const pSnap = await getDoc(doc(db, 'parents', activeParentId));
            if (active && pSnap.exists()) {
              setParents([mapParentDoc(pSnap.id, pSnap.data())]);
            }
          } catch {
            // ignore silently for guest/parent read limitations
          }
        }

        setLoadedFlags({
          schools: true,
          students: true,
          requests: true,
          results: true,
          ateliers: true,
          scratchProjects: true,
        });
        completed = true;
        return;
      }

      // 3. Espace Professeur / Admin : un seul getDocs() pour charger TOUS les élèves validés (sans pagination, 0 onSnapshot)
      const [
        requestsRes,
        studentsRes,
        parentsRes,
        lessonsRes,
        exercisesRes,
        resultsRes,
        ateliersRes,
        scratchExRes,
        scratchProjRes,
        aiSettingsRes,
        aiQuotasRes,
      ] = await Promise.allSettled([
        getDocs(query(collection(db, 'requests'), limit(50))),
        getDocs(collection(db, 'students')),
        getDocs(query(collection(db, 'parents'), limit(100))),
        getDocs(query(collection(db, 'lessons'), limit(100))),
        getDocs(query(collection(db, 'exercises'), limit(150))),
        getDocs(query(collection(db, 'results'), limit(300))),
        getDocs(query(collection(db, 'ateliers'), limit(100))),
        getDocs(query(collection(db, 'exercices_scratch'), limit(100))),
        getDocs(query(collection(db, 'projets_scratch'), limit(150))),
        getDoc(doc(db, 'ai_settings', 'assistant_quota')),
        getDocs(query(collection(db, 'ai_quotas'), limit(100))),
      ]);

      if (!active) return;

      if (requestsRes.status === 'fulfilled') {
        const list = requestsRes.value.docs
          .map((d) => mapRequestDoc(d.id, d.data()))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        requestsRef.current = list;
        setRequests(list);
      } else {
        handleReadError('requests', requestsRes.reason);
      }

      if (studentsRes.status === 'fulfilled') {
        const docs = studentsRes.value.docs;
        const list = [...docs.map((d) => mapStudentDoc(d.id, d.data()))].sort((a, b) => {
          const nomCmp = (a.nom ?? '').localeCompare(b.nom ?? '', 'fr', { sensitivity: 'base' });
          if (nomCmp !== 0) return nomCmp;
          return (a.prenom ?? '').localeCompare(b.prenom ?? '', 'fr', { sensitivity: 'base' });
        });
        studentsRef.current = list;
        setStudents(list);
        lastStudentCursorRef.current = null;
        setHasMoreStudents(false);
        setTotalStudentsCount(list.length);
      } else {
        handleReadError('students', studentsRes.reason);
      }

      if (parentsRes.status === 'fulfilled') {
        const list = parentsRes.value.docs
          .map((d) => mapParentDoc(d.id, d.data()))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setParents(list);
      } else {
        handleReadError('parents', parentsRes.reason);
      }

      if (lessonsRes.status === 'fulfilled') {
        const list = lessonsRes.value.docs
          .map((d) => mapLessonDoc(d.id, d.data()))
          .sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? ''));
        setLessons(list);
      } else {
        handleReadError('lessons', lessonsRes.reason);
      }

      if (exercisesRes.status === 'fulfilled') {
        setExercises(exercisesRes.value.docs.map((d) => mapExerciseDoc(d.id, d.data())));
      } else {
        handleReadError('exercises', exercisesRes.reason);
      }

      if (resultsRes.status === 'fulfilled') {
        const list = resultsRes.value.docs
          .map((d) => mapResultDoc(d.id, d.data()))
          .sort((a, b) => b.date.localeCompare(a.date));
        resultsRef.current = list;
        setResults(list);
      } else {
        handleReadError('results', resultsRes.reason);
      }

      if (ateliersRes.status === 'fulfilled') {
        const list = sortAteliers(
          ateliersRes.value.docs.map((d) => mapAtelierDoc(d.id, d.data()))
        );
        ateliersRef.current = list;
        setAteliers(list);
      } else {
        handleReadError('ateliers', ateliersRes.reason);
      }

      if (scratchExRes.status === 'fulfilled') {
        const list = scratchExRes.value.docs
          .map((d) => mapScratchExerciseDoc(d.id, d.data()))
          .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
        setScratchExercises(list);
      } else {
        handleReadError('exercices_scratch', scratchExRes.reason);
      }

      if (scratchProjRes.status === 'fulfilled') {
        const list = scratchProjRes.value.docs
          .map((d) => mapScratchProjectDoc(d.id, d.data()))
          .sort((a, b) => (b.dateCreation ?? '').localeCompare(a.dateCreation ?? ''));
        scratchProjectsRef.current = list;
        setScratchProjects(list);
      } else {
        handleReadError('projets_scratch', scratchProjRes.reason);
      }

      if (aiSettingsRes.status === 'fulfilled' && aiSettingsRes.value.exists()) {
        const data = aiSettingsRes.value.data();
        setAiQuotaConfig({
          id: aiSettingsRes.value.id,
          defaultDailyLimit: clampDailyQuotaLimit(data.defaultDailyLimit, DEFAULT_DAILY_AI_QUOTA),
          updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
          updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
        });
      }

      if (aiQuotasRes.status === 'fulfilled') {
        setStudentAiQuotas(aiQuotasRes.value.docs.map((d) => mapAiQuotaDoc(d.id, d.data())));
      } else {
        handleReadError('ai_quotas', aiQuotasRes.reason);
      }

      setLoadedFlags({
        schools: true,
        students: true,
        requests: true,
        results: true,
        ateliers: true,
        scratchProjects: true,
      });
      completed = true;
    };

    loadOnce().catch(() => {
      if (!completed) {
        loadedScopesRef.current.delete(scopeKey);
      }
    });

    const handleStorageSync = (e: StorageEvent) => {
      if (e.key === JEUX_SETTINGS_LOCAL_KEY) {
        setPrimaireJeuxSettings(loadLocalJeuxSettings());
      }
    };
    window.addEventListener('storage', handleStorageSync);

    return () => {
      active = false;
      if (!completed) {
        loadedScopesRef.current.delete(scopeKey);
      }
      window.removeEventListener('storage', handleStorageSync);
    };
  }, [loadScope, activeStudentId, activeParentId, reloadNonce]);

  // --- CHARGEMENT UNIQUE DU CLASSEMENT (/concours) : API serveur en cache 60s + fallback Firestore unique ---
  useEffect(() => {
    if (!includeLeaderboard) return;
    const key = `${isProfAuthenticated ? 'prof' : 'public'}:${leaderboardReloadNonce}`;
    if (leaderboardLoadedKeyRef.current === key) return;
    leaderboardLoadedKeyRef.current = key;

    let active = true;
    let completed = false;
    setLeaderboardLoading(true);
    setLeaderboardError(null);

    const loadLeaderboardOnce = async () => {
      // 1. Si Prof authentifié et liste complète déjà chargée, réutilise directement la mémoire
      if (
        isProfAuthenticated &&
        loadedFlags.students &&
        !hasMoreStudents &&
        studentsRef.current.length > 0 &&
        leaderboardReloadNonce === 0
      ) {
        if (!active) return;
        setLeaderboardStudents(studentsRef.current);
        setLeaderboardResults(resultsRef.current);
        setLeaderboardLoading(false);
        completed = true;
        return;
      }

      // 2. Essaie d'abord l'endpoint public mis en cache côté serveur (0 lecture Firestore client, PII filtrée)
      try {
        const res = await fetch('/api/public/classement', {
          method: 'GET',
          headers: { Accept: 'application/json' },
        });
        if (res.ok) {
          const json = (await res.json()) as {
            ok?: boolean;
            students?: Array<Record<string, unknown>>;
            results?: Array<Record<string, unknown>>;
          };
          if (json.ok && Array.isArray(json.students)) {
            if (!active) return;
            const mappedStudents = sortStudentsDesc(
              json.students.map((s) => mapStudentDoc(String(s.id ?? ''), s))
            );
            const mappedResults = Array.isArray(json.results)
              ? json.results
                  .map((r) => mapResultDoc(String(r.id ?? ''), r))
                  .sort((a, b) => b.date.localeCompare(a.date))
              : [];
            setLeaderboardStudents(mappedStudents);
            setLeaderboardResults(mappedResults);
            setLeaderboardLoading(false);
            completed = true;
            return;
          }
        }
      } catch {
        // Fallback Firestore client ci-dessous
      }

      // 3. Fallback lecture UNIQUE Firestore bornée (limit 300 élèves / 500 notes, 0 onSnapshot)
      const [studentsRes, resultsRes] = await Promise.allSettled([
        getDocs(query(collection(db, 'students'), limit(LEADERBOARD_STUDENTS_LIMIT))),
        getDocs(query(collection(db, 'results'), limit(LEADERBOARD_RESULTS_LIMIT))),
      ]);

      if (!active) return;

      if (studentsRes.status === 'fulfilled') {
        const mappedStudents = sortStudentsDesc(
          studentsRes.value.docs.map((d) => mapStudentDoc(d.id, d.data()))
        );
        const mappedResults =
          resultsRes.status === 'fulfilled'
            ? resultsRes.value.docs
                .map((d) => mapResultDoc(d.id, d.data()))
                .sort((a, b) => b.date.localeCompare(a.date))
            : [];
        setLeaderboardStudents(mappedStudents);
        setLeaderboardResults(mappedResults);
        setLeaderboardLoading(false);
        completed = true;
        return;
      }

      const info = handleFirestoreError(studentsRes.reason, OperationType.LIST, 'students');
      setLeaderboardLoading(false);
      completed = true;
      if (info.error.toLowerCase().includes('permission')) {
        setLeaderboardError(
          "Impossible de charger le classement public : l'accès à la liste des élèves est protégé par les règles Firestore et le service serveur /api/public/classement n'est pas encore configuré."
        );
      } else {
        setLeaderboardError('Impossible de charger le classement pour le moment. Réessaie.');
      }
    };

    loadLeaderboardOnce().catch(() => {
      if (!active) return;
      setLeaderboardLoading(false);
      if (!completed) {
        leaderboardLoadedKeyRef.current = null;
      }
      setLeaderboardError('Impossible de charger le classement pour le moment. Réessaie.');
    });

    return () => {
      active = false;
      if (!completed) {
        leaderboardLoadedKeyRef.current = null;
      }
    };
  }, [
    includeLeaderboard,
    isProfAuthenticated,
    loadedFlags.students,
    hasMoreStudents,
    leaderboardReloadNonce,
  ]);

  // --- UNIQUE onSnapshot AUTORISÉ : profil de l'élève actuellement connecté ---
  useEffect(() => {
    if (!activeStudentId || isProfAuthenticated) {
      setActiveStudentProfile(null);
      return;
    }

    console.log('LISTENER START', activeStudentId);
    const unsubscribe = onSnapshot(
      doc(db, 'students', activeStudentId),
      (snap) => {
        if (!snap.exists()) {
          setActiveStudentProfile(null);
          return;
        }
        const profile = mapStudentDoc(snap.id, snap.data());
        setActiveStudentProfile(profile);
        setStudents((prev) => {
          const next = mergeStudentIntoList(prev, profile);
          studentsRef.current = next;
          return next;
        });
      },
      (err) => {
        // Fallback silencieux si les règles restreignent le listener invité
        if (auth.currentUser && !auth.currentUser.isAnonymous) {
          handleFirestoreError(err, OperationType.GET, `students/${activeStudentId}`);
        }
      }
    );

    return () => {
      console.log('LISTENER STOP', activeStudentId);
      unsubscribe();
    };
  }, [activeStudentId, isProfAuthenticated]);

  // --- PAGINATION ÉLÈVES (limit 20 par page) POUR L'ESPACE PROF ---
  const loadMoreStudents = useCallback(async () => {
    if (loadingMoreStudents || !hasMoreStudents || !lastStudentCursorRef.current) return;
    setLoadingMoreStudents(true);
    try {
      const nextSnap = await getDocs(
        query(
          collection(db, 'students'),
          startAfter(lastStudentCursorRef.current),
          limit(STUDENTS_PAGE_SIZE)
        )
      );
      const docs = nextSnap.docs;
      if (docs.length > 0) {
        lastStudentCursorRef.current = docs[docs.length - 1];
        setStudents((prev) => {
          const map = new Map(prev.map((s) => [s.id, s]));
          docs.forEach((d) => {
            map.set(d.id, mapStudentDoc(d.id, d.data()));
          });
          const merged = sortStudentsDesc(Array.from(map.values()));
          studentsRef.current = merged;
          return merged;
        });
      }
      setHasMoreStudents(docs.length === STUDENTS_PAGE_SIZE);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'students');
    } finally {
      setLoadingMoreStudents(false);
    }
  }, [loadingMoreStudents, hasMoreStudents]);

  // Charge l'ensemble des élèves une seule fois uniquement si le prof ouvre "Afficher les doublons"
  const loadAllStudentsForDuplicates = useCallback(async () => {
    if (!hasMoreStudents) return;
    setLoadingMoreStudents(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'students'), limit(LEADERBOARD_STUDENTS_LIMIT))
      );
      const docs = snap.docs;
      if (docs.length > 0) {
        lastStudentCursorRef.current = docs[docs.length - 1];
        const list = sortStudentsDesc(docs.map((d) => mapStudentDoc(d.id, d.data())));
        studentsRef.current = list;
        setStudents(list);
        setTotalStudentsCount(list.length);
      }
      setHasMoreStudents(docs.length === LEADERBOARD_STUDENTS_LIMIT);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'students');
    } finally {
      setLoadingMoreStudents(false);
    }
  }, [hasMoreStudents]);

  // --- SYNCHRONISATION AUTOMATIQUE POINTS & BADGES (mise à jour locale + 1 seul updateDoc) ---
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

      // Mise à jour locale immédiate (aucune relecture Firestore)
      const updatedStudent: Student = {
        ...student,
        points: summary.totalPoints,
        badges: summary.unlockedBadgeIds,
        badgeDates: summary.badgeDates,
        derniereActivite: override?.derniereActivite ?? student.derniereActivite,
      };
      setStudents((prev) => {
        const next = mergeStudentIntoList(prev, updatedStudent);
        studentsRef.current = next;
        return next;
      });
      setActiveStudentProfile((prev) => (prev?.id === student.id ? updatedStudent : prev));

      await updateDoc(doc(db, 'students', student.id), payload);
    },
    []
  );

  // SÉCURITÉ : Aucun code ne modifie les points/XP à l'ouverture d'une page.
  // Les points ne changent que lors d'un quiz réussi, d'une validation prof, ou d'une restauration CSV confirmée.

  const loadBackupsAndLogs = useCallback(async () => {
    if (!isProfAuthenticated || !auth.currentUser || auth.currentUser.isAnonymous) return;
    setBackupsLoading(true);
    setBackupsError(null);
    try {
      const [backupsSnap, logsSnap] = await Promise.all([
        getDocs(query(collection(db, 'backups'), orderBy('createdAt', 'desc'), limit(60))),
        getDocs(query(collection(db, 'xp_logs'), orderBy('createdAt', 'desc'), limit(50))),
      ]);
      const loadedBackups: BackupDocument[] = backupsSnap.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        const studentsList = Array.isArray(raw.students)
          ? (raw.students as Array<Record<string, unknown>>).map(
              (item): BackupStudentSnapshot => ({
                studentId: String(item.studentId ?? ''),
                nom: String(item.nom ?? ''),
                prenom: String(item.prenom ?? ''),
                classe: String(item.classe ?? ''),
                groupe: String(item.groupe ?? ''),
                codeEleve: String(item.codeEleve ?? ''),
                codeEcole: String(item.codeEcole ?? ''),
                totalXP: normalizeSafeXp(item.totalXP),
                badges: Array.isArray(item.badges)
                  ? item.badges.map((b) => String(b)).filter(Boolean)
                  : [],
                badgeDates:
                  item.badgeDates && typeof item.badgeDates === 'object'
                    ? (item.badgeDates as Record<string, string>)
                    : {},
                niveau: String(item.niveau ?? 'Niveau 1'),
                avatar: String(item.avatar ?? ''),
                derniereActivite: String(item.derniereActivite ?? ''),
              })
            )
          : [];
        return {
          id: d.id,
          dateSauvegarde: String(raw.dateSauvegarde ?? ''),
          createdAt: String(raw.createdAt ?? ''),
          source: raw.source === 'manual' ? 'manual' : 'auto',
          studentCount: Number(raw.studentCount) || studentsList.length,
          totalXPSum: normalizeSafeXp(raw.totalXPSum),
          createdByUid: typeof raw.createdByUid === 'string' ? raw.createdByUid : undefined,
          students: studentsList,
        };
      });
      const loadedLogs: XpLogEntry[] = logsSnap.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          type: 'restore',
          message: String(raw.message ?? ''),
          sourceDate: String(raw.sourceDate ?? ''),
          restoredCount: Number(raw.restoredCount) || 0,
          missingCount: Number(raw.missingCount) || 0,
          missingStudents: Array.isArray(raw.missingStudents)
            ? raw.missingStudents.map((m) => String(m)).filter(Boolean)
            : [],
          actorUid: String(raw.actorUid ?? ''),
          actorEmail: String(raw.actorEmail ?? ''),
          createdAt: String(raw.createdAt ?? ''),
        };
      });
      setBackups(loadedBackups);
      setXpLogs(loadedLogs);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'backups');
      setBackupsError(formatFirestoreMutationError(error, 'chargement des sauvegardes'));
    } finally {
      setBackupsLoading(false);
    }
  }, [isProfAuthenticated]);

  const createInternalBackup = useCallback(
    async (source: 'auto' | 'manual' = 'manual'): Promise<BackupDocument | null> => {
      const prof = requireProfUserForWrite('sauvegarde interne');
      const now = new Date();
      const docId =
        source === 'auto' ? formatDailyBackupDocId(now) : formatManualBackupDocId(now);

      if (source === 'auto') {
        const existingSnap = await getDoc(doc(db, 'backups', docId));
        if (existingSnap.exists()) {
          return null;
        }
      }

      // Lecture complète des élèves pour la sauvegarde manuelle (ne modifie JAMAIS students)
      let sourceStudents = studentsRef.current;
      if (source === 'manual') {
        const snap = await getDocs(collection(db, 'students'));
        sourceStudents = snap.docs
          .map((d) => mapStudentDoc(d.id, d.data()))
          .sort((a, b) => {
            const nomCmp = (a.nom ?? '').localeCompare(b.nom ?? '', 'fr', { sensitivity: 'base' });
            if (nomCmp !== 0) return nomCmp;
            return (a.prenom ?? '').localeCompare(b.prenom ?? '', 'fr', { sensitivity: 'base' });
          });
      }
      if (sourceStudents.length === 0) {
        return null;
      }

      const payload = buildBackupDocumentPayload(sourceStudents, {
        date: now,
        source,
        createdByUid: prof.uid,
      });
      const approxBytes = JSON.stringify(payload).length;
      if (approxBytes > MAX_BACKUP_PAYLOAD_BYTES) {
        throw new Error(
          'La sauvegarde dépasse la taille maximale autorisée par document Firestore (1 Mo). Utilisez le téléchargement CSV.'
        );
      }

      await setDoc(doc(db, 'backups', docId), payload, { merge: true });
      const createdDoc: BackupDocument = { id: docId, ...payload };
      setBackups((prev) => [createdDoc, ...prev.filter((b) => b.id !== docId)]);
      return createdDoc;
    },
    []
  );

  // Sauvegarde automatique interne 1 fois par jour à l'ouverture du tableau de bord prof (jamais de suppression, jamais d'écriture sur students)
  useEffect(() => {
    if (
      !isProfAuthenticated ||
      !auth.currentUser ||
      auth.currentUser.isAnonymous ||
      !(
        auth.currentUser.emailVerified ||
        isPinnedBootstrapAdmin(auth.currentUser.uid, auth.currentUser.email)
      ) ||
      !loadedFlags.students ||
      studentsRef.current.length === 0
    ) {
      return;
    }
    const todayId = formatDailyBackupDocId(new Date());
    if (autoBackupCheckedDateRef.current === todayId) return;
    autoBackupCheckedDateRef.current = todayId;

    void createInternalBackup('auto').catch((err) => {
      console.warn('[ROBOTIX][BACKUP] Sauvegarde automatique quotidienne ignorée:', err);
      autoBackupCheckedDateRef.current = null;
    });
  }, [isProfAuthenticated, loadedFlags.students, createInternalBackup]);

  const restorePointsFromBackupRows = useCallback(
    async (params: {
      rows: BackupCsvRow[];
      sourceDate: string;
    }): Promise<{
      restoredCount: number;
      missingMessages: string[];
      logEntry: XpLogEntry;
    }> => {
      const prof = requireProfUserForWrite('restauration sauvegarde XP');
      const nowIso = new Date().toISOString();
      const missingMessages: string[] = [];
      let restoredCount = 0;
      const updatedMap = new Map<string, { points: number; badges: string[] }>();

      for (const row of params.rows) {
        const studentId = String(row.studentId ?? '').trim();
        if (!studentId) continue;

        const studentRef = doc(db, 'students', studentId);
        const studentSnap = await getDoc(studentRef);
        if (!studentSnap.exists()) {
          const fullName = [row.prenom, row.nom].filter(Boolean).join(' ').trim() || studentId;
          missingMessages.push(`Élève introuvable : ${fullName}`);
          continue;
        }

        const safePoints = normalizeSafeXp(row.totalXP);
        const safeBadges = Array.isArray(row.badges)
          ? row.badges.map((b) => String(b).trim()).filter(Boolean)
          : [];

        // updateDoc uniquement (jamais setDoc) : ne crée jamais de compte et n'écrase aucun autre champ
        await updateDoc(studentRef, {
          points: safePoints,
          badges: safeBadges,
        });
        updatedMap.set(studentId, { points: safePoints, badges: safeBadges });
        restoredCount += 1;
      }

      const logMessage = buildBackupRestoreLogMessage(params.sourceDate);
      const logPayload = {
        type: 'restore' as const,
        message: logMessage,
        sourceDate: String(params.sourceDate ?? '').trim().slice(0, 40),
        restoredCount,
        missingCount: missingMessages.length,
        missingStudents: missingMessages.slice(0, 100),
        actorUid: String(prof.uid ?? '').slice(0, 128),
        actorEmail: String(prof.email ?? '').slice(0, 180),
        createdAt: nowIso,
      };
      const logRef = await addDoc(collection(db, 'xp_logs'), logPayload);
      const logEntry: XpLogEntry = { id: logRef.id, ...logPayload };

      if (updatedMap.size > 0) {
        setStudents((prev) => {
          const next = prev.map((st) => {
            const patch = updatedMap.get(st.id);
            return patch ? { ...st, points: patch.points, badges: patch.badges } : st;
          });
          studentsRef.current = next;
          return next;
        });
        leaderboardLoadedKeyRef.current = null;
      }
      setXpLogs((prev) => [logEntry, ...prev]);

      return { restoredCount, missingMessages, logEntry };
    },
    []
  );

  // --- MUTATIONS (avec mise à jour locale setState immédiate, zéro relecture Firestore) ---

  const saveSchool = useCallback(
    async (nomEcole: string, codeEcole: string, existingId?: string) => {
      const id = existingId || 'ecole_principale';
      setMutationError(null);
      try {
        requireProfUserForWrite('enregistrement école');
        const cleanNom = clampString(nomEcole, 140);
        const cleanCode = clampString(codeEcole, 40).toUpperCase();
        await setDoc(doc(db, 'schools', id), { nomEcole: cleanNom, codeEcole: cleanCode }, { merge: true });
        setSchools((prev) => {
          const nextItem: School = { id, nomEcole: cleanNom, codeEcole: cleanCode };
          return prev.some((s) => s.id === id)
            ? prev.map((s) => (s.id === id ? nextItem : s))
            : [...prev, nextItem];
        });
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
          if (!existingSnap.empty) existingRequestId = existingSnap.docs[0].id;
        } catch {
          // Vérification mémoire si la requête invité est limitée
        }

        if (!existingRequestId) {
          const memoryMatch = findMatchingPendingRequest(requestsRef.current, {
            nom: nomNormalise,
            prenom: prenomNormalise,
            classe: payload.classe,
          });
          if (memoryMatch) existingRequestId = memoryMatch.id;
        }

        if (existingRequestId) return { requestId: existingRequestId, alreadyPending: true };

        const createdAt = new Date().toISOString();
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
          createdAt,
        });
        const newReq: StudentRequest = {
          ...payload,
          id: ref.id,
          nom: nomNormalise,
          prenom: prenomNormalise,
          nomArabe: cleanNomArabe || undefined,
          prenomArabe: cleanPrenomArabe || undefined,
          codeEcole: codeEcoleNormalise,
          codeEleve: autoCode,
          statut: 'en_attente',
          createdAt,
        };
        setRequests((prev) => {
          const next = [newReq, ...prev];
          requestsRef.current = next;
          return next;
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
        const now = new Date().toISOString();
        const codeEleve =
          request.codeEleve?.trim().toUpperCase() ||
          generateStudentCode(cleanPrenom, request.classe, existingCodes);
        await setDoc(
          doc(db, 'students', request.id),
          {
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
            derniereActivite: now,
          },
          { merge: true }
        );
        const idsToDelete = Array.from(new Set([request.id, ...duplicateIds])).filter(Boolean);
        await Promise.allSettled(idsToDelete.map((id) => deleteDoc(doc(db, 'requests', id))));

        const newStudent: Student = {
          id: request.id,
          nom: cleanNom,
          prenom: cleanPrenom,
          nomArabe: request.nomArabe?.trim() || undefined,
          prenomArabe: request.prenomArabe?.trim() || undefined,
          classe: request.classe,
          groupe: request.groupe,
          codeEcole: request.codeEcole,
          codeEleve,
          points: 0,
          badges: [],
          avatar: request.avatar,
          derniereActivite: now,
        };
        setStudents((prev) => {
          const exists = prev.some((s) => s.id === newStudent.id);
          const next = mergeStudentIntoList(prev, newStudent);
          studentsRef.current = next;
          if (!exists) {
            setTotalStudentsCount((c) => (c === null ? next.length : c + 1));
          }
          return next;
        });
        const delSet = new Set(idsToDelete);
        setRequests((prev) => {
          const next = prev.filter((r) => !delSet.has(r.id));
          requestsRef.current = next;
          return next;
        });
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
        await updateDoc(doc(db, 'students', student.id), { codeEleve: nextCode });
        const updated = { ...student, codeEleve: nextCode };
        setStudents((prev) => {
          const next = mergeStudentIntoList(prev, updated);
          studentsRef.current = next;
          return next;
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
        await updateDoc(doc(db, 'students', student.id), { codeEleve: nextCode });
        if (student.parentId) {
          await updateDoc(doc(db, 'parents', student.parentId), { codeEleve: nextCode }).catch(
            () => {}
          );
          setParents((prev) =>
            prev.map((p) => (p.id === student.parentId ? { ...p, codeEleve: nextCode } : p))
          );
        }
        const updated = { ...student, codeEleve: nextCode };
        setStudents((prev) => {
          const next = mergeStudentIntoList(prev, updated);
          studentsRef.current = next;
          return next;
        });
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
      const createdAt = new Date().toISOString();
      setMutationError(null);
      try {
        const parentRef = await addDoc(collection(db, 'parents'), {
          nom: cleanNom,
          codeEcole: cleanSchool,
          eleveId: params.student.id,
          codeEleve: cleanCodeEleve,
          createdAt,
        });
        await updateDoc(doc(db, 'students', params.student.id), {
          parentId: parentRef.id,
          parentNom: cleanNom,
        });
        setParents((prev) => [
          {
            id: parentRef.id,
            nom: cleanNom,
            codeEcole: cleanSchool,
            eleveId: params.student.id,
            codeEleve: cleanCodeEleve,
            createdAt,
          },
          ...prev,
        ]);
        const updated = { ...params.student, parentId: parentRef.id, parentNom: cleanNom };
        setStudents((prev) => {
          const next = mergeStudentIntoList(prev, updated);
          studentsRef.current = next;
          return next;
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
        const delSet = new Set(idsToDelete);
        setRequests((prev) => {
          const next = prev.filter((r) => !delSet.has(r.id));
          requestsRef.current = next;
          return next;
        });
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
      setStudents((prev) => {
        const existed = prev.some((s) => s.id === studentId);
        const next = prev.filter((s) => s.id !== studentId);
        studentsRef.current = next;
        if (existed) {
          setTotalStudentsCount((c) => (c === null ? next.length : Math.max(0, c - 1)));
        }
        return next;
      });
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
        const createdAt = new Date().toISOString();
        const payload = {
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
          resumeFileType: '' as const,
          recherche_URL: '',
          masquee: false,
          statut: 'brouillon' as PublicationStatut,
          createdAt,
        };
        const ref = await addDoc(collection(db, 'lessons'), payload);
        setLessons((prev) => [...prev, { id: ref.id, ...payload }]);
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
        if (v !== undefined && k !== 'id') cleanPatch[k] = v;
      }
      if (patch.classe && !patch.niveau) cleanPatch.niveau = patch.classe;
      if (patch.niveau && !patch.classe) cleanPatch.classe = patch.niveau;
      if (patch.resume !== undefined && patch.contenu === undefined) cleanPatch.contenu = patch.resume;
      if (patch.contenu !== undefined && patch.resume === undefined) cleanPatch.resume = patch.contenu;
      if (patch.groupe) cleanPatch.groupe = normalizeTargetGroup(patch.groupe);
      await updateDoc(doc(db, 'lessons', lessonId), cleanPatch);
      setLessons((prev) =>
        prev.map((l) => (l.id === lessonId ? { ...l, ...(cleanPatch as Partial<Lesson>) } : l))
      );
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
      setLessons((prev) => prev.filter((l) => l.id !== lessonId));
      setExercises((prev) => prev.filter((e) => e.lessonId !== lessonId));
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
        const payload = {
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
        };
        await setDoc(doc(db, 'exercises', docId), payload, { merge: true });
        setExercises((prev) => {
          const item: Exercise = { id: docId, ...payload };
          return prev.some((e) => e.id === docId)
            ? prev.map((e) => (e.id === docId ? item : e))
            : [...prev, item];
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
        setExercises((prev) => prev.filter((e) => e.id !== docId));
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
        const newResult: Result = {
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
        };
        const nextResults = [newResult, ...resultsRef.current];
        resultsRef.current = nextResults;
        setResults(nextResults);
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
        const newResult: Result = {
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
        };
        const nextResults = [newResult, ...resultsRef.current];
        resultsRef.current = nextResults;
        setResults(nextResults);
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
        if (params.titre !== undefined) patch.titre = params.titre.trim();
        if (params.type !== undefined) patch.type = params.type;
        await updateDoc(doc(db, 'results', params.resultId), patch);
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
        resultsRef.current = nextResults;
        setResults(nextResults);
        if (target?.studentId) {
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
        const nextResults = resultsRef.current.filter((r) => r.id !== resultId);
        resultsRef.current = nextResults;
        setResults(nextResults);
        if (target?.studentId) {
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
        const createdAt = new Date().toISOString();
        const docPayload = {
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
          statut: 'en_attente' as const,
          likes: 0,
          likedBy: [] as string[],
          projetSemaine: false,
          createdAt,
        };
        const ref = await addDoc(collection(db, 'ateliers'), docPayload);
        const nextList = sortAteliers([{ id: ref.id, ...docPayload }, ...ateliersRef.current]);
        ateliersRef.current = nextList;
        setAteliers(nextList);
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
        ateliersRef.current = nextAteliers;
        setAteliers(nextAteliers);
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
        const nextAteliers = ateliersRef.current.filter((a) => a.id !== atelierId);
        ateliersRef.current = nextAteliers;
        setAteliers(nextAteliers);
        if (target?.studentId) {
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
      const nextAteliers = ateliersRef.current.map((a) =>
        a.id === atelier.id ? { ...a, likes: nextLikes, likedBy: nextLikedBy } : a
      );
      ateliersRef.current = nextAteliers;
      setAteliers(nextAteliers);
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
        await updateDoc(doc(db, 'ateliers', atelier.id), { projetSemaine: nextValue });
        const nextAteliers = sortAteliers(
          ateliersRef.current.map((a) =>
            a.id === atelier.id ? { ...a, projetSemaine: nextValue } : a
          )
        );
        ateliersRef.current = nextAteliers;
        setAteliers(nextAteliers);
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
        const docPayload = {
          titre: payload.titre.trim(),
          consigne: payload.consigne.trim(),
          classe: payload.classe,
          groupe: normalizeTargetGroup(payload.groupe),
          codeEcole: payload.codeEcole.trim().toUpperCase(),
          lienExempleScratch: '',
          niveau: payload.niveau,
          nomProf: payload.nomProf?.trim() || 'Prof. Mahfoud',
          createdAt: new Date().toISOString(),
        };
        const ref = await addDoc(collection(db, 'exercices_scratch'), docPayload);
        setScratchExercises((prev) => [{ id: ref.id, ...docPayload }, ...prev]);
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
      setScratchExercises((prev) => prev.filter((e) => e.id !== exerciseId));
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
        const docPayload = {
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
          statutEvaluation: '' as ScratchFeedbackStatus,
          commentaireProf: '',
        };
        const ref = await addDoc(collection(db, 'projets_scratch'), docPayload);
        const nextList = [{ id: ref.id, ...docPayload }, ...scratchProjectsRef.current];
        scratchProjectsRef.current = nextList;
        setScratchProjects(nextList);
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
        const cleanNote = review.note.trim();
        const cleanComment = review.commentaireProf.trim();
        await updateDoc(doc(db, 'projets_scratch', projectId), {
          note: cleanNote,
          statutEvaluation: review.statutEvaluation,
          commentaireProf: cleanComment,
        });
        const nextScratch = scratchProjectsRef.current.map((p) =>
          p.id === projectId
            ? {
                ...p,
                note: cleanNote,
                statutEvaluation: review.statutEvaluation,
                commentaireProf: cleanComment,
              }
            : p
        );
        scratchProjectsRef.current = nextScratch;
        setScratchProjects(nextScratch);
        if (target?.eleveId) {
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
        const nextScratch = scratchProjectsRef.current.filter((p) => p.id !== projectId);
        scratchProjectsRef.current = nextScratch;
        setScratchProjects(nextScratch);
        if (target?.eleveId) {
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
      const updatedAt = new Date().toISOString();
      await setDoc(
        doc(db, 'ai_settings', 'assistant_quota'),
        { defaultDailyLimit: clamped, updatedAt, updatedBy: prof.email },
        { merge: true }
      );
      setAiQuotaConfig({
        id: 'assistant_quota',
        defaultDailyLimit: clamped,
        updatedAt,
        updatedBy: prof.email,
      });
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
        const nextCustom =
          customLimit === null ? null : clampDailyQuotaLimit(customLimit, DEFAULT_DAILY_AI_QUOTA);
        const payload: Record<string, unknown> = {
          studentId,
          studentName: student ? `${student.prenom} ${student.nom}`.trim() : studentId,
          customLimit: nextCustom,
          updatedAt: nowIso,
        };
        const existingQuota = studentAiQuotas.find((q) => q.studentId === studentId || q.id === studentId);
        if (!existingQuota) {
          payload.dateKey = todayKey;
          payload.used = 0;
        }
        await setDoc(doc(db, 'ai_quotas', studentId), payload, { merge: true });
        setStudentAiQuotas((prev) => {
          const item: StudentAiQuota = existingQuota
            ? { ...existingQuota, customLimit: nextCustom, updatedAt: nowIso }
            : {
                id: studentId,
                studentId,
                studentName: String(payload.studentName),
                dateKey: todayKey,
                used: 0,
                customLimit: nextCustom,
                updatedAt: nowIso,
              };
          return existingQuota
            ? prev.map((q) => (q.id === existingQuota.id ? item : q))
            : [...prev, item];
        });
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
        setStudentAiQuotas((prev) => {
          const existing = prev.find((q) => q.id === student.id || q.studentId === student.id);
          if (existing) {
            return prev.map((q) =>
              q.id === existing.id
                ? { ...q, dateKey: todayKey, used: cleanUsed, lastUsedAt: nowIso, updatedAt: nowIso }
                : q
            );
          }
          return [
            ...prev,
            {
              id: student.id,
              studentId: student.id,
              studentName: `${student.prenom} ${student.nom}`.trim() || student.id,
              dateKey: todayKey,
              used: cleanUsed,
              customLimit: null,
              lastUsedAt: nowIso,
              updatedAt: nowIso,
            },
          ];
        });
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
        // Fallback localStorage actif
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
        next[slug] = { ...cur, locked, updatedAt: nowIso, updatedBy };
      }
      saveLocalJeuxSettings(next);
      nextMapSnapshot = next;
      return next;
    });
    if (!nextMapSnapshot) return;
    await Promise.allSettled(
      GAME_SLUGS.map((slug) =>
        setDoc(doc(db, 'primaire_jeux_settings', slug), nextMapSnapshot![slug], { merge: true })
      )
    );
  }, []);

  const loading = !(loadedFlags.schools && loadedFlags.students && loadedFlags.requests);

  return {
    schools,
    requests,
    students,
    activeStudentProfile,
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
    hasMoreStudents,
    loadingMoreStudents,
    totalStudentsCount,
    leaderboardStudents,
    leaderboardResults,
    leaderboardLoading,
    leaderboardError,
    refreshLeaderboard,
    loadMoreStudents,
    loadAllStudentsForDuplicates,
    refreshData,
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
    backups,
    xpLogs,
    backupsLoading,
    backupsError,
    loadBackupsAndLogs,
    createInternalBackup,
    restorePointsFromBackupRows,
  };
}
