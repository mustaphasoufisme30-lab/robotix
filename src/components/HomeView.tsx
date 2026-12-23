import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Bot,
  ClipboardList,
  FileText,
  Gamepad2,
  GraduationCap,
  Heart,
  School as SchoolIcon,
  ShieldCheck,
  Star,
  Trophy,
  Wrench,
  Zap,
} from 'lucide-react';
import type { ActiveTab, Atelier, Lesson, Result, School, ScratchProject, Student } from '../types';
import {
  computeStudentStatsAndBadges,
  filterLessonsForStudent,
  formatFrenchNumber,
  getAvatarEmoji,
  getRobotixLevel,
} from '../utils/robotixLogic';
import { useLanguage } from '../context/LanguageContext';
import { sanitizeSafeUrl } from '../utils/security';
import {
  formatTargetGroupForLang,
  getTranslatedLessonTitle,
  translateRobotixLevelName,
} from '../utils/i18n';
import DateDuJour from './DateDuJour';
import { StudentInformatiqueNotesCard } from './StudentInformatiqueNotesCard';
import { PRIMAIRE_JEUX_TITLE } from '../utils/primaireJeuxConfig';

interface HomeViewProps {
  student: Student | null;
  studentSessionToken?: string | null;
  school: School | null;
  lessons: Lesson[];
  results?: Result[];
  ateliers: Atelier[];
  scratchProjects?: ScratchProject[];
  isProfMode: boolean;
  onNavigate: (tab: ActiveTab) => void;
  onOpenLessonFromHome: (lesson: Lesson) => void;
  onOpenPrimaireJeux?: () => void;
}

function stripLeadingEmoji(text: string): string {
  return text.replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\uFE0F]+\s*/u, '');
}

export function HomeView({
  student,
  studentSessionToken = null,
  school,
  lessons,
  results = [],
  ateliers,
  scratchProjects = [],
  isProfMode,
  onNavigate,
  onOpenLessonFromHome,
  onOpenPrimaireJeux,
}: HomeViewProps) {
  const { lang, t } = useLanguage();
  const [heroErr, setHeroErr] = useState(false);
  const [highlightNotes, setHighlightNotes] = useState(false);
  const highlightTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const showStudentInformatiqueNotes = Boolean(student && studentSessionToken && !isProfMode);

  const handleJumpToNotes = () => {
    const target = document.getElementById('home-notes-informatique');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    setHighlightNotes(true);
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightNotes(false);
    }, 1800);
  };

  const publishedAteliers = ateliers.filter((a) => a.statut === 'publie');
  const featuredAtelier =
    publishedAteliers.find((a) => a.projetSemaine) ?? publishedAteliers[0] ?? null;

  const studentLessons =
    student && !isProfMode
      ? filterLessonsForStudent(lessons, student, school?.codeEcole).filter(
          (l) => l.statut === 'publie'
        )
      : student
        ? filterLessonsForStudent(lessons, student, school?.codeEcole)
        : lessons.slice(0, 4);

  const studentSummary = student
    ? computeStudentStatsAndBadges(student, results, ateliers, scratchProjects)
    : null;
  const studentPoints = studentSummary?.totalPoints ?? 0;
  const studentBadgesCount = studentSummary?.unlockedBadges.length ?? 0;
  const levelInfo = studentSummary?.levelInfo ?? getRobotixLevel(0);
  const schoolDisplayName = school ? school.nomEcole : stripLeadingEmoji(t.homeDefaultSchool);
  const lessonsSectionTitle = stripLeadingEmoji(
    student
      ? t.homeStudentLessons(student.classe, student.groupe)
      : t.homeLatestLessons
  );

  return (
    <div className="space-y-7">
      {/* Bannière d'accueil moderne et personnalisée + photo de la salle informatique légèrement réduite */}
      <section className="animate-card-enter relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 text-white p-6 sm:p-8 shadow-sm">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -end-20 w-72 h-72 rounded-full bg-sky-300/20 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -start-16 w-64 h-64 rounded-full bg-indigo-400/20 blur-2xl"
        />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          <div className="lg:col-span-8 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm font-semibold text-blue-100">
                <SchoolIcon className="w-4 h-4 text-sky-200 shrink-0" aria-hidden="true" />
                <span>{schoolDisplayName}</span>
                {student && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      {student.classe} · {student.groupe}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {translateRobotixLevelName(levelInfo.nom, lang)} · {formatFrenchNumber(studentPoints)} pts
                    </span>
                  </>
                )}
                {!student && isProfMode && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-amber-200">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{t.espaceProf}</span>
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-start gap-3.5">
                {student && (
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center text-2xl sm:text-3xl shrink-0">
                    {getAvatarEmoji(student.avatar)}
                  </div>
                )}
                <h1 className="font-display text-2xl sm:text-3xl lg:text-[2.15rem] font-extrabold text-white leading-tight">
                  {student
                    ? t.homeWelcomeStudent(student.prenom, getAvatarEmoji(student.avatar))
                    : t.homeWelcomeGuest}
                </h1>
              </div>

              <div>
                <DateDuJour variant="hero" dataTestId="student-system-datetime" />
              </div>

              <p className="text-blue-100/95 text-sm sm:text-base leading-relaxed max-w-2xl">
                {t.homeSubtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('ateliers')}
                className="px-5 py-2.5 rounded-xl bg-white hover:bg-blue-50 text-blue-700 font-bold text-sm transition-colors flex items-center gap-2 whitespace-nowrap shadow-xs"
              >
                <Wrench className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                <span>{t.homeBtnAteliers}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('assistant')}
                className="px-5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 font-bold text-sm transition-colors flex items-center gap-2 whitespace-nowrap"
              >
                <Bot className="w-4 h-4 text-sky-200 shrink-0" aria-hidden="true" />
                <span>{t.portalCardAiTitle}</span>
              </button>
              {onOpenPrimaireJeux && (
                <button
                  type="button"
                  data-testid="home-primaire-jeux-btn"
                  onClick={onOpenPrimaireJeux}
                  className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0D2D6B] font-extrabold text-sm transition-colors flex items-center gap-2 whitespace-nowrap shadow-xs"
                >
                  <Gamepad2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{PRIMAIRE_JEUX_TITLE}</span>
                </button>
              )}
              {showStudentInformatiqueNotes && (
                <button
                  type="button"
                  data-testid="home-notes-informatique-btn"
                  onClick={handleJumpToNotes}
                  className="px-5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 font-bold text-sm transition-colors flex items-center gap-2 whitespace-nowrap"
                >
                  <ClipboardList className="w-4 h-4 text-emerald-200 shrink-0" aria-hidden="true" />
                  <span>Notes Informatique</span>
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-4">
            <div className="bg-white rounded-2xl p-2 shadow-md ring-1 ring-white/30 max-w-sm mx-auto lg:max-w-none w-full h-[175px] sm:h-[200px] lg:h-[215px] flex items-center justify-center overflow-hidden">
              {!heroErr ? (
                <img
                  src="/src/assets/images/hero-robotix-classroom.webp"
                  alt="Salle informatique ROBOTIX pour apprendre Scratch et la robotique"
                  width={400}
                  height={215}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroErr(true)}
                  className="w-full h-full object-cover rounded-xl"
                />
              ) : (
                <div className="p-6 text-center">
                  <div className="text-5xl mb-2">🤖</div>
                  <p className="robotix-logo-brand font-bold text-blue-700">ROBOTIX</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Bandeau Progression Élève (si élève actif) */}
      {student && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="animate-card-enter animate-card-delay-1 card-interactive bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
              <GraduationCap className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-slate-500">{t.homeCurrentLevel}</p>
              <p className="font-display text-lg font-extrabold text-slate-900 truncate flex items-center gap-1.5">
                <span aria-hidden="true">{levelInfo.emoji}</span>
                <span>{translateRobotixLevelName(levelInfo.nom, lang)}</span>
              </p>
              <div className="mt-2 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600 rounded-full transition-all duration-300"
                  style={{ width: `${levelInfo.progressPercent}%` }}
                />
              </div>
            </div>
          </div>

          <div className="animate-card-enter animate-card-delay-2 card-interactive bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500">{t.homeRobotixPoints}</p>
              <p className="font-display text-3xl font-extrabold text-blue-600 tabular-nums mt-0.5">
                {formatFrenchNumber(studentPoints)} <span className="text-base font-semibold text-slate-500">pts</span>
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {levelInfo.nextThreshold
                  ? t.homePointsToNext(levelInfo.pointsToNext)
                  : t.homeMaxLevel}
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-100 text-amber-600 flex items-center justify-center shrink-0">
              <Zap className="w-6 h-6" aria-hidden="true" />
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('profil')}
            className="animate-card-enter animate-card-delay-3 card-interactive bg-white hover:bg-slate-50 hover:border-blue-300 rounded-2xl border border-slate-200 p-5 flex items-center justify-between gap-4 text-start"
          >
            <div>
              <p className="text-xs font-medium text-slate-500">{t.homeMyBadges}</p>
              <p className="font-display text-3xl font-extrabold text-amber-600 tabular-nums mt-0.5">
                {studentBadgesCount}
              </p>
              <p className="text-xs text-blue-600 font-semibold mt-1 inline-flex items-center gap-1">
                <span>{t.homeSeeCollection}</span>
                <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
              <Award className="w-6 h-6" aria-hidden="true" />
            </div>
          </button>
        </section>
      )}

      {/* Notes > Informatique (LECTURE SEULE) sur l'accueil élève après connexion */}
      {showStudentInformatiqueNotes && (
        <StudentInformatiqueNotesCard
          id="home-notes-informatique"
          sectionTestId="home-notes-informatique-section"
          title="Notes Informatique"
          student={student}
          studentSessionToken={studentSessionToken}
          highlighted={highlightNotes}
        />
      )}

      {/* Section double : Leçons de ma classe + Projet de la semaine */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="animate-card-enter animate-card-delay-2 lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6">
          <div className="flex items-center justify-between gap-4 mb-5">
            <h2 className="font-display text-xl font-extrabold text-slate-900 flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" aria-hidden="true" />
              </span>
              <span>{lessonsSectionTitle}</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('lecons')}
              className="text-sm font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap"
            >
              {t.homeSeeAll}
            </button>
          </div>

          {studentLessons.length === 0 ? (
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 text-center">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center mx-auto mb-3">
                <BookOpen className="w-6 h-6" aria-hidden="true" />
              </div>
              <p className="font-semibold text-slate-800">{t.homeNoLessons}</p>
              <p className="text-sm text-slate-500 mt-1">{t.homeNoLessonsSub}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {studentLessons.slice(0, 4).map((lesson, idx) => (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => onOpenLessonFromHome(lesson)}
                  style={{ animationDelay: `${140 + idx * 55}ms` }}
                  className="animate-card-enter card-interactive w-full text-start p-4 rounded-2xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                      <BookOpen className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">
                        {getTranslatedLessonTitle(lesson, lang)}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {lesson.classe} · {formatTargetGroupForLang(lesson.groupe, lang)} ·{' '}
                        {t.homeLessonMeta}
                      </p>
                    </div>
                  </div>
                  <ArrowRight
                    className="w-4 h-4 text-blue-600 shrink-0 rtl:rotate-180"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="animate-card-enter animate-card-delay-3 lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="font-display text-xl font-extrabold text-slate-900 flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-100 text-amber-500 flex items-center justify-center shrink-0">
                  <Star className="w-5 h-5 fill-amber-400" aria-hidden="true" />
                </span>
                <span>{t.homeProjectOfWeek}</span>
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('ateliers')}
                className="text-sm font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap"
              >
                {t.homeGallery}
              </button>
            </div>

            {featuredAtelier ? (
              <div className="card-interactive rounded-2xl">
                <div className="rounded-2xl overflow-hidden bg-slate-100 aspect-[16/10] mb-4 border border-slate-200">
                  {sanitizeSafeUrl(featuredAtelier.photo_URL, { allowSafeDataUrl: true }) ? (
                    <img
                      src={sanitizeSafeUrl(featuredAtelier.photo_URL, { allowSafeDataUrl: true })}
                      alt={featuredAtelier.titre}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-blue-50 to-indigo-100 flex flex-col items-center justify-center p-4 text-center">
                      <FileText className="w-10 h-10 text-blue-600 mb-1.5" aria-hidden="true" />
                      <p className="text-xs font-bold text-slate-700 truncate max-w-full">
                        {featuredAtelier.fichier_nom || 'Fichier du projet'}
                      </p>
                    </div>
                  )}
                </div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  {featuredAtelier.titre}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {featuredAtelier.prenom} {featuredAtelier.nom} · {featuredAtelier.classe} ·{' '}
                  {featuredAtelier.groupe}
                </p>
                <p className="text-sm text-slate-600 mt-2 line-clamp-2">
                  {featuredAtelier.description}
                </p>
                <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-rose-600">
                  <Heart className="w-4 h-4 fill-rose-500" aria-hidden="true" />
                  <span className="tabular-nums">
                    {featuredAtelier.likes} {t.homeLikes}
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 text-center">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center mx-auto mb-3">
                  <Wrench className="w-6 h-6" aria-hidden="true" />
                </div>
                <p className="font-semibold text-slate-800">{t.homeFirstProject}</p>
                <p className="text-sm text-slate-500 mt-1 mb-4">{t.homeFirstProjectSub}</p>
                <button
                  type="button"
                  onClick={() => onNavigate('ateliers')}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors inline-flex items-center gap-1.5"
                >
                  <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.homeGoAteliers}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

