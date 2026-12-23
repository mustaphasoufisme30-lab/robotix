import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  Star,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  DIFFICULTY_LEVELS,
  type DifficultyLevel,
  type GamePhase,
  type GameRunStats,
  type GameSlug,
  type StickerDef,
} from './types';
import {
  playClick,
  playLevelWin,
  playStarChime,
  playStickerUnlock,
  setGameMuted,
  speakFrench,
  stopSpeech,
} from './audio';
import { ConfettiBurst } from './confetti';
import { loadGamesSave, persistGamesSave, recordGameCompletion } from './saveManager';
import { getStickerForLevel } from './stickerBook';

interface GameShellProps {
  gameId: GameSlug;
  title: string;
  briefingSentence: string;
  headerGradientClass: string;
  accentButtonClass: string;
  accentSoftBgClass: string;
  accentBorderClass: string;
  accentTextClass: string;
  mascotEmoji: string;
  controlHint: string;
  studentId?: string | null;
  onExitToHub: () => void;
  children: (props: {
    difficulty: DifficultyLevel;
    onComplete: (stats: GameRunStats) => void;
    onScoreChange: (score: number, label?: string) => void;
    registerHint: (fn: (() => void) | null) => void;
    muted: boolean;
    runKey: number;
  }) => ReactNode;
}

export function GameShell({
  gameId,
  title,
  briefingSentence,
  headerGradientClass,
  accentButtonClass,
  accentSoftBgClass,
  accentBorderClass,
  accentTextClass,
  mascotEmoji,
  controlHint,
  studentId = null,
  onExitToHub,
  children,
}: GameShellProps) {
  const [phase, setPhase] = useState<GamePhase>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'playing';
    }
    return 'title';
  });
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('debutant');
  const [saveState, setSaveState] = useState(() => loadGamesSave(studentId));
  const [muted, setMuted] = useState(() => loadGamesSave(studentId).muted);
  const [liveScore, setLiveScore] = useState(0);
  const [liveScoreLabel, setLiveScoreLabel] = useState<string>('Score');
  const [runKey, setRunKey] = useState(1);
  const [victoryStats, setVictoryStats] = useState<GameRunStats | null>(null);
  const [unlockedSticker, setUnlockedSticker] = useState<StickerDef | null>(null);
  const [isNewSticker, setIsNewSticker] = useState(false);
  const [confettiTrigger, setConfettiTrigger] = useState(0);
  const [visibleStars, setVisibleStars] = useState(0);
  const [hasHint, setHasHint] = useState(false);
  const hintFnRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const loaded = loadGamesSave(studentId);
    setSaveState(loaded);
    setMuted(loaded.muted);
    setGameMuted(loaded.muted);
  }, [studentId]);

  useEffect(() => {
    setGameMuted(muted);
  }, [muted]);

  useEffect(() => {
    document.body.dataset.state = phase === 'victory' ? 'gameover' : phase;
    return () => {
      stopSpeech();
      delete document.body.dataset.state;
    };
  }, [phase]);

  const startGame = useCallback(
    (level?: DifficultyLevel) => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      if (level) setDifficulty(level);
      playClick();
      setLiveScore(0);
      setVictoryStats(null);
      setUnlockedSticker(null);
      setIsNewSticker(false);
      setVisibleStars(0);
      setRunKey((k) => k + 1);
      setPhase('playing');
    },
    []
  );

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      setGameMuted(next);
      const current = loadGamesSave(studentId);
      current.muted = next;
      persistGamesSave(current, studentId);
      setSaveState(current);
      return next;
    });
  }, [studentId]);

  const handleListenBriefing = useCallback(() => {
    playClick();
    speakFrench(`${title}. ${briefingSentence}`);
  }, [title, briefingSentence]);

  const handleScoreChange = useCallback((score: number, label?: string) => {
    setLiveScore(Math.round(score));
    if (label) setLiveScoreLabel(label);
  }, []);

  const registerHint = useCallback((fn: (() => void) | null) => {
    hintFnRef.current = fn;
    setHasHint(Boolean(fn));
  }, []);

  const handleComplete = useCallback(
    (stats: GameRunStats) => {
      const sticker = getStickerForLevel(gameId, difficulty);
      const { state, isNewSticker: earnedNew } = recordGameCompletion(
        studentId,
        gameId,
        difficulty,
        stats.stars,
        stats.score,
        sticker?.id
      );
      setSaveState(state);
      setVictoryStats(stats);
      setUnlockedSticker(sticker ?? null);
      setIsNewSticker(earnedNew);
      setPhase('victory');
      setConfettiTrigger((c) => c + 1);
      playLevelWin();

      setVisibleStars(0);
      for (let i = 0; i < stats.stars; i++) {
        window.setTimeout(() => {
          setVisibleStars(i + 1);
          playStarChime(i);
        }, 280 + i * 240);
      }
      if (earnedNew && sticker) {
        window.setTimeout(() => {
          playStickerUnlock();
        }, 280 + stats.stars * 240 + 180);
      }
    },
    [gameId, difficulty, studentId]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (e.key.toLowerCase() === 'm') {
        handleToggleMute();
        return;
      }
      if (phase === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        startGame();
        return;
      }
      if ((e.key === 'Escape' || e.key.toLowerCase() === 'p') && phase === 'playing') {
        e.preventDefault();
        playClick();
        setPhase('paused');
        return;
      }
      if ((e.key === 'Escape' || e.key.toLowerCase() === 'p') && phase === 'paused') {
        e.preventDefault();
        playClick();
        setPhase('playing');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, handleToggleMute, startGame]);

  const gameSave = saveState.games[gameId];
  const currentDiffIdx = DIFFICULTY_LEVELS.findIndex((d) => d.id === difficulty);
  const nextDifficulty =
    currentDiffIdx >= 0 && currentDiffIdx < DIFFICULTY_LEVELS.length - 1
      ? DIFFICULTY_LEVELS[currentDiffIdx + 1]
      : null;

  return (
    <div
      data-testid={`game-shell-${gameId}`}
      className="min-h-screen bg-[#F0F6FF] flex flex-col select-none"
    >
      <ConfettiBurst trigger={confettiTrigger} />

      {/* Barre supérieure compacte intégrée au monde du jeu */}
      <header
        className={`bg-gradient-to-r ${headerGradientClass} text-white shadow-md px-3 sm:px-6 py-2.5`}
      >
        <div className="max-w-[1220px] mx-auto flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              tabIndex={-1}
              data-testid="game-back-hub-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                playClick();
                stopSpeech();
                onExitToHub();
              }}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 min-h-[44px] rounded-2xl bg-white/18 hover:bg-white/28 border border-white/25 text-white text-sm font-extrabold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Jeux</span>
            </button>

            <div className="min-w-0 flex items-center gap-2">
              <span aria-hidden="true" className="text-xl sm:text-2xl shrink-0">
                {mascotEmoji}
              </span>
              <span className="font-display text-sm sm:text-lg font-extrabold truncate">
                {title}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {phase === 'playing' && (
              <div
                data-testid="game-live-score"
                className="px-3 py-1.5 min-h-[44px] rounded-2xl bg-black/20 border border-white/20 flex items-center gap-2"
              >
                <span className="text-[11px] font-bold uppercase tracking-wide text-white/85 hidden sm:inline">
                  {liveScoreLabel}
                </span>
                <span className="font-display text-lg font-extrabold tabular-nums text-[#FDE047]">
                  {liveScore}
                </span>
              </div>
            )}

            {phase === 'playing' && hasHint && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Afficher un indice"
                data-testid="game-hint-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  hintFnRef.current?.();
                }}
                className="w-11 h-11 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center justify-center shadow-sm transition-transform active:scale-95"
              >
                <HelpCircle className="w-5 h-5" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Activer le son' : 'Couper le son'}
              data-testid="game-mute-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                handleToggleMute();
              }}
              className="w-11 h-11 rounded-2xl bg-white/18 hover:bg-white/28 border border-white/25 flex items-center justify-center transition-colors"
            >
              {muted ? (
                <VolumeX className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Volume2 className="w-5 h-5" aria-hidden="true" />
              )}
            </button>

            {phase === 'playing' && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Mettre en pause"
                data-testid="game-pause-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  playClick();
                  setPhase('paused');
                }}
                className="w-11 h-11 rounded-2xl bg-white/18 hover:bg-white/28 border border-white/25 flex items-center justify-center transition-colors"
              >
                <Pause className="w-5 h-5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1220px] w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 flex flex-col">
        {/* ÉTAPE 1 : BRIEFING VISUEL + CHOIX DE DIFFICULTÉ */}
        {phase === 'title' && (
          <section
            data-testid="game-title-screen"
            className="flex-1 flex items-center justify-center"
          >
            <div
              className={`w-full max-w-3xl rounded-[32px] bg-white border-2 ${accentBorderClass} shadow-[0_20px_50px_rgba(15,43,98,0.12)] overflow-hidden`}
            >
              <div
                className={`bg-gradient-to-br ${headerGradientClass} p-6 sm:p-10 text-white text-center space-y-4`}
              >
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-[28px] bg-white/20 border-2 border-white/35 mx-auto flex items-center justify-center text-6xl sm:text-7xl shadow-lg animate-hero-float">
                  <span aria-hidden="true">{mascotEmoji}</span>
                </div>
                <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-balance">
                  {title}
                </h1>
                <p className="text-base sm:text-xl font-bold text-white/95 max-w-xl mx-auto leading-snug">
                  {briefingSentence}
                </p>
                <button
                  type="button"
                  onClick={handleListenBriefing}
                  className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-full bg-white/20 hover:bg-white/30 border border-white/30 text-sm font-extrabold text-white transition-colors"
                >
                  <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Écouter la consigne</span>
                </button>
              </div>

              <div className="p-6 sm:p-8 space-y-6">
                <div className="space-y-3">
                  <p className="text-center text-sm font-extrabold text-slate-600">
                    Choisis ton niveau :
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {DIFFICULTY_LEVELS.map((lvl) => {
                      const active = difficulty === lvl.id;
                      const savedStars = gameSave.levels[lvl.id].stars;
                      return (
                        <button
                          key={lvl.id}
                          type="button"
                          data-testid={`game-difficulty-${lvl.id}`}
                          onClick={() => {
                            playClick();
                            setDifficulty(lvl.id);
                          }}
                          className={`min-h-[84px] rounded-2xl border-2 p-3.5 flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer ${
                            active
                              ? `${accentSoftBgClass} ${accentBorderClass} ring-2 ring-offset-2 ring-blue-300 shadow-sm scale-[1.02]`
                              : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-1" aria-hidden="true">
                            {Array.from({ length: lvl.stars }).map((_, idx) => (
                              <Star
                                key={idx}
                                className={`w-5 h-5 ${
                                  idx < savedStars
                                    ? 'text-amber-400 fill-amber-400'
                                    : active
                                      ? 'text-amber-500 fill-amber-200'
                                      : 'text-slate-300'
                                }`}
                              />
                            ))}
                          </div>
                          <span
                            className={`font-display text-base font-extrabold ${
                              active ? accentTextClass : 'text-slate-800'
                            }`}
                          >
                            {lvl.label}
                          </span>
                          <span className="text-xs font-semibold text-slate-500">
                            {lvl.tagline}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col items-center gap-3">
                  <button
                    type="button"
                    data-start="true"
                    data-testid="game-start-btn"
                    onClick={() => startGame()}
                    className={`w-full sm:w-auto min-w-[240px] min-h-[58px] px-10 py-3.5 rounded-full text-white text-xl font-extrabold shadow-lg transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0 flex items-center justify-center gap-3 ${accentButtonClass}`}
                  >
                    <Play className="w-6 h-6 fill-current" aria-hidden="true" />
                    <span>Jouer !</span>
                  </button>
                  <p className="text-xs font-semibold text-slate-500 text-center">{controlHint}</p>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ÉTAPE 2 : ARÈNE DE JEU INTERACTIVE */}
        {phase === 'playing' && (
          <div className="flex-1 flex flex-col">
            {children({
              difficulty,
              onComplete: handleComplete,
              onScoreChange: handleScoreChange,
              registerHint,
              muted,
              runKey,
            })}
          </div>
        )}

        {/* MODALE PAUSE */}
        {phase === 'paused' && (
          <section className="flex-1 flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-[30px] bg-white border-2 border-slate-200 shadow-2xl p-7 text-center space-y-5">
              <div className="w-16 h-16 rounded-2xl bg-blue-100 text-blue-700 mx-auto flex items-center justify-center">
                <Pause className="w-8 h-8" aria-hidden="true" />
              </div>
              <h2 className="font-display text-2xl font-extrabold text-slate-900">Pause</h2>
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setPhase('playing');
                  }}
                  className={`w-full min-h-[52px] rounded-2xl text-white text-base font-extrabold flex items-center justify-center gap-2 ${accentButtonClass}`}
                >
                  <Play className="w-5 h-5 fill-current" aria-hidden="true" />
                  <span>Reprendre</span>
                </button>
                <button
                  type="button"
                  onClick={() => startGame()}
                  className="w-full min-h-[48px] rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-base font-extrabold flex items-center justify-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Recommencer</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setPhase('title');
                  }}
                  className="w-full min-h-[48px] rounded-2xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-extrabold"
                >
                  Changer de niveau
                </button>
                <button
                  type="button"
                  onClick={onExitToHub}
                  className="w-full min-h-[48px] rounded-2xl text-slate-500 hover:text-slate-800 text-sm font-bold"
                >
                  Retour aux jeux
                </button>
              </div>
            </div>
          </section>
        )}

        {/* ÉTAPE 3 : ÉCRAN DE RÉCOMPENSE */}
        {phase === 'victory' && victoryStats && (
          <section
            data-testid="game-victory-screen"
            className="flex-1 flex items-center justify-center p-2 sm:p-4"
          >
            <div className="w-full max-w-lg rounded-[32px] bg-white border-2 border-amber-300 shadow-[0_24px_60px_rgba(245,158,11,0.25)] overflow-hidden text-center">
              <div className="bg-gradient-to-br from-amber-400 via-yellow-400 to-orange-400 p-7 text-slate-950 space-y-3">
                <div className="w-20 h-20 rounded-full bg-white/80 mx-auto flex items-center justify-center shadow-md animate-hero-float">
                  <Trophy className="w-11 h-11 text-amber-600" aria-hidden="true" />
                </div>
                <h2 className="font-display text-3xl font-extrabold">Bravo Champion !</h2>
                <div
                  className="flex items-center justify-center gap-2.5 pt-1"
                  aria-label={`${victoryStats.stars} étoiles sur 3`}
                >
                  {[1, 2, 3].map((idx) => (
                    <Star
                      key={idx}
                      className={`w-11 h-11 transition-transform duration-300 ${
                        idx <= visibleStars
                          ? 'text-white fill-white scale-110 drop-shadow-md'
                          : 'text-amber-700/35 fill-amber-700/20 scale-90'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="p-6 sm:p-7 space-y-5">
                <p className="text-base font-bold text-slate-700">{victoryStats.summaryText}</p>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-blue-50 border border-blue-100 p-3.5">
                    <p className="text-xs font-bold text-blue-700">Score</p>
                    <p className="font-display text-2xl font-extrabold text-blue-950 tabular-nums">
                      {victoryStats.score}
                      {victoryStats.maxScore ? ` / ${victoryStats.maxScore}` : ''}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-emerald-50 border border-emerald-100 p-3.5">
                    <p className="text-xs font-bold text-emerald-700">Niveau</p>
                    <p className="font-display text-xl font-extrabold text-emerald-950">
                      {DIFFICULTY_LEVELS.find((d) => d.id === difficulty)?.label}
                    </p>
                  </div>
                </div>

                {unlockedSticker && (
                  <div
                    className={`rounded-2xl border-2 p-4 flex items-center gap-3.5 text-start ${unlockedSticker.accentBg} ${unlockedSticker.accentBorder}`}
                  >
                    <span className="text-4xl shrink-0" aria-hidden="true">
                      {unlockedSticker.emoji}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold uppercase tracking-wide text-slate-600">
                        {isNewSticker ? 'Nouveau sticker débloqué !' : 'Sticker gagné !'}
                      </p>
                      <p className={`font-display text-lg font-extrabold ${unlockedSticker.accentText}`}>
                        {unlockedSticker.title}
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    data-testid="game-replay-btn"
                    onClick={() => startGame(difficulty)}
                    className="flex-1 min-h-[52px] px-5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-base font-extrabold flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-5 h-5" aria-hidden="true" />
                    <span>Rejouer</span>
                  </button>

                  {nextDifficulty ? (
                    <button
                      type="button"
                      data-start="true"
                      data-testid="game-next-level-btn"
                      onClick={() => startGame(nextDifficulty.id)}
                      className={`flex-1 min-h-[52px] px-5 rounded-2xl text-white text-base font-extrabold flex items-center justify-center gap-2 shadow-md ${accentButtonClass}`}
                    >
                      <span>Niveau suivant</span>
                      <ArrowRight className="w-5 h-5" aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-start="true"
                      onClick={onExitToHub}
                      className={`flex-1 min-h-[52px] px-5 rounded-2xl text-white text-base font-extrabold flex items-center justify-center gap-2 shadow-md ${accentButtonClass}`}
                    >
                      <span>Autres jeux</span>
                      <ArrowRight className="w-5 h-5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
