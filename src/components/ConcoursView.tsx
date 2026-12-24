import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  GraduationCap,
  School as SchoolIcon,
  Trophy,
  User,
  Users,
  X,
} from 'lucide-react';
import type { NiveauClasse, Result, School, Student } from '../types';
import {
  buildConcoursClassLeaderboards,
  formatConcoursStudentFullName,
  getPodiumMedalEmoji,
  type ConcoursClassLeaderboard,
} from '../utils/concoursLogic';
import { useLanguage } from '../context/LanguageContext';
import DateDuJour from './DateDuJour';
import { LanguageSwitcher } from './LanguageSwitcher';

interface ConcoursViewProps {
  school: School | null;
  students: Student[];
  results: Result[];
  loading?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
  onBackHome: () => void;
}

const CLASS_ACCENT_STYLES: Record<
  NiveauClasse,
  {
    headerBg: string;
    badgeClass: string;
    borderHover: string;
    btnClass: string;
  }
> = {
  CP: {
    headerBg: 'from-[#EFF6FF] via-[#F5F9FF] to-[#E0EEFF]',
    badgeClass: 'bg-blue-600 text-white',
    borderHover: 'hover:border-blue-300',
    btnClass: 'text-blue-700 bg-blue-50 hover:bg-blue-100 border-blue-200',
  },
  CE1: {
    headerBg: 'from-[#ECFDF5] via-[#F2FDF8] to-[#D7F7E8]',
    badgeClass: 'bg-emerald-600 text-white',
    borderHover: 'hover:border-emerald-300',
    btnClass: 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-200',
  },
  CE2: {
    headerBg: 'from-[#FFFBEB] via-[#FEF9E7] to-[#FEF0C7]',
    badgeClass: 'bg-amber-500 text-white',
    borderHover: 'hover:border-amber-300',
    btnClass: 'text-amber-800 bg-amber-50 hover:bg-amber-100 border-amber-200',
  },
  CM1: {
    headerBg: 'from-[#F5F3FF] via-[#F8F6FF] to-[#EAE5FF]',
    badgeClass: 'bg-violet-600 text-white',
    borderHover: 'hover:border-violet-300',
    btnClass: 'text-violet-700 bg-violet-50 hover:bg-violet-100 border-violet-200',
  },
  CM2: {
    headerBg: 'from-[#FFF7ED] via-[#FFF9F0] to-[#FFEDD5]',
    badgeClass: 'bg-orange-500 text-white',
    borderHover: 'hover:border-orange-300',
    btnClass: 'text-orange-700 bg-orange-50 hover:bg-orange-100 border-orange-200',
  },
  '6ème': {
    headerBg: 'from-[#F0F9FF] via-[#F5FBFF] to-[#E0F2FE]',
    badgeClass: 'bg-sky-600 text-white',
    borderHover: 'hover:border-sky-300',
    btnClass: 'text-sky-700 bg-sky-50 hover:bg-sky-100 border-sky-200',
  },
};

export function ConcoursView({
  school,
  students,
  results,
  loading = false,
  errorMessage = null,
  onRetry,
  onBackHome,
}: ConcoursViewProps) {
  const { t } = useLanguage();
  const [selectedClassBoard, setSelectedClassBoard] =
    useState<ConcoursClassLeaderboard | null>(null);

  const classBoards = useMemo(
    () => buildConcoursClassLeaderboards(students, results),
    [students, results]
  );

  // Garde la modale synchronisée en temps réel si une note change pendant qu'elle est ouverte
  const activeModalBoard = useMemo(() => {
    if (!selectedClassBoard) return null;
    return classBoards.find((b) => b.classe === selectedClassBoard.classe) ?? null;
  }, [classBoards, selectedClassBoard]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (!activeModalBoard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedClassBoard(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModalBoard]);

  const totalRankedStudents = classBoards.reduce((sum, b) => sum + b.totalStudents, 0);

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#EAF2FF] via-[#F5F8FF] to-[#EAF2FF] flex flex-col">
      {/* Barre supérieure harmonisée avec l'accueil */}
      <div className="pt-2.5 sm:pt-3.5 px-3 sm:px-6">
        <header className="max-w-[1220px] mx-auto bg-white/95 backdrop-blur-md rounded-2xl border border-blue-100/90 shadow-[0_8px_24px_rgba(15,43,98,0.06)]">
          <div className="px-3.5 sm:px-6 h-14 sm:h-[68px] flex items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-[#F7F9FC] hover:bg-[#EEF4FF] hover:border-blue-200 text-xs sm:text-sm font-extrabold text-[#0D2D6B] hover:text-[#1665E8] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1665E8]"
              >
                <ArrowLeft className="w-4 h-4 rtl:rotate-180 shrink-0" aria-hidden="true" />
                <span>{t.portalBackHome}</span>
              </button>

              <div className="hidden sm:flex items-center gap-2 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#FBBF24] to-[#D97706] text-white flex items-center justify-center shadow-xs shrink-0">
                  <Trophy className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="font-display text-sm sm:text-base font-extrabold text-[#0D2D6B] whitespace-nowrap truncate">
                  {t.portalCardConcoursTitle}
                </span>
              </div>
            </div>

            <LanguageSwitcher variant="portal" order={['fr', 'en', 'ar']} />
          </div>
        </header>
      </div>

      <main className="flex-1 max-w-[1220px] w-full mx-auto px-3 sm:px-6 pt-5 sm:pt-7 pb-10 space-y-6">
        {/* En-tête de la page Concours */}
        <section className="relative overflow-hidden rounded-[26px] bg-gradient-to-r from-[#F59E0B] via-[#F97316] to-[#EA580C] text-white p-6 sm:p-8 shadow-[0_18px_40px_rgba(234,88,12,0.22)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -end-12 w-56 h-56 rounded-full bg-white/15 blur-2xl"
          />
          <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-5">
            <div className="space-y-2.5 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-bold text-amber-50">
                <Trophy className="w-4 h-4 text-yellow-200 shrink-0" aria-hidden="true" />
                <span>{school?.nomEcole || t.portalFooterSchool}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {loading
                    ? 'Chargement du classement…'
                    : t.concoursParticipantsCount(totalRankedStudents)}
                </span>
              </div>

              <h1 className="font-display text-2xl sm:text-3xl lg:text-[2.2rem] font-extrabold tracking-tight leading-tight">
                {t.concoursPageTitle}
              </h1>
              <p className="text-sm sm:text-base font-medium text-amber-50/95 leading-relaxed">
                {t.concoursPageSubtitle}
              </p>
              <div className="pt-0.5">
                <DateDuJour variant="hero" dataTestId="concours-system-datetime" />
              </div>
            </div>

            <div className="shrink-0 flex items-center gap-3 self-start md:self-center">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-white/20 border border-white/35 shadow-md">
                <img
                  src="/src/assets/images/concours-trophy-boy.webp"
                  alt="Enfant joyeux avec un trophée doré et un petit robot pour l'Espace Concours ROBOTIX"
                  width={160}
                  height={160}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* État de chargement ou erreur de lecture du classement */}
        {loading && (
          <section
            role="status"
            data-testid="concours-loading-state"
            className="rounded-3xl bg-white border border-slate-200 p-8 text-center shadow-xs space-y-3"
          >
            <div className="w-8 h-8 mx-auto rounded-full border-3 border-amber-200 border-t-amber-500 animate-spin" />
            <p className="text-sm font-bold text-slate-600">Chargement du classement des élèves…</p>
          </section>
        )}

        {!loading && errorMessage && (
          <section
            role="alert"
            data-testid="concours-error-state"
            className="rounded-3xl bg-amber-50 border border-amber-200 p-6 text-center space-y-3"
          >
            <p className="text-sm font-extrabold text-amber-900">{errorMessage}</p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold transition-colors"
              >
                Réessayer
              </button>
            )}
          </section>
        )}

        {/* Grille des classements par classe : CP, CE1, CE2, CM1, CM2, 6ème */}
        {!loading && (
        <section aria-label={t.concoursPageTitle}>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {classBoards.map((board) => {
              const style = CLASS_ACCENT_STYLES[board.classe];

              return (
                <article
                  key={board.classe}
                  data-testid={`concours-class-card-${board.classe}`}
                  className={`bg-white rounded-[24px] border border-slate-200/90 shadow-[0_10px_28px_rgba(15,43,98,0.06)] ${style.borderHover} transition-all flex flex-col justify-between overflow-hidden`}
                >
                  <div>
                    {/* Titre = Nom de la classe */}
                    <div
                      className={`px-5 py-4 bg-gradient-to-r ${style.headerBg} border-b border-slate-100 flex items-center justify-between gap-3`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`w-9 h-9 rounded-xl ${style.badgeClass} flex items-center justify-center shadow-xs shrink-0`}
                        >
                          <GraduationCap className="w-5 h-5" aria-hidden="true" />
                        </span>
                        <h2 className="font-display text-xl font-extrabold text-[#0D2D6B]">
                          {board.classe}
                        </h2>
                      </div>

                      <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 tabular-nums">
                        <Users className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                        <span>{board.totalStudents}</span>
                      </span>
                    </div>

                    {/* Podium Top 3 (uniquement points > 0) */}
                    <div className="p-5">
                      {board.top3.length === 0 ? (
                        <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-5 text-center space-y-1.5">
                          <p className="text-sm font-extrabold text-[#0D2D6B]">
                            {t.concoursNoGradesTitle}
                          </p>
                          <p className="text-xs font-medium text-slate-500 leading-relaxed">
                            {t.concoursNoGradesSubtitle}
                          </p>
                        </div>
                      ) : (
                        <ol className="space-y-2.5">
                          {board.top3.map((entry) => {
                            const medal = getPodiumMedalEmoji(entry.rank);
                            const fullName = formatConcoursStudentFullName(entry.student);
                            const rowClass =
                              entry.rank === 1
                                ? 'bg-amber-50/90 border-amber-200/90 text-[#0D2D6B]'
                                : entry.rank === 2
                                  ? 'bg-slate-50/90 border-slate-200/90 text-slate-800'
                                  : 'bg-orange-50/60 border-orange-200/70 text-slate-800';

                            return (
                              <li
                                key={entry.student.id}
                                className={`rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2.5 ${rowClass}`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="text-lg leading-none shrink-0" aria-hidden="true">
                                    {medal}
                                  </span>
                                  <span className="text-sm font-extrabold truncate">
                                    {entry.rank}. {fullName}
                                  </span>
                                </div>
                                <span className="text-xs sm:text-sm font-extrabold text-[#D97706] whitespace-nowrap tabular-nums shrink-0">
                                  - {entry.formattedPoints} pts
                                </span>
                              </li>
                            );
                          })}
                        </ol>
                      )}
                    </div>
                  </div>

                  {/* Bouton affiché uniquement si la classe a au moins 1 élève avec points > 0 */}
                  {board.scoredStudentsCount > 0 && (
                    <div className="px-5 pb-5 pt-1">
                      <button
                        type="button"
                        onClick={() => setSelectedClassBoard(board)}
                        className={`w-full py-2.5 px-3.5 rounded-xl border text-xs font-extrabold transition-colors flex items-center justify-center gap-1.5 ${style.btnClass}`}
                      >
                        <Trophy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{t.concoursViewFullClassBtn}</span>
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
        )}
      </main>

      {/* Modale du classement complet d'une classe */}
      {activeModalBoard && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="concours-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedClassBoard(null)}
        >
          <div
            className="bg-white rounded-[24px] border border-slate-200 shadow-2xl max-w-lg w-full max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 bg-gradient-to-r from-[#FFF7ED] to-[#FFFBEB]">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                  <Trophy className="w-5 h-5" aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id="concours-modal-title"
                    className="font-display text-lg font-extrabold text-[#0D2D6B]"
                  >
                    {t.concoursFullClassTitle(activeModalBoard.classe)}
                  </h2>
                  <p className="text-xs font-semibold text-slate-500 tabular-nums">
                    {t.concoursParticipantsCount(activeModalBoard.totalStudents)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedClassBoard(null)}
                aria-label={t.concoursCloseModal}
                className="w-8 h-8 rounded-xl bg-white border border-slate-200 text-slate-500 hover:text-slate-900 flex items-center justify-center"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-2">
              {activeModalBoard.allRanked.map((entry) => {
                const medal = entry.hasScore ? getPodiumMedalEmoji(entry.rank) : '';
                const fullName = formatConcoursStudentFullName(entry.student);
                return (
                  <div
                    key={entry.student.id}
                    className={`rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-3 ${
                      entry.hasScore && entry.rank <= 3
                        ? 'bg-amber-50/70 border-amber-200/80'
                        : 'bg-[#F7F9FC] border-slate-200/80'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 text-center font-extrabold text-sm shrink-0 tabular-nums text-slate-500">
                        {entry.hasScore ? medal || `${entry.rank}.` : '—'}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-[#0D2D6B] truncate">
                          {entry.hasScore ? `${entry.rank}. ${fullName}` : fullName}
                        </p>
                        <p className="text-[11px] font-semibold text-slate-500">
                          {entry.student.classe} · {entry.student.groupe}
                        </p>
                      </div>
                    </div>

                    {entry.hasScore ? (
                      <span className="text-sm font-extrabold text-[#D97706] whitespace-nowrap tabular-nums shrink-0">
                        {entry.formattedPoints} pts
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-slate-500 whitespace-nowrap shrink-0">
                        {t.concoursNoGradeYet}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <footer className="bg-white border-t border-blue-100/90 mt-auto">
        <div className="max-w-[1220px] mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 sm:gap-x-0 sm:divide-x sm:rtl:divide-x-reverse divide-slate-300 text-xs sm:text-sm font-bold text-[#0D2D6B]">
          <span className="inline-flex items-center gap-2 sm:px-5">
            <Trophy className="w-4 h-4 text-[#F59E0B] shrink-0" aria-hidden="true" />
            <span>{t.portalBrandName}</span>
          </span>
          <span className="inline-flex items-center gap-2 sm:px-5">
            <SchoolIcon className="w-4 h-4 text-[#0D2D6B] shrink-0" aria-hidden="true" />
            <span>{school?.nomEcole || t.portalFooterSchool}</span>
          </span>
          <span className="inline-flex items-center gap-2 sm:px-5">
            <User className="w-4 h-4 text-[#0D2D6B] shrink-0" aria-hidden="true" />
            <span>{t.portalFooterTeacher}</span>
          </span>
        </div>
      </footer>
    </div>
  );
}
