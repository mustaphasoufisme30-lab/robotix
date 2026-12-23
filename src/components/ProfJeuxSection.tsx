import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Gamepad2,
  Lock,
  LockOpen,
  Sparkles,
  Users,
} from 'lucide-react';
import { PRIMAIRE_JEUX_CATEGORIES } from '../utils/primaireJeuxConfig';
import type { GameSlug, PrimaireJeuSetting } from '../games/engine/types';
import {
  clampXpThreshold,
  countStudentsMeetingThreshold,
} from '../games/engine/unlockLogic';

interface ProfJeuxSectionProps {
  settings: Record<GameSlug, PrimaireJeuSetting>;
  studentPointsList: number[];
  totalStudents: number;
  onSaveSetting: (
    gameId: GameSlug,
    patch: Partial<Pick<PrimaireJeuSetting, 'locked' | 'xpThreshold'>>
  ) => Promise<void> | void;
  onBulkSetLocked: (locked: boolean) => Promise<void> | void;
}

const ACCENT_STYLES: Record<
  GameSlug,
  { bar: string; badge: string; softBg: string; border: string }
> = {
  'decouvrir-ordinateur': {
    bar: 'from-blue-600 to-sky-500',
    badge: 'bg-blue-100 text-blue-900',
    softBg: 'bg-blue-50/70',
    border: 'border-blue-200',
  },
  'quiz-informatique': {
    bar: 'from-emerald-600 to-green-500',
    badge: 'bg-emerald-100 text-emerald-900',
    softBg: 'bg-emerald-50/70',
    border: 'border-emerald-200',
  },
  'defis-scratch': {
    bar: 'from-orange-500 to-amber-500',
    badge: 'bg-orange-100 text-orange-900',
    softBg: 'bg-orange-50/70',
    border: 'border-orange-200',
  },
  'defis-robotique': {
    bar: 'from-purple-600 to-violet-500',
    badge: 'bg-purple-100 text-purple-900',
    softBg: 'bg-purple-50/70',
    border: 'border-purple-200',
  },
  dactylographie: {
    bar: 'from-teal-600 to-cyan-500',
    badge: 'bg-teal-100 text-teal-900',
    softBg: 'bg-teal-50/70',
    border: 'border-teal-200',
  },
  'logique-algorithmes': {
    bar: 'from-indigo-700 to-violet-600',
    badge: 'bg-indigo-100 text-indigo-900',
    softBg: 'bg-indigo-50/70',
    border: 'border-indigo-200',
  },
};

export function ProfJeuxSection({
  settings,
  studentPointsList,
  totalStudents,
  onSaveSetting,
  onBulkSetLocked,
}: ProfJeuxSectionProps) {
  const [draftThresholds, setDraftThresholds] = useState<Partial<Record<GameSlug, string>>>({});
  const [draftLocked, setDraftLocked] = useState<Partial<Record<GameSlug, boolean>>>({});
  const [savingId, setSavingId] = useState<GameSlug | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const stats = useMemo(() => {
    let unlockedCount = 0;
    let lockedCount = 0;
    for (const cat of PRIMAIRE_JEUX_CATEGORIES) {
      const s = settings[cat.id];
      if (s && !s.locked) unlockedCount++;
      else lockedCount++;
    }
    return { unlockedCount, lockedCount };
  }, [settings]);

  const showSaved = (text: string) => {
    setSavedNotice(text);
    window.setTimeout(() => {
      setSavedNotice((prev) => (prev === text ? null : prev));
    }, 3200);
  };

  const handleToggleDraftLock = (gameId: GameSlug) => {
    const currentEffective = draftLocked[gameId] ?? settings[gameId].locked;
    const nextValue = !currentEffective;
    setDraftLocked((prev) => {
      if (nextValue === settings[gameId].locked) {
        const copy = { ...prev };
        delete copy[gameId];
        return copy;
      }
      return { ...prev, [gameId]: nextValue };
    });
  };

  const handleValidateGame = async (gameId: GameSlug, title: string) => {
    const currentSetting = settings[gameId];
    const nextLocked = draftLocked[gameId] ?? currentSetting.locked;
    const rawThreshold = draftThresholds[gameId] ?? String(currentSetting.xpThreshold);
    const cleanedThreshold = clampXpThreshold(rawThreshold);

    setSavingId(gameId);
    try {
      await onSaveSetting(gameId, {
        locked: nextLocked,
        xpThreshold: cleanedThreshold,
      });
      setDraftLocked((prev) => {
        const copy = { ...prev };
        delete copy[gameId];
        return copy;
      });
      setDraftThresholds((prev) => ({
        ...prev,
        [gameId]: String(cleanedThreshold),
      }));
      const statusLabel = nextLocked ? 'verrouillé' : 'déverrouillé';
      const xpNote =
        cleanedThreshold > 0
          ? ` (seuil auto : ${cleanedThreshold} XP)`
          : ' (déblocage manuel)';
      showSaved(`${title} ${statusLabel} et validé${xpNote}.`);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <section data-testid="prof-jeux-section" className="space-y-6">
      {/* En-tête de pilotage */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-extrabold">
            <Gamepad2 className="w-4 h-4" aria-hidden="true" />
            <span>Jeux et défis informatiques — Niveau Primaire</span>
          </div>
          <h2 className="font-display text-2xl font-extrabold text-slate-900">
            Contrôle d’accès et seuils XP des 6 jeux
          </h2>
          <p className="text-sm text-slate-600 max-w-2xl">
            Pour tester un jeu, clique sur <strong>Déverrouiller</strong> puis{' '}
            <strong>Valider</strong>. Quand tu as fini, clique sur <strong>Verrouiller</strong>{' '}
            puis <strong>Valider</strong>. Tu peux aussi fixer un <strong>seuil XP</strong> pour un
            déblocage automatique (<strong>0 XP</strong> = déblocage manuel uniquement).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="prof-jeux-unlock-all"
            onClick={async () => {
              await onBulkSetLocked(false);
              setDraftLocked({});
              showSaved('Tous les jeux sont déverrouillés.');
            }}
            className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-extrabold shadow-sm"
          >
            <LockOpen className="w-4 h-4" aria-hidden="true" />
            <span>Tout déverrouiller</span>
          </button>
          <button
            type="button"
            data-testid="prof-jeux-lock-all"
            onClick={async () => {
              await onBulkSetLocked(true);
              setDraftLocked({});
              showSaved('Tous les jeux sont verrouillés (hors seuils XP atteints).');
            }}
            className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-extrabold shadow-sm"
          >
            <Lock className="w-4 h-4" aria-hidden="true" />
            <span>Tout verrouiller</span>
          </button>
        </div>
      </div>

      {/* Statistiques rapides */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
            <LockOpen className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-bold text-emerald-700">Ouverts par le prof</p>
            <p className="font-display text-2xl font-extrabold text-emerald-950">
              {stats.unlockedCount} / 6
            </p>
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-slate-700 text-white flex items-center justify-center">
            <Lock className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-600">Verrouillés (seuil XP actif)</p>
            <p className="font-display text-2xl font-extrabold text-slate-900">
              {stats.lockedCount} / 6
            </p>
          </div>
        </div>
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center">
            <Users className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-bold text-blue-700">Élèves suivis</p>
            <p className="font-display text-2xl font-extrabold text-blue-950">{totalStudents}</p>
          </div>
        </div>
      </div>

      {savedNotice && (
        <div
          role="status"
          className="rounded-2xl bg-emerald-50 border border-emerald-300 px-4 py-3 text-sm font-extrabold text-emerald-900 flex items-center gap-2"
        >
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" aria-hidden="true" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* Grille des 6 jeux */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {PRIMAIRE_JEUX_CATEGORIES.map((cat) => {
          const setting = settings[cat.id];
          const style = ACCENT_STYLES[cat.id];
          const draft = draftThresholds[cat.id] ?? String(setting.xpThreshold);
          const pendingLocked = draftLocked[cat.id] ?? setting.locked;
          const thresholdDirty =
            clampXpThreshold(draft) !== setting.xpThreshold ||
            (draftThresholds[cat.id] !== undefined && draftThresholds[cat.id] !== String(setting.xpThreshold));
          const lockDirty = pendingLocked !== setting.locked;
          const isDirty = lockDirty || thresholdDirty;
          const meetingCount = countStudentsMeetingThreshold(
            studentPointsList,
            setting.xpThreshold
          );
          const isSaving = savingId === cat.id;

          return (
            <article
              key={cat.id}
              data-testid={`prof-jeu-card-${cat.id}`}
              className={`bg-white rounded-3xl border-2 shadow-sm overflow-hidden flex flex-col transition-colors ${
                isDirty ? 'border-amber-400 ring-2 ring-amber-200/70' : style.border
              }`}
            >
              <div
                className={`h-2.5 bg-gradient-to-r ${style.bar}`}
                aria-hidden="true"
              />
              <div className="p-5 flex-1 flex flex-col gap-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-extrabold ${style.badge}`}
                    >
                      Jeu {cat.order} / 6
                    </span>
                    <h3 className="font-display text-lg font-extrabold text-slate-900 leading-tight">
                      {cat.title}
                    </h3>
                    <p className="text-xs font-semibold text-slate-500">{cat.subtitle}</p>
                  </div>
                  <span
                    className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold ${
                      pendingLocked
                        ? 'bg-slate-200 text-slate-800'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {pendingLocked ? (
                      <>
                        <Lock className="w-3 h-3" aria-hidden="true" />
                        Verrouillé
                      </>
                    ) : (
                      <>
                        <LockOpen className="w-3 h-3" aria-hidden="true" />
                        Ouvert
                      </>
                    )}
                  </span>
                </div>

                {/* Contrôle seuil XP */}
                <div className={`rounded-2xl p-3.5 border ${style.border} ${style.softBg} space-y-2`}>
                  <label
                    htmlFor={`xp-threshold-${cat.id}`}
                    className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
                    <span>Seuil XP de déblocage automatique</span>
                  </label>
                  <input
                    id={`xp-threshold-${cat.id}`}
                    data-testid={`prof-jeu-xp-input-${cat.id}`}
                    type="number"
                    min={0}
                    max={10000}
                    step={10}
                    value={draft}
                    onChange={(e) =>
                      setDraftThresholds((prev) => ({
                        ...prev,
                        [cat.id]: e.target.value,
                      }))
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-slate-300 text-sm font-extrabold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                  />
                  <p className="text-[11px] font-bold text-slate-600">
                    {setting.xpThreshold > 0
                      ? `${meetingCount} / ${totalStudents} élèves atteignent ${setting.xpThreshold} XP.`
                      : 'Déblocage manuel uniquement (seuil à 0 XP).'}
                  </p>
                </div>

                {isDirty && (
                  <p
                    role="status"
                    className="text-[11px] font-extrabold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5 text-center"
                  >
                    Modification en attente — clique sur « Valider »
                  </p>
                )}

                {/* Boutons d'action : Déverrouiller/Verrouiller + Valider */}
                <div className="mt-auto grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={isSaving}
                    data-testid={`prof-jeu-toggle-${cat.id}`}
                    onClick={() => handleToggleDraftLock(cat.id)}
                    className={`min-h-[46px] px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 ${
                      pendingLocked
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        : 'bg-slate-800 hover:bg-slate-700 text-white'
                    }`}
                  >
                    {pendingLocked ? (
                      <>
                        <LockOpen className="w-4 h-4" aria-hidden="true" />
                        <span>Déverrouiller</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-4 h-4" aria-hidden="true" />
                        <span>Verrouiller</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={isSaving}
                    data-testid={`prof-jeu-validate-${cat.id}`}
                    onClick={() => handleValidateGame(cat.id, cat.title)}
                    className={`min-h-[46px] px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors shadow-sm disabled:opacity-50 ${
                      isDirty
                        ? 'bg-indigo-600 hover:bg-indigo-500 text-white ring-2 ring-indigo-300'
                        : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200'
                    }`}
                  >
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>Valider</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
