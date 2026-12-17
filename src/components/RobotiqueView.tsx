import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  Circle,
  Compass,
  Cpu,
  Download,
  FileCheck2,
  Layers,
  ListChecks,
  PlayCircle,
  Target,
  Terminal,
} from 'lucide-react';
import type { School, Student } from '../types';
import {
  ROBOTICS_CORRECTED_EXERCISES,
  ROBOTICS_COURSE_MODULES,
  ROBOTICS_LEVEL_META,
  type RoboticsCorrectedExercise,
  type RoboticsCourseModule,
  type RoboticsDifficulty,
} from '../data/roboticsCurriculum';
import {
  computeRoboticsProgressStats,
  loadRoboticsCourseProgress,
  saveRoboticsCourseProgress,
  toggleRoboticsModuleCompleted,
  type RoboticsCourseProgress,
} from '../utils/roboticsCourseProgress';
import {
  downloadRoboticsCoursePdf,
  downloadRoboticsExercisePdf,
} from '../utils/roboticsPdf';
import { AsebaStudioWindow } from './AsebaStudioWindow';
import { ThymioHardwareDiagram } from './ThymioHardwareDiagram';

export type RobotiqueSubView = 'home' | 'cours' | 'exercices';

interface RobotiqueViewProps {
  initialSection?: RobotiqueSubView;
  student?: Student | null;
  school?: School | null;
  onBackHome?: () => void;
  onSectionChange?: (section: RobotiqueSubView) => void;
}

const THYMIO_HERO_IMG = '/src/assets/images/thymio-robot-hero.webp';

export function RobotiqueView({
  initialSection = 'home',
  student = null,
  school = null,
  onBackHome,
  onSectionChange,
}: RobotiqueViewProps) {
  const [subView, setSubView] = useState<RobotiqueSubView>(initialSection);
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null);
  const [courseLevelFilter, setCourseLevelFilter] = useState<'all' | RoboticsDifficulty>('all');

  const [exLevelFilter, setExLevelFilter] = useState<'all' | RoboticsDifficulty>('all');
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>(
    ROBOTICS_CORRECTED_EXERCISES[0]?.id ?? 'rob-ex-1'
  );

  const [downloadingPdfKey, setDownloadingPdfKey] = useState<string | null>(null);
  const [pdfFeedback, setPdfFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [thymioImgError, setThymioImgError] = useState(false);

  const [progress, setProgress] = useState<RoboticsCourseProgress>(() =>
    loadRoboticsCourseProgress(student?.id)
  );

  useEffect(() => {
    setSubView(initialSection);
  }, [initialSection]);

  useEffect(() => {
    setProgress(loadRoboticsCourseProgress(student?.id));
  }, [student?.id]);

  const progressStats = computeRoboticsProgressStats(
    progress.completedModuleIds,
    ROBOTICS_COURSE_MODULES.length
  );

  const filteredModules =
    courseLevelFilter === 'all'
      ? ROBOTICS_COURSE_MODULES
      : ROBOTICS_COURSE_MODULES.filter((m) => m.level === courseLevelFilter);

  const selectedModule: RoboticsCourseModule | null =
    ROBOTICS_COURSE_MODULES.find((m) => m.id === selectedModuleId) ?? null;

  const selectedModuleIndex = selectedModule
    ? ROBOTICS_COURSE_MODULES.findIndex((m) => m.id === selectedModule.id)
    : -1;
  const nextModule =
    selectedModuleIndex >= 0 && selectedModuleIndex + 1 < ROBOTICS_COURSE_MODULES.length
      ? ROBOTICS_COURSE_MODULES[selectedModuleIndex + 1]
      : null;

  const filteredExercises: RoboticsCorrectedExercise[] =
    exLevelFilter === 'all'
      ? ROBOTICS_CORRECTED_EXERCISES
      : ROBOTICS_CORRECTED_EXERCISES.filter((ex) => ex.level === exLevelFilter);

  const activeExercise: RoboticsCorrectedExercise =
    filteredExercises.find((e) => e.id === selectedExerciseId) ??
    filteredExercises[0] ??
    ROBOTICS_CORRECTED_EXERCISES[0];

  const handleOpenModule = (mod: RoboticsCourseModule) => {
    setSubView('cours');
    setSelectedModuleId(mod.id);
    const updated: RoboticsCourseProgress = { ...progress, lastModuleId: mod.id };
    setProgress(updated);
    saveRoboticsCourseProgress(updated, student?.id);
    window.scrollTo({ top: 0 });
  };

  const handleToggleModuleComplete = (moduleId: string, forceValue?: boolean) => {
    const updated = toggleRoboticsModuleCompleted(progress, moduleId, forceValue);
    setProgress(updated);
    saveRoboticsCourseProgress(updated, student?.id);
  };

  const handleNextModule = () => {
    if (selectedModule) {
      handleToggleModuleComplete(selectedModule.id, true);
    }
    if (nextModule) {
      handleOpenModule(nextModule);
    }
  };

  const handleDownloadCoursePdf = async (mod: RoboticsCourseModule) => {
    setPdfFeedback(null);
    setDownloadingPdfKey(mod.id);
    try {
      await downloadRoboticsCoursePdf(mod, {
        schoolName: school?.nomEcole || 'École Jall Al Amal - ROBOTIX',
      });
      setPdfFeedback({
        type: 'success',
        text: `Le cours « Module ${mod.number} : ${mod.title} » a été téléchargé en PDF.`,
      });
    } catch {
      setPdfFeedback({
        type: 'error',
        text: 'Impossible de générer le PDF du cours. Réessaie dans un instant.',
      });
    } finally {
      setDownloadingPdfKey(null);
    }
  };

  const handleDownloadExercisePdf = async (ex: RoboticsCorrectedExercise) => {
    setPdfFeedback(null);
    setDownloadingPdfKey(ex.id);
    try {
      await downloadRoboticsExercisePdf(ex, {
        schoolName: school?.nomEcole || 'École Jall Al Amal - ROBOTIX',
      });
      setPdfFeedback({
        type: 'success',
        text: `L’exercice corrigé « Exercice ${ex.number} : ${ex.title} » a été téléchargé en PDF.`,
      });
    } catch {
      setPdfFeedback({
        type: 'error',
        text: 'Impossible de générer le PDF de l’exercice. Réessaie dans un instant.',
      });
    } finally {
      setDownloadingPdfKey(null);
    }
  };

  return (
    <div className="space-y-6" data-testid="robotique-page">
      {/* En-tête LMS Robotique + Barre de progression */}
      <section className="relative overflow-hidden rounded-[26px] bg-gradient-to-r from-[#0B2559] via-[#1355D1] to-[#0EA5E9] text-white shadow-[0_16px_38px_rgba(14,165,233,0.22)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-5 p-5 sm:p-8">
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              {onBackHome && (
                <button
                  type="button"
                  onClick={onBackHome}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold transition-colors whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />
                  <span>Accueil</span>
                </button>
              )}
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-cyan-100">
                <Bot className="w-4 h-4" aria-hidden="true" />
                <span>Robotique Éducative · Thymio II & Aseba Studio</span>
              </span>
            </div>

            <div className="space-y-2">
              <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold leading-tight text-white [text-wrap:balance]">
                Espace Robotique : Thymio & Aseba Studio
              </h1>
              <p className="text-sm sm:text-base font-semibold text-blue-50/95 max-w-2xl leading-relaxed">
                Découvre le robot Thymio, comprends ses capteurs et ses moteurs, et apprends à le programmer pas à pas avec le logiciel officiel Aseba Studio.
              </p>
            </div>

            {/* Barre de progression des cours de Robotique */}
            <div className="rounded-2xl bg-white/12 border border-white/20 p-3.5 sm:p-4 max-w-xl space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
                <span>Progression dans les cours Thymio</span>
                <span data-testid="robotique-progress-text" className="tabular-nums text-[#FFE259]">
                  {progressStats.completedCount} / {progressStats.totalCount} chapitres terminés ({progressStats.percent}%)
                </span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={progressStats.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Progression dans la formation Robotique Thymio"
                className="h-2.5 w-full rounded-full bg-white/20 overflow-hidden"
              >
                <div
                  style={{ width: `${progressStats.percent}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-[#FFE259] to-[#34D399] transition-all duration-300"
                />
              </div>
            </div>

            {/* Onglets de navigation interne Robotique */}
            <div
              role="tablist"
              aria-label="Sections de l’espace Robotique"
              className="flex flex-wrap items-center gap-2 pt-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={subView === 'home'}
                data-testid="robotique-tab-home"
                onClick={() => {
                  setSubView('home');
                  setSelectedModuleId(null);
                  onSectionChange?.('home');
                  window.scrollTo({ top: 0 });
                }}
                className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 transition-all min-h-[44px] whitespace-nowrap ${
                  subView === 'home'
                    ? 'bg-white text-[#0B2559] shadow-sm'
                    : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                <Compass className="w-4 h-4" aria-hidden="true" />
                <span>Présentation</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={subView === 'cours'}
                data-testid="robotique-tab-cours"
                onClick={() => {
                  setSubView('cours');
                  setSelectedModuleId(null);
                  onSectionChange?.('cours');
                  window.scrollTo({ top: 0 });
                }}
                className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 transition-all min-h-[44px] whitespace-nowrap ${
                  subView === 'cours'
                    ? 'bg-[#FFD836] text-[#0B2559] shadow-sm'
                    : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                <BookOpen className="w-4 h-4" aria-hidden="true" />
                <span>Cours de Robotique ({ROBOTICS_COURSE_MODULES.length})</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={subView === 'exercices'}
                data-testid="robotique-tab-exercices"
                onClick={() => {
                  setSubView('exercices');
                  onSectionChange?.('exercices');
                  window.scrollTo({ top: 0 });
                }}
                className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 transition-all min-h-[44px] whitespace-nowrap ${
                  subView === 'exercices'
                    ? 'bg-[#10B981] text-white shadow-sm'
                    : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                <FileCheck2 className="w-4 h-4" aria-hidden="true" />
                <span>Exercices corrigés ({ROBOTICS_CORRECTED_EXERCISES.length})</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-4 hidden sm:flex justify-center">
            {!thymioImgError ? (
              <img
                src={THYMIO_HERO_IMG}
                alt="Robot éducatif Thymio II avec ses capteurs infrarouges et boutons tactiles"
                width={480}
                height={360}
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setThymioImgError(true)}
                className="w-full max-w-[290px] aspect-[4/3] object-cover rounded-2xl border-2 border-white/30 shadow-lg bg-white"
              />
            ) : (
              <div className="w-full max-w-[270px] aspect-[4/3] rounded-2xl bg-white/12 border border-white/25 flex flex-col items-center justify-center p-5 text-center">
                <Bot className="w-12 h-12 text-cyan-200 mb-2" aria-hidden="true" />
                <p className="font-display font-extrabold text-base">Robot Thymio II</p>
              </div>
            )}
          </div>
        </div>
      </section>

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
            className="px-2.5 py-1 rounded-lg bg-white/80 text-xs font-extrabold shrink-0"
          >
            OK
          </button>
        </div>
      )}

      {/* ================================================================= */}
      {/* PAGE D'ACCUEIL ROBOTIQUE : 3 PARTIES + 2 GRANDES CARTES            */}
      {/* ================================================================= */}
      {subView === 'home' && (
        <div className="space-y-6">
          {/* Trois parties de présentation pédagogique */}
          <section
            aria-label="Présentation du robot Thymio et d’Aseba Studio"
            className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch"
          >
            {/* Partie 1 : Présentation du robot Thymio */}
            <article className="rounded-[22px] bg-white border border-slate-200/90 shadow-xs p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center gap-2.5 text-[#0D2D6B]">
                  <span className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                    <Bot className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <h2 className="font-display text-lg font-extrabold leading-snug">
                    1. Le robot Thymio II
                  </h2>
                </div>

                {!thymioImgError ? (
                  <div className="h-44 sm:h-48 w-full rounded-xl border border-slate-200 bg-slate-50 overflow-hidden">
                    <img
                      src={THYMIO_HERO_IMG}
                      alt="Illustration du robot Thymio II"
                      width={480}
                      height={360}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() => setThymioImgError(true)}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <ThymioHardwareDiagram kind="hardware_overview" />
                )}

                <p className="text-sm text-slate-600 leading-relaxed">
                  Thymio II est un robot éducatif blanc équipé de <strong>5 boutons tactiles</strong>,{' '}
                  <strong>7 capteurs infrarouges horizontaux</strong>,{' '}
                  <strong>2 capteurs au sol</strong>, <strong>2 moteurs indépendants</strong> et des{' '}
                  <strong>LED multicolores RGB</strong>.
                </p>
              </div>
              <p className="text-xs font-bold text-sky-700">
                Adapté aux élèves du primaire et du collège
              </p>
            </article>

            {/* Partie 2 : Présentation du logiciel Aseba Studio */}
            <article className="rounded-[22px] bg-white border border-slate-200/90 shadow-xs p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center gap-2.5 text-[#0D2D6B]">
                  <span className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                    <Terminal className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <h2 className="font-display text-lg font-extrabold leading-snug">
                    2. Le logiciel Aseba Studio
                  </h2>
                </div>

                <div className="h-44 sm:h-48 w-full flex items-center justify-center overflow-hidden rounded-xl">
                  <div className="w-full">
                    <ThymioHardwareDiagram kind="aseba_ide" />
                  </div>
                </div>

                <p className="text-sm text-slate-600 leading-relaxed">
                  <strong>Aseba Studio</strong> permet d’écrire les instructions en langage Aseba, de vérifier la syntaxe en direct, de cliquer sur{' '}
                  <strong>Charger &amp; Exécuter</strong> et d’observer les capteurs du robot en temps réel.
                </p>
              </div>
              <p className="text-xs font-bold text-indigo-700">
                Syntaxe réelle Aseba AESL · Fichiers .aesl
              </p>
            </article>

            {/* Partie 3 : Objectifs de la formation */}
            <article className="rounded-[22px] bg-white border border-slate-200/90 shadow-xs p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center gap-2.5 text-[#0D2D6B]">
                  <span className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <Target className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <h2 className="font-display text-lg font-extrabold leading-snug">
                    3. Objectifs de la formation
                  </h2>
                </div>

                <ul className="space-y-2.5 text-sm text-slate-700">
                  {[
                    {
                      title: 'Découvrir le robot',
                      desc: 'Identifier ses roues, boutons tactiles, LED et capteurs infrarouges.',
                    },
                    {
                      title: 'Comprendre ses capteurs',
                      desc: 'Lire prox.horizontal[0..6] et prox.ground.delta[0..1].',
                    },
                    {
                      title: 'Apprendre à programmer',
                      desc: 'Maîtriser onevent, les conditions IF / ELSE et les moteurs.',
                    },
                    {
                      title: 'Réaliser des activités pratiques',
                      desc: 'Éviter des obstacles, suivre une ligne noire et créer des mini-projets.',
                    },
                  ].map((item, idx) => (
                    <li
                      key={idx}
                      className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-0.5"
                    >
                      <p className="font-bold text-[#0D2D6B] text-sm">
                        {idx + 1}. {item.title}
                      </p>
                      <p className="text-xs text-slate-600">{item.desc}</p>
                    </li>
                  ))}
                </ul>
              </div>
              <p className="text-xs font-bold text-emerald-700">
                Encadrement : Prof. MAHFOUD Mustapha
              </p>
            </article>
          </section>

          {/* DEUX GRANDES CARTES : COURS DE ROBOTIQUE & EXERCICES CORRIGÉS */}
          <section
            aria-label="Parcours Robotique principaux"
            className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch"
          >
            {/* CARTE 1 : COURS DE ROBOTIQUE */}
            <div className="rounded-[24px] bg-white border border-blue-200/90 shadow-[0_10px_28px_rgba(22,101,232,0.08)] p-6 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <span className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#1665E8] to-[#0EA5E9] text-white flex items-center justify-center shadow-sm shrink-0">
                    <BookOpen className="w-6 h-6" aria-hidden="true" />
                  </span>
                  <span className="text-xs font-extrabold text-[#1665E8] tabular-nums">
                    12 chapitres · Débutant à Avancé
                  </span>
                </div>

                <div className="space-y-2">
                  <h2 className="font-display text-2xl font-extrabold text-[#0D2D6B]">
                    Cours de Robotique
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Suis les 12 chapitres progressifs pour maîtriser Thymio avec Aseba Studio : découverte matérielle, LED, boutons, capteurs de proximité, déplacements, évitement d’obstacles, conditions IF / ELSE et mini-projets.
                  </p>
                </div>

                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700 border-t border-slate-100 pt-3">
                  <li>• Modules 1 à 5 : Bases, LED et boutons</li>
                  <li>• Modules 6 à 9 : Capteurs et évitement</li>
                  <li>• Modules 10 à 12 : IF / ELSE &amp; Projets</li>
                  <li>• Fiche PDF téléchargeable par chapitre</li>
                </ul>
              </div>

              <button
                type="button"
                data-testid="robotique-card-cours-btn"
                onClick={() => {
                  setSubView('cours');
                  setSelectedModuleId(null);
                  window.scrollTo({ top: 0 });
                }}
                className="w-full py-3 px-5 rounded-xl bg-[#1665E8] hover:bg-[#0D56D9] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-sm transition-colors min-h-[46px]"
              >
                <span>Ouvrir les 12 chapitres de cours</span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
              </button>
            </div>

            {/* CARTE 2 : EXERCICES CORRIGÉS */}
            <div className="rounded-[24px] bg-white border border-emerald-200/90 shadow-[0_10px_28px_rgba(16,185,129,0.08)] p-6 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <span className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#10B981] to-[#059669] text-white flex items-center justify-center shadow-sm shrink-0">
                    <Cpu className="w-6 h-6" aria-hidden="true" />
                  </span>
                  <span className="text-xs font-extrabold text-emerald-700 tabular-nums">
                    {ROBOTICS_CORRECTED_EXERCISES.length} exercices · 3 niveaux
                  </span>
                </div>

                <div className="space-y-2">
                  <h2 className="font-display text-2xl font-extrabold text-[#0D2D6B]">
                    Exercices corrigés
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Entraîne-toi sur des missions réelles pour Thymio : chaque exercice propose son objectif, sa consigne, une capture fidèle d’Aseba Studio, le code complet, l’explication ligne par ligne et le téléchargement PDF.
                  </p>
                </div>

                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700 border-t border-slate-100 pt-3">
                  <li>• Niveau Débutant : LED, boutons, alarme</li>
                  <li>• Niveau Intermédiaire : Arrêt &amp; évitement</li>
                  <li>• Niveau Avancé : IF/ELSE &amp; suiveur de ligne</li>
                  <li>• Correction complète en PDF imprimable</li>
                </ul>
              </div>

              <button
                type="button"
                data-testid="robotique-card-exercices-btn"
                onClick={() => {
                  setSubView('exercices');
                  window.scrollTo({ top: 0 });
                }}
                className="w-full py-3 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-sm transition-colors min-h-[46px]"
              >
                <span>Explorer les exercices corrigés</span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
              </button>
            </div>
          </section>
        </div>
      )}

      {/* ================================================================= */}
      {/* VUE 1 : COURS DE ROBOTIQUE THYMIO (12 CHAPITRES + LECTEUR)        */}
      {/* ================================================================= */}
      {subView === 'cours' && !selectedModule && (
        <section className="space-y-5">
          <div className="bg-white rounded-[22px] border border-slate-200/90 p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#0D2D6B]">
                Cours de Robotique — Thymio &amp; Aseba Studio (12 chapitres)
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Du niveau débutant au niveau avancé, avec schémas, captures Aseba Studio et PDF imprimables.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {progress.lastModuleId && (
                <button
                  type="button"
                  onClick={() => {
                    const found = ROBOTICS_COURSE_MODULES.find(
                      (m) => m.id === progress.lastModuleId
                    );
                    if (found) handleOpenModule(found);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#EEF4FF] hover:bg-blue-100 text-[#1665E8] text-xs font-extrabold inline-flex items-center gap-1.5"
                >
                  <PlayCircle className="w-4 h-4" aria-hidden="true" />
                  <span>Reprendre</span>
                </button>
              )}

              <div role="group" aria-label="Filtrer les cours par niveau" className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'all', label: 'Tous (12)' },
                    { id: 'debutant', label: 'Débutant' },
                    { id: 'intermediaire', label: 'Intermédiaire' },
                    { id: 'avance', label: 'Avancé' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCourseLevelFilter(item.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold border transition-colors ${
                      courseLevelFilter === item.id
                        ? 'bg-[#0D2D6B] text-white border-[#0D2D6B]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-300'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {filteredModules.map((mod) => {
              const isCompleted = progress.completedModuleIds.includes(mod.id);
              return (
                <article
                  key={mod.id}
                  data-testid={`robotique-module-card-${mod.number}`}
                  className="rounded-[22px] bg-white border border-slate-200/90 hover:border-blue-300 shadow-[0_6px_20px_rgba(15,43,98,0.05)] p-5 flex flex-col justify-between gap-4 transition-all"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#1665E8] to-[#0EA5E9] text-white font-display text-base font-extrabold flex items-center justify-center shrink-0 tabular-nums">
                          {mod.number}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                            <span>{mod.levelLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span>{mod.durationLabel}</span>
                          </div>
                          <h3 className="font-display text-base font-extrabold text-[#0D2D6B] leading-snug mt-0.5">
                            {mod.title}
                          </h3>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleModuleComplete(mod.id)}
                        aria-label={
                          isCompleted
                            ? `Marquer chapitre ${mod.number} comme non terminé`
                            : `Marquer chapitre ${mod.number} comme terminé`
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

                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {mod.subtitle}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      data-testid={`robotique-open-module-${mod.number}`}
                      onClick={() => handleOpenModule(mod)}
                      className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors min-h-[42px] ${
                        isCompleted
                          ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
                          : 'bg-[#1665E8] hover:bg-[#0D56D9] text-white'
                      }`}
                    >
                      <span>{isCompleted ? 'Revoir' : 'Ouvrir le cours'}</span>
                      <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDownloadCoursePdf(mod)}
                      disabled={downloadingPdfKey === mod.id}
                      aria-label={`Télécharger le chapitre ${mod.number} en PDF`}
                      title="Télécharger le cours en PDF"
                      className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-slate-700 hover:text-[#1665E8] min-h-[42px] min-w-[42px] flex items-center justify-center transition-colors"
                    >
                      <Download className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* LECTEUR COMPLET D'UN CHAPITRE ROBOTIQUE */}
      {subView === 'cours' && selectedModule && (
        <article
          data-testid={`robotique-module-detail-${selectedModule.number}`}
          className="bg-white rounded-[24px] border border-slate-200/90 shadow-xs p-5 sm:p-8 space-y-7"
        >
          {/* Barre supérieure */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <button
              type="button"
              onClick={() => setSelectedModuleId(null)}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold inline-flex items-center gap-1.5 min-h-[40px]"
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
              <span>Tous les chapitres</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="download-robotique-course-pdf-btn"
                disabled={downloadingPdfKey === selectedModule.id}
                onClick={() => handleDownloadCoursePdf(selectedModule)}
                className="px-4 py-2 rounded-xl bg-[#1665E8] hover:bg-[#0D56D9] disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs min-h-[40px] whitespace-nowrap"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>
                  {downloadingPdfKey === selectedModule.id
                    ? 'Génération du PDF…'
                    : 'Télécharger le cours en PDF'}
                </span>
              </button>

              <button
                type="button"
                data-testid="robotique-toggle-complete-btn"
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
                    ? 'Chapitre terminé'
                    : 'Marquer comme terminé'}
                </span>
              </button>
            </div>
          </div>

          <header className="space-y-2">
            <p className="text-xs font-bold text-slate-500">
              Module {selectedModule.number} / {ROBOTICS_COURSE_MODULES.length} ·{' '}
              {selectedModule.levelLabel} · {selectedModule.durationLabel} · Prof : MAHFOUD Mustapha
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0D2D6B]">
              {selectedModule.number}. {selectedModule.title}
            </h2>
            <p className="text-sm sm:text-base text-slate-600">{selectedModule.subtitle}</p>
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

          {/* 2. Notions clés du cours */}
          <section className="space-y-3">
            <h3 className="font-display text-lg font-extrabold text-[#0D2D6B] flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#1665E8]" aria-hidden="true" />
              <span>Explications simples du chapitre</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {selectedModule.keyNotions.map((notion, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5"
                >
                  <h4 className="font-display text-sm sm:text-base font-extrabold text-[#0D2D6B]">
                    {idx + 1}. {notion.title}
                  </h4>
                  <p className="text-sm text-slate-700 leading-relaxed">{notion.explanation}</p>
                </div>
              ))}
            </div>
          </section>

          {/* 3. Schéma explicatif Thymio */}
          <section className="space-y-2.5">
            <h3 className="font-display text-lg font-extrabold text-[#0D2D6B] flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#1665E8]" aria-hidden="true" />
              <span>Schéma explicatif Thymio &amp; Aseba</span>
            </h3>
            <ThymioHardwareDiagram kind={selectedModule.diagramId} />
          </section>

          {/* 4. Étapes pratiques */}
          <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-3">
            <h3 className="font-display text-base sm:text-lg font-extrabold text-[#0D2D6B] flex items-center gap-2">
              <ListChecks className="w-5 h-5 text-[#1665E8]" aria-hidden="true" />
              <span>Mise en pratique étape par étape</span>
            </h3>
            <ol className="space-y-2">
              {selectedModule.stepByStep.map((step, idx) => (
                <li key={idx} className="flex items-start gap-3 text-sm text-slate-800">
                  <span className="w-6 h-6 rounded-full bg-[#1665E8] text-white text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums">
                    {idx + 1}
                  </span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
            </ol>
          </section>

          {/* 5. Capture réaliste Aseba Studio + Code Aseba authentique */}
          <section className="space-y-3">
            <div>
              <h3 className="font-display text-lg font-extrabold text-[#0D2D6B]">
                Programme dans Aseba Studio : {selectedModule.asebaProgram.title}
              </h3>
              <p className="text-sm text-slate-600 mt-0.5">{selectedModule.asebaProgram.caption}</p>
            </div>
            <AsebaStudioWindow program={selectedModule.asebaProgram} />
          </section>

          {/* 6. Résumé du chapitre */}
          <section className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 space-y-1.5">
            <h3 className="font-display text-base font-extrabold text-emerald-900">
              Résumé du chapitre à retenir
            </h3>
            <p className="text-sm text-emerald-950 leading-relaxed">{selectedModule.summary}</p>
          </section>

          <footer className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setSelectedModuleId(null)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-extrabold min-h-[44px]"
            >
              Retour aux 12 chapitres
            </button>

            {nextModule ? (
              <button
                type="button"
                data-testid="robotique-next-module-btn"
                onClick={handleNextModule}
                className="px-5 py-3 rounded-xl bg-[#1665E8] hover:bg-[#0D56D9] text-white text-sm font-extrabold inline-flex items-center gap-2 shadow-sm min-h-[44px]"
              >
                <span>Chapitre suivant : {nextModule.title}</span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  handleToggleModuleComplete(selectedModule.id, true);
                  setSubView('exercices');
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
      {/* VUE 2 : EXERCICES CORRIGÉS THYMIO + ASEBA STUDIO + EXPORT PDF     */}
      {/* ================================================================= */}
      {subView === 'exercices' && (
        <section className="space-y-5">
          <div className="bg-white rounded-[22px] border border-slate-200/90 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#0D2D6B]">
                  Exercices corrigés de programmation Thymio (Aseba Studio)
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  Programmes réels pour Thymio II avec capture Aseba Studio, explication ligne par ligne et fiche PDF imprimable.
                </p>
              </div>
              <span className="text-xs font-extrabold text-slate-500 tabular-nums">
                {filteredExercises.length} exercice{filteredExercises.length > 1 ? 's' : ''} affiché
                {filteredExercises.length > 1 ? 's' : ''}
              </span>
            </div>

            <div
              role="group"
              aria-label="Filtrer les exercices Robotique par niveau"
              className="flex flex-wrap items-center gap-2"
            >
              <button
                type="button"
                data-testid="rob-level-filter-all"
                onClick={() => setExLevelFilter('all')}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border transition-colors min-h-[40px] ${
                  exLevelFilter === 'all'
                    ? 'bg-[#0D2D6B] text-white border-[#0D2D6B]'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-300'
                }`}
              >
                Tous les niveaux ({ROBOTICS_CORRECTED_EXERCISES.length})
              </button>

              {(['debutant', 'intermediaire', 'avance'] as RoboticsDifficulty[]).map((lvl) => {
                const meta = ROBOTICS_LEVEL_META[lvl];
                const count = ROBOTICS_CORRECTED_EXERCISES.filter((e) => e.level === lvl).length;
                return (
                  <button
                    key={lvl}
                    type="button"
                    data-testid={`rob-level-filter-${lvl}`}
                    onClick={() => setExLevelFilter(lvl)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border transition-colors min-h-[40px] ${
                      exLevelFilter === lvl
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

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Liste sélective à gauche */}
            <div className="lg:col-span-4 space-y-2.5">
              {filteredExercises.map((ex) => {
                const isSelected = activeExercise.id === ex.id;
                const levelMeta = ROBOTICS_LEVEL_META[ex.level];
                return (
                  <button
                    key={ex.id}
                    type="button"
                    data-testid={`rob-select-exercise-${ex.number}`}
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

            {/* Fiche détaillée complète à droite */}
            <article
              data-testid={`rob-exercise-detail-${activeExercise.number}`}
              className="lg:col-span-8 bg-white rounded-[24px] border border-slate-200/90 shadow-xs p-5 sm:p-7 space-y-6"
            >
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
                  data-testid="download-robotique-exercise-pdf-btn"
                  disabled={downloadingPdfKey === activeExercise.id}
                  onClick={() => handleDownloadExercisePdf(activeExercise)}
                  className="px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-sm transition-colors min-h-[44px] whitespace-nowrap"
                >
                  <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {downloadingPdfKey === activeExercise.id
                      ? 'Génération du PDF…'
                      : 'Télécharger l’exercice corrigé en PDF'}
                  </span>
                </button>
              </header>

              {/* Objectif pédagogique */}
              <section className="rounded-2xl bg-[#EEF4FF] border border-blue-200/80 p-4 space-y-1">
                <h4 className="font-display text-sm font-extrabold text-[#0D2D6B]">
                  Objectif pédagogique
                </h4>
                <p className="text-sm text-slate-800 leading-relaxed">{activeExercise.objective}</p>
              </section>

              {/* Énoncé & Consignes */}
              <section className="space-y-2.5">
                <h4 className="font-display text-base font-extrabold text-[#0D2D6B]">
                  Énoncé et consignes
                </h4>
                <p className="text-sm text-slate-700 leading-relaxed">{activeExercise.statement}</p>
                <ol className="space-y-2 pt-1">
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

              {/* Image du programme dans Aseba Studio + Code Aseba correspondant */}
              <section className="space-y-2.5">
                <div>
                  <h4 className="font-display text-base font-extrabold text-[#0D2D6B]">
                    Programme corrigé dans Aseba Studio (Thymio II)
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {activeExercise.asebaProgram.caption}
                  </p>
                </div>
                <AsebaStudioWindow program={activeExercise.asebaProgram} />
              </section>

              {/* Explication ligne par ligne */}
              <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-3">
                <h4 className="font-display text-base font-extrabold text-[#0D2D6B]">
                  Explication ligne par ligne
                </h4>
                <div className="space-y-2.5">
                  {activeExercise.lineExplanations.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl bg-white border border-slate-200 p-3 space-y-1"
                    >
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-extrabold text-[#1665E8]">{item.lineRange}</span>
                        <span aria-hidden="true">·</span>
                        <code className="font-mono text-slate-800 font-bold">
                          {item.instruction}
                        </code>
                      </div>
                      <p className="text-sm text-slate-700">{item.meaning}</p>
                    </div>
                  ))}
                </div>
              </section>

              {/* Résultat attendu sur Thymio */}
              <section className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 sm:p-5 space-y-1.5">
                <h4 className="font-display text-sm sm:text-base font-extrabold text-emerald-900">
                  Résultat attendu sur le robot Thymio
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
