import { useEffect, useMemo, useState } from 'react';

import DateDuJour from "./DateDuJour.tsx";
import {
  Check,
  X,
  Eye,
  Star,
  Trash2,
  School as SchoolIcon,
  Users,
  Clock,
  Wrench,
  LogOut,
  Save,
  ClipboardList,
  Download,
  FileText,
  Copy,
  RefreshCw,
  MessageSquare,
  Search,
  Lock,
  Pencil,
  Plus,
  Bot,
  Gamepad2,
  GraduationCap,
  KeyRound,
} from 'lucide-react';
import type {
  AiQuotaConfig,
  Atelier,
  GroupeClasse,
  Lesson,
  NiveauClasse,
  ParentAccount,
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
  MAX_DAILY_AI_QUOTA,
  MIN_DAILY_AI_QUOTA,
  computeAiQuotaStatus,
  mergeAiQuotaWithLocal,
  readLocalAiQuotaEntry,
} from '../utils/aiQuotaLogic';
import {
  CLASSES,
  GROUPES,
  buildParentShareMessage,
  computeDashboardStats,
  computeStudentStatsAndBadges,
  deduplicatePendingRequests,
  filterResultsForProf,
  filterValidatedStudentsForProf,
  formatFrenchNumber,
  formatNiveauOptionLabel,
  formatProfStudentNames,
  formatShortDate,
  getAvatarEmoji,
} from '../utils/robotixLogic';
import { ProfScratchSection } from './ProfScratchSection';
import { ProfInformatiqueNotesSection } from './ProfInformatiqueNotesSection';
import { ProfJeuxSection } from './ProfJeuxSection';
import { ProfDuplicatesPanel } from './ProfDuplicatesPanel';
import type { GameSlug, PrimaireJeuSetting } from '../games/engine/types';
import { createDefaultJeuxSettingsMap } from '../games/engine/unlockLogic';
import { useLanguage } from '../context/LanguageContext';
import { formatLevelForLang, formatTargetGroupForLang } from '../utils/i18n';
import { sanitizeSafeUrl } from '../utils/security';
import { getProfIdToken } from '../firebase';
import { resetStudentSecretCode } from '../utils/studentApi';

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
    return true;
  } catch {
    return false;
  }
}

interface ProfDashboardViewProps {
  profEmail?: string | null;
  isAdmin?: boolean;
  schools: School[];
  requests: StudentRequest[];
  students: Student[];
  parents: ParentAccount[];
  lessons: Lesson[];
  results: Result[];
  ateliers: Atelier[];
  scratchExercises: ScratchExercise[];
  scratchProjects: ScratchProject[];
  aiQuotaConfig?: AiQuotaConfig;
  studentAiQuotas?: StudentAiQuota[];
  onSaveGlobalAiDailyLimit?: (limit: number) => Promise<void>;
  onSaveStudentAiCustomLimit?: (studentId: string, customLimit: number | null) => Promise<void>;
  onSaveSchool: (
    nomEcole: string,
    codeEcole: string,
    existingId?: string
  ) => Promise<void>;
  onAcceptRequest: (req: StudentRequest, duplicateIds?: string[]) => Promise<void>;
  onRefuseRequest: (reqId: string, duplicateIds?: string[]) => Promise<void>;
  onDeleteStudent: (studentId: string) => Promise<void>;
  onAddResult: (params: {
    student: Student;
    lessonId?: string;
    titre: string;
    type: 'exercice' | 'evaluation';
    score: number;
  }) => Promise<void>;
  onUpdateResultScore: (params: {
    resultId: string;
    score: number;
    titre?: string;
    type?: 'exercice' | 'evaluation';
  }) => Promise<void>;
  onDeleteResult: (resultId: string) => Promise<void>;
  onRegenerateStudentCode: (student: Student) => Promise<string>;
  onPublishAtelier: (atelier: Atelier) => Promise<void>;
  onDeleteAtelier: (atelierId: string) => Promise<void>;
  onToggleProjetSemaine: (atelier: Atelier) => Promise<void>;
  onCreateScratchExercise: (payload: {
    titre: string;
    consigne: string;
    classe: NiveauClasse;
    groupe: TargetGroupe;
    codeEcole: string;
    lienExempleScratch: string;
    niveau: ScratchDifficulty;
    nomProf?: string;
  }) => Promise<void>;
  onDeleteScratchExercise: (exerciseId: string) => Promise<void>;
  onReviewScratchProject: (
    projectId: string,
    review: {
      note: string;
      statutEvaluation: ScratchFeedbackStatus;
      commentaireProf: string;
    }
  ) => Promise<void>;
  onDeleteScratchProject: (projectId: string) => Promise<void>;
  onPreviewScratchAsStudent?: (classe: NiveauClasse) => void;
  primaireJeuxSettings?: Record<GameSlug, PrimaireJeuSetting>;
  onSaveJeuSetting?: (
    gameId: GameSlug,
    patch: Partial<Pick<PrimaireJeuSetting, 'locked' | 'xpThreshold'>>
  ) => Promise<void> | void;
  onBulkUpdateJeux?: (locked: boolean) => Promise<void> | void;
  onPreviewJeu?: (gameId: GameSlug) => void;
  hasMoreStudents?: boolean;
  loadingMoreStudents?: boolean;
  totalStudentsCount?: number | null;
  onLoadMoreStudents?: () => Promise<void> | void;
  onLoadAllStudentsForDuplicates?: () => Promise<void> | void;
  onExitProfMode: () => void;
}

type ProfSection =
  | 'dashboard'
  | 'notes_informatique'
  | 'results'
  | 'scratch'
  | 'jeux'
  | 'requests'
  | 'ateliers'
  | 'ai_quotas'
  | 'settings';

export function ProfDashboardView({
  profEmail,
  isAdmin = false,
  schools,
  requests,
  students,
  parents,
  lessons,
  results,
  ateliers,
  scratchExercises,
  scratchProjects,
  aiQuotaConfig,
  studentAiQuotas = [],
  onSaveGlobalAiDailyLimit,
  onSaveStudentAiCustomLimit,
  onSaveSchool,
  onAcceptRequest,
  onRefuseRequest,
  onDeleteStudent,
  onAddResult,
  onUpdateResultScore,
  onDeleteResult,
  onRegenerateStudentCode,
  onPublishAtelier,
  onDeleteAtelier,
  onToggleProjetSemaine,
  onCreateScratchExercise,
  onDeleteScratchExercise,
  onReviewScratchProject,
  onDeleteScratchProject,
  onPreviewScratchAsStudent,
  primaireJeuxSettings,
  onSaveJeuSetting,
  onBulkUpdateJeux,
  onPreviewJeu,
  hasMoreStudents = false,
  loadingMoreStudents = false,
  totalStudentsCount = null,
  onLoadMoreStudents,
  onLoadAllStudentsForDuplicates,
  onExitProfMode,
}: ProfDashboardViewProps) {
  const { lang, t } = useLanguage();
  const effectiveTotalStudents = totalStudentsCount ?? students.length;
  const uniqueRequests = useMemo(
    () => deduplicatePendingRequests(requests),
    [requests]
  );
  const [section, setSection] = useState<ProfSection>(
    schools.length === 0 ? 'settings' : uniqueRequests.length > 0 ? 'requests' : 'dashboard'
  );
  const [showDuplicatesMode, setShowDuplicatesMode] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [studentPage, setStudentPage] = useState(1);
  const [filterClasse, setFilterClasse] = useState<'Toutes' | NiveauClasse>('Toutes');
  const [filterGroupe, setFilterGroupe] = useState<'Tous' | GroupeClasse>('Tous');
  const [resultFilterType, setResultFilterType] = useState<'tous' | 'evaluation' | 'exercice'>(
    'tous'
  );
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);
  const [deletingStudent, setDeletingStudent] = useState(false);
  const [resultToDelete, setResultToDelete] = useState<{
    result: Result;
    studentName: string;
    lessonTitle: string;
  } | null>(null);
  const [deletingResult, setDeletingResult] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [regenBusyId, setRegenBusyId] = useState<string | null>(null);
  const [resetCodeBusyId, setResetCodeBusyId] = useState<string | null>(null);
  const [resetCodeError, setResetCodeError] = useState<string | null>(null);
  const [resetCodeModal, setResetCodeModal] = useState<{
    studentName: string;
    username: string;
    temporaryCode: string;
    copied: boolean;
  } | null>(null);

  const handleResetStudentLoginCode = async (st: Student) => {
    setResetCodeBusyId(st.id);
    setResetCodeError(null);
    try {
      const token = await getProfIdToken();
      if (!token) {
        setResetCodeError('Session administrateur expirée. Reconnecte-toi avec Google.');
        return;
      }
      const res = await resetStudentSecretCode(token, st);
      if (!res.ok) {
        setResetCodeError(res.error);
        return;
      }
      setResetCodeModal({
        studentName: `${st.prenom} ${st.nom}`.trim(),
        username: res.username,
        temporaryCode: res.temporaryCode,
        copied: false,
      });
    } catch {
      setResetCodeError('Impossible de réinitialiser le code élève pour le moment.');
    } finally {
      setResetCodeBusyId(null);
    }
  };

  // Édition et ajout de notes depuis le modal détail élève & l'onglet Résultats
  const [editingResultId, setEditingResultId] = useState<string | null>(null);
  const [editScoreInput, setEditScoreInput] = useState<string>('');
  const [editTitleInput, setEditTitleInput] = useState<string>('');
  const [editSaving, setEditSaving] = useState(false);
  const [showAddGradeForm, setShowAddGradeForm] = useState(false);
  const [newGradeTitle, setNewGradeTitle] = useState('');
  const [newGradeType, setNewGradeType] = useState<'exercice' | 'evaluation'>('exercice');
  const [newGradeScore, setNewGradeScore] = useState('20');
  const [addingGrade, setAddingGrade] = useState(false);
  const [gradeFeedback, setGradeFeedback] = useState<string | null>(null);
  const [editingTabResultId, setEditingTabResultId] = useState<string | null>(null);
  const [tabScoreInput, setTabScoreInput] = useState<string>('');
  const [tabSaving, setTabSaving] = useState(false);

  // Paramètres École & Quotas IA
  const currentSchool = schools[0] ?? null;
  const [nomEcole, setNomEcole] = useState(currentSchool?.nomEcole ?? '');
  const [codeEcole, setCodeEcole] = useState(currentSchool?.codeEcole ?? '');
  const [savingSchool, setSavingSchool] = useState(false);
  const [schoolMsg, setSchoolMsg] = useState<string | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  const [globalLimitInput, setGlobalLimitInput] = useState<string>(
    String(aiQuotaConfig?.defaultDailyLimit ?? DEFAULT_DAILY_AI_QUOTA)
  );
  const [savingGlobalQuota, setSavingGlobalQuota] = useState(false);
  const [globalQuotaMsg, setGlobalQuotaMsg] = useState<string | null>(null);
  const [customLimitDrafts, setCustomLimitDrafts] = useState<Record<string, string>>({});
  const [savingStudentQuotaId, setSavingStudentQuotaId] = useState<string | null>(null);
  const [localQuotaTick, setLocalQuotaTick] = useState(0);

  useEffect(() => {
    const refreshLocalQuotas = () => setLocalQuotaTick((n) => n + 1);
    window.addEventListener('focus', refreshLocalQuotas);
    window.addEventListener('storage', refreshLocalQuotas);
    return () => {
      window.removeEventListener('focus', refreshLocalQuotas);
      window.removeEventListener('storage', refreshLocalQuotas);
    };
  }, []);

  useEffect(() => {
    if (aiQuotaConfig?.defaultDailyLimit) {
      setGlobalLimitInput(String(aiQuotaConfig.defaultDailyLimit));
    }
  }, [aiQuotaConfig?.defaultDailyLimit]);

  const liveSelectedStudent = selectedStudent
    ? (students.find((s) => s.id === selectedStudent.id) ?? selectedStudent)
    : null;

  const openStudentModal = (st: Student) => {
    setSelectedStudent(st);
    setEditingResultId(null);
    setShowAddGradeForm(false);
    setGradeFeedback(null);
  };

  const triggerCopy = async (key: string, text: string) => {
    await copyToClipboard(text);
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 2200);
  };

  const getLinkedParentName = (st: Student): string | null => {
    if (st.parentNom && st.parentNom.trim()) return st.parentNom.trim();
    const linked = parents.find((p) => p.eleveId === st.id || (st.parentId && p.id === st.parentId));
    return linked?.nom?.trim() || null;
  };

  useEffect(() => {
    if (currentSchool) {
      setNomEcole(currentSchool.nomEcole);
      setCodeEcole(currentSchool.codeEcole);
    }
  }, [currentSchool?.id, currentSchool?.nomEcole, currentSchool?.codeEcole]);

  const stats = computeDashboardStats(students, ateliers, results);
  const pendingAteliers = ateliers.filter((a) => a.statut === 'en_attente');
  const publishedAteliers = ateliers.filter((a) => a.statut === 'publie');

  const filteredStudents = filterValidatedStudentsForProf(students, {
    searchQuery: studentSearch,
    classe: filterClasse,
    groupe: filterGroupe,
  });
  const hasActiveStudentFilter =
    Boolean(studentSearch.trim()) || filterClasse !== 'Toutes' || filterGroupe !== 'Tous';

  const handleResetStudentFilters = () => {
    setStudentSearch('');
    setFilterClasse('Toutes');
    setFilterGroupe('Tous');
  };

  const filteredResults = filterResultsForProf(
    results,
    students,
    filterClasse,
    filterGroupe,
    resultFilterType
  );
  const filteredResultsAverage =
    filteredResults.length > 0
      ? Math.round(
          (filteredResults.reduce((acc, r) => acc + (Number(r.score) || 0), 0) /
            filteredResults.length) *
            10
        ) / 10
      : 0;

  const handleSaveSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    setSchoolMsg(null);
    if (!nomEcole.trim() || !codeEcole.trim()) {
      setSchoolMsg('⚠️ Remplis le nom de l’école et le Code École secret.');
      return;
    }
    setSavingSchool(true);
    try {
      await onSaveSchool(nomEcole.trim(), codeEcole.trim(), currentSchool?.id);
      setSchoolMsg('✅ Paramètres de l’école sauvegardés dans Firestore en temps réel !');
    } catch (error) {
      setSchoolMsg(
        `⚠️ ${
          error instanceof Error && error.message
            ? error.message
            : 'Impossible d’enregistrer dans Firestore. Vérifie les règles Firebase.'
        }`
      );
    } finally {
      setSavingSchool(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* En-tête Espace Professeur */}
      <div className="bg-white rounded-3xl border border-amber-300 p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-amber-700 mb-1">
            🔐 Mode Professeur actif · Synchronisation Firestore temps réel
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
            Tableau de bord Professeur 🎓
          </h1>
          <DateDuJour/>;
        
          <p className="text-sm text-slate-600 mt-1">
            {currentSchool
              ? `École : ${currentSchool.nomEcole} · Code École : ${currentSchool.codeEcole}`
              : 'Configure ton École dans « Paramètres École » pour commencer.'}
          </p>
          {profEmail && (
            <p
              data-testid="prof-connected-email"
              className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800"
            >
              <span>📧 {t.profConnectedAs}</span>
              <span dir="ltr">{profEmail}</span>
            </p>
          )}
        </div>

        <button
          type="button"
          data-testid="prof-logout-btn"
          onClick={onExitProfMode}
          className="px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>{t.profLogoutBtn}</span>
        </button>
      </div>

      {/* Statistiques temps réel (4 colonnes) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-semibold text-slate-500">Total Élèves validés</p>
          <p className="font-display text-3xl font-extrabold text-blue-600 tabular-nums mt-1">
            {stats.totalEleves}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-semibold text-slate-500">Total Ateliers publiés</p>
          <p className="font-display text-3xl font-extrabold text-emerald-600 tabular-nums mt-1">
            {stats.totalAteliersPublies}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-semibold text-slate-500">Moyenne des scores</p>
          <p className="font-display text-3xl font-extrabold text-slate-900 tabular-nums mt-1">
            {stats.moyenneScores} <span className="text-base font-semibold text-slate-400">/20</span>
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-semibold text-slate-500">Validations en attente</p>
          <p className="font-display text-3xl font-extrabold text-amber-600 tabular-nums mt-1">
            {uniqueRequests.length + pendingAteliers.length}
          </p>
        </div>
      </div>

      {/* Sous-navigation Espace Prof */}
      <div
        role="tablist"
        aria-label="Sections Mode Prof"
        className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white border border-slate-200 rounded-2xl"
      >
        <button
          type="button"
          role="tab"
          aria-selected={section === 'dashboard'}
          onClick={() => setSection('dashboard')}
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-colors ${
            section === 'dashboard'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Users className="w-4 h-4" aria-hidden="true" />
          <span>Élèves ({effectiveTotalStudents})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={section === 'notes_informatique'}
          data-testid="prof-tab-notes-informatique"
          onClick={() => setSection('notes_informatique')}
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-colors ${
            section === 'notes_informatique'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <GraduationCap className="w-4 h-4" aria-hidden="true" />
          <span>Notes Informatique</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={section === 'results'}
          onClick={() => setSection('results')}
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-colors ${
            section === 'results'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <ClipboardList className="w-4 h-4" aria-hidden="true" />
          <span>Résultats ({results.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={section === 'scratch'}
          onClick={() => setSection('scratch')}
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-colors ${
            section === 'scratch'
              ? 'bg-orange-500 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <span aria-hidden="true">🐱</span>
          <span>Projets Scratch ({scratchProjects.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={section === 'jeux'}
          data-testid="prof-tab-jeux"
          onClick={() => setSection('jeux')}
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-colors ${
            section === 'jeux'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Gamepad2 className="w-4 h-4" aria-hidden="true" />
          <span>Jeux</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={section === 'requests'}
          onClick={() => setSection('requests')}
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-colors ${
            section === 'requests'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Clock className="w-4 h-4" aria-hidden="true" />
          <span>Demandes en attente ({uniqueRequests.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={section === 'ateliers'}
          onClick={() => setSection('ateliers')}
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-colors ${
            section === 'ateliers'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Wrench className="w-4 h-4" aria-hidden="true" />
          <span>Ateliers à valider ({pendingAteliers.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={section === 'ai_quotas'}
          data-testid="prof-tab-ai-quotas"
          onClick={() => setSection('ai_quotas')}
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-colors ${
            section === 'ai_quotas'
              ? 'bg-violet-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Bot className="w-4 h-4" aria-hidden="true" />
          <span>Quotas IA</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={section === 'settings'}
          onClick={() => setSection('settings')}
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-colors ${
            section === 'settings'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <SchoolIcon className="w-4 h-4" aria-hidden="true" />
          <span>Paramètres École</span>
        </button>
      </div>

      {/* SECTION 1 : LISTE DES ÉLÈVES VALIDÉS PAR CLASSE ET GROUPE */}
      {section === 'dashboard' && (
        <section className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-xl font-extrabold text-slate-900">
                {t.profValidatedStudentsTitle}
              </h2>
              <span
                data-testid="validated-students-count"
                className="inline-flex items-center px-3 py-1 rounded-xl bg-blue-50 border border-blue-200 text-xs font-extrabold text-blue-700"
              >
                {hasActiveStudentFilter
                  ? `${t.profFoundCount(filteredStudents.length)} · ${t.profValidatedCount(effectiveTotalStudents)}`
                  : t.profValidatedCount(effectiveTotalStudents)}
              </span>
            </div>

            {showDuplicatesMode ? (
              <button
                type="button"
                data-testid="back-to-all-students-btn"
                onClick={() => setShowDuplicatesMode(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Users className="w-4 h-4" aria-hidden="true" />
                <span>Retour à tous les élèves</span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="show-duplicates-btn"
                onClick={() => {
                  setShowDuplicatesMode(true);
                  if (hasMoreStudents && onLoadAllStudentsForDuplicates) {
                    void onLoadAllStudentsForDuplicates();
                  }
                }}
                className="px-4 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Users className="w-4 h-4" aria-hidden="true" />
                <span>Afficher les doublons</span>
              </button>
            )}
          </div>

          {showDuplicatesMode ? (
            <ProfDuplicatesPanel
              students={students}
              results={results}
              ateliers={ateliers}
              scratchProjects={scratchProjects}
              loading={loadingMoreStudents}
              onDeleteStudent={async (studentId) => {
                await onDeleteStudent(studentId);
                if (selectedStudent?.id === studentId) {
                  setSelectedStudent(null);
                }
              }}
            />
          ) : (
            <>
          {resetCodeError && (
            <div
              role="alert"
              data-testid="reset-student-code-error"
              className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-800"
            >
              <span>{resetCodeError}</span>
              <button
                type="button"
                onClick={() => setResetCodeError(null)}
                aria-label="Fermer l'erreur"
                className="p-1 rounded-lg text-rose-600 hover:bg-rose-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Barre de recherche instantanée + filtre par classe + groupe + bouton Effacer */}
          <div
            data-testid="validated-students-filter-bar"
            className="flex flex-col sm:flex-row sm:items-center gap-2.5"
          >
            <div className="relative flex-1 min-w-0">
              <Search
                className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder={t.profSearchStudentPlaceholder}
                aria-label={t.profSearchStudentPlaceholder}
                className="w-full ps-10 pe-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-sm font-medium text-slate-900"
              />
            </div>

            <select
              aria-label={t.profAllClasses}
              value={filterClasse}
              onChange={(e) => setFilterClasse(e.target.value as 'Toutes' | NiveauClasse)}
              className="w-full sm:w-auto px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-xs sm:text-sm font-bold text-slate-800"
            >
              <option value="Toutes">{t.profAllClasses}</option>
              {CLASSES.map((c) => (
                <option key={c} value={c}>
                  {lang === 'fr' ? formatNiveauOptionLabel(c) : formatLevelForLang(c, lang)}
                </option>
              ))}
            </select>

            <select
              aria-label={t.profAllGroups}
              value={filterGroupe}
              onChange={(e) => setFilterGroupe(e.target.value as 'Tous' | GroupeClasse)}
              className="w-full sm:w-auto px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-xs sm:text-sm font-bold text-slate-800"
            >
              <option value="Tous">{t.profAllGroups}</option>
              {GROUPES.map((g) => (
                <option key={g} value={g}>
                  {formatTargetGroupForLang(g === 'Groupe A' ? 'A' : 'B', lang)}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleResetStudentFilters}
              disabled={!hasActiveStudentFilter}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-45 disabled:hover:bg-white text-xs sm:text-sm font-bold text-slate-700 inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span>{t.profClearFilterBtn}</span>
            </button>
          </div>

          {filteredStudents.length === 0 ? (
            <div
              role="status"
              className="rounded-2xl bg-slate-50 border border-slate-200 p-8 text-center space-y-2"
            >
              <p className="text-sm font-bold text-slate-700">{t.profNoStudentFound}</p>
              {hasActiveStudentFilter && (
                <button
                  type="button"
                  onClick={handleResetStudentFilters}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors"
                >
                  {t.profClearFilterBtn}
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-bold text-slate-500">
                    <th className="py-3 pe-3 text-start">Photo</th>
                    <th className="py-3 px-3 text-start">Prénom</th>
                    <th className="py-3 px-3 text-start">Classe</th>
                    <th className="py-3 px-3 text-start">Groupe</th>
                    <th className="py-3 px-3 text-start">Code Élève</th>
                    <th className="py-3 px-3 text-start">Parent lié</th>
                    <th className="py-3 ps-3 text-end">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents
                    .slice((studentPage - 1) * 20, studentPage * 20)
                    .map((st) => {
                    const linkedParentName = getLinkedParentName(st);
                    const codeCopied = copiedKey === `code-${st.id}`;
                    const msgCopied = copiedKey === `msg-${st.id}`;
                    const isRegenerating = regenBusyId === st.id;
                    const { frenchFullName, arabicFullName } = formatProfStudentNames(st);
                    const rowSummary = computeStudentStatsAndBadges(
                      st,
                      results,
                      ateliers,
                      scratchProjects
                    );
                    return (
                      <tr key={st.id} className="hover:bg-slate-50/70 align-middle">
                        <td className="py-3.5 pe-3">
                          <div
                            aria-hidden="true"
                            className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-2xl shrink-0"
                          >
                            {getAvatarEmoji(st.avatar)}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <div className="font-bold text-slate-900 flex flex-wrap items-center gap-1.5">
                            <span dir="ltr" className="tracking-wide">
                              {frenchFullName}
                            </span>
                            {arabicFullName && (
                              <span dir="rtl" className="text-xs font-semibold text-slate-500">
                                ({arabicFullName})
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500">
                            {st.classe} · {formatFrenchNumber(rowSummary.totalPoints)} pts
                            {st.derniereActivite ? ` · ${formatShortDate(st.derniereActivite)}` : ''}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 font-semibold text-slate-800 whitespace-nowrap">
                          {st.classe}
                        </td>
                        <td className="py-3.5 px-3 text-slate-600 whitespace-nowrap">
                          {st.groupe}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          {st.codeEleve ? (
                            <div className="inline-flex items-center gap-2">
                              <span className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-300 font-mono text-sm sm:text-base font-extrabold text-amber-950 tracking-wider">
                                {st.codeEleve}
                              </span>
                              <button
                                type="button"
                                onClick={() => triggerCopy(`code-${st.id}`, st.codeEleve!)}
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition-colors ${
                                  codeCopied
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                                }`}
                              >
                                {codeCopied ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Copié</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Copier</span>
                                  </>
                                )}
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs italic text-slate-400">
                              À générer (prochaine connexion)
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          {linkedParentName ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                              <span aria-hidden="true">👨‍👩‍👧</span>
                              <span>{linkedParentName}</span>
                            </span>
                          ) : (
                            <span className="text-xs italic text-slate-400">Pas encore lié</span>
                          )}
                        </td>
                        <td className="py-3.5 pl-3 text-right">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            {st.codeEleve && (
                              <button
                                type="button"
                                onClick={() =>
                                  triggerCopy(
                                    `msg-${st.id}`,
                                    buildParentShareMessage(st.prenom, st.codeEleve!)
                                  )
                                }
                                title="Copier le message prêt à envoyer au parent"
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                                  msgCopied
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200'
                                }`}
                              >
                                {msgCopied ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Message copié</span>
                                  </>
                                ) : (
                                  <>
                                    <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Copier le message pour le parent</span>
                                  </>
                                )}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isRegenerating}
                              onClick={async () => {
                                setRegenBusyId(st.id);
                                try {
                                  await onRegenerateStudentCode(st);
                                } finally {
                                  setRegenBusyId(null);
                                }
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 disabled:opacity-50 text-amber-900 border border-amber-200 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <RefreshCw
                                className={`w-3.5 h-3.5 ${isRegenerating ? 'animate-spin' : ''}`}
                                aria-hidden="true"
                              />
                              <span>
                                {st.codeEleve ? 'Régénérer le code' : 'Générer le code'}
                              </span>
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                data-testid={`reset-student-code-btn-${st.id}`}
                                disabled={resetCodeBusyId === st.id}
                                onClick={() => void handleResetStudentLoginCode(st)}
                                title="Réinitialiser le code personnel de connexion Robotix de l'élève"
                                className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 disabled:opacity-50 text-indigo-800 border border-indigo-200 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
                              >
                                <KeyRound
                                  className={`w-3.5 h-3.5 ${resetCodeBusyId === st.id ? 'animate-pulse' : ''}`}
                                  aria-hidden="true"
                                />
                                <span>Réinitialiser le code</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openStudentModal(st)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-xs font-bold text-slate-700 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Détail</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setStudentToDelete(st)}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <span>🗑️ Supprimer</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* Pagination 20 élèves par page */}
              {(filteredStudents.length > 20 || hasMoreStudents) && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 mt-3 border-t border-slate-100">
                  <span className="text-xs font-bold text-slate-500">
                    Affichage {(studentPage - 1) * 20 + 1}–
                    {Math.min(studentPage * 20, filteredStudents.length)} sur{' '}
                    {filteredStudents.length} élèves chargés
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={studentPage <= 1}
                      onClick={() => setStudentPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 text-xs font-bold"
                    >
                      Précédent
                    </button>
                    <span className="text-xs font-extrabold text-slate-700 px-1 tabular-nums">
                      Page {studentPage} / {Math.max(1, Math.ceil(filteredStudents.length / 20))}
                    </span>
                    <button
                      type="button"
                      disabled={studentPage >= Math.ceil(filteredStudents.length / 20)}
                      onClick={() => setStudentPage((p) => p + 1)}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 text-xs font-bold"
                    >
                      Suivant
                    </button>
                    {hasMoreStudents && onLoadMoreStudents && (
                      <button
                        type="button"
                        disabled={loadingMoreStudents}
                        onClick={() => void onLoadMoreStudents()}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-extrabold"
                      >
                        {loadingMoreStudents ? 'Chargement…' : 'Charger 20 élèves suivants'}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
            </>
          )}
        </section>
      )}

      {/* SECTION 1A : NOTES INFORMATIQUE (S1 / S2 + HISTORIQUE + RÉINITIALISATION CODE) */}
      {section === 'notes_informatique' && (
        <ProfInformatiqueNotesSection students={students} isAdmin={isAdmin} />
      )}

      {/* SECTION 1B : RÉSULTATS DES ÉVALUATIONS ET EXERCICES FILTRÉS PAR CLASSE ET GROUPE */}
      {section === 'results' && (
        <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-extrabold text-slate-900">
                📊 Résultats des Évaluations &amp; Exercices
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {filteredResults.length}{' '}
                {filteredResults.length > 1 ? 'résultats affichés' : 'résultat affiché'} · Moyenne
                du filtre :{' '}
                <strong className="font-mono text-blue-600">
                  {formatFrenchNumber(filteredResultsAverage)}/20
                </strong>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                aria-label="Filtrer les résultats par classe"
                value={filterClasse}
                onChange={(e) => setFilterClasse(e.target.value as 'Toutes' | NiveauClasse)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-800"
              >
                <option value="Toutes">Toutes les classes</option>
                {CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filtrer les résultats par groupe"
                value={filterGroupe}
                onChange={(e) => setFilterGroupe(e.target.value as 'Tous' | GroupeClasse)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-800"
              >
                <option value="Tous">Tous les groupes</option>
                {GROUPES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filtrer par type d'activité"
                value={resultFilterType}
                onChange={(e) =>
                  setResultFilterType(e.target.value as 'tous' | 'evaluation' | 'exercice')
                }
                className="px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-800"
              >
                <option value="tous">Tous types</option>
                <option value="evaluation">Évaluations uniquement</option>
                <option value="exercice">Exercices uniquement</option>
              </select>
            </div>
          </div>

          {filteredResults.length === 0 ? (
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-8 text-center text-sm text-slate-500">
              Aucun résultat trouvé pour cette Classe et ce Groupe.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-bold text-slate-500">
                    <th className="py-3 pr-4">Élève</th>
                    <th className="py-3 px-3">Classe / Groupe</th>
                    <th className="py-3 px-3">Leçon</th>
                    <th className="py-3 px-3">Type</th>
                    <th className="py-3 px-3">Note /20</th>
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 pl-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredResults.map((res) => {
                    const st = students.find((s) => s.id === res.studentId);
                    const studentName = st ? `${st.prenom} ${st.nom}`.trim() : 'Élève';
                    const lessonTitle =
                      res.titre ||
                      lessons.find((l) => l.id === res.lessonId)?.titre ||
                      'Leçon ROBOTIX';
                    const classe = res.classe ?? st?.classe ?? '—';
                    const groupe = res.groupe ?? st?.groupe ?? '—';
                    const isEditingTabRow = editingTabResultId === res.id;
                    return (
                      <tr key={res.id} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-4 font-bold text-slate-900 whitespace-nowrap">
                          {st ? (
                            <>
                              <span className="mr-2" aria-hidden="true">
                                {getAvatarEmoji(st.avatar)}
                              </span>
                              {st.prenom} {st.nom}
                            </>
                          ) : (
                            'Élève'
                          )}
                        </td>
                        <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                          {classe} · {groupe}
                        </td>
                        <td className="py-3 px-3 font-medium text-slate-800">{lessonTitle}</td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`px-2.5 py-0.5 rounded-lg text-xs font-bold ${
                              res.type === 'evaluation'
                                ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            }`}
                          >
                            {res.type === 'evaluation' ? '🎯 Évaluation' : '🧩 Exercice'}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-blue-600 tabular-nums whitespace-nowrap">
                          {isEditingTabRow ? (
                            <div className="inline-flex items-center gap-1.5">
                              <input
                                type="number"
                                min={0}
                                max={20}
                                step={0.5}
                                aria-label={`Modifier la note de ${studentName}`}
                                value={tabScoreInput}
                                onChange={(e) => setTabScoreInput(e.target.value)}
                                className="w-16 px-2 py-1 rounded-lg border border-blue-300 bg-white text-slate-900 text-xs font-mono font-bold"
                              />
                              <span className="text-xs text-slate-500">/20</span>
                            </div>
                          ) : (
                            `${formatFrenchNumber(res.score)} / 20`
                          )}
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-500 whitespace-nowrap">
                          {formatShortDate(res.date)}
                        </td>
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {isEditingTabRow ? (
                              <>
                                <button
                                  type="button"
                                  disabled={tabSaving}
                                  onClick={async () => {
                                    const parsed = Number(tabScoreInput.replace(',', '.'));
                                    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 20) return;
                                    setTabSaving(true);
                                    try {
                                      await onUpdateResultScore({ resultId: res.id, score: parsed });
                                      setEditingTabResultId(null);
                                    } finally {
                                      setTabSaving(false);
                                    }
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1"
                                >
                                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Valider</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={tabSaving}
                                  onClick={() => setEditingTabResultId(null)}
                                  className="px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                                >
                                  Annuler
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingTabResultId(res.id);
                                    setTabScoreInput(String(res.score));
                                  }}
                                  aria-label={`Modifier la note de ${studentName} pour ${lessonTitle}`}
                                  className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                                >
                                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Modifier</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setResultToDelete({
                                      result: res,
                                      studentName,
                                      lessonTitle,
                                    })
                                  }
                                  aria-label={`Supprimer le résultat de ${studentName} pour ${lessonTitle}`}
                                  className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                                >
                                  <span>🗑️ Supprimer</span>
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* SECTION 1C : PROJETS SCRATCH & EXERCICES SCRATCH */}
      {section === 'scratch' && (
        <ProfScratchSection
          school={currentSchool}
          scratchExercises={scratchExercises}
          scratchProjects={scratchProjects}
          onCreateScratchExercise={onCreateScratchExercise}
          onDeleteScratchExercise={onDeleteScratchExercise}
          onReviewScratchProject={onReviewScratchProject}
          onDeleteScratchProject={onDeleteScratchProject}
          onPreviewAsStudent={onPreviewScratchAsStudent}
        />
      )}

      {/* SECTION 1D : CONTRÔLE DES JEUX PRIMAIRE & SEUILS XP */}
      {section === 'jeux' && (
        <ProfJeuxSection
          settings={primaireJeuxSettings ?? createDefaultJeuxSettingsMap()}
          studentPointsList={students.map(
            (st) => computeStudentStatsAndBadges(st, results, ateliers, scratchProjects).totalPoints
          )}
          totalStudents={students.length}
          onSaveSetting={onSaveJeuSetting ?? (() => {})}
          onBulkSetLocked={onBulkUpdateJeux ?? (() => {})}
        />
      )}

      {/* SECTION 2 : DEMANDES EN ATTENTE (TEMPS RÉEL) */}
      {section === 'requests' && (
        <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
          <div>
            <h2 className="font-display text-xl font-extrabold text-slate-900">
              📩 Demandes d&apos;accès en attente
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Dès qu&apos;un élève envoie son inscription, elle apparaît ici instantanément.
            </p>
          </div>

          {uniqueRequests.length === 0 ? (
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-8 text-center">
              <div className="text-4xl mb-2">✅</div>
              <p className="font-bold text-slate-800">Aucune demande en attente</p>
              <p className="text-sm text-slate-500 mt-1">
                Toutes les demandes d&apos;inscription ont été traitées !
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {uniqueRequests.map((req) => (
                <div
                  key={req.id}
                  className="rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 bg-slate-50/50"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-3xl shrink-0">
                      {getAvatarEmoji(req.avatar)}
                    </div>
                    <div>
                      <p className="font-display text-lg font-extrabold text-slate-900 flex flex-wrap items-center gap-1.5">
                        <span dir="ltr">{formatProfStudentNames(req).frenchFullName}</span>
                        {formatProfStudentNames(req).arabicFullName && (
                          <span dir="rtl" className="text-sm font-semibold text-slate-500">
                            ({formatProfStudentNames(req).arabicFullName})
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-600">
                        {req.classe} · {req.groupe} · Code saisi :{' '}
                        <span className="font-mono font-bold">{req.codeEcole}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={actionBusyId === req.id}
                      onClick={async () => {
                        setActionBusyId(req.id);
                        try {
                          await onAcceptRequest(req, req.duplicateIds);
                        } finally {
                          setActionBusyId(null);
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>Accepter</span>
                    </button>
                    <button
                      type="button"
                      disabled={actionBusyId === req.id}
                      onClick={async () => {
                        setActionBusyId(req.id);
                        try {
                          await onRefuseRequest(req.id, req.duplicateIds);
                        } finally {
                          setActionBusyId(null);
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                      <span>Refuser</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* SECTION 3 : ATELIERS À VALIDER & GESTION DE TOUS LES ATELIERS */}
      {section === 'ateliers' && (
        <div className="space-y-6">
          <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <h2 className="font-display text-xl font-extrabold text-slate-900">
              🕒 Ateliers à valider ({pendingAteliers.length})
            </h2>

            {pendingAteliers.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">
                Aucun projet en attente de validation.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {pendingAteliers.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-amber-200 bg-amber-50/30 overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
                        {sanitizeSafeUrl(item.photo_URL, { allowSafeDataUrl: true }) ? (
                          <img
                            src={sanitizeSafeUrl(item.photo_URL, { allowSafeDataUrl: true })}
                            alt={item.titre}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-blue-50 to-indigo-100 flex flex-col items-center justify-center p-4 text-center">
                            <FileText className="w-10 h-10 text-blue-600 mb-1.5" aria-hidden="true" />
                            <p className="text-xs font-bold text-slate-700 truncate max-w-full">
                              {item.fichier_nom || 'Fichier joint'}
                            </p>
                          </div>
                        )}
                      </div>
                      <div className="p-4">
                        <p className="text-xs text-slate-500">
                          {item.prenom} {item.nom} · {item.classe} · {item.groupe}
                        </p>
                        <h3 className="font-display text-lg font-extrabold text-slate-900 mt-1">
                          {item.titre}
                        </h3>
                        <p className="text-sm text-slate-600 mt-1">{item.description}</p>
                        {sanitizeSafeUrl(item.fichier_URL, {
                          allowSafeDataUrl: true,
                          allowBinaryDownloadDataUrl: true,
                        }) && (
                          <a
                            href={sanitizeSafeUrl(item.fichier_URL, {
                              allowSafeDataUrl: true,
                              allowBinaryDownloadDataUrl: true,
                            })}
                            download={item.fichier_nom || 'projet_robotix'}
                            rel="noopener noreferrer"
                            className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-xs font-bold"
                          >
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                            <span className="truncate max-w-[220px]">
                              {item.fichier_nom || 'Télécharger le fichier'}
                            </span>
                          </a>
                        )}
                      </div>
                    </div>
                    <div className="p-4 border-t border-amber-100 flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onPublishAtelier(item)}
                        className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                      >
                        <Check className="w-4 h-4" aria-hidden="true" />
                        <span>Publier</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteAtelier(item.id)}
                        className="flex-1 py-2 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center justify-center gap-1.5"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                        <span>Refuser</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <h2 className="font-display text-xl font-extrabold text-slate-900">
              🌟 Tous les ateliers publiés ({publishedAteliers.length})
            </h2>

            {publishedAteliers.length === 0 ? (
              <p className="text-sm text-slate-500 py-2">Aucun atelier publié pour l&apos;instant.</p>
            ) : (
              <div className="space-y-3">
                {publishedAteliers.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      {sanitizeSafeUrl(item.photo_URL, { allowSafeDataUrl: true }) ? (
                        <img
                          src={sanitizeSafeUrl(item.photo_URL, { allowSafeDataUrl: true })}
                          alt={item.titre}
                          referrerPolicy="no-referrer"
                          className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0 bg-slate-100"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-xl border border-blue-200 bg-blue-50 shrink-0 flex items-center justify-center">
                          <FileText className="w-7 h-7 text-blue-600" aria-hidden="true" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">
                          {item.projetSemaine ? '⭐ ' : ''}
                          {item.titre}
                        </p>
                        <p className="text-xs text-slate-500">
                          {item.prenom} {item.nom} · {item.classe} · {item.groupe} · ❤️ {item.likes}
                        </p>
                        {sanitizeSafeUrl(item.fichier_URL, {
                          allowSafeDataUrl: true,
                          allowBinaryDownloadDataUrl: true,
                        }) && (
                          <a
                            href={sanitizeSafeUrl(item.fichier_URL, {
                              allowSafeDataUrl: true,
                              allowBinaryDownloadDataUrl: true,
                            })}
                            download={item.fichier_nom || 'projet_robotix'}
                            rel="noopener noreferrer"
                            className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline"
                          >
                            <Download className="w-3 h-3" aria-hidden="true" />
                            <span>{item.fichier_nom || 'Télécharger le fichier'}</span>
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleProjetSemaine(item)}
                        className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap ${
                          item.projetSemaine
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200'
                        }`}
                      >
                        <Star className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {item.projetSemaine ? 'Projet semaine ⭐' : 'Élire Projet semaine'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteAtelier(item.id)}
                        className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Supprimer ce projet</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SECTION 3B : QUOTAS ASSISTANT IA PAR ÉLÈVE & CONFIGURATION ADMIN */}
      {section === 'ai_quotas' && (
        <div className="space-y-6">
          <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-extrabold text-slate-900 flex items-center gap-2">
                  <Bot className="w-5 h-5 text-violet-600" aria-hidden="true" />
                  <span>Quota journalier de l&apos;Assistant IA</span>
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-1">
                  Chaque élève reçoit par défaut{' '}
                  <strong>{aiQuotaConfig?.defaultDailyLimit ?? DEFAULT_DAILY_AI_QUOTA} questions/jour</strong>{' '}
                  (réinitialisation automatique à minuit, heure Africa/Casablanca).
                </p>
              </div>

              {isAdmin ? (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!onSaveGlobalAiDailyLimit) return;
                    const parsed = Math.trunc(Number(globalLimitInput));
                    if (
                      !Number.isFinite(parsed) ||
                      parsed < MIN_DAILY_AI_QUOTA ||
                      parsed > MAX_DAILY_AI_QUOTA
                    ) {
                      setGlobalQuotaMsg(
                        `⚠️ Indique un nombre entre ${MIN_DAILY_AI_QUOTA} et ${MAX_DAILY_AI_QUOTA}.`
                      );
                      return;
                    }
                    setSavingGlobalQuota(true);
                    setGlobalQuotaMsg(null);
                    try {
                      await onSaveGlobalAiDailyLimit(parsed);
                      setGlobalQuotaMsg(
                        `✅ Quota par défaut mis à jour à ${parsed} question${parsed > 1 ? 's' : ''}/jour.`
                      );
                    } catch (err) {
                      setGlobalQuotaMsg(
                        `⚠️ ${err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.'}`
                      );
                    } finally {
                      setSavingGlobalQuota(false);
                    }
                  }}
                  className="flex flex-wrap items-center gap-2"
                >
                  <label htmlFor="admin-global-ai-quota" className="text-xs font-bold text-slate-700">
                    Limite par jour :
                  </label>
                  <input
                    id="admin-global-ai-quota"
                    data-testid="admin-global-ai-quota-input"
                    type="number"
                    min={MIN_DAILY_AI_QUOTA}
                    max={MAX_DAILY_AI_QUOTA}
                    value={globalLimitInput}
                    onChange={(e) => setGlobalLimitInput(e.target.value)}
                    className="w-20 px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-violet-500 text-sm font-mono font-bold text-slate-900"
                  />
                  <button
                    type="submit"
                    data-testid="admin-save-global-ai-quota-btn"
                    disabled={savingGlobalQuota}
                    className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{savingGlobalQuota ? 'Sauvegarde…' : 'Enregistrer'}</span>
                  </button>
                </form>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-600">
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Modification réservée à l&apos;Admin</span>
                </span>
              )}
            </div>

            {globalQuotaMsg && (
              <div
                role="status"
                className="rounded-xl bg-violet-50 border border-violet-200 px-3.5 py-2 text-xs font-bold text-violet-900"
              >
                {globalQuotaMsg}
              </div>
            )}
          </section>

          <section className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display text-lg font-extrabold text-slate-900">
                Suivi de consommation IA par élève ({filteredStudents.length})
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder={t.profSearchStudentPlaceholder}
                  aria-label={t.profSearchStudentPlaceholder}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-medium text-slate-900"
                />
                <select
                  aria-label={t.profAllClasses}
                  value={filterClasse}
                  onChange={(e) => setFilterClasse(e.target.value as 'Toutes' | NiveauClasse)}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-800"
                >
                  <option value="Toutes">{t.profAllClasses}</option>
                  {CLASSES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredStudents.length === 0 ? (
              <p className="text-sm text-slate-500 py-4 text-center">{t.profNoStudentFound}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-start border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-bold text-slate-500">
                      <th className="py-3 pe-3 text-start">Élève</th>
                      <th className="py-3 px-3 text-start">Classe / Groupe</th>
                      <th className="py-3 px-3 text-start">Utilisées aujourd&apos;hui</th>
                      <th className="py-3 px-3 text-start">Restantes</th>
                      <th className="py-3 px-3 text-start">Dernière utilisation</th>
                      {isAdmin && <th className="py-3 ps-3 text-end">Limite personnalisée (Admin)</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStudents.map((st) => {
                      void localQuotaTick;
                      const now = new Date();
                      const rec =
                        studentAiQuotas.find((q) => q.studentId === st.id || q.id === st.id) ??
                        null;
                      const firestoreStatus = computeAiQuotaStatus(rec, aiQuotaConfig, now);
                      const localEntry = readLocalAiQuotaEntry(st, now, firestoreStatus.limit);
                      const qStatus = mergeAiQuotaWithLocal(firestoreStatus, localEntry);
                      const draftVal =
                        customLimitDrafts[st.id] ??
                        (rec?.customLimit !== null && rec?.customLimit !== undefined
                          ? String(rec.customLimit)
                          : '');
                      const isBusy = savingStudentQuotaId === st.id;
                      const lastUsedLabel = qStatus.lastUsedAt
                        ? new Intl.DateTimeFormat('fr-FR', {
                            timeZone: 'Africa/Casablanca',
                            dateStyle: 'short',
                            timeStyle: 'short',
                          }).format(new Date(qStatus.lastUsedAt))
                        : qStatus.used > 0
                          ? "Aujourd'hui"
                          : 'Jamais';

                      return (
                        <tr key={st.id} data-testid={`prof-ai-quota-row-${st.id}`} className="hover:bg-slate-50/70">
                          <td className="py-3 pe-3 font-bold text-slate-900 whitespace-nowrap">
                            <span className="me-2" aria-hidden="true">
                              {getAvatarEmoji(st.avatar)}
                            </span>
                            {st.prenom} {st.nom}
                          </td>
                          <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                            {st.classe} · {st.groupe}
                          </td>
                          <td className="py-3 px-3 font-mono font-bold text-slate-800 tabular-nums whitespace-nowrap">
                            {qStatus.used} / {qStatus.limit}
                            {qStatus.hasCustomLimit && (
                              <span className="ms-1.5 text-[10px] font-sans font-bold px-1.5 py-0.5 rounded bg-violet-50 text-violet-700 border border-violet-200">
                                Perso
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-extrabold tabular-nums ${
                                qStatus.remaining <= 0
                                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                  : qStatus.remaining <= 2
                                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                    : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              }`}
                            >
                              {qStatus.remaining} / {qStatus.limit}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-xs text-slate-500 whitespace-nowrap">
                            {lastUsedLabel}
                          </td>
                          {isAdmin && (
                            <td className="py-3 ps-3 text-end whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <input
                                  type="number"
                                  min={MIN_DAILY_AI_QUOTA}
                                  max={MAX_DAILY_AI_QUOTA}
                                  placeholder={String(aiQuotaConfig?.defaultDailyLimit ?? DEFAULT_DAILY_AI_QUOTA)}
                                  aria-label={`Limite IA personnalisée pour ${st.prenom} ${st.nom}`}
                                  value={draftVal}
                                  onChange={(e) =>
                                    setCustomLimitDrafts((prev) => ({
                                      ...prev,
                                      [st.id]: e.target.value,
                                    }))
                                  }
                                  className="w-16 px-2 py-1 rounded-lg border border-slate-300 bg-white text-xs font-mono font-bold text-slate-900"
                                />
                                <button
                                  type="button"
                                  disabled={isBusy || !onSaveStudentAiCustomLimit}
                                  onClick={async () => {
                                    if (!onSaveStudentAiCustomLimit) return;
                                    const trimmed = draftVal.trim();
                                    const nextLimit = trimmed === '' ? null : Math.trunc(Number(trimmed));
                                    if (
                                      nextLimit !== null &&
                                      (!Number.isFinite(nextLimit) ||
                                        nextLimit < MIN_DAILY_AI_QUOTA ||
                                        nextLimit > MAX_DAILY_AI_QUOTA)
                                    ) {
                                      return;
                                    }
                                    setSavingStudentQuotaId(st.id);
                                    try {
                                      await onSaveStudentAiCustomLimit(st.id, nextLimit);
                                    } finally {
                                      setSavingStudentQuotaId(null);
                                    }
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-xs font-bold"
                                >
                                  OK
                                </button>
                                {qStatus.hasCustomLimit && (
                                  <button
                                    type="button"
                                    disabled={isBusy || !onSaveStudentAiCustomLimit}
                                    onClick={async () => {
                                      if (!onSaveStudentAiCustomLimit) return;
                                      setSavingStudentQuotaId(st.id);
                                      try {
                                        await onSaveStudentAiCustomLimit(st.id, null);
                                        setCustomLimitDrafts((prev) => ({
                                          ...prev,
                                          [st.id]: '',
                                        }));
                                      } finally {
                                        setSavingStudentQuotaId(null);
                                      }
                                    }}
                                    className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                                  >
                                    Défaut
                                  </button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* SECTION 4 : PARAMÈTRES ÉCOLE (Firestore "schools") */}
      {section === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <section className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-5">
            <div>
              <h2 className="font-display text-xl font-extrabold text-slate-900">
                🏫 Paramètres de mon École
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Crée ton École et définis ton Code École secret (tu peux le modifier à tout moment).
                Partage ce code avec tes élèves pour qu&apos;ils puissent s&apos;identifier.
              </p>
            </div>

            {schoolMsg && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-sm font-semibold text-slate-800">
                {schoolMsg}
              </div>
            )}

            <form onSubmit={handleSaveSchool} className="space-y-4">
              <div>
                <label htmlFor="prof-school-name" className="block text-sm font-bold text-slate-700 mb-1.5">
                  Nom de l&apos;école
                </label>
                <input
                  id="prof-school-name"
                  type="text"
                  required
                  value={nomEcole}
                  onChange={(e) => setNomEcole(e.target.value)}
                  placeholder="Ex : École Primaire Al Amal - Fès"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-sm font-semibold"
                />
              </div>

              <div>
                <label htmlFor="prof-school-code" className="block text-sm font-bold text-slate-700 mb-1.5">
                  Code École secret
                </label>
                <input
                  id="prof-school-code"
                  type="text"
                  required
                  value={codeEcole}
                  onChange={(e) => setCodeEcole(e.target.value)}
                  placeholder="Ex : ROBOTIX-FEZ-2026"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none font-mono uppercase tracking-wider text-sm font-bold"
                />
              </div>

              <button
                type="submit"
                disabled={savingSchool}
                className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center gap-2 shadow-sm"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>{savingSchool ? 'Sauvegarde…' : 'Enregistrer dans Firestore'}</span>
              </button>
            </form>
          </section>

          <aside className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 flex flex-col justify-between space-y-5">
            <div>
              <h3 className="font-display text-lg font-extrabold text-slate-900 mb-3">
                🚀 Guide rapide Professeur
              </h3>
              <ol className="space-y-3 text-sm text-slate-600">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-bold text-blue-600">01.</span>
                  <span>
                    Enregistre ton <strong>Nom d&apos;école</strong> et ton{' '}
                    <strong>Code École secret</strong> pour ouvrir les inscriptions élèves.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-bold text-blue-600">02.</span>
                  <span>
                    Valide les nouveaux élèves en un clic dans{' '}
                    <strong>Demandes en attente</strong> : ils accèdent aussitôt à ROBOTIX.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-bold text-blue-600">03.</span>
                  <span>
                    Ouvre l&apos;onglet <strong>Leçons</strong> pour créer des cours (CP à 6ème),
                    générer des résumés ou quiz automatiquement en brouillon, puis publier !
                  </span>
                </li>
              </ol>
            </div>

            <div className="rounded-2xl bg-blue-50 border border-blue-200 p-4">
              <p className="text-xs font-semibold text-blue-700 mb-1">
                Code École actuellement actif
              </p>
              <p className="font-mono text-lg font-extrabold text-blue-950 tracking-wider">
                {currentSchool?.codeEcole || 'Non configuré'}
              </p>
            </div>
          </aside>
        </div>
      )}

      {/* MODAL DÉTAIL ÉLÈVE */}
      {liveSelectedStudent &&
        (() => {
          const modalSummary = computeStudentStatsAndBadges(
            liveSelectedStudent,
            results,
            ateliers,
            scratchProjects
          );
          const studentFullName = `${liveSelectedStudent.prenom} ${liveSelectedStudent.nom}`.trim();
          return (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="student-detail-title"
              className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
            >
              <div className="bg-white rounded-3xl border border-slate-200 max-w-xl w-full p-5 sm:p-7 space-y-5 shadow-xl my-4 max-h-[92vh] overflow-y-auto">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-center text-4xl shrink-0">
                      {getAvatarEmoji(liveSelectedStudent.avatar)}
                    </div>
                    <div>
                      <h3
                        id="student-detail-title"
                        className="font-display text-xl font-extrabold text-slate-900 uppercase"
                      >
                        {studentFullName}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {liveSelectedStudent.classe} · {liveSelectedStudent.groupe} ·{' '}
                        {modalSummary.levelInfo.emoji} {modalSummary.levelInfo.nom}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Fermer le détail"
                    onClick={() => setSelectedStudent(null)}
                    className="p-2 rounded-xl hover:bg-slate-100 text-slate-500"
                  >
                    <X className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>

                {liveSelectedStudent.codeEleve && (
                  <div className="rounded-2xl bg-amber-50 border border-amber-300 p-3.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-bold text-amber-900">🔑 Code Secret Parent</p>
                      <p className="font-mono text-base font-extrabold text-amber-950 tracking-wider">
                        {liveSelectedStudent.codeEleve}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        triggerCopy(
                          `modal-code-${liveSelectedStudent.id}`,
                          liveSelectedStudent.codeEleve!
                        )
                      }
                      className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {copiedKey === `modal-code-${liveSelectedStudent.id}` ? 'Copié' : 'Copier'}
                      </span>
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2 sm:gap-3 text-center">
                  <div className="rounded-2xl bg-blue-50 p-2.5 sm:p-3">
                    <p className="text-[11px] font-semibold text-blue-700">Points</p>
                    <p
                      data-testid="modal-student-points"
                      className="font-display text-xl sm:text-2xl font-extrabold text-blue-700 tabular-nums whitespace-nowrap"
                    >
                      {formatFrenchNumber(modalSummary.totalPoints)}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-amber-50 p-2.5 sm:p-3">
                    <p className="text-[11px] font-semibold text-amber-800">Badges</p>
                    <p
                      data-testid="modal-student-badges"
                      className="font-display text-xl sm:text-2xl font-extrabold text-amber-700 tabular-nums whitespace-nowrap"
                    >
                      {modalSummary.unlockedBadges.length}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-emerald-50 p-2.5 sm:p-3">
                    <p className="text-[11px] font-semibold text-emerald-800">Moyenne</p>
                    <p
                      data-testid="modal-student-average"
                      className="font-display text-lg sm:text-2xl font-extrabold text-emerald-700 tabular-nums whitespace-nowrap"
                    >
                      {modalSummary.formattedAverage}
                    </p>
                  </div>
                </div>

                {(() => {
                  void localQuotaTick;
                  const now = new Date();
                  const modalQuotaRec =
                    studentAiQuotas.find(
                      (q) => q.studentId === liveSelectedStudent.id || q.id === liveSelectedStudent.id
                    ) ?? null;
                  const firestoreModalQuota = computeAiQuotaStatus(modalQuotaRec, aiQuotaConfig, now);
                  const localEntry = readLocalAiQuotaEntry(
                    liveSelectedStudent,
                    now,
                    firestoreModalQuota.limit
                  );
                  const modalQuota = mergeAiQuotaWithLocal(firestoreModalQuota, localEntry);
                  const lastUsed = modalQuota.lastUsedAt
                    ? new Intl.DateTimeFormat('fr-FR', {
                        timeZone: 'Africa/Casablanca',
                        dateStyle: 'short',
                        timeStyle: 'short',
                      }).format(new Date(modalQuota.lastUsedAt))
                    : modalQuota.used > 0
                      ? "Aujourd'hui"
                      : 'Jamais';
                  return (
                    <div className="rounded-2xl bg-violet-50/70 border border-violet-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-violet-900">
                        🤖 Assistant IA aujourd&apos;hui : {modalQuota.used}/{modalQuota.limit} utilisées ({modalQuota.remaining}/{modalQuota.limit} restante{modalQuota.remaining > 1 ? 's' : ''})
                      </span>
                      <span className="text-violet-700 font-medium">
                        Dernière utilisation : {lastUsed}
                      </span>
                    </div>
                  );
                })()}

                {/* Badges obtenus */}
                <div>
                  <h4 className="text-xs font-bold text-slate-600 mb-2">
                    Badges obtenus ({modalSummary.unlockedBadges.length})
                  </h4>
                  {modalSummary.unlockedBadges.length === 0 ? (
                    <p className="text-xs text-slate-500">Aucun badge encore gagné.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {modalSummary.unlockedBadges.map((badge) => (
                        <span
                          key={badge.id}
                          data-testid={`modal-badge-unlocked-${badge.id}`}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200/80 text-xs font-bold text-slate-800 inline-flex items-center gap-1"
                        >
                          <span aria-hidden="true">{badge.emoji}</span>
                          <span>{badge.nom}</span>
                          {badge.unlockedAt && (
                            <span className="text-[10px] font-semibold text-slate-500">
                              · {formatShortDate(badge.unlockedAt)}
                            </span>
                          )}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Historique des notes + Ajout / Modification / Suppression */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-slate-600">
                      Historique des notes ({modalSummary.sortedResults.length})
                    </h4>
                    <button
                      type="button"
                      data-testid="modal-add-grade-toggle"
                      onClick={() => {
                        setShowAddGradeForm((prev) => !prev);
                        setGradeFeedback(null);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-[11px] font-bold inline-flex items-center gap-1 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{showAddGradeForm ? 'Fermer' : 'Ajouter une note'}</span>
                    </button>
                  </div>

                  {gradeFeedback && (
                    <div
                      role="status"
                      className="rounded-xl bg-blue-50 border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-800"
                    >
                      {gradeFeedback}
                    </div>
                  )}

                  {showAddGradeForm && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const parsed = Number(newGradeScore.replace(',', '.'));
                        if (!newGradeTitle.trim() || !Number.isFinite(parsed) || parsed < 0 || parsed > 20) {
                          setGradeFeedback('⚠️ Indique un titre et une note entre 0 et 20.');
                          return;
                        }
                        setAddingGrade(true);
                        setGradeFeedback(null);
                        try {
                          await onAddResult({
                            student: liveSelectedStudent,
                            titre: newGradeTitle.trim(),
                            type: newGradeType,
                            score: parsed,
                          });
                          setNewGradeTitle('');
                          setNewGradeScore('20');
                          setShowAddGradeForm(false);
                          setGradeFeedback('✅ Note ajoutée et totaux recalculés.');
                        } catch (err) {
                          setGradeFeedback(
                            `⚠️ ${err instanceof Error ? err.message : 'Impossible d’ajouter la note.'}`
                          );
                        } finally {
                          setAddingGrade(false);
                        }
                      }}
                      className="rounded-2xl bg-slate-50 border border-slate-200 p-3 space-y-2.5"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <input
                          type="text"
                          required
                          value={newGradeTitle}
                          onChange={(e) => setNewGradeTitle(e.target.value)}
                          placeholder="Titre (ex : Introduction de Scratch)"
                          aria-label="Titre de la note"
                          className="sm:col-span-6 px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900"
                        />
                        <select
                          aria-label="Type d'activité"
                          value={newGradeType}
                          onChange={(e) =>
                            setNewGradeType(e.target.value as 'exercice' | 'evaluation')
                          }
                          className="sm:col-span-3 px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
                        >
                          <option value="exercice">Exercice</option>
                          <option value="evaluation">Évaluation</option>
                        </select>
                        <input
                          type="number"
                          min={0}
                          max={20}
                          step={0.5}
                          required
                          value={newGradeScore}
                          onChange={(e) => setNewGradeScore(e.target.value)}
                          aria-label="Note sur 20"
                          className="sm:col-span-3 px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-mono font-bold text-slate-900"
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="submit"
                          disabled={addingGrade}
                          className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold"
                        >
                          {addingGrade ? 'Enregistrement…' : 'Enregistrer la note'}
                        </button>
                      </div>
                    </form>
                  )}

                  {modalSummary.sortedResults.length === 0 ? (
                    <p className="text-xs text-slate-500">Aucun exercice complété pour l&apos;instant.</p>
                  ) : (
                    <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                      {modalSummary.sortedResults.map((r) => {
                        const labelTitle =
                          r.titre || lessons.find((l) => l.id === r.lessonId)?.titre || 'Leçon';
                        const isEditing = editingResultId === r.id;
                        return (
                          <div
                            key={r.id}
                            className="flex flex-wrap items-center justify-between gap-2 text-xs p-2.5 rounded-xl bg-slate-50 border border-slate-100"
                          >
                            {isEditing ? (
                              <div className="flex-1 flex flex-wrap items-center gap-2">
                                <input
                                  type="text"
                                  value={editTitleInput}
                                  onChange={(e) => setEditTitleInput(e.target.value)}
                                  aria-label="Modifier le titre de la note"
                                  className="flex-1 min-w-[130px] px-2.5 py-1 rounded-lg border border-blue-300 bg-white text-xs font-semibold text-slate-900"
                                />
                                <input
                                  type="number"
                                  min={0}
                                  max={20}
                                  step={0.5}
                                  value={editScoreInput}
                                  onChange={(e) => setEditScoreInput(e.target.value)}
                                  aria-label="Modifier la note sur 20"
                                  className="w-16 px-2 py-1 rounded-lg border border-blue-300 bg-white text-xs font-mono font-bold text-slate-900"
                                />
                                <button
                                  type="button"
                                  disabled={editSaving}
                                  onClick={async () => {
                                    const parsed = Number(editScoreInput.replace(',', '.'));
                                    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 20) {
                                      setGradeFeedback('⚠️ La note doit être comprise entre 0 et 20.');
                                      return;
                                    }
                                    setEditSaving(true);
                                    setGradeFeedback(null);
                                    try {
                                      await onUpdateResultScore({
                                        resultId: r.id,
                                        score: parsed,
                                        titre: editTitleInput.trim() || labelTitle,
                                      });
                                      setEditingResultId(null);
                                      setGradeFeedback('✅ Note modifiée et totaux recalculés.');
                                    } catch (err) {
                                      setGradeFeedback(
                                        `⚠️ ${err instanceof Error ? err.message : 'Erreur de modification.'}`
                                      );
                                    } finally {
                                      setEditSaving(false);
                                    }
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold"
                                >
                                  OK
                                </button>
                                <button
                                  type="button"
                                  disabled={editSaving}
                                  onClick={() => setEditingResultId(null)}
                                  className="px-2 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold"
                                >
                                  Annuler
                                </button>
                              </div>
                            ) : (
                              <>
                                <span className="font-semibold text-slate-800 truncate pr-2 flex-1 min-w-[140px]">
                                  {labelTitle} ({r.type === 'evaluation' ? 'Éval' : 'Exo'})
                                </span>
                                <div className="flex items-center gap-2 shrink-0">
                                  <span className="font-mono font-bold text-blue-600 tabular-nums">
                                    {formatFrenchNumber(r.score)}/20 · {formatShortDate(r.date)}
                                  </span>
                                  <button
                                    type="button"
                                    title="Modifier cette note"
                                    aria-label={`Modifier la note ${labelTitle}`}
                                    onClick={() => {
                                      setEditingResultId(r.id);
                                      setEditScoreInput(String(r.score));
                                      setEditTitleInput(labelTitle);
                                      setGradeFeedback(null);
                                    }}
                                    className="p-1 rounded-lg hover:bg-blue-100 text-blue-700 transition-colors"
                                  >
                                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    title="Supprimer cette note"
                                    aria-label={`Supprimer la note ${labelTitle}`}
                                    onClick={() =>
                                      setResultToDelete({
                                        result: r,
                                        studentName: studentFullName,
                                        lessonTitle: labelTitle,
                                      })
                                    }
                                    className="p-1 rounded-lg hover:bg-rose-100 text-rose-600 transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Badges verrouillés */}
                <div>
                  <h4 className="text-xs font-bold text-slate-500 mb-2">
                    Badges verrouillés ({modalSummary.lockedBadges.length})
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {modalSummary.lockedBadges.map((badge) => (
                      <div
                        key={badge.id}
                        data-testid={`modal-badge-locked-${badge.id}`}
                        title={badge.lockedReason}
                        className="px-2.5 py-2 rounded-xl bg-slate-100/80 border border-slate-200 text-[11px] text-slate-500 flex items-start gap-2"
                      >
                        <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
                        <div className="min-w-0 leading-snug">
                          <p className="font-bold text-slate-700 truncate">
                            {badge.emoji} {badge.nom}
                          </p>
                          <p className="text-[10px] text-slate-500">{badge.lockedReason}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

      {/* MODAL CONFIRMATION SUPPRESSION ÉLÈVE */}
      {studentToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-student-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4">
            <h3
              id="confirm-delete-student-title"
              className="font-display text-lg font-extrabold text-slate-900"
            >
              Voulez-vous vraiment supprimer cet élève ?
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              L&apos;élève{' '}
              <strong>
                {studentToDelete.prenom} {studentToDelete.nom}
              </strong>{' '}
              ({studentToDelete.classe} · {studentToDelete.groupe}) sera supprimé de la liste des
              élèves validés et ne pourra plus se connecter. Les autres élèves ne seront pas touchés.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deletingStudent}
                onClick={() => setStudentToDelete(null)}
                className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold transition-colors"
              >
                Non
              </button>
              <button
                type="button"
                disabled={deletingStudent}
                onClick={async () => {
                  const targetId = studentToDelete.id;
                  setDeletingStudent(true);
                  try {
                    await onDeleteStudent(targetId);
                    if (selectedStudent?.id === targetId) {
                      setSelectedStudent(null);
                    }
                    setStudentToDelete(null);
                  } finally {
                    setDeletingStudent(false);
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-bold transition-colors"
              >
                {deletingStudent ? 'Suppression…' : 'Oui'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CONFIRMATION SUPPRESSION RÉSULTAT */}
      {resultToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-result-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4">
            <h3
              id="confirm-delete-result-title"
              className="font-display text-lg font-extrabold text-slate-900"
            >
              Voulez-vous vraiment supprimer ce résultat ?
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Le résultat de <strong>{resultToDelete.studentName}</strong> pour{' '}
              <strong>{resultToDelete.lessonTitle}</strong> (
              {resultToDelete.result.type === 'evaluation' ? 'Évaluation' : 'Exercice'} ·{' '}
              <span className="font-mono font-bold text-blue-600">
                {resultToDelete.result.score}/20
              </span>
              ) sera supprimé définitivement.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deletingResult}
                onClick={() => setResultToDelete(null)}
                className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold transition-colors"
              >
                Non
              </button>
              <button
                type="button"
                disabled={deletingResult}
                onClick={async () => {
                  const targetId = resultToDelete.result.id;
                  setDeletingResult(true);
                  try {
                    await onDeleteResult(targetId);
                    setResultToDelete(null);
                  } finally {
                    setDeletingResult(false);
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-bold transition-colors"
              >
                {deletingResult ? 'Suppression…' : 'Oui'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CODE TEMPORAIRE APRÈS RÉINITIALISATION PAR L'ADMIN */}
      {resetCodeModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-temp-code-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-indigo-200 shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <h3
                id="reset-temp-code-title"
                className="font-display text-lg font-extrabold text-slate-900 flex items-center gap-2"
              >
                <KeyRound className="w-5 h-5 text-indigo-600 shrink-0" aria-hidden="true" />
                <span>Code temporaire généré</span>
              </h3>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setResetCodeModal(null)}
                className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <p
              data-testid="reset-temp-code-message"
              className="text-sm text-slate-700 leading-relaxed"
            >
              Nouveau code temporaire pour{' '}
              <strong className="font-mono text-slate-900">{resetCodeModal.username}</strong> :{' '}
              <strong className="font-mono text-indigo-700">{resetCodeModal.temporaryCode}</strong>{' '}
              - Donne-le à l&apos;élève, il devra le changer.
            </p>

            <div className="rounded-2xl bg-indigo-50 border border-indigo-200 p-4 text-center space-y-1.5">
              <div className="text-xs font-bold text-indigo-900">
                Identifiant : <span className="font-mono">{resetCodeModal.username}</span>
              </div>
              <div className="font-mono text-3xl font-extrabold tracking-[0.35em] text-indigo-950 select-all">
                {resetCodeModal.temporaryCode}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={async () => {
                  await copyToClipboard(
                    `Nouveau code temporaire pour ${resetCodeModal.username} : ${resetCodeModal.temporaryCode} - Donne-le à l'élève, il devra le changer.`
                  );
                  setResetCodeModal((prev) => (prev ? { ...prev, copied: true } : null));
                }}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                {resetCodeModal.copied ? (
                  <Check className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Copy className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{resetCodeModal.copied ? 'Copié' : 'Copier'}</span>
              </button>
              <button
                type="button"
                onClick={() => setResetCodeModal(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
