import { useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  RotateCcw,
  Save,
  Sparkles,
  BookOpen,
  ExternalLink,
  GraduationCap,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
  Play,
  Code2,
  X,
  FileText,
  ArrowLeft,
  Eye,
} from 'lucide-react';
import type {
  NiveauClasse,
  School,
  ScratchDifficulty,
  ScratchExercise,
  ScratchProject,
  Student,
  TargetGroupe,
} from '../types';
import {
  CLASSES,
  SCRATCH_EDITOR_EMBED_URL,
  TARGET_GROUPES,
  buildTurboWarpEmbedUrl,
  extractScratchProjectId,
  filterScratchExercisesForStudent,
  formatShortDate,
  formatTargetGroupLabel,
} from '../utils/robotixLogic';

interface StudioScratchViewProps {
  scratchExercises: ScratchExercise[];
  scratchProjects: ScratchProject[];
  student: Student | null;
  school: School | null;
  isProfMode: boolean;
  previewClasse?: NiveauClasse | null;
  onExitStudentPreview?: () => void;
  onSaveProject: (payload: {
    student: Student;
    codeEcole: string;
    titre: string;
    lienProjet: string;
    exerciceId?: string;
  }) => Promise<void>;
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
}

const DIFFICULTY_STYLES: Record<ScratchDifficulty, string> = {
  Facile: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Moyen: 'bg-amber-50 text-amber-800 border-amber-200',
  Difficile: 'bg-rose-50 text-rose-700 border-rose-200',
};

function ScratchCatIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Oreilles */}
      <path d="M6 16L9 5L16 11Z" fill="#FF8C1A" stroke="#D96B00" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M30 16L27 5L20 11Z" fill="#FF8C1A" stroke="#D96B00" strokeWidth="1.5" strokeLinejoin="round" />
      {/* Tête chat orange Scratch */}
      <ellipse cx="18" cy="20" rx="12" ry="10.5" fill="#FF9F1C" stroke="#D96B00" strokeWidth="1.5" />
      {/* Museau blanc */}
      <ellipse cx="18" cy="24.5" rx="7.5" ry="4.8" fill="#FFFFFF" />
      {/* Yeux */}
      <ellipse cx="13.5" cy="18.2" rx="2.2" ry="2.8" fill="#FFFFFF" stroke="#1E293B" strokeWidth="1.2" />
      <ellipse cx="22.5" cy="18.2" rx="2.2" ry="2.8" fill="#FFFFFF" stroke="#1E293B" strokeWidth="1.2" />
      <circle cx="14" cy="18.4" r="1.2" fill="#0F172A" />
      <circle cx="22" cy="18.4" r="1.2" fill="#0F172A" />
      {/* Nez & sourire */}
      <polygon points="16.4,22 19.6,22 18,24" fill="#1E293B" />
      <path d="M15.2 25.4C16.2 26.8 19.8 26.8 20.8 25.4" stroke="#1E293B" strokeWidth="1.3" strokeLinecap="round" />
      {/* Moustaches */}
      <path d="M4 21.5H10M4.5 24.5H10M26 21.5H32M26 24.5H31.5" stroke="#9A3412" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export function StudioScratchView({
  scratchExercises,
  scratchProjects,
  student,
  school,
  isProfMode,
  previewClasse = null,
  onExitStudentPreview,
  onSaveProject,
  onCreateScratchExercise,
  onDeleteScratchExercise,
}: StudioScratchViewProps) {
  const [activeSubTab, setActiveSubTab] = useState<'exercices' | 'libre'>('exercices');
  const [selectedExerciseId, setSelectedExerciseId] = useState<string | null>(null);
  const [expandedConsigneIds, setExpandedConsigneIds] = useState<Record<string, boolean>>({});
  const [exerciseViewMode, setExerciseViewMode] = useState<'exemple' | 'editeur'>('exemple');

  // Simulateur : Plein écran & Nouveau Projet
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [simulatorKey, setSimulatorKey] = useState(0);
  const simulatorContainerRef = useRef<HTMLDivElement | null>(null);

  // Modal / formulaire Sauvegarder mon projet
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [projTitle, setProjTitle] = useState('');
  const [projLink, setProjLink] = useState('');
  const [savingProject, setSavingProject] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  // Filtre Prof + création rapide d'exercice Scratch
  const [profClassFilter, setProfClassFilter] = useState<'Toutes' | NiveauClasse>('Toutes');
  const [showCreateEx, setShowCreateEx] = useState(false);
  const [exTitre, setExTitre] = useState('');
  const [exConsigne, setExConsigne] = useState('');
  const [exClasse, setExClasse] = useState<'' | NiveauClasse>('');
  const [exGroupe, setExGroupe] = useState<TargetGroupe>('Tous');
  const [exNiveau, setExNiveau] = useState<ScratchDifficulty>('Facile');
  const [exLienExemple, setExLienExemple] = useState('');
  const [creatingEx, setCreatingEx] = useState(false);
  const [createExError, setCreateExError] = useState<string | null>(null);

  const isPreviewAsStudent = Boolean(previewClasse);
  const effectiveStudent: Student | null = isPreviewAsStudent && previewClasse
    ? {
        id: `preview_${previewClasse}`,
        nom: 'Aperçu',
        prenom: `Élève ${previewClasse}`,
        classe: previewClasse,
        groupe: '' as unknown as Student['groupe'],
        codeEcole: school?.codeEcole ?? '',
        avatar: 'garcon',
        points: 0,
        badges: [],
        derniereActivite: '',
      }
    : student;

  const isStudentOnly = isPreviewAsStudent || (!isProfMode && Boolean(student));

  // Filtrage strict côté élève (normaliserCodeEcole + normaliserClasse + groupe), tout visible côté Prof
  const visibleExercises: ScratchExercise[] =
    isStudentOnly && effectiveStudent
      ? filterScratchExercisesForStudent(scratchExercises, effectiveStudent, school?.codeEcole)
      : scratchExercises.filter(
          (ex) => profClassFilter === 'Toutes' || ex.classe === profClassFilter
        );

  const selectedExercise =
    visibleExercises.find((e) => e.id === selectedExerciseId) ?? null;

  const studentOwnProjects = student
    ? scratchProjects.filter((p) => p.eleveId === student.id)
    : [];

  const toggleConsigneCard = (id: string) => {
    setExpandedConsigneIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleOpenProjectCard = (ex: ScratchExercise) => {
    const hasExampleId = Boolean(extractScratchProjectId(ex.lienExempleScratch));
    setSelectedExerciseId(ex.id);
    setExerciseViewMode(hasExampleId ? 'exemple' : 'editeur');
    setSimulatorKey((k) => k + 1);
    window.setTimeout(() => {
      simulatorContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const handleToggleFullscreen = () => {
    setIsFullscreen((prev) => !prev);
  };

  const handleNewProject = () => {
    if (activeSubTab === 'exercices' && selectedExercise) {
      setExerciseViewMode('editeur');
    }
    setSimulatorKey((prev) => prev + 1);
  };

  const handleOpenSaveModal = (prefillTitle?: string) => {
    setSaveError(null);
    setSaveSuccess(null);
    if (prefillTitle && !projTitle.trim()) {
      setProjTitle(prefillTitle);
    }
    setShowSaveModal(true);
  };

  const handleSubmitProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    setSaveSuccess(null);

    if (!student) {
      setSaveError(
        'Connecte-toi avec un compte élève validé pour enregistrer ton projet Scratch dans Firestore.'
      );
      return;
    }
    if (!projTitle.trim()) {
      setSaveError('Donne un titre à ton projet Scratch !');
      return;
    }
    const cleanLink = projLink.trim();
    if (!cleanLink) {
      setSaveError('Colle le lien ou l’ID de ton projet Scratch (ex : scratch.mit.edu/projects/123456).');
      return;
    }
    const hasValidId = Boolean(extractScratchProjectId(cleanLink));
    const looksLikeUrl = /^(https?:\/\/)?(www\.)?(scratch\.mit\.edu|turbowarp\.org)\//i.test(cleanLink);
    if (!hasValidId && !looksLikeUrl) {
      setSaveError(
        'Lien Scratch invalide. Exemple : https://scratch.mit.edu/projects/123456 ou son numéro ID.'
      );
      return;
    }

    setSavingProject(true);
    try {
      await onSaveProject({
        student,
        codeEcole: student.codeEcole || school?.codeEcole || '',
        titre: projTitle.trim(),
        lienProjet: cleanLink,
        exerciceId: activeSubTab === 'exercices' ? selectedExercise?.id : undefined,
      });
      setProjTitle('');
      setProjLink('');
      setSaveSuccess('🎉 Bravo ! Ton projet Scratch a été enregistré pour ton Professeur !');
      setShowSaveModal(false);
    } catch {
      setSaveError("Impossible d'enregistrer le projet dans Firestore. Réessaie.");
    } finally {
      setSavingProject(false);
    }
  };

  const handleCreateExerciseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateExError(null);
    if (!exTitre.trim() || !exConsigne.trim() || !exClasse) {
      setCreateExError('Remplis le titre, la consigne et la classe (obligatoire).');
      return;
    }
    setCreatingEx(true);
    try {
      await onCreateScratchExercise({
        titre: exTitre.trim(),
        consigne: exConsigne.trim(),
        classe: exClasse,
        groupe: exGroupe,
        codeEcole: school?.codeEcole ?? '',
        lienExempleScratch: exLienExemple.trim(),
        niveau: exNiveau,
      });
      setExTitre('');
      setExConsigne('');
      setExClasse('');
      setExGroupe('Tous');
      setExNiveau('Facile');
      setExLienExemple('');
      setShowCreateEx(false);
    } catch {
      setCreateExError("Impossible d'enregistrer l'exercice Scratch dans Firestore.");
    } finally {
      setCreatingEx(false);
    }
  };

  // URL actuelle du simulateur (TurboWarp embed pour les projets exemple, éditeur Scratch 3 compatible iframe pour créer)
  const currentIframeSrc =
    activeSubTab === 'exercices' && selectedExercise && exerciseViewMode === 'exemple'
      ? buildTurboWarpEmbedUrl(selectedExercise.lienExempleScratch)
      : SCRATCH_EDITOR_EMBED_URL;

  return (
    <div className="space-y-6">
      {/* Bandeau Aperçu Élève depuis le Mode Prof */}
      {isPreviewAsStudent && previewClasse && (
        <div className="rounded-2xl bg-indigo-600 text-white px-4 py-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3 shadow-sm">
          <p className="font-display text-sm sm:text-base font-extrabold flex items-center gap-2">
            <Eye className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>
              Aperçu exact comme un élève de {previewClasse} (CodeÉcole : {school?.codeEcole || '—'})
            </span>
          </p>
          {onExitStudentPreview && (
            <button
              type="button"
              onClick={onExitStudentPreview}
              className="px-3.5 py-1.5 rounded-xl bg-white text-indigo-700 hover:bg-indigo-50 text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Retour Espace Prof</span>
            </button>
          )}
        </div>
      )}

      {/* En-tête Studio Scratch */}
      <div className="bg-white rounded-3xl border border-orange-200 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-orange-50 border border-orange-200 flex items-center justify-center shrink-0">
            <ScratchCatIcon className="w-8 h-8" />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
              Studio Scratch
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Découvre les projets Scratch publiés par ton Prof, ouvre-les dans TurboWarp et partage tes créations !
            </p>
          </div>
        </div>

        {/* 2 onglets en haut : "Projets du Prof" et "Créer Libre" */}
        <div
          role="tablist"
          aria-label="Modes du Studio Scratch"
          className="inline-flex items-center gap-1.5 p-1.5 bg-slate-100 rounded-2xl w-full sm:w-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'exercices'}
            onClick={() => setActiveSubTab('exercices')}
            className={`flex-1 sm:flex-initial px-4 py-2.5 rounded-xl text-sm font-bold transition-colors flex items-center justify-center gap-2 whitespace-nowrap ${
              activeSubTab === 'exercices'
                ? 'bg-orange-500 text-white shadow-sm'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-4 h-4" aria-hidden="true" />
            <span>Projets du Prof ({visibleExercises.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'libre'}
            onClick={() => setActiveSubTab('libre')}
            className={`flex-1 sm:flex-initial px-4 py-2.5 rounded-xl text-sm font-bold transition-colors flex items-center justify-center gap-2 whitespace-nowrap ${
              activeSubTab === 'libre'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>Créer Libre</span>
          </button>
        </div>
      </div>

      {/* Badge classe élève (comme sur la page Leçons) */}
      {isStudentOnly && effectiveStudent && (
        <div className="rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 text-white px-4 py-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-2 shadow-sm">
          <p className="font-display text-base sm:text-lg font-extrabold flex items-center gap-2">
            <GraduationCap className="w-5 h-5" aria-hidden="true" />
            <span>
              Tu es en {effectiveStudent.classe}
              {effectiveStudent.groupe ? ` - ${effectiveStudent.groupe}` : ''}
            </span>
          </p>
          <span className="font-mono text-xs font-bold bg-white/20 px-3 py-1 rounded-xl">
            {visibleExercises.length}{' '}
            {visibleExercises.length > 1 ? 'projets Scratch' : 'projet Scratch'}
          </span>
        </div>
      )}

      {saveSuccess && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-sm font-semibold text-emerald-800 flex items-center justify-between gap-3">
          <span>{saveSuccess}</span>
          <button
            type="button"
            onClick={() => setSaveSuccess(null)}
            aria-label="Fermer la notification"
            className="p-1 rounded-lg hover:bg-emerald-100 text-emerald-700"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* ONGLET 1 : FAIRE UN EXERCICE (filtré par Classe et Groupe) */}
      {activeSubTab === 'exercices' && (
        <div className="space-y-6">
          {/* Barre Prof : Filtre par classe + Bouton créer un exercice Scratch */}
          {isProfMode && !isPreviewAsStudent && (
            <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-extrabold text-slate-800 mr-1">
                    🏫 Voir par Classe :
                  </span>
                  <button
                    type="button"
                    onClick={() => setProfClassFilter('Toutes')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                      profClassFilter === 'Toutes'
                        ? 'bg-orange-500 text-white border-orange-500'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-orange-300'
                    }`}
                  >
                    Toutes ({scratchExercises.length})
                  </button>
                  {CLASSES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setProfClassFilter(c)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                        profClassFilter === c
                          ? 'bg-orange-500 text-white border-orange-500'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-orange-300'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateEx((v) => !v)}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Créer un Exercice Scratch</span>
                </button>
              </div>

              {showCreateEx && (
                <form
                  onSubmit={handleCreateExerciseSubmit}
                  className="pt-4 border-t border-slate-200 space-y-4"
                >
                  {createExError && (
                    <p role="alert" className="text-xs font-bold text-rose-600">
                      ⚠️ {createExError}
                    </p>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                    <div className="md:col-span-5">
                      <label htmlFor="studio-ex-titre" className="block text-xs font-bold text-slate-700 mb-1">
                        Titre de l&apos;exercice *
                      </label>
                      <input
                        id="studio-ex-titre"
                        type="text"
                        required
                        value={exTitre}
                        onChange={(e) => setExTitre(e.target.value)}
                        placeholder="Ex : Faire avancer le chat Scratch"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-sm"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label htmlFor="studio-ex-classe" className="block text-xs font-bold text-slate-700 mb-1">
                        Classe *
                      </label>
                      <select
                        id="studio-ex-classe"
                        required
                        value={exClasse}
                        onChange={(e) => setExClasse(e.target.value as '' | NiveauClasse)}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-sm font-semibold"
                      >
                        <option value="">-- Classe --</option>
                        {CLASSES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="md:col-span-2">
                      <label htmlFor="studio-ex-groupe" className="block text-xs font-bold text-slate-700 mb-1">
                        Groupe *
                      </label>
                      <select
                        id="studio-ex-groupe"
                        value={exGroupe}
                        onChange={(e) => setExGroupe(e.target.value as TargetGroupe)}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-sm font-semibold"
                      >
                        {TARGET_GROUPES.map((g) => (
                          <option key={g} value={g}>
                            {g === 'Tous' ? 'Tous' : `Groupe ${g}`}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="md:col-span-3">
                      <label htmlFor="studio-ex-niveau" className="block text-xs font-bold text-slate-700 mb-1">
                        Niveau
                      </label>
                      <select
                        id="studio-ex-niveau"
                        value={exNiveau}
                        onChange={(e) => setExNiveau(e.target.value as ScratchDifficulty)}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-sm font-semibold"
                      >
                        <option value="Facile">Facile</option>
                        <option value="Moyen">Moyen</option>
                        <option value="Difficile">Difficile</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="studio-ex-consigne" className="block text-xs font-bold text-slate-700 mb-1">
                        Consigne pour l&apos;élève *
                      </label>
                      <textarea
                        id="studio-ex-consigne"
                        rows={3}
                        required
                        value={exConsigne}
                        onChange={(e) => setExConsigne(e.target.value)}
                        placeholder="Décris étape par étape ce que l'élève doit reproduire dans Scratch…"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-sm"
                      />
                    </div>
                    <div className="flex flex-col justify-between gap-3">
                      <div>
                        <label htmlFor="studio-ex-lien" className="block text-xs font-bold text-slate-700 mb-1">
                          Lien ou ID du projet exemple Scratch
                        </label>
                        <input
                          id="studio-ex-lien"
                          type="text"
                          value={exLienExemple}
                          onChange={(e) => setExLienExemple(e.target.value)}
                          placeholder="Ex : 10128407 ou https://scratch.mit.edu/projects/10128407"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-sm"
                        />
                        <p className="text-[11px] text-slate-500 mt-1">
                          L&apos;ID est chargé automatiquement dans TurboWarp (turbowarp.org/ID/embed).
                        </p>
                      </div>
                      <button
                        type="submit"
                        disabled={creatingEx}
                        className="self-end px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold"
                      >
                        {creatingEx ? 'Enregistrement…' : "Publier l'exercice Scratch"}
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Liste des projets / exercices Scratch publiés */}
          {visibleExercises.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center">
              <div className="flex justify-center mb-3">
                <ScratchCatIcon className="w-12 h-12" />
              </div>
              <h2 className="font-display text-xl font-extrabold text-slate-900">
                {isStudentOnly
                  ? "Aucun projet Scratch publié pour ta classe pour le moment. Demande à ton Prof d'en publier un."
                  : 'Aucun projet Scratch créé pour le moment'}
              </h2>
              <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
                {isProfMode && !isPreviewAsStudent
                  ? 'Clique sur « Créer un Exercice Scratch » pour publier un premier projet avec un lien exemple Scratch.'
                  : 'En attendant les projets de ton Professeur, passe sur l’onglet « Créer Libre » pour coder ton propre projet !'}
              </p>
              <button
                type="button"
                onClick={() => setActiveSubTab('libre')}
                className="mt-5 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold inline-flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>Ouvrir le simulateur libre</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {visibleExercises.map((ex) => {
                const isSelected = selectedExercise?.id === ex.id;
                const showConsigne = Boolean(expandedConsigneIds[ex.id]);
                const hasConsigne = Boolean(ex.consigne && ex.consigne.trim());
                return (
                  <article
                    key={ex.id}
                    className={`rounded-3xl border-2 p-5 transition-all bg-white flex flex-col justify-between gap-4 ${
                      isSelected
                        ? 'border-orange-500 shadow-sm bg-orange-50/20'
                        : 'border-slate-200 hover:border-orange-300'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2.5 py-0.5 rounded-lg bg-blue-50 border border-blue-200 text-xs font-extrabold text-blue-700">
                            Classe : {ex.classe}
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-xs font-bold text-slate-700">
                            {formatTargetGroupLabel(ex.groupe)}
                          </span>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-lg border text-xs font-bold ${
                            DIFFICULTY_STYLES[ex.niveau]
                          }`}
                        >
                          {ex.niveau}
                        </span>
                      </div>

                      <div>
                        <h3 className="font-display text-lg font-extrabold text-slate-900">
                          {ex.titre}
                        </h3>
                        <p className="text-xs font-semibold text-slate-500 mt-1">
                          👨‍🏫 Publié par : <strong className="text-slate-700">{ex.nomProf || 'Prof. Mahfoud'}</strong>
                        </p>
                      </div>

                      {hasConsigne && showConsigne && (
                        <div className="rounded-2xl bg-amber-50/80 border border-amber-200 p-3.5 text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
                          <p className="font-extrabold text-amber-900 mb-1">📋 Consigne du Prof :</p>
                          {ex.consigne}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2 pt-3 border-t border-slate-100">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenProjectCard(ex)}
                          className={`flex-1 py-2.5 px-3.5 rounded-xl text-xs font-extrabold tracking-wide transition-colors shadow-xs inline-flex items-center justify-center gap-1.5 ${
                            isSelected
                              ? 'bg-orange-600 text-white'
                              : 'bg-orange-500 hover:bg-orange-600 text-white'
                          }`}
                        >
                          <Play className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{isSelected ? 'PROJET OUVERT ✅' : 'OUVRIR LE PROJET'}</span>
                        </button>
                        {isProfMode && !isPreviewAsStudent && (
                          <button
                            type="button"
                            aria-label={`Supprimer l'exercice ${ex.titre}`}
                            onClick={() => {
                              if (selectedExerciseId === ex.id) setSelectedExerciseId(null);
                              onDeleteScratchExercise(ex.id);
                            }}
                            className="p-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>

                      {hasConsigne && (
                        <button
                          type="button"
                          onClick={() => toggleConsigneCard(ex.id)}
                          aria-expanded={showConsigne}
                          className="w-full py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{showConsigne ? 'Masquer la consigne' : 'Voir la consigne'}</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* ESPACE EXERCICE SÉLECTIONNÉ : Consigne à gauche + Simulateur TurboWarp à droite */}
          {selectedExercise && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Consigne à gauche */}
              <aside className="lg:col-span-4 bg-white rounded-3xl border border-orange-200 p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-lg bg-orange-50 border border-orange-200 text-xs font-extrabold text-orange-700">
                    🎯 Mission {selectedExercise.classe}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-lg border text-xs font-bold ${
                      DIFFICULTY_STYLES[selectedExercise.niveau]
                    }`}
                  >
                    {selectedExercise.niveau}
                  </span>
                </div>

                <div>
                  <h2 className="font-display text-xl font-extrabold text-slate-900">
                    {selectedExercise.titre}
                  </h2>
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mt-3 mb-1.5">
                    📋 Consigne à reproduire
                  </p>
                  <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                    {selectedExercise.consigne}
                  </div>
                </div>

                {/* Basculer entre Modèle exemple (embed) et Éditeur Scratch pour reproduire */}
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <p className="text-xs font-bold text-slate-600">
                    Affichage du simulateur :
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setExerciseViewMode('exemple');
                        setSimulatorKey((k) => k + 1);
                      }}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-1.5 transition-colors ${
                        exerciseViewMode === 'exemple'
                          ? 'bg-orange-500 text-white border-orange-500'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-orange-300'
                      }`}
                    >
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Voir l&apos;exemple</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setExerciseViewMode('editeur');
                        setSimulatorKey((k) => k + 1);
                      }}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-1.5 transition-colors ${
                        exerciseViewMode === 'editeur'
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
                      }`}
                    >
                      <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reproduire</span>
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenSaveModal(selectedExercise.titre)}
                  className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm"
                >
                  <Save className="w-4 h-4" aria-hidden="true" />
                  <span>Sauvegarder mon projet</span>
                </button>
              </aside>

              {/* Simulateur TurboWarp à droite */}
              <div
                ref={simulatorContainerRef}
                className={
                  isFullscreen
                    ? 'fixed inset-0 z-50 bg-slate-950 p-3 sm:p-4 flex flex-col gap-3'
                    : 'lg:col-span-8 bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs'
                }
              >
                <div
                  className={`px-4 py-3 flex flex-wrap items-center justify-between gap-2 border-b ${
                    isFullscreen
                      ? 'bg-slate-900 border-slate-800 rounded-2xl text-white'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <ScratchCatIcon className="w-5 h-5 shrink-0" />
                    <span
                      className={`text-xs font-bold truncate ${
                        isFullscreen ? 'text-white' : 'text-slate-800'
                      }`}
                    >
                      {exerciseViewMode === 'exemple'
                        ? `Projet exemple : ${selectedExercise.titre}`
                        : 'Simulateur TurboWarp — Éditeur'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleNewProject}
                      className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Nouveau Projet</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleFullscreen}
                      className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      {isFullscreen ? (
                        <>
                          <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Quitter Plein Écran</span>
                        </>
                      ) : (
                        <>
                          <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Plein Écran</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <iframe
                  key={`ex-${selectedExercise.id}-${exerciseViewMode}-${simulatorKey}`}
                  src={currentIframeSrc}
                  title={`Simulateur Scratch - ${selectedExercise.titre}`}
                  allow="fullscreen; microphone; camera; gamepad"
                  className={`w-full border-0 bg-white ${
                    isFullscreen ? 'flex-1 rounded-2xl' : 'h-[430px] sm:h-[520px] lg:h-[600px]'
                  }`}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* ONGLET 2 : CRÉER LIBRE (Grand simulateur TurboWarp intégré) */}
      {activeSubTab === 'libre' && (
        <div className="space-y-6">
          <div
            ref={simulatorContainerRef}
            className={
              isFullscreen
                ? 'fixed inset-0 z-50 bg-slate-950 p-3 sm:p-4 flex flex-col gap-3'
                : 'bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs'
            }
          >
            {/* Barre d'outils du simulateur */}
            <div
              className={`px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b ${
                isFullscreen
                  ? 'bg-slate-900 border-slate-800 rounded-2xl text-white'
                  : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex items-center gap-2">
                <ScratchCatIcon className="w-6 h-6 shrink-0" />
                <div>
                  <p
                    className={`font-display text-sm font-extrabold ${
                      isFullscreen ? 'text-white' : 'text-slate-900'
                    }`}
                  >
                    Simulateur Scratch / TurboWarp
                  </p>
                  <p
                    className={`text-[11px] ${
                      isFullscreen ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    Assemble tes blocs pour créer un jeu, une histoire ou un robot !
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="https://turbowarp.org/editor"
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-2 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-800 border border-orange-200 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ouvrir TurboWarp</span>
                </a>
                <button
                  type="button"
                  onClick={handleNewProject}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Nouveau Projet</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenSaveModal()}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shadow-xs"
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sauvegarder mon projet</span>
                </button>
                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  {isFullscreen ? (
                    <>
                      <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Quitter Plein Écran</span>
                    </>
                  ) : (
                    <>
                      <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Plein Écran</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Iframe Simulateur Scratch intégré responsive : 100% largeur, 600px sur ordinateur, responsive mobile */}
            <iframe
              key={`free-${simulatorKey}`}
              src={SCRATCH_EDITOR_EMBED_URL}
              title="Simulateur Scratch intégré"
              allow="fullscreen; microphone; camera; gamepad"
              className={`w-full border-0 bg-white ${
                isFullscreen ? 'flex-1 rounded-2xl' : 'h-[440px] sm:h-[520px] lg:h-[600px]'
              }`}
            />
          </div>

          {/* Projets Scratch sauvegardés par l'élève (avec retours du Prof) */}
          {student && (
            <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg font-extrabold text-slate-900">
                  📂 Mes projets Scratch envoyés ({studentOwnProjects.length})
                </h2>
                <button
                  type="button"
                  onClick={() => handleOpenSaveModal()}
                  className="text-xs font-bold text-blue-600 hover:underline"
                >
                  + Ajouter un lien Scratch
                </button>
              </div>

              {studentOwnProjects.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Tu n&apos;as pas encore enregistré de lien Scratch. Clique sur{' '}
                  <strong>« Sauvegarder mon projet »</strong> pour envoyer ton lien au Prof !
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {studentOwnProjects.map((proj) => (
                    <div
                      key={proj.id}
                      className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-bold text-slate-900 text-sm">{proj.titre}</h3>
                          <span className="text-[11px] text-slate-500">
                            {formatShortDate(proj.dateCreation)}
                          </span>
                        </div>
                        <a
                          href={proj.lienProjet}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:underline break-all"
                        >
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{proj.lienProjet}</span>
                        </a>
                      </div>

                      {(proj.statutEvaluation || proj.note || proj.commentaireProf) && (
                        <div
                          className={`rounded-xl p-3 border text-xs space-y-1 ${
                            proj.statutEvaluation === 'bravo'
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                              : proj.statutEvaluation === 'a_refaire'
                                ? 'bg-amber-50 border-amber-200 text-amber-900'
                                : 'bg-white border-slate-200 text-slate-800'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                            <span className="inline-flex items-center gap-1">
                              {proj.statutEvaluation === 'bravo' && (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                                  <span>👏 Bravo !</span>
                                </>
                              )}
                              {proj.statutEvaluation === 'a_refaire' && (
                                <>
                                  <AlertCircle className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                                  <span>🔄 À refaire</span>
                                </>
                              )}
                              {!proj.statutEvaluation && <span>Retour du Prof</span>}
                            </span>
                            {proj.note && (
                              <span className="font-mono font-extrabold">
                                Note : {proj.note}
                              </span>
                            )}
                          </div>
                          {proj.commentaireProf && <p>{proj.commentaireProf}</p>}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* MODAL : SAUVEGARDER MON PROJET SCRATCH DANS FIRESTORE */}
      {showSaveModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="save-scratch-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-lg w-full p-6 sm:p-7 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-200 flex items-center justify-center">
                  <ScratchCatIcon className="w-6 h-6" />
                </div>
                <div>
                  <h2
                    id="save-scratch-modal-title"
                    className="font-display text-xl font-extrabold text-slate-900"
                  >
                    Sauvegarder mon projet Scratch
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Colle le lien de ton projet Scratch pour l&apos;envoyer à ton Professeur.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Fermer la fenêtre"
                onClick={() => setShowSaveModal(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {saveError && (
              <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-bold text-rose-700">
                ⚠️ {saveError}
              </div>
            )}

            <form onSubmit={handleSubmitProject} className="space-y-4">
              <div>
                <label htmlFor="scratch-proj-title" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Titre de ton projet *
                </label>
                <input
                  id="scratch-proj-title"
                  type="text"
                  required
                  value={projTitle}
                  onChange={(e) => setProjTitle(e.target.value)}
                  placeholder="Ex : Mon jeu du chat sauteur"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-sm font-semibold"
                />
              </div>

              <div>
                <label htmlFor="scratch-proj-link" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Lien de ton projet Scratch *
                </label>
                <input
                  id="scratch-proj-link"
                  type="text"
                  required
                  value={projLink}
                  onChange={(e) => setProjLink(e.target.value)}
                  placeholder="https://scratch.mit.edu/projects/123456"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-sm"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Astuce : tu peux coller l&apos;adresse complète ou directement le numéro du projet Scratch.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSaveModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={savingProject}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
                >
                  <Save className="w-4 h-4" aria-hidden="true" />
                  <span>{savingProject ? 'Envoi…' : 'Enregistrer dans Firestore'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
