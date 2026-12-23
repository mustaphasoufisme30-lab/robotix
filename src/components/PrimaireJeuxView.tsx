import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Blocks,
  Bot,
  ChevronDown,
  ChevronUp,
  Cpu,
  Gamepad2,
  HelpCircle,
  Keyboard,
  Lock,
  LockOpen,
  LogIn,
  Monitor,
  Play,
  Sparkles,
  Star,
  Trophy,
  Zap,
} from 'lucide-react';
import type { Student } from '../types';
import {
  PRIMAIRE_JEUX_BANNER_IMAGE,
  PRIMAIRE_JEUX_CATEGORIES,
  PRIMAIRE_JEUX_SUBTITLE,
  PRIMAIRE_JEUX_TITLE,
  formatStudentXpDisplay,
  type PrimaireJeuCategory,
} from '../utils/primaireJeuxConfig';
import { getAvatarEmoji } from '../utils/robotixLogic';
import type { GameSlug, PrimaireJeuSetting } from '../games/engine/types';
import {
  computeGameAccess,
  createDefaultJeuxSettingsMap,
} from '../games/engine/unlockLogic';
import { getTotalStarsAndStickers, loadGamesSave } from '../games/engine/saveManager';
import { STICKER_CATALOG } from '../games/engine/stickerBook';

interface PrimaireJeuxViewProps {
  student: Student | null;
  studentTotalXp: number;
  jeuxSettings?: Record<GameSlug, PrimaireJeuSetting>;
  isProfMode?: boolean;
  onPlayGame?: (slug: GameSlug) => void;
  onBackHome: () => void;
  onRequestLogin: () => void;
}

function getCategoryIcon(id: PrimaireJeuCategory['id']) {
  switch (id) {
    case 'decouvrir-ordinateur':
      return Monitor;
    case 'quiz-informatique':
      return HelpCircle;
    case 'defis-scratch':
      return Blocks;
    case 'defis-robotique':
      return Bot;
    case 'dactylographie':
      return Keyboard;
    case 'logique-algorithmes':
      return Cpu;
  }
}

function getPlayButtonClass(theme: PrimaireJeuCategory['theme']): string {
  switch (theme) {
    case 'blue':
      return 'bg-blue-600 hover:bg-blue-500 border-b-4 border-blue-800 text-white shadow-blue-500/25';
    case 'green':
      return 'bg-emerald-600 hover:bg-emerald-500 border-b-4 border-emerald-800 text-white shadow-emerald-500/25';
    case 'orange':
      return 'bg-orange-500 hover:bg-orange-400 border-b-4 border-orange-700 text-white shadow-orange-500/25';
    case 'violet':
      return 'bg-purple-600 hover:bg-purple-500 border-b-4 border-purple-800 text-white shadow-purple-500/25';
    case 'turquoise':
      return 'bg-teal-600 hover:bg-teal-500 border-b-4 border-teal-800 text-white shadow-teal-500/25';
    case 'deep_violet':
      return 'bg-indigo-700 hover:bg-indigo-600 border-b-4 border-indigo-900 text-white shadow-indigo-500/25';
  }
}

function LogicAlgorithmsIllustration() {
  return (
    <svg
      viewBox="0 0 400 300"
      role="img"
      aria-label="Illustration de logique et d'algorithmes"
      className="w-full h-full object-cover"
    >
      <defs>
        <linearGradient id="logic-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#312E81" />
          <stop offset="55%" stopColor="#5B21B6" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
      </defs>
      <rect width="400" height="300" fill="url(#logic-bg)" />
      <g stroke="rgba(255,255,255,0.16)" strokeWidth="2">
        <line x1="80" y1="40" x2="80" y2="260" />
        <line x1="160" y1="40" x2="160" y2="260" />
        <line x1="240" y1="40" x2="240" y2="260" />
        <line x1="320" y1="40" x2="320" y2="260" />
        <line x1="40" y1="95" x2="360" y2="95" />
        <line x1="40" y1="150" x2="360" y2="150" />
        <line x1="40" y1="205" x2="360" y2="205" />
      </g>
      <path
        d="M80 205 L80 150 L160 150 L160 95 L240 95 L240 205 L320 205 L320 95"
        fill="none"
        stroke="#FDE047"
        strokeWidth="12"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="46" y="182" width="68" height="46" rx="14" fill="#38BDF8" />
      <polygon points="160,64 198,95 160,126 122,95" fill="#FBBF24" />
      <rect x="206" y="182" width="68" height="46" rx="14" fill="#C084FC" />
      <circle cx="320" cy="95" r="24" fill="#34D399" />
      <circle cx="110" cy="60" r="10" fill="rgba(255,255,255,0.45)" />
      <circle cx="330" cy="242" r="14" fill="rgba(255,255,255,0.3)" />
    </svg>
  );
}

export function PrimaireJeuxView({
  student,
  studentTotalXp,
  jeuxSettings,
  isProfMode = false,
  onPlayGame,
  onBackHome,
  onRequestLogin,
}: PrimaireJeuxViewProps) {
  const [bannerImgErr, setBannerImgErr] = useState(false);
  const [cardImgErrors, setCardImgErrors] = useState<Record<string, boolean>>({});
  const [showStickers, setShowStickers] = useState(false);
  const [saveState, setSaveState] = useState(() => loadGamesSave(student?.id ?? null));

  useEffect(() => {
    setSaveState(loadGamesSave(student?.id ?? null));
  }, [student?.id]);

  const effectiveSettings = jeuxSettings ?? createDefaultJeuxSettingsMap();
  const totals = getTotalStarsAndStickers(saveState);
  const unlockedStickersSet = new Set(
    Object.values(saveState.games).flatMap((g) => g.unlockedStickers)
  );

  const markCardImgError = (id: string) => {
    setCardImgErrors((prev) => ({ ...prev, [id]: true }));
  };

  return (
    <div
      data-testid="primaire-jeux-page"
      className="min-h-screen bg-gradient-to-b from-[#EAF2FF] via-[#F4F8FF] to-[#EAF2FF] flex flex-col"
    >
      <main className="flex-1 max-w-[1220px] w-full mx-auto px-3.5 sm:px-6 py-5 sm:py-8 space-y-6 sm:space-y-8">
        {/* Grande bannière colorée : Manette + Coupe dorée + Retour à l'accueil + Se connecter / XP */}
        <section className="relative overflow-hidden rounded-[26px] sm:rounded-[30px] bg-gradient-to-r from-[#0B63F6] via-[#0B78FA] to-[#0B84FD] text-white shadow-[0_18px_42px_rgba(22,101,232,0.24)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -start-16 w-64 h-64 rounded-full bg-white/15 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 end-1/4 w-72 h-72 rounded-full bg-amber-300/20 blur-2xl"
          />

          <div className="relative grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-7 p-5 sm:p-8 lg:p-10 flex flex-col justify-between gap-5 z-10">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                  <button
                    type="button"
                    data-testid="jeux-back-home-btn"
                    onClick={onBackHome}
                    className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-full bg-white hover:bg-blue-50 text-[#0D2D6B] text-sm font-extrabold shadow-sm transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD836]"
                  >
                    <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Retour à l&apos;accueil</span>
                  </button>

                  {student ? (
                    <div
                      data-testid="jeux-student-xp-badge"
                      className="inline-flex items-center gap-2.5 px-4 py-2 min-h-[44px] rounded-full bg-white/18 border border-white/30 text-white text-sm font-extrabold"
                    >
                      <span aria-hidden="true" className="text-base">
                        {getAvatarEmoji(student.avatar)}
                      </span>
                      <span className="truncate max-w-[140px]">{student.prenom}</span>
                      <span aria-hidden="true" className="text-blue-200">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#FFD836] tabular-nums whitespace-nowrap">
                        <Zap className="w-4 h-4 fill-[#FFD836] shrink-0" aria-hidden="true" />
                        <span>{formatStudentXpDisplay(studentTotalXp)}</span>
                      </span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      data-testid="jeux-connect-btn"
                      onClick={onRequestLogin}
                      className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-full bg-gradient-to-b from-[#FFE259] to-[#F7B500] hover:from-[#FFE875] hover:to-[#FFC107] text-[#0D2D6B] text-sm font-extrabold shadow-[0_8px_20px_rgba(247,181,0,0.36)] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Se connecter</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-3 pt-1">
                  <span className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center shadow-sm">
                    <Gamepad2 className="w-7 h-7 sm:w-8 sm:h-8 text-white" aria-hidden="true" />
                  </span>
                  <span className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-[#FFE259] to-[#F59E0B] text-[#0D2D6B] flex items-center justify-center shadow-sm">
                    <Trophy className="w-7 h-7 sm:w-8 sm:h-8" aria-hidden="true" />
                  </span>
                </div>

                <h1 className="font-display font-extrabold tracking-tight text-balance text-[1.9rem] sm:text-[2.5rem] lg:text-[2.75rem] leading-[1.12] text-white">
                  {PRIMAIRE_JEUX_TITLE}
                </h1>
                <p className="text-base sm:text-lg font-semibold text-blue-50/95 max-w-2xl leading-relaxed">
                  {PRIMAIRE_JEUX_SUBTITLE}
                </p>
              </div>
            </div>

            <div className="lg:col-span-5 relative min-h-[200px] sm:min-h-[240px] lg:min-h-full overflow-hidden">
              {!bannerImgErr ? (
                <>
                  <img
                    src={PRIMAIRE_JEUX_BANNER_IMAGE}
                    alt="Manette de jeu colorée et coupe dorée pour les défis informatiques"
                    width={800}
                    height={450}
                    fetchPriority="high"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setBannerImgErr(true)}
                    className="w-full h-full object-cover object-center"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none hidden lg:block absolute inset-y-0 start-0 w-40 bg-gradient-to-r from-[#0B84FD] via-[#0B84FD]/75 to-transparent"
                  />
                </>
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-sky-400/25 to-indigo-800/35 flex items-center justify-center gap-5 p-8">
                  <Gamepad2 className="w-16 h-16 text-white/90" aria-hidden="true" />
                  <Trophy className="w-16 h-16 text-[#FFD836]" aria-hidden="true" />
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Barre compacte de trophées : Étoiles + Album de stickers */}
        <section
          aria-label="Progression des étoiles et stickers"
          className="bg-white rounded-[24px] border-2 border-blue-100 shadow-sm overflow-hidden"
        >
          <div className="px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 sm:gap-5">
              <div className="inline-flex items-center gap-2 text-sm sm:text-base font-extrabold text-[#0D2D6B]">
                <Star className="w-5 h-5 text-amber-400 fill-amber-400 shrink-0" aria-hidden="true" />
                <span className="tabular-nums">
                  {totals.totalStars} / {totals.maxStars} étoiles
                </span>
              </div>
              <div className="inline-flex items-center gap-2 text-sm sm:text-base font-extrabold text-[#0D2D6B]">
                <Sparkles className="w-5 h-5 text-purple-500 shrink-0" aria-hidden="true" />
                <span className="tabular-nums">
                  {totals.totalStickers} / {totals.maxStickers} stickers
                </span>
              </div>
              {student && (
                <div className="inline-flex items-center gap-1.5 text-sm font-extrabold text-amber-700">
                  <Zap className="w-4 h-4 fill-amber-400 text-amber-500 shrink-0" aria-hidden="true" />
                  <span>{formatStudentXpDisplay(studentTotalXp)}</span>
                </div>
              )}
            </div>

            <button
              type="button"
              data-testid="jeux-stickers-toggle"
              aria-expanded={showStickers}
              onClick={() => setShowStickers((v) => !v)}
              className="inline-flex items-center gap-2 px-4 min-h-[42px] rounded-full bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-900 text-sm font-extrabold transition-colors"
            >
              <span>Album de stickers</span>
              {showStickers ? (
                <ChevronUp className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {showStickers && (
            <div
              data-testid="jeux-stickers-drawer"
              className="border-t border-blue-100 bg-slate-50/70 p-4 sm:p-6"
            >
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 sm:gap-3">
                {STICKER_CATALOG.map((sticker) => {
                  const earned = unlockedStickersSet.has(sticker.id);
                  return (
                    <div
                      key={sticker.id}
                      className={`rounded-2xl border-2 p-3 text-center flex flex-col items-center justify-center gap-1 transition-all ${
                        earned
                          ? `${sticker.accentBg} ${sticker.accentBorder} shadow-sm`
                          : 'bg-slate-100/80 border-slate-200 opacity-55 grayscale'
                      }`}
                    >
                      <span className="text-3xl" aria-hidden="true">
                        {earned ? sticker.emoji : '❓'}
                      </span>
                      <span
                        className={`text-[11px] font-extrabold leading-tight ${
                          earned ? sticker.accentText : 'text-slate-500'
                        }`}
                      >
                        {earned ? sticker.title : 'À débloquer'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Grille des 6 cartes de jeux (verrouillées ou débloquées selon prof / XP élève) */}
        <section aria-label="Catégories de jeux et défis informatiques">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {PRIMAIRE_JEUX_CATEGORIES.map((card) => {
              const CategoryIcon = getCategoryIcon(card.id);
              const showFallback = !card.imageSrc || Boolean(cardImgErrors[card.id]);
              const setting = effectiveSettings[card.id];
              const access = computeGameAccess(
                setting,
                student ? studentTotalXp : null,
                isProfMode
              );
              const isUnlocked = access.unlocked;
              const gameSave = saveState.games[card.id];
              const gameStars =
                gameSave.levels.debutant.stars +
                gameSave.levels.explorateur.stars +
                gameSave.levels.champion.stars;

              return (
                <article
                  key={card.id}
                  data-testid={`jeu-card-${card.order}`}
                  data-locked={isUnlocked ? 'false' : 'true'}
                  data-access-reason={access.reason}
                  className={`flex flex-col overflow-hidden rounded-[26px] border-2 ${card.cardBorderClass} ${card.cardBgClass} shadow-[0_10px_28px_rgba(15,43,98,0.08)] transition-transform duration-200 ${
                    isUnlocked ? 'hover:-translate-y-1' : ''
                  }`}
                >
                  {/* Bandeau couleur en haut de la carte */}
                  <div
                    className={`bg-gradient-to-r ${card.headerGradientClass} px-4 py-2.5 flex items-center justify-between gap-2.5 text-white`}
                  >
                    <span className="inline-flex items-center gap-2 font-display text-sm font-extrabold">
                      <span className="w-7 h-7 rounded-lg bg-white/20 flex items-center justify-center shrink-0">
                        <CategoryIcon className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <span className="tabular-nums">Jeu {card.order} / 6</span>
                    </span>
                    {isUnlocked ? (
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#FDE047]">
                        <Star className="w-3.5 h-3.5 fill-[#FDE047]" aria-hidden="true" />
                        <span className="tabular-nums">{gameStars}/9</span>
                      </span>
                    ) : (
                      <Lock className="w-4 h-4 text-white/85 shrink-0" aria-hidden="true" />
                    )}
                  </div>

                  {/* Zone image : floutée/grisée + cadenas si verrouillée ; nette + lumineuse si ouverte */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-200 select-none">
                    <div
                      aria-hidden={!isUnlocked}
                      className={`w-full h-full transition-all duration-300 ${
                        isUnlocked
                          ? 'grayscale-0 blur-0 scale-100 opacity-100'
                          : 'grayscale blur-[3.5px] scale-105 opacity-75'
                      }`}
                    >
                      {card.id === 'logique-algorithmes' ? (
                        <LogicAlgorithmsIllustration />
                      ) : !showFallback && card.imageSrc ? (
                        <img
                          src={card.imageSrc}
                          alt={card.imageAlt}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={() => markCardImgError(card.id)}
                          className="w-full h-full object-cover object-center"
                        />
                      ) : (
                        <div
                          className={`w-full h-full bg-gradient-to-br ${card.fallbackGradientClass} flex items-center justify-center`}
                        >
                          <CategoryIcon className="w-20 h-20 text-slate-600/60" />
                        </div>
                      )}
                    </div>

                    {!isUnlocked && (
                      <div className="absolute inset-0 bg-slate-900/35 flex items-center justify-center p-4">
                        <div
                          aria-label={`Activité verrouillée : ${card.title}`}
                          className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full ${card.lockCircleClass} ring-4 shadow-[0_14px_30px_rgba(15,23,42,0.42)] flex items-center justify-center`}
                        >
                          <Lock
                            className="w-10 h-10 sm:w-12 sm:h-12"
                            strokeWidth={2.3}
                            aria-hidden="true"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Corps lisible adapté primaire */}
                  <div className="flex-1 p-5 flex flex-col justify-between gap-4 bg-white">
                    <div className="space-y-2.5">
                      <div
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${
                          isUnlocked
                            ? access.reason === 'xp_unlocked'
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                              : 'bg-blue-50 border-blue-200 text-blue-900'
                            : 'bg-amber-50 border-amber-200 text-amber-900'
                        }`}
                      >
                        {isUnlocked ? (
                          <LockOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>{access.badgeText}</span>
                      </div>

                      <div className="space-y-1">
                        <h2
                          className={`font-display text-xl font-extrabold leading-snug ${card.titleColorClass}`}
                        >
                          {card.title}
                        </h2>
                        <p
                          className={`text-sm sm:text-base font-semibold leading-relaxed ${card.subtitleColorClass}`}
                        >
                          {card.subtitle}
                        </p>
                      </div>

                      {/* Jauge XP si le jeu est verrouillé avec un seuil > 0 */}
                      {!isUnlocked && access.xpThreshold > 0 && (
                        <div className="space-y-1 pt-1">
                          <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-600">
                            <span>
                              {student
                                ? `${formatStudentXpDisplay(studentTotalXp)} / ${access.xpThreshold} XP`
                                : `Objectif : ${access.xpThreshold} XP`}
                            </span>
                            <span className="text-amber-700">
                              {student && access.xpRemaining !== null
                                ? `Encore ${access.xpRemaining} XP`
                                : 'Connecte-toi'}
                            </span>
                          </div>
                          <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-300"
                              style={{ width: `${access.progressPercent}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {isUnlocked ? (
                      <button
                        type="button"
                        data-testid={`jeu-card-play-${card.order}`}
                        onClick={() => onPlayGame?.(card.id)}
                        className={`w-full min-h-[50px] px-5 py-3 rounded-2xl text-base font-extrabold flex items-center justify-center gap-2 shadow-md transition-transform active:translate-y-0.5 cursor-pointer ${getPlayButtonClass(card.theme)}`}
                      >
                        <Play className="w-5 h-5 fill-current shrink-0" aria-hidden="true" />
                        <span>Jouer !</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled
                        aria-disabled="true"
                        data-testid={`jeu-card-btn-${card.order}`}
                        className="w-full min-h-[48px] px-5 py-3 rounded-2xl bg-slate-200 border border-slate-300 text-slate-600 text-base font-extrabold flex items-center justify-center gap-2 cursor-not-allowed select-none"
                      >
                        <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{card.buttonLabel}</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="bg-white border-t border-blue-100/90 mt-auto">
        <div className="max-w-[1220px] mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs sm:text-sm font-bold text-[#0D2D6B]">
          <span>ROBOTIX Primaire</span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>École Jall Al Amal</span>
        </div>
      </footer>
    </div>
  );
}
