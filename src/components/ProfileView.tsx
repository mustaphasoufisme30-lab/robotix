import { useEffect, useState } from 'react';
import { Check, Copy, KeyRound, Lock, LogOut, ShieldCheck } from 'lucide-react';
import type {
  Atelier,
  Lesson,
  Result,
  ScratchProject,
  Student,
  StudentAuthProfile,
  StudentInformatiqueNoteRow,
} from '../types';
import {
  computeStudentStatsAndBadges,
  formatFrenchNumber,
  formatShortDate,
  getAvatarEmoji,
} from '../utils/robotixLogic';
import {
  fetchMyInformatiqueNotes,
  formatInformatiqueGrade,
  setStudentCodeSecret,
} from '../utils/studentApi';
import { useLanguage } from '../context/LanguageContext';
import { getTranslatedLessonTitle, translateRobotixLevelName } from '../utils/i18n';

interface ProfileViewProps {
  student: Student | null;
  studentSessionToken?: string | null;
  studentUsername?: string | null;
  results: Result[];
  lessons: Lesson[];
  ateliers?: Atelier[];
  scratchProjects?: ScratchProject[];
  scratchCount?: number;
  onStudentSessionUpdated?: (token: string, profile: StudentAuthProfile) => void;
  onOpenScratch?: () => void;
  onSwitchStudent: () => void;
}

const LEVELS_GUIDE = [
  { label: 'Apprenti', range: '0 - 50 pts', emoji: '🌱' },
  { label: 'Roboticien', range: '51 - 150 pts', emoji: '⚡' },
  { label: 'Super Roboticien', range: '151 - 300 pts', emoji: '🚀' },
  { label: 'Maître Roboticien', range: '300+ pts', emoji: '👑' },
];

async function copyTextSafely(text: string): Promise<boolean> {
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

export function ProfileView({
  student,
  studentSessionToken = null,
  studentUsername = null,
  results,
  lessons,
  ateliers = [],
  scratchProjects = [],
  scratchCount = 0,
  onStudentSessionUpdated,
  onOpenScratch,
  onSwitchStudent,
}: ProfileViewProps) {
  const { lang, t } = useLanguage();
  const [copiedCode, setCopiedCode] = useState(false);

  // Mes Notes > Informatique (LECTURE SEULE stricte depuis le serveur)
  const [infoNotes, setInfoNotes] = useState<[StudentInformatiqueNoteRow, StudentInformatiqueNoteRow] | null>(null);
  const [infoLoading, setInfoLoading] = useState(false);
  const [infoError, setInfoError] = useState<string | null>(null);

  // Changer mon code secret
  const [oldCode, setOldCode] = useState('');
  const [newCode, setNewCode] = useState('');
  const [confirmCode, setConfirmCode] = useState('');
  const [codeChangeBusy, setCodeChangeBusy] = useState(false);
  const [codeChangeError, setCodeChangeError] = useState<string | null>(null);
  const [codeChangeSuccess, setCodeChangeSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!student || !studentSessionToken) {
      setInfoNotes(null);
      return;
    }
    setInfoLoading(true);
    setInfoError(null);
    void fetchMyInformatiqueNotes(studentSessionToken)
      .then((res) => {
        if (!active) return;
        if (!res.ok) {
          setInfoError(res.error);
          setInfoNotes(null);
          return;
        }
        setInfoNotes(res.semesters);
      })
      .catch(() => {
        if (!active) return;
        setInfoError("Impossible de charger tes notes d'Informatique pour le moment.");
      })
      .finally(() => {
        if (active) setInfoLoading(false);
      });
    return () => {
      active = false;
    };
  }, [student, studentSessionToken]);

  const handleChangeSecretCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setCodeChangeError(null);
    setCodeChangeSuccess(null);
    if (!studentSessionToken) {
      setCodeChangeError('Reconnecte-toi pour modifier ton code secret.');
      return;
    }
    if (!/^\d{4,8}$/.test(newCode)) {
      setCodeChangeError('Le nouveau code secret doit contenir uniquement entre 4 et 8 chiffres.');
      return;
    }
    if (newCode !== confirmCode) {
      setCodeChangeError('La confirmation ne correspond pas au nouveau code.');
      return;
    }
    setCodeChangeBusy(true);
    try {
      const res = await setStudentCodeSecret({
        oldCode,
        newCode,
        confirmCode,
        sessionToken: studentSessionToken,
      });
      if (!res.ok) {
        setCodeChangeError(res.error);
        return;
      }
      if (onStudentSessionUpdated) {
        onStudentSessionUpdated(res.token, res.student);
      }
      setOldCode('');
      setNewCode('');
      setConfirmCode('');
      setCodeChangeSuccess('Ton code secret a bien été modifié !');
    } catch {
      setCodeChangeError('Erreur réseau. Réessaie dans un instant.');
    } finally {
      setCodeChangeBusy(false);
    }
  };

  if (!student) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center">
        <div className="text-5xl mb-3">🎓</div>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          {t.profileNotConnected}
        </h1>
        <button
          type="button"
          onClick={onSwitchStudent}
          className="mt-5 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold"
        >
          {t.profileOpenIdentification}
        </button>
      </div>
    );
  }

  const summary = computeStudentStatsAndBadges(
    student,
    results,
    ateliers,
    scratchProjects
  );
  const { levelInfo, sortedResults: myResults } = summary;

  const handleCopyStudentCode = async () => {
    if (!student.codeEleve) return;
    await copyTextSafely(student.codeEleve);
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 2500);
  };

  return (
    <div className="space-y-8">
      {/* Carte jaune : Code Secret pour les Parents */}
      <section className="bg-amber-50 rounded-3xl border-2 border-amber-300 p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-amber-950 flex items-center gap-2">
              <span aria-hidden="true">🔑</span>
              <span>Ton Code Secret pour tes Parents</span>
            </h2>
            <p className="text-xs sm:text-sm font-semibold text-amber-800">
              Ne le donne qu&apos;à tes parents ! Ils pourront suivre tes progrès dans l&apos;Espace Parent.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="px-4 py-2.5 rounded-2xl bg-white border-2 border-amber-300 font-mono text-lg sm:text-xl font-extrabold tracking-wider text-amber-950 select-all">
              {student.codeEleve || 'Génération…'}
            </div>
            <button
              type="button"
              disabled={!student.codeEleve}
              onClick={handleCopyStudentCode}
              className={`px-4 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap shadow-xs ${
                copiedCode
                  ? 'bg-emerald-600 text-white'
                  : 'bg-amber-500 hover:bg-amber-600 text-slate-950 disabled:opacity-50'
              }`}
            >
              {copiedCode ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Copié !</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  <span>Copier</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Accès rapide Studio Scratch / Mes Projets Scratch */}
      {onOpenScratch && (
        <section className="bg-orange-50/80 rounded-3xl border border-orange-200 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-extrabold text-orange-950 flex items-center gap-2">
              <span aria-hidden="true">🐱</span>
              <span>Studio Scratch · Mes Projets ({student.classe})</span>
            </h2>
            <p className="text-xs sm:text-sm text-orange-900/80 mt-1">
              {scratchCount > 0
                ? `Ton Prof a publié ${scratchCount} ${scratchCount > 1 ? 'projets Scratch' : 'projet Scratch'} pour ta classe !`
                : 'Ouvre le Studio Scratch pour voir les projets publiés par ton Prof ou coder librement.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenScratch}
            className="px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-extrabold whitespace-nowrap shadow-xs transition-colors"
          >
            Ouvrir Studio Scratch →
          </button>
        </section>
      )}

      {/* Carte Identité & Progression */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-blue-50 border-2 border-blue-200 flex items-center justify-center text-5xl sm:text-6xl shrink-0">
              {getAvatarEmoji(student.avatar)}
            </div>
            <div>
              <p className="text-xs font-semibold text-blue-600 mb-1">
                {student.classe} · {student.groupe}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                {student.prenom} {student.nom}
              </h1>
              <p className="text-sm font-bold text-slate-700 mt-1">
                {levelInfo.emoji} {translateRobotixLevelName(levelInfo.nom, lang)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <div className="px-2 sm:px-4 py-3 sm:py-3.5 rounded-2xl bg-blue-50 border border-blue-100 text-center">
              <p className="text-[11px] sm:text-xs font-semibold text-blue-700">Points</p>
              <p
                data-testid="profile-total-points"
                className="font-display text-xl sm:text-3xl font-extrabold text-blue-600 tabular-nums whitespace-nowrap"
              >
                {formatFrenchNumber(summary.totalPoints)}
              </p>
            </div>
            <div className="px-2 sm:px-4 py-3 sm:py-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-center">
              <p className="text-[11px] sm:text-xs font-semibold text-amber-800">Badges</p>
              <p
                data-testid="profile-badges-count"
                className="font-display text-xl sm:text-3xl font-extrabold text-amber-600 tabular-nums whitespace-nowrap"
              >
                {summary.unlockedBadges.length}
              </p>
            </div>
            <div className="px-2 sm:px-4 py-3 sm:py-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-center">
              <p className="text-[11px] sm:text-xs font-semibold text-emerald-800">Moyenne</p>
              <p
                data-testid="profile-average"
                className="font-display text-lg sm:text-3xl font-extrabold text-emerald-700 tabular-nums whitespace-nowrap"
              >
                {summary.formattedAverage}
              </p>
            </div>
          </div>
        </div>

        {/* Barre de progression vers le niveau suivant */}
        <div className="mt-7 pt-6 border-t border-slate-100 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-bold text-slate-800">
              Progression vers le niveau suivant
            </span>
            <span className="font-mono text-xs font-bold text-blue-600 tabular-nums">
              {levelInfo.nextThreshold
                ? `${formatFrenchNumber(summary.totalPoints)} / ${levelInfo.nextThreshold} pts (encore ${formatFrenchNumber(levelInfo.pointsToNext)} pts !)`
                : 'Niveau Maître Roboticien atteint ! 👑'}
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={levelInfo.progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progression vers le niveau suivant"
            className="h-4 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200"
          >
            <div
              className="h-full bg-blue-600 rounded-full transition-all duration-300"
              style={{ width: `${levelInfo.progressPercent}%` }}
            />
          </div>

          {/* Repères des 4 paliers */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
            {LEVELS_GUIDE.map((tier) => {
              const isCurrent = levelInfo.nom === tier.label;
              return (
                <div
                  key={tier.label}
                  className={`p-3 rounded-xl border text-xs ${
                    isCurrent
                      ? 'bg-blue-50 border-blue-300 text-blue-950 font-bold'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  <div>
                    {tier.emoji} {tier.label}
                  </div>
                  <div className="font-mono text-[11px] opacity-80 mt-0.5">{tier.range}</div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Mes Notes > Informatique (LECTURE SEULE STRICTE) */}
      <section
        data-testid="student-informatique-notes-section"
        className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-slate-900">
              Mes Notes &gt; Informatique
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Consultation en lecture seule de tes notes de Contrôle 1, Contrôle 2 et ta moyenne par semestre.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-600">
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Lecture seule</span>
          </span>
        </div>

        {infoLoading ? (
          <p className="text-sm text-slate-500 py-4 font-medium">Chargement de tes notes…</p>
        ) : infoError ? (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm font-semibold text-amber-900">
            {infoError}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table
              data-testid="student-informatique-notes-table"
              className="w-full text-left border-collapse text-sm"
            >
              <thead>
                <tr className="border-b-2 border-slate-200 bg-slate-50 text-xs font-extrabold text-slate-600 uppercase">
                  <th className="py-3 px-4 rounded-tl-xl">Semestre</th>
                  <th className="py-3 px-4 text-center">Contrôle 1</th>
                  <th className="py-3 px-4 text-center">Contrôle 2</th>
                  <th className="py-3 px-4 text-center rounded-tr-xl">Moy Sem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(infoNotes ?? [
                  { semestre: 1, controle1: null, controle2: null, moyenne: null },
                  { semestre: 2, controle1: null, controle2: null, moyenne: null },
                ]).map((row) => (
                  <tr key={row.semestre} data-testid={`student-note-row-s${row.semestre}`}>
                    <td className="py-3.5 px-4 font-extrabold text-slate-900">
                      S{row.semestre}
                    </td>
                    <td className="py-3.5 px-4 text-center font-mono font-bold text-slate-800 tabular-nums">
                      {row.controle1 === null ? '-' : formatInformatiqueGrade(row.controle1)}
                    </td>
                    <td className="py-3.5 px-4 text-center font-mono font-bold text-slate-800 tabular-nums">
                      {row.controle2 === null ? '-' : formatInformatiqueGrade(row.controle2)}
                    </td>
                    <td className="py-3.5 px-4 text-center font-mono font-extrabold text-blue-600 tabular-nums">
                      {row.moyenne === null ? '-' : formatInformatiqueGrade(row.moyenne)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Changer mon code secret */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-extrabold text-slate-900 flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-blue-600" aria-hidden="true" />
              <span>Changer mon code secret</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              {studentUsername ? (
                <>
                  Ton identifiant : <span className="font-mono font-bold text-slate-800">{studentUsername}</span> ·{' '}
                </>
              ) : null}
              Garde ton code secret (4 à 8 chiffres) rien que pour toi.
            </p>
          </div>
          <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0" aria-hidden="true" />
        </div>

        {codeChangeError && (
          <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-semibold text-rose-700">
            ⚠️ {codeChangeError}
          </div>
        )}
        {codeChangeSuccess && (
          <div role="status" className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-bold text-emerald-800">
            {codeChangeSuccess}
          </div>
        )}

        <form onSubmit={handleChangeSecretCode} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label htmlFor="profile-old-code" className="block text-xs font-bold text-slate-700 mb-1">
              Ancien code secret
            </label>
            <input
              id="profile-old-code"
              type="password"
              inputMode="numeric"
              maxLength={8}
              required
              autoComplete="current-password"
              value={oldCode}
              onChange={(e) => setOldCode(e.target.value.replace(/\D/g, '').slice(0, 8))}
              placeholder="••••"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 font-mono tracking-widest text-slate-900 outline-none"
            />
          </div>
          <div>
            <label htmlFor="profile-new-code" className="block text-xs font-bold text-slate-700 mb-1">
              Nouveau code (4-8 chiffres)
            </label>
            <input
              id="profile-new-code"
              type="password"
              inputMode="numeric"
              maxLength={8}
              required
              autoComplete="new-password"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value.replace(/\D/g, '').slice(0, 8))}
              placeholder="••••"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 font-mono tracking-widest text-slate-900 outline-none"
            />
          </div>
          <div>
            <label htmlFor="profile-confirm-code" className="block text-xs font-bold text-slate-700 mb-1">
              Confirmer le nouveau code
            </label>
            <input
              id="profile-confirm-code"
              type="password"
              inputMode="numeric"
              maxLength={8}
              required
              autoComplete="new-password"
              value={confirmCode}
              onChange={(e) => setConfirmCode(e.target.value.replace(/\D/g, '').slice(0, 8))}
              placeholder="••••"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 font-mono tracking-widest text-slate-900 outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={codeChangeBusy}
            className="w-full px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold transition-colors whitespace-nowrap"
          >
            {codeChangeBusy ? 'Modification…' : 'Mettre à jour'}
          </button>
        </form>
      </section>

      {/* Collection de Badges */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-slate-900">
              🏅 Ma Collection de Badges
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Tes badges gagnés brillent en couleur · Les autres t&apos;attendent derrière leur cadenas !
            </p>
          </div>
          <span className="font-mono text-sm font-bold text-slate-700 tabular-nums">
            {summary.unlockedBadges.length} / {summary.badgeStatuses.length}
          </span>
        </div>

        {/* Badges obtenus */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
            Badges obtenus ({summary.unlockedBadges.length})
          </h3>
          {summary.unlockedBadges.length === 0 ? (
            <p className="text-sm text-slate-500">
              Réalise un premier exercice pour débloquer ton premier badge !
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {summary.unlockedBadges.map((badge) => (
                <div
                  key={badge.id}
                  data-testid={`profile-badge-unlocked-${badge.id}`}
                  className={`rounded-2xl border p-4 flex flex-col items-center text-center shadow-xs ${badge.colorClass}`}
                >
                  <span className="text-4xl block mb-1.5" aria-hidden="true">
                    {badge.emoji}
                  </span>
                  <h4 className="font-display text-sm font-extrabold text-slate-900">
                    {badge.nom}
                  </h4>
                  <p className="text-[11px] leading-snug mt-1 opacity-85">
                    {badge.description}
                  </p>
                  <span className="mt-2 text-[11px] font-bold text-emerald-800">
                    Obtenu{badge.unlockedAt ? ` · ${formatShortDate(badge.unlockedAt)}` : ' ✅'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Badges verrouillés */}
        <div className="space-y-2.5 pt-2 border-t border-slate-100">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Badges verrouillés ({summary.lockedBadges.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {summary.lockedBadges.map((badge) => (
              <div
                key={badge.id}
                data-testid={`profile-badge-locked-${badge.id}`}
                className="rounded-2xl border border-slate-200 bg-slate-100/80 text-slate-500 p-4 flex flex-col items-center text-center"
              >
                <div className="relative mb-1.5">
                  <span className="text-4xl block grayscale opacity-70" aria-hidden="true">
                    {badge.emoji}
                  </span>
                  <span
                    title="Badge verrouillé"
                    className="absolute -bottom-1 -right-2 w-6 h-6 rounded-full bg-slate-700 text-white flex items-center justify-center"
                  >
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </div>
                <h4 className="font-display text-sm font-extrabold text-slate-600">
                  {badge.nom}
                </h4>
                <p className="text-[11px] leading-snug mt-1 text-slate-500">
                  {badge.condition}
                </p>
                <span className="mt-2 px-2.5 py-0.5 rounded-full bg-slate-200/80 text-slate-700 text-[11px] font-bold">
                  🔒 {badge.lockedReason}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Historique des résultats */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-xl font-extrabold text-slate-900">
            📊 Mes derniers résultats
          </h2>
          <button
            type="button"
            onClick={onSwitchStudent}
            className="px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-bold text-rose-700 inline-flex items-center gap-1.5 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Se déconnecter</span>
          </button>
        </div>

        {myResults.length === 0 ? (
          <p className="text-sm text-slate-500 py-4">
            Tu n&apos;as pas encore terminé d&apos;exercice. Va dans l&apos;onglet{' '}
            <strong>Leçons</strong> pour gagner tes premiers points ! 🚀
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-bold text-slate-500">
                  <th className="py-2.5 pr-4">Leçon</th>
                  <th className="py-2.5 px-4">Type</th>
                  <th className="py-2.5 px-4">Note /20</th>
                  <th className="py-2.5 pl-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myResults.slice(0, 20).map((res) => {
                  const foundLesson = lessons.find((l) => l.id === res.lessonId);
                  const lessonTitle =
                    res.titre ||
                    (foundLesson ? getTranslatedLessonTitle(foundLesson, lang) : 'ROBOTIX');
                  return (
                    <tr key={res.id}>
                      <td className="py-3 pr-4 font-semibold text-slate-900">{lessonTitle}</td>
                      <td className="py-3 px-4 text-slate-600">
                        {res.type === 'evaluation' ? t.lessonsTabEvaluation : t.lessonsTabExercise}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-blue-600 tabular-nums">
                        {formatFrenchNumber(res.score)}/20
                      </td>
                      <td className="py-3 pl-4 text-slate-500 text-xs">
                        {formatShortDate(res.date)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
