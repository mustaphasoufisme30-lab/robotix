import { useState } from 'react';
import {
  Plus,
  Trash2,
  CheckCircle2,
  RotateCcw,
  Eye,
  Save,
} from 'lucide-react';
import type {
  NiveauClasse,
  School,
  ScratchDifficulty,
  ScratchExercise,
  ScratchFeedbackStatus,
  ScratchProject,
  TargetGroupe,
} from '../types';
import {
  CLASSES,
  TARGET_GROUPES,
  filterScratchProjectsForProf,
  formatShortDate,
  formatTargetGroupLabel,
} from '../utils/robotixLogic';
import { triggerSb3Download } from '../utils/mediaAndPdf';

interface ProfScratchSectionProps {
  school: School | null;
  scratchExercises: ScratchExercise[];
  scratchProjects: ScratchProject[];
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
  onPreviewAsStudent?: (classe: NiveauClasse) => void;
}

const DIFFICULTY_STYLES: Record<ScratchDifficulty, string> = {
  Facile: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Moyen: 'bg-amber-50 text-amber-800 border-amber-200',
  Difficile: 'bg-rose-50 text-rose-700 border-rose-200',
};

export function ProfScratchSection({
  school,
  scratchExercises,
  scratchProjects,
  onCreateScratchExercise,
  onDeleteScratchExercise,
  onReviewScratchProject,
  onDeleteScratchProject,
  onPreviewAsStudent,
}: ProfScratchSectionProps) {
  // Filtre par classe pour Projets Scratch des élèves
  const [projClassFilter, setProjClassFilter] = useState<'Toutes' | NiveauClasse>('Toutes');
  const [exClassFilter, setExClassFilter] = useState<'Toutes' | NiveauClasse>('Toutes');

  // Formulaire création Exercice Scratch
  const [titre, setTitre] = useState('');
  const [consigne, setConsigne] = useState('');
  const [classe, setClasse] = useState<'' | NiveauClasse>('');
  const [groupe, setGroupe] = useState<TargetGroupe>('Tous');
  const [niveau, setNiveau] = useState<ScratchDifficulty>('Facile');
  const [creating, setCreating] = useState(false);
  const [lastPublishedMeta, setLastPublishedMeta] = useState<{
    classe: NiveauClasse;
    groupe: TargetGroupe;
    codeEcole: string;
  } | null>(null);
  const [createErr, setCreateErr] = useState<string | null>(null);

  // État local des notes / commentaires en cours d'édition par projet
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [draftComments, setDraftComments] = useState<Record<string, string>>({});
  const [savingReviewId, setSavingReviewId] = useState<string | null>(null);
  const [savedReviewId, setSavedReviewId] = useState<string | null>(null);

  const filteredProjects = filterScratchProjectsForProf(
    scratchProjects,
    school?.codeEcole,
    projClassFilter
  );

  const filteredExercises = scratchExercises.filter(
    (ex) => exClassFilter === 'Toutes' || ex.classe === exClassFilter
  );

  const handleCreateExercise = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateErr(null);
    setLastPublishedMeta(null);
    if (!titre.trim() || !consigne.trim() || !classe) {
      setCreateErr('Remplis obligatoirement le Titre, la Consigne et la Classe.');
      return;
    }
    const effectiveSchoolCode = (school?.codeEcole ?? '').trim().toUpperCase();
    const publishedClasse = classe;
    const publishedGroupe = groupe;
    setCreating(true);
    try {
      await onCreateScratchExercise({
        titre: titre.trim(),
        consigne: consigne.trim(),
        classe: publishedClasse,
        groupe: publishedGroupe,
        codeEcole: effectiveSchoolCode,
        lienExempleScratch: '',
        niveau,
        nomProf: 'Prof. Mahfoud',
      });
      setTitre('');
      setConsigne('');
      setClasse('');
      setGroupe('Tous');
      setNiveau('Facile');
      setLastPublishedMeta({
        classe: publishedClasse,
        groupe: publishedGroupe,
        codeEcole: effectiveSchoolCode || 'NON-DEFINI',
      });
    } catch {
      setCreateErr("Impossible d'enregistrer l'exercice Scratch dans Firestore.");
    } finally {
      setCreating(false);
    }
  };

  const handleSaveReview = async (
    proj: ScratchProject,
    nextStatut: ScratchFeedbackStatus
  ) => {
    setSavingReviewId(proj.id);
    setSavedReviewId(null);
    try {
      const note = draftNotes[proj.id] ?? proj.note ?? '';
      const commentaireProf =
        draftComments[proj.id] ??
        proj.commentaireProf ??
        (nextStatut === 'bravo'
          ? 'Bravo ! Très beau travail sur Scratch !'
          : nextStatut === 'a_refaire'
            ? 'À refaire : vérifie bien la consigne et essaie encore.'
            : '');

      await onReviewScratchProject(proj.id, {
        note,
        statutEvaluation: nextStatut,
        commentaireProf,
      });
      setDraftComments((prev) => ({ ...prev, [proj.id]: commentaireProf }));
      setSavedReviewId(proj.id);
    } finally {
      setSavingReviewId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. PROJETS REÇUS (.SB3 TURBOWARP UNIQUEMENT) */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-extrabold text-slate-900">
              🐱 Projets reçus ({filteredProjects.length})
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="prof-scratch-proj-class" className="text-xs font-bold text-slate-600">
              Classe :
            </label>
            <select
              id="prof-scratch-proj-class"
              value={projClassFilter}
              onChange={(e) => setProjClassFilter(e.target.value as 'Toutes' | NiveauClasse)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-800"
            >
              <option value="Toutes">Toutes les classes</option>
              {CLASSES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Texte d'aide pour le prof en haut de page */}
        <div className="rounded-2xl bg-blue-50 border border-blue-200 p-4 text-xs sm:text-sm font-semibold text-blue-900 leading-relaxed">
          Pour ouvrir le projet d&apos;un élève : Télécharge son fichier .sb3, va sur turbowarp.org, clique sur Fichier &gt; Charger depuis votre ordinateur, et choisis le fichier.
        </div>

        {filteredProjects.length === 0 ? (
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-8 text-center text-sm text-slate-500">
            Aucun projet .sb3 reçu pour cette classe pour le moment.
          </div>
        ) : (
          <div className="space-y-4">
            {filteredProjects.map((proj) => {
              const currentNote = draftNotes[proj.id] ?? proj.note ?? '';
              const currentComment = draftComments[proj.id] ?? proj.commentaireProf ?? '';
              const fileName = proj.fichier_nom || `${proj.titre || 'projet'}.sb3`;
              const hasSb3File = Boolean(proj.fichier_data);

              return (
                <div
                  key={proj.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 sm:p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-lg bg-orange-50 border border-orange-200 text-xs font-extrabold text-orange-700">
                          {proj.classe}
                        </span>
                        <span className="font-bold text-slate-900 text-sm">
                          {proj.elevePrenom} {proj.eleveNom ?? ''}
                        </span>
                        <span className="text-slate-400" aria-hidden="true">
                          —
                        </span>
                        <span className="font-mono text-xs sm:text-sm font-bold text-slate-800 break-all">
                          {fileName}
                          {proj.fichier_taille_ko ? ` (${proj.fichier_taille_ko} Ko)` : ''}
                        </span>
                        <span className="text-slate-400" aria-hidden="true">
                          —
                        </span>
                        <span className="text-xs text-slate-500">
                          {formatShortDate(proj.dateCreation)}
                        </span>
                        {proj.statutEvaluation === 'bravo' && (
                          <span className="px-2.5 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                            👏 Bravo
                          </span>
                        )}
                        {proj.statutEvaluation === 'a_refaire' && (
                          <span className="px-2.5 py-0.5 rounded-lg bg-amber-100 text-amber-900 text-xs font-extrabold">
                            🔄 À refaire
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {hasSb3File ? (
                        <button
                          type="button"
                          onClick={() => triggerSb3Download(proj.fichier_data!, fileName)}
                          className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs transition-colors"
                        >
                          <span>📥 Télécharger le fichier .sb3</span>
                        </button>
                      ) : (
                        <span className="px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-500 text-xs font-semibold">
                          Fichier .sb3 non joint
                        </span>
                      )}
                      <button
                        type="button"
                        aria-label={`Supprimer le projet ${fileName}`}
                        onClick={() => onDeleteScratchProject(proj.id)}
                        className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Notation & Commentaire Prof ("Bravo" ou "À refaire") */}
                  <div className="pt-3 border-t border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                    <div className="md:col-span-2">
                      <label
                        htmlFor={`note-${proj.id}`}
                        className="block text-[11px] font-bold text-slate-600 mb-1"
                      >
                        Note (ex : 18/20)
                      </label>
                      <input
                        id={`note-${proj.id}`}
                        type="text"
                        value={currentNote}
                        onChange={(e) =>
                          setDraftNotes((prev) => ({ ...prev, [proj.id]: e.target.value }))
                        }
                        placeholder="18/20"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono font-bold"
                      />
                    </div>
                    <div className="md:col-span-5">
                      <label
                        htmlFor={`comment-${proj.id}`}
                        className="block text-[11px] font-bold text-slate-600 mb-1"
                      >
                        Commentaire pour l&apos;élève
                      </label>
                      <input
                        id={`comment-${proj.id}`}
                        type="text"
                        value={currentComment}
                        onChange={(e) =>
                          setDraftComments((prev) => ({ ...prev, [proj.id]: e.target.value }))
                        }
                        placeholder="Ex : Super animation, continue comme ça !"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                      />
                    </div>
                    <div className="md:col-span-5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={savingReviewId === proj.id}
                        onClick={() => handleSaveReview(proj, 'bravo')}
                        className="flex-1 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Bravo</span>
                      </button>
                      <button
                        type="button"
                        disabled={savingReviewId === proj.id}
                        onClick={() => handleSaveReview(proj, 'a_refaire')}
                        className="flex-1 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>À refaire</span>
                      </button>
                      <button
                        type="button"
                        disabled={savingReviewId === proj.id}
                        onClick={() =>
                          handleSaveReview(proj, proj.statutEvaluation || '')
                        }
                        className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <Save className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Enregistrer</span>
                      </button>
                    </div>
                  </div>
                  {savedReviewId === proj.id && (
                    <p className="text-xs font-bold text-emerald-700">
                      ✅ Évaluation enregistrée dans Firestore !
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 2. PUBLIER ET GÉRER LES PROJETS / EXERCICES SCRATCH (exercices_scratch) */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-extrabold text-slate-900">
              🧩 Publier un projet Scratch
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Choisis la Classe, le Groupe et rédige la consigne du projet TurboWarp à réaliser par tes élèves.
            </p>
          </div>
          {onPreviewAsStudent && (
            <button
              type="button"
              onClick={() =>
                onPreviewAsStudent(
                  exClassFilter !== 'Toutes' ? exClassFilter : '6ème'
                )
              }
              className="px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                Voir comme un élève de {exClassFilter !== 'Toutes' ? exClassFilter : '6ème'}
              </span>
            </button>
          )}
        </div>

        {createErr && (
          <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-bold text-rose-700">
            ⚠️ {createErr}
          </div>
        )}
        {lastPublishedMeta && (
          <div
            role="status"
            className="rounded-2xl bg-emerald-50 border-2 border-emerald-300 p-4 flex flex-wrap items-center justify-between gap-3"
          >
            <p className="text-xs sm:text-sm font-extrabold text-emerald-900">
              ✅ Publié avec succès pour : Classe {lastPublishedMeta.classe} - Groupe{' '}
              {lastPublishedMeta.groupe} - CodeEcole {lastPublishedMeta.codeEcole}
            </p>
            {onPreviewAsStudent && (
              <button
                type="button"
                onClick={() => onPreviewAsStudent(lastPublishedMeta.classe)}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shadow-xs"
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Voir comme un élève de {lastPublishedMeta.classe}</span>
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleCreateExercise} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
            <div className="md:col-span-5">
              <label htmlFor="prof-scratch-titre" className="block text-xs font-bold text-slate-700 mb-1">
                Titre de l&apos;exercice *
              </label>
              <input
                id="prof-scratch-titre"
                type="text"
                required
                value={titre}
                onChange={(e) => setTitre(e.target.value)}
                placeholder="Ex : Faire danser le lutin Scratch"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-sm"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="prof-scratch-classe" className="block text-xs font-bold text-slate-700 mb-1">
                Classe *
              </label>
              <select
                id="prof-scratch-classe"
                required
                value={classe}
                onChange={(e) => setClasse(e.target.value as '' | NiveauClasse)}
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
              <label htmlFor="prof-scratch-groupe" className="block text-xs font-bold text-slate-700 mb-1">
                Groupe *
              </label>
              <select
                id="prof-scratch-groupe"
                value={groupe}
                onChange={(e) => setGroupe(e.target.value as TargetGroupe)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-sm font-semibold"
              >
                {TARGET_GROUPES.map((g) => (
                  <option key={g} value={g}>
                    {g === 'Tous' ? 'Tous (A & B)' : `Groupe ${g}`}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label htmlFor="prof-scratch-niveau" className="block text-xs font-bold text-slate-700 mb-1">
                Niveau de difficulté
              </label>
              <select
                id="prof-scratch-niveau"
                value={niveau}
                onChange={(e) => setNiveau(e.target.value as ScratchDifficulty)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-sm font-semibold"
              >
                <option value="Facile">Facile</option>
                <option value="Moyen">Moyen</option>
                <option value="Difficile">Difficile</option>
              </select>
            </div>
          </div>

          <div className="space-y-3.5">
            <div>
              <label htmlFor="prof-scratch-consigne" className="block text-xs font-bold text-slate-700 mb-1">
                Consigne détaillée *
              </label>
              <textarea
                id="prof-scratch-consigne"
                rows={3}
                required
                value={consigne}
                onChange={(e) => setConsigne(e.target.value)}
                placeholder="Ex : 1) Ajoute le bloc Quand drapeau vert cliqué. 2) Fais avancer le chat de 10 pas 5 fois…"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-sm"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={creating}
                className="px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center gap-2 shadow-sm"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{creating ? 'Création…' : "Créer l'Exercice"}</span>
              </button>
            </div>
          </div>
        </form>

        {/* Liste des exercices Scratch existants */}
        <div className="pt-5 border-t border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-base font-extrabold text-slate-900">
              📋 Exercices Scratch publiés ({filteredExercises.length})
            </h3>
            <select
              aria-label="Filtrer les exercices Scratch par classe"
              value={exClassFilter}
              onChange={(e) => setExClassFilter(e.target.value as 'Toutes' | NiveauClasse)}
              className="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-800"
            >
              <option value="Toutes">Toutes les classes</option>
              {CLASSES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {filteredExercises.length === 0 ? (
            <p className="text-xs text-slate-500 py-2">
              Aucun exercice Scratch publié pour ce filtre.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredExercises.map((ex) => (
                <div
                  key={ex.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span className="px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-[11px] font-extrabold text-blue-700">
                        Classe : {ex.classe}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] font-bold text-slate-700">
                        {formatTargetGroupLabel(ex.groupe)}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                          DIFFICULTY_STYLES[ex.niveau]
                        }`}
                      >
                        {ex.niveau}
                      </span>
                    </div>
                    <p className="font-bold text-slate-900 text-sm">{ex.titre}</p>
                    <p className="text-xs text-slate-600 mt-1 line-clamp-2">{ex.consigne}</p>
                    <p className="text-[11px] font-mono text-slate-500 mt-1">
                      CodeÉcole : {ex.codeEcole || school?.codeEcole || '—'}
                    </p>
                    {onPreviewAsStudent && (
                      <button
                        type="button"
                        onClick={() => onPreviewAsStudent(ex.classe)}
                        className="mt-2.5 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <Eye className="w-3 h-3" aria-hidden="true" />
                        <span>Voir comme un élève de {ex.classe}</span>
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label={`Supprimer l'exercice ${ex.titre}`}
                    onClick={() => onDeleteScratchExercise(ex.id)}
                    className="p-2 rounded-xl bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
