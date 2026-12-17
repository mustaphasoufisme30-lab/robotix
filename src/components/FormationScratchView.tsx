import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Download,
  FileCheck2,
  GraduationCap,
  Layers,
  ListChecks,
  PlayCircle,
  Sparkles,
  Target,
} from 'lucide-react';
import type { School, Student } from '../types';
import {
  SCRATCH_CORRECTED_EXERCISES,
  SCRATCH_COURSE_MODULES,
  SCRATCH_LEVEL_META,
  type ScratchCorrectedExercise,
  type ScratchCourseModule,
  type ScratchExerciseLevel,
} from '../data/scratchCurriculum';
import {
  computeScratchProgressStats,
  loadScratchCourseProgress,
  saveScratchCourseProgress,
  toggleModuleCompleted,
  type ScratchCourseProgress,
} from '../utils/scratchCourseProgress';
import { downloadScratchCorrectionPdf, downloadScratchModulePdf } from '../utils/scratchPdf';
import { ScratchBlockRenderer } from './ScratchBlockRenderer';
import { ScratchModuleIllustration } from './ScratchModuleIllustration';
import type { ScratchFormationSection } from './FormationScratchDropdown';

interface FormationScratchViewProps {
  initialSection?: ScratchFormationSection;
  student?: Student | null;
  school?: School | null;
  onBackHome?: () => void;
  onSectionChange?: (section: ScratchFormationSection) => void;
}

export function FormationScratchView({
  initialSection = 'cours',
  student = null,
  school = null,
  onBackHome,
  onSectionChange,
}: FormationScratchViewProps) {
  const [section, setSection] = useState<ScratchFormationSection>(initialSection);
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null);
  const [showCorrection, setShowCorrection] = useState(false);

  const [levelFilter, setLevelFilter] = useState<'all' | ScratchExerciseLevel>('all');
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>(
    SCRATCH_CORRECTED_EXERCISES[0]?.id ?? 'ex-1'
  );
  const [downloadingPdfId, setDownloadingPdfId] = useState<string | null>(null);
  const [pdfFeedback, setPdfFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const [heroImgError, setHeroImgError] = useState(false);

  const [progress, setProgress] = useState<ScratchCourseProgress>(() =>
    loadScratchCourseProgress(student?.id)
  );

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    setProgress(loadScratchCourseProgress(student?.id));
  }, [student?.id]);

  const progressStats = computeScratchProgressStats(
    progress.completedModuleIds,
    SCRATCH_COURSE_MODULES.length
  );

  const selectedModule: ScratchCourseModule | null =
    SCRATCH_COURSE_MODULES.find((m) => m.id === selectedModuleId) ?? null;

  const selectedModuleIndex = selectedModule
    ? SCRATCH_COURSE_MODULES.findIndex((m) => m.id === selectedModule.id)
    : -1;
  const nextModule =
    selectedModuleIndex >= 0 && selectedModuleIndex + 1 < SCRATCH_COURSE_MODULES.length
      ? SCRATCH_COURSE_MODULES[selectedModuleIndex + 1]
      : null;

  const filteredExercises: ScratchCorrectedExercise[] =
    levelFilter === 'all'
      ? SCRATCH_CORRECTED_EXERCISES
      : SCRATCH_CORRECTED_EXERCISES.filter((ex) => ex.level === levelFilter);

  const activeExercise: ScratchCorrectedExercise =
    filteredExercises.find((e) => e.id === selectedExerciseId) ??
    filteredExercises[0] ??
    SCRATCH_CORRECTED_EXERCISES[0];

  const handleOpenModule = (mod: ScratchCourseModule) => {
    setSelectedModuleId(mod.id);
    setShowCorrection(false);
    const updated: ScratchCourseProgress = { ...progress, lastModuleId: mod.id };
    setProgress(updated);
    saveScratchCourseProgress(updated, student?.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleModuleComplete = (moduleId: string, forceValue?: boolean) => {
    const updated = toggleModuleCompleted(progress, moduleId, forceValue);
    setProgress(updated);
    saveScratchCourseProgress(updated, student?.id);
  };

  const handleNextLesson = () => {
    if (selectedModule) {
      handleToggleModuleComplete(selectedModule.id, true);
    }
    if (nextModule) {
      handleOpenModule(nextModule);
    }
  };

  const handleDownloadPdf = async (exercise: ScratchCorrectedExercise) => {
    setPdfFeedback(null);
    setDownloadingPdfId(exercise.id);
    try {
      await downloadScratchCorrectionPdf(exercise, {
        schoolName: school?.nomEcole || 'École Jall Al Amal - ROBOTIX',
      });
      setPdfFeedback({
        type: 'success',
        text: `La fiche PDF « Exercice ${exercise.number} : ${exercise.title} » a été générée et téléchargée.`,
      });
    } catch {
      setPdfFeedback({
        type: 'error',
        text: 'Impossible de générer le document PDF. Réessaie dans un instant.',
      });
    } finally {
      setDownloadingPdfId(null);
    }
  };

  const handleDownloadModulePdf = async (mod: ScratchCourseModule) => {
    setPdfFeedback(null);
    setDownloadingPdfId(mod.id);
    try {
      await downloadScratchModulePdf(mod, {
        schoolName: school?.nomEcole || 'École Jall Al Amal - ROBOTIX',
      });
      setPdfFeedback({
        type: 'success',
        text: `Le cours PDF « Module ${mod.number} : ${mod.title} » a été généré et téléchargé.`,
      });
    } catch {
      setPdfFeedback({
        type: 'error',
        text: 'Impossible de générer le document PDF du module. Réessaie dans un instant.',
      });
    } finally {
      setDownloadingPdfId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Page d'accueil & En-tête LMS de la Formation Scratch */}
      <section className="relative overflow-hidden rounded-[26px] bg-gradient-to-r from-[#0D2D6B] via-[#1665E8] to-[#2B85FF] text-white shadow-[0_16px_38px_rgba(22,101,232,0.22)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-4 p-5 sm:p-8">
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              {onBackHome && (
                <button
                  type="button"
                  onClick={onBackHome}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />
                  <span>Accueil</span>
                </button>
              )}
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-200">
                <GraduationCap className="w-4 h-4" aria-hidden="true" />
                <span>Formation Scratch · Informatique Primaire</span>
              </span>
            </div>

            <div className="space-y-2">
              <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold leading-tight text-white">
                Formation Scratch de A à Z
              </h1>
              <p className="text-sm sm:text-base font-semibold text-blue-50/95 max-w-2xl leading-relaxed">
                Bienvenue dans la formation Scratch ! Apprends à programmer, crée tes propres animations et développe tes premiers jeux vidéo.
              </p>
            </div>

            {/* Barre de progression globale de l'élève */}
            <div className="rounded-2xl bg-white/12 border border-white/20 p-3.5 sm:p-4 max-w-xl space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
                <span>Progression dans le cours</span>
                <span className="tabular-nums text-[#FFD836]">
                  {progressStats.completedCount} / {progressStats.totalCount} modules terminés ({progressStats.percent}%)
                </span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={progressStats.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Progression dans la formation Scratch"
                className="h-2.5 w-full rounded-full bg-white/20 overflow-hidden"
              >
                <div
                  style={{ width: `${progressStats.percent}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-[#FFE259] to-[#FF9F1C] transition-all duration-300"
                />
              </div>
            </div>

            {/* Sélecteur Cours / Exercices corrigés */}
            <div
              role="tablist"
              aria-label="Rubriques de la formation Scratch"
              className="inline-flex flex-wrap items-center gap-2 pt-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={section === 'cours'}
                data-testid="formation-tab-cours"
                onClick={() => {
                  setSection('cours');
                  setSelectedModuleId(null);
                  onSectionChange?.('cours');
                }}
                className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 transition-all min-h-[44px] ${
                  section === 'cours'
                    ? 'bg-[#FFD836] text-[#0D2D6B] shadow-sm'
                    : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                <BookOpen className="w-4 h-4" aria-hidden="true" />
                <span>Cours ({SCRATCH_COURSE_MODULES.length} modules)</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={section === 'exercices'}
                data-testid="formation-tab-exercices"
                onClick={() => {
                  setSection('exercices');
                  onSectionChange?.('exercices');
                }}
                className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 transition-all min-h-[44px] ${
                  section === 'exercices'
                    ? 'bg-[#FF8C1A] text-white shadow-sm'
                    : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                <FileCheck2 className="w-4 h-4" aria-hidden="true" />
                <span>Exercices corrigés ({SCRATCH_CORRECTED_EXERCISES.length})</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-4 hidden sm:flex justify-center">
            {!heroImgError ? (
              <img
                src="/src/assets/images/lms-lesson-scratch.webp"
                alt="Illustration de programmation Scratch avec blocs visuels colorés pour débutants"
                width={260}
                height={260}
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgError(true)}
                className="w-full max-w-[260px] aspect-square object-cover rounded-2xl border-2 border-white/25 shadow-lg"
              />
            ) : (
              <div className="w-full max-w-[240px] aspect-square rounded-2xl bg-white/10 border border-white/20 flex flex-col items-center justify-center p-6 text-center">
                <Sparkles className="w-12 h-12 text-[#FFD836] mb-2" aria-hidden="true" />
                <p className="font-display font-extrabold text-lg">Scratch 3.0</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* RUBRIQUE 1 : COURS - PROGRAMME EN 10 MODULES PROGRESSIFS          */}
      {/* ================================================================= */}
      {section === 'cours' && !selectedModule && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#0D2D6B]">
                Programme pédagogique complet (Modules 1 à 10)
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Suis les chapitres dans l’ordre pour maîtriser chaque famille de blocs Scratch.
              </p>
            </div>
            {progress.lastModuleId && (
              <button
                type="button"
                onClick={() => {
                  const found = SCRATCH_COURSE_MODULES.find((m) => m.id === progress.lastModuleId);
                  if (found) handleOpenModule(found);
                }}
                className="px-4 py-2 rounded-xl bg-[#EEF4FF] hover:bg-blue-100 text-[#1665E8] text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                <PlayCircle className="w-4 h-4" aria-hidden="true" />
                <span>Reprendre le dernier chapitre</span>
              </button>
            )}
          </div>

          {pdfFeedback && (
            <div
              role="status"
              className={`rounded-2xl border p-4 text-sm font-bold flex items-center justify-between gap-3 ${
                pdfFeedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              <span>{pdfFeedback.text}</span>
              <button
                type="button"
                onClick={() => setPdfFeedback(null)}
                className="px-2.5 py-1 rounded-lg bg-white/70 text-xs font-extrabold"
              >
                OK
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {SCRATCH_COURSE_MODULES.map((mod) => {
              const isCompleted = progress.completedModuleIds.includes(mod.id);
              return (
                <article
                  key={mod.id}
                  data-testid={`scratch-module-card-${mod.number}`}
                  className="rounded-[22px] bg-white border border-slate-200/90 hover:border-blue-300 shadow-[0_6px_20px_rgba(15,43,98,0.05)] p-5 flex flex-col justify-between gap-4 transition-all"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          style={{ backgroundColor: mod.accentHex }}
                          className="w-11 h-11 rounded-2xl text-white font-display text-lg font-extrabold flex items-center justify-center shrink-0 shadow-2xs tabular-nums"
                        >
                          {mod.number}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                            <span>Module {mod.number}</span>
                            <span aria-hidden="true">·</span>
                            <span>{mod.durationLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span>{mod.topics.length} notions</span>
                          </div>
                          <h3 className="font-display text-lg font-extrabold text-[#0D2D6B] leading-snug mt-0.5">
                            {mod.title}
                          </h3>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleModuleComplete(mod.id)}
                        aria-label={
                          isCompleted
                            ? `Marquer Module ${mod.number} comme non terminé`
                            : `Marquer Module ${mod.number} comme terminé`
                        }
                        className={`shrink-0 p-1.5 rounded-xl transition-colors ${
                          isCompleted
                            ? 'text-emerald-600 bg-emerald-50 hover:bg-emerald-100'
                            : 'text-slate-400 hover:text-[#1665E8] hover:bg-slate-100'
                        }`}
                      >
                        {isCompleted ? (
                          <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                        ) : (
                          <Circle className="w-5 h-5" aria-hidden="true" />
                        )}
                      </button>
                    </div>

                    <p className="text-sm text-slate-600 leading-relaxed">{mod.subtitle}</p>

                    <ul className="space-y-1 text-xs text-slate-600 border-t border-slate-100 pt-3">
                      {mod.topics.slice(0, 3).map((tp, idx) => (
                        <li key={idx} className="truncate">
                          • {tp.title}
                        </li>
                      ))}
                      {mod.topics.length > 3 && (
                        <li className="text-[#1665E8] font-bold">
                          + {mod.topics.length - 3} autre{mod.topics.length - 3 > 1 ? 's' : ''} notion
                          {mod.topics.length - 3 > 1 ? 's' : ''}
                        </li>
                      )}
                    </ul>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <button
                      type="button"
                      data-testid={`open-module-${mod.number}`}
                      onClick={() => handleOpenModule(mod)}
                      className={`flex-1 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors min-h-[44px] ${
                        isCompleted
                          ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
                          : 'bg-[#1665E8] hover:bg-[#0D56D9] text-white shadow-xs'
                      }`}
                    >
                      <span>
                        {isCompleted ? 'Revoir le chapitre' : `Ouvrir le Module ${mod.number}`}
                      </span>
                      <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      data-testid={`download-scratch-module-card-pdf-${mod.number}`}
                      disabled={downloadingPdfId === mod.id}
                      onClick={() => handleDownloadModulePdf(mod)}
                      aria-label={`Télécharger le Module ${mod.number} en PDF`}
                      className="py-2.5 px-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 hover:text-[#1665E8] disabled:opacity-60 text-slate-700 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors min-h-[44px] whitespace-nowrap"
                    >
                      <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        {downloadingPdfId === mod.id ? 'PDF…' : 'Télécharger en PDF'}
                      </span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* LECTEUR D'UN CHAPITRE DE COURS */}
      {section === 'cours' && selectedModule && (
        <article
          data-testid={`module-detail-${selectedModule.number}`}
          className="bg-white rounded-[24px] border border-slate-200/90 shadow-xs p-5 sm:p-8 space-y-7"
        >
          {/* Barre supérieure du chapitre */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <button
              type="button"
              onClick={() => setSelectedModuleId(null)}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold inline-flex items-center gap-1.5 min-h-[40px]"
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
              <span>Tous les modules</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-500">
                Module {selectedModule.number} / {SCRATCH_COURSE_MODULES.length} · {selectedModule.durationLabel}
              </span>
              <button
                type="button"
                data-testid="download-scratch-module-pdf-btn"
                disabled={downloadingPdfId === selectedModule.id}
                onClick={() => handleDownloadModulePdf(selectedModule)}
                className="px-3.5 py-2 rounded-xl bg-[#1665E8] hover:bg-[#0D56D9] disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors min-h-[40px] whitespace-nowrap"
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {downloadingPdfId === selectedModule.id
                    ? 'Génération du PDF…'
                    : 'Télécharger en PDF'}
                </span>
              </button>
              <button
                type="button"
                data-testid="toggle-module-complete-btn"
                onClick={() => handleToggleModuleComplete(selectedModule.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors min-h-[40px] ${
                  progress.completedModuleIds.includes(selectedModule.id)
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 border border-slate-200'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>
                  {progress.completedModuleIds.includes(selectedModule.id)
                    ? 'Module terminé'
                    : 'Marquer comme terminé'}
                </span>
              </button>
            </div>
          </div>

          {pdfFeedback && (
            <div
              role="status"
              className={`rounded-2xl border p-4 text-sm font-bold flex items-center justify-between gap-3 ${
                pdfFeedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              <span>{pdfFeedback.text}</span>
              <button
                type="button"
                onClick={() => setPdfFeedback(null)}
                className="px-2.5 py-1 rounded-lg bg-white/70 text-xs font-extrabold"
              >
                OK
              </button>
            </div>
          )}

          {/* Titre clair */}
          <header className="space-y-2">
            <div className="flex items-center gap-3">
              <span
                style={{ backgroundColor: selectedModule.accentHex }}
                className="w-11 h-11 rounded-2xl text-white font-display text-xl font-extrabold flex items-center justify-center shrink-0"
              >
                {selectedModule.number}
              </span>
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0D2D6B]">
                  Module {selectedModule.number} : {selectedModule.title}
                </h2>
                <p className="text-sm text-slate-600">{selectedModule.subtitle}</p>
              </div>
            </div>
          </header>

          {/* 1. Objectifs pédagogiques */}
          <section className="rounded-2xl bg-[#EEF4FF] border border-blue-200/80 p-5 space-y-3">
            <h3 className="font-display text-base sm:text-lg font-extrabold text-[#0D2D6B] flex items-center gap-2">
              <Target className="w-5 h-5 text-[#1665E8]" aria-hidden="true" />
              <span>Objectifs pédagogiques</span>
            </h3>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {selectedModule.objectives.map((obj, idx) => (
                <li key={idx} className="flex items-start gap-2 text-sm text-slate-800">
                  <CheckCircle2 className="w-4 h-4 text-[#1665E8] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{obj}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* 2. Explication détaillée et simple */}
          <section className="space-y-3">
            <h3 className="font-display text-lg font-extrabold text-[#0D2D6B] flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#1665E8]" aria-hidden="true" />
              <span>Notions essentielles du chapitre</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {selectedModule.topics.map((topic, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-1.5"
                >
                  <h4 className="font-display text-sm sm:text-base font-extrabold text-[#0D2D6B]">
                    {idx + 1}. {topic.title}
                  </h4>
                  <p className="text-sm text-slate-700 leading-relaxed">{topic.explanation}</p>
                </div>
              ))}
            </div>
          </section>

          {/* 3. Illustration explicative */}
          <section className="space-y-2.5">
            <h3 className="font-display text-lg font-extrabold text-[#0D2D6B] flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#1665E8]" aria-hidden="true" />
              <span>Schéma explicatif</span>
            </h3>
            <ScratchModuleIllustration illustrationId={selectedModule.illustrationId} />
          </section>

          {/* 4. Exemple de script Scratch avec ses blocs visuels */}
          <section className="space-y-3">
            <div>
              <h3 className="font-display text-lg font-extrabold text-[#0D2D6B]">
                Exemple de script Scratch : {selectedModule.exampleTitle}
              </h3>
              <p className="text-sm text-slate-600 mt-0.5">{selectedModule.exampleCaption}</p>
            </div>
            <ScratchBlockRenderer scripts={selectedModule.exampleScripts} />
          </section>

          {/* 5. Étapes de réalisation */}
          <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-3">
            <h3 className="font-display text-base sm:text-lg font-extrabold text-[#0D2D6B] flex items-center gap-2">
              <ListChecks className="w-5 h-5 text-[#1665E8]" aria-hidden="true" />
              <span>Étapes de réalisation</span>
            </h3>
            <ol className="space-y-2">
              {selectedModule.steps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-3 text-sm text-slate-800">
                  <span className="w-6 h-6 rounded-full bg-[#1665E8] text-white text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums">
                    {idx + 1}
                  </span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
            </ol>
          </section>

          {/* 6. Exercice d'application + 7. Correction expliquée étape par étape */}
          <section className="rounded-2xl border border-orange-200 bg-orange-50/50 p-5 space-y-4">
            <div className="space-y-1">
              <p className="text-xs font-extrabold text-orange-700">Exercice d’application</p>
              <h3 className="font-display text-lg font-extrabold text-slate-900">
                {selectedModule.applicationExercise.title}
              </h3>
              <p className="text-sm text-slate-800 leading-relaxed">
                {selectedModule.applicationExercise.prompt}
              </p>
            </div>

            <div>
              <button
                type="button"
                data-testid="toggle-module-correction-btn"
                aria-expanded={showCorrection}
                onClick={() => setShowCorrection((prev) => !prev)}
                className="px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 transition-colors min-h-[44px]"
              >
                <span>
                  {showCorrection
                    ? 'Masquer la correction expliquée'
                    : 'Voir la correction expliquée étape par étape'}
                </span>
                {showCorrection ? (
                  <ChevronUp className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>

            {showCorrection && (
              <div className="rounded-2xl bg-white border border-orange-200 p-4 sm:p-5 space-y-4">
                <div className="space-y-2">
                  <h4 className="font-display text-sm sm:text-base font-extrabold text-[#0D2D6B]">
                    Explication étape par étape
                  </h4>
                  <ol className="space-y-1.5 text-sm text-slate-700">
                    {selectedModule.correction.explanationSteps.map((line, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="font-extrabold text-orange-600 tabular-nums">{i + 1}.</span>
                        <span>{line}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <ScratchBlockRenderer scripts={selectedModule.correction.scripts} />
              </div>
            )}
          </section>

          {/* 8. Bouton « Leçon suivante » */}
          <footer className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setSelectedModuleId(null)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-extrabold min-h-[44px]"
            >
              Retour à la liste des modules
            </button>

            {nextModule ? (
              <button
                type="button"
                data-testid="next-lesson-btn"
                onClick={handleNextLesson}
                className="px-5 py-3 rounded-xl bg-[#1665E8] hover:bg-[#0D56D9] text-white text-sm font-extrabold inline-flex items-center gap-2 shadow-sm min-h-[44px]"
              >
                <span>Leçon suivante : {nextModule.title}</span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  handleToggleModuleComplete(selectedModule.id, true);
                  setSection('exercices');
                }}
                className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold inline-flex items-center gap-2 shadow-sm min-h-[44px]"
              >
                <span>Passer aux exercices corrigés</span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
              </button>
            )}
          </footer>
        </article>
      )}

      {/* ================================================================= */}
      {/* RUBRIQUE 2 : EXERCICES CORRIGÉS & TÉLÉCHARGEMENT PDF              */}
      {/* ================================================================= */}
      {section === 'exercices' && (
        <section className="space-y-5">
          {/* En-tête + Filtres par niveau */}
          <div className="bg-white rounded-[22px] border border-slate-200/90 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#0D2D6B]">
                  Bibliothèque d’exercices Scratch corrigés
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  3 niveaux progressifs avec scripts en blocs visuels et fiches PDF prêtes à imprimer.
                </p>
              </div>
              <span className="text-xs font-extrabold text-slate-500 tabular-nums">
                {filteredExercises.length} exercice{filteredExercises.length > 1 ? 's' : ''} affiché
                {filteredExercises.length > 1 ? 's' : ''}
              </span>
            </div>

            <div
              role="group"
              aria-label="Filtrer les exercices par niveau"
              className="flex flex-wrap items-center gap-2"
            >
              <button
                type="button"
                data-testid="level-filter-all"
                onClick={() => setLevelFilter('all')}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border transition-colors min-h-[40px] ${
                  levelFilter === 'all'
                    ? 'bg-[#0D2D6B] text-white border-[#0D2D6B]'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-300'
                }`}
              >
                Tous les niveaux ({SCRATCH_CORRECTED_EXERCISES.length})
              </button>
              {(['debutant', 'intermediaire', 'avance'] as ScratchExerciseLevel[]).map((lvl) => {
                const meta = SCRATCH_LEVEL_META[lvl];
                const count = SCRATCH_CORRECTED_EXERCISES.filter((e) => e.level === lvl).length;
                return (
                  <button
                    key={lvl}
                    type="button"
                    data-testid={`level-filter-${lvl}`}
                    onClick={() => setLevelFilter(lvl)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border transition-colors min-h-[40px] ${
                      levelFilter === lvl
                        ? 'bg-[#1665E8] text-white border-[#1665E8]'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
                    }`}
                  >
                    {meta.title} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          {pdfFeedback && (
            <div
              role="status"
              className={`rounded-2xl border p-4 text-sm font-bold flex items-center justify-between gap-3 ${
                pdfFeedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              <span>{pdfFeedback.text}</span>
              <button
                type="button"
                onClick={() => setPdfFeedback(null)}
                className="px-2.5 py-1 rounded-lg bg-white/70 text-xs font-extrabold"
              >
                OK
              </button>
            </div>
          )}

          {/* Vue Maître-Détail responsive : Liste des exercices à gauche + Fiche complète à droite */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Liste sélective des exercices */}
            <div className="lg:col-span-4 space-y-2.5">
              {filteredExercises.map((ex) => {
                const isSelected = activeExercise.id === ex.id;
                const levelMeta = SCRATCH_LEVEL_META[ex.level];
                return (
                  <button
                    key={ex.id}
                    type="button"
                    data-testid={`select-exercise-${ex.number}`}
                    onClick={() => setSelectedExerciseId(ex.id)}
                    className={`w-full text-start rounded-2xl border p-4 transition-all flex items-start gap-3 ${
                      isSelected
                        ? 'bg-white border-[#1665E8] ring-2 ring-blue-100 shadow-sm'
                        : 'bg-white border-slate-200 hover:border-blue-300'
                    }`}
                  >
                    <span
                      className={`w-9 h-9 rounded-xl font-display text-sm font-extrabold flex items-center justify-center shrink-0 tabular-nums ${
                        isSelected
                          ? 'bg-[#1665E8] text-white'
                          : 'bg-slate-100 text-[#0D2D6B]'
                      }`}
                    >
                      {ex.number}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[11px] font-bold text-slate-500">
                        {levelMeta.title}
                      </span>
                      <span className="block font-display text-sm sm:text-base font-extrabold text-[#0D2D6B] leading-snug mt-0.5">
                        Exercice {ex.number} : {ex.title}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Fiche détaillée complète de l'exercice + Bouton Télécharger PDF */}
            <article
              data-testid={`exercise-detail-${activeExercise.number}`}
              className="lg:col-span-8 bg-white rounded-[24px] border border-slate-200/90 shadow-xs p-5 sm:p-7 space-y-6"
            >
              {/* 1. Numéro, titre, niveau et bouton Télécharger la correction en PDF */}
              <header className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-500">
                    <span>{activeExercise.levelLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>Prof : MAHFOUD Mustapha</span>
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl font-extrabold text-[#0D2D6B]">
                    Exercice {activeExercise.number} : {activeExercise.title}
                  </h3>
                </div>

                <button
                  type="button"
                  data-testid="download-scratch-pdf-btn"
                  disabled={downloadingPdfId === activeExercise.id}
                  onClick={() => handleDownloadPdf(activeExercise)}
                  className="px-4 py-3 rounded-xl bg-[#1665E8] hover:bg-[#0D56D9] disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-sm transition-colors min-h-[44px] whitespace-nowrap"
                >
                  <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {downloadingPdfId === activeExercise.id
                      ? 'Génération du PDF…'
                      : 'Télécharger la correction en PDF'}
                  </span>
                </button>
              </header>

              {/* 2. Objectif à atteindre */}
              <section className="rounded-2xl bg-[#EEF4FF] border border-blue-200/80 p-4 space-y-1">
                <h4 className="font-display text-sm font-extrabold text-[#0D2D6B]">
                  Objectif à atteindre
                </h4>
                <p className="text-sm text-slate-800 leading-relaxed">{activeExercise.objective}</p>
              </section>

              {/* 3. Énoncé détaillé */}
              <section className="space-y-1.5">
                <h4 className="font-display text-base font-extrabold text-[#0D2D6B]">
                  Énoncé détaillé
                </h4>
                <p className="text-sm text-slate-700 leading-relaxed">{activeExercise.statement}</p>
              </section>

              {/* 4. Consignes de réalisation */}
              <section className="space-y-2.5">
                <h4 className="font-display text-base font-extrabold text-[#0D2D6B]">
                  Consignes de réalisation
                </h4>
                <ol className="space-y-2">
                  {activeExercise.instructions.map((step, i) => (
                    <li key={i} className="flex items-start gap-3 text-sm text-slate-700">
                      <span className="w-6 h-6 rounded-full bg-slate-100 text-[#0D2D6B] text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums">
                        {i + 1}
                      </span>
                      <span className="pt-0.5">{step}</span>
                    </li>
                  ))}
                </ol>
              </section>

              {/* 5. Script Scratch de correction sous forme de blocs visuels */}
              <section className="space-y-2.5">
                <h4 className="font-display text-base font-extrabold text-[#0D2D6B]">
                  Script Scratch de correction (blocs visuels)
                </h4>
                <ScratchBlockRenderer scripts={activeExercise.correctionScripts} />
              </section>

              {/* 6. Explication pédagogique du fonctionnement du script */}
              <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-2">
                <h4 className="font-display text-base font-extrabold text-[#0D2D6B]">
                  Explication pédagogique du fonctionnement
                </h4>
                <ul className="space-y-1.5 text-sm text-slate-700">
                  {activeExercise.pedagogicalExplanation.map((line, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-[#1665E8] font-extrabold">•</span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </section>

              {/* 7. Résultat attendu */}
              <section className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 sm:p-5 space-y-1.5">
                <h4 className="font-display text-sm sm:text-base font-extrabold text-emerald-900">
                  Résultat attendu
                </h4>
                <p className="text-sm text-emerald-950 leading-relaxed">
                  {activeExercise.expectedResult}
                </p>
              </section>
            </article>
          </div>
        </section>
      )}
    </div>
  );
}
