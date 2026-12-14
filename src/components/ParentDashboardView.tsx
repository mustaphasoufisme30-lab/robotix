import { Lock, LogOut } from 'lucide-react';
import type {
  Atelier,
  Lesson,
  ParentAccount,
  Result,
  School,
  ScratchProject,
  Student,
} from '../types';
import {
  buildParentWhatsAppProfUrl,
  computeStudentStatsAndBadges,
  formatFrenchNumber,
  formatShortDate,
  getAvatarEmoji,
  getParentScopedChildData,
} from '../utils/robotixLogic';
import { triggerSb3Download } from '../utils/mediaAndPdf';
import { useLanguage } from '../context/LanguageContext';
import { LanguageSwitcher } from './LanguageSwitcher';

interface ParentDashboardViewProps {
  parent: ParentAccount;
  school: School | null;
  students: Student[];
  lessons: Lesson[];
  results: Result[];
  scratchProjects: ScratchProject[];
  ateliers: Atelier[];
  onLogout: () => void;
}

export function ParentDashboardView({
  parent,
  school,
  students,
  lessons,
  results,
  scratchProjects,
  ateliers,
  onLogout,
}: ParentDashboardViewProps) {
  const { t } = useLanguage();
  const scoped = getParentScopedChildData({
    eleveId: parent.eleveId,
    students,
    results,
    scratchProjects,
    ateliers,
  });

  const child = scoped.child;

  if (!child) {
    return (
      <div className="min-h-screen bg-[#F7F9FC] flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-8 space-y-4">
          <div className="text-5xl">👨‍👩‍👧</div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900">
            {t.parentNotFound}
          </h1>
          <button
            type="button"
            onClick={onLogout}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold"
          >
            {t.parentBackHome}
          </button>
        </div>
      </div>
    );
  }

  const summary = computeStudentStatsAndBadges(
    child,
    results,
    ateliers,
    scratchProjects
  );
  const { levelInfo } = summary;

  return (
    <div className="min-h-screen bg-[#F7F9FC] flex flex-col">
      {/* Header Espace Parent */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex items-center gap-1.5 whitespace-nowrap" dir="ltr">
              <span className="text-xl" aria-hidden="true">
                🤖
              </span>
              <span className="robotix-logo-brand text-lg sm:text-xl font-extrabold tracking-tight text-blue-600">
                ROBOTIX
              </span>
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-xs font-bold text-indigo-700 whitespace-nowrap">
              {t.parentSpaceBadge}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <LanguageSwitcher compact />
            <span className="hidden md:inline text-xs font-semibold text-slate-600">
              {parent.nom}
            </span>
            <button
              type="button"
              onClick={onLogout}
              aria-label={t.logout}
              className="px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg text-xs font-semibold border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{t.logout}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Bandeau de bienvenue Parent + Fiche unique de l'enfant */}
        <section className="bg-white rounded-3xl border border-indigo-200 p-6 sm:p-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-4 sm:gap-5">
              <div className="w-20 h-20 rounded-3xl bg-indigo-50 border-2 border-indigo-200 flex items-center justify-center text-5xl shrink-0">
                {getAvatarEmoji(child.avatar)}
              </div>
              <div>
                <p className="text-xs font-bold text-indigo-600 mb-1">
                  👨‍👩‍👧 Suivi personnel de votre enfant · {school?.nomEcole || child.codeEcole}
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                  {child.prenom} {child.nom}
                </h1>
                <p className="text-sm font-semibold text-slate-600 mt-1">
                  {child.classe} · {child.groupe} · {levelInfo.emoji} {levelInfo.nom}
                </p>
              </div>
            </div>

            {child.codeEleve && (
              <div className="rounded-2xl bg-amber-50 border border-amber-300 px-4 py-3 text-left md:text-right">
                <p className="text-[11px] font-bold text-amber-800">🔑 Code Élève lié</p>
                <p className="font-mono text-base font-extrabold text-amber-950 tracking-wider mt-0.5">
                  {child.codeEleve}
                </p>
              </div>
            )}
          </div>

          {/* 3 Indicateurs clés de l'enfant */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-blue-50 border border-blue-100 p-4">
              <p className="text-xs font-semibold text-blue-700">Points Robotix</p>
              <p className="font-display text-3xl font-extrabold text-blue-600 tabular-nums mt-1">
                {formatFrenchNumber(summary.totalPoints)} <span className="text-sm font-bold">pts</span>
              </p>
            </div>
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4">
              <p className="text-xs font-semibold text-amber-800">Badges gagnés</p>
              <p className="font-display text-3xl font-extrabold text-amber-600 tabular-nums mt-1">
                {summary.unlockedBadges.length} / {summary.badgeStatuses.length}
              </p>
            </div>
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4">
              <p className="text-xs font-semibold text-emerald-800">Moyenne générale</p>
              <p className="font-display text-3xl font-extrabold text-emerald-700 tabular-nums mt-1">
                {summary.gradesCount > 0 ? summary.formattedAverage : '—'}
              </p>
            </div>
          </div>

          {/* Barre de progression */}
          <div className="space-y-2 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-700">
              <span>Progression vers le niveau suivant</span>
              <span className="font-mono text-indigo-600">
                {levelInfo.nextThreshold
                  ? `${formatFrenchNumber(summary.totalPoints)} / ${levelInfo.nextThreshold} pts`
                  : 'Niveau Maître Roboticien atteint ! 👑'}
              </span>
            </div>
            <div className="h-3.5 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200">
              <div
                className="h-full bg-indigo-600 rounded-full transition-all"
                style={{ width: `${levelInfo.progressPercent}%` }}
              />
            </div>
          </div>
        </section>

        {/* Bouton Contacter le Prof sur WhatsApp */}
        <a
          href={buildParentWhatsAppProfUrl(child)}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#1ebe5d] hover:shadow-md active:scale-[0.99] text-white font-bold text-center rounded-[12px] p-[12px] transition-all"
        >
          <span aria-hidden="true">💬</span>
          <span>Contacter le Prof sur WhatsApp</span>
        </a>

        {/* Résultats des Exercices & Évaluations */}
        <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
          <h2 className="font-display text-xl font-extrabold text-slate-900">
            📊 Résultats de {child.prenom} ({scoped.results.length})
          </h2>

          {scoped.results.length === 0 ? (
            <p className="text-sm text-slate-500 py-3">
              {child.prenom} n&apos;a pas encore terminé d&apos;exercice ou d&apos;évaluation.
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
                  {scoped.results.map((res) => {
                    const lessonTitle =
                      res.titre ||
                      lessons.find((l) => l.id === res.lessonId)?.titre ||
                      'Leçon ROBOTIX';
                    return (
                      <tr key={res.id}>
                        <td className="py-3 pr-4 font-semibold text-slate-900">{lessonTitle}</td>
                        <td className="py-3 px-4 text-slate-600">
                          {res.type === 'evaluation' ? '🎯 Évaluation' : '🧩 Exercice'}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-blue-600 tabular-nums">
                          {formatFrenchNumber(res.score)}/20
                        </td>
                        <td className="py-3 pl-4 text-xs text-slate-500">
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

        {/* Projets Scratch de l'enfant */}
        <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
          <h2 className="font-display text-xl font-extrabold text-slate-900">
            🐱 Projets Scratch de {child.prenom} ({scoped.scratchProjects.length})
          </h2>

          {scoped.scratchProjects.length === 0 ? (
            <p className="text-sm text-slate-500 py-2">
              Aucun projet Scratch sauvegardé pour le moment.
            </p>
          ) : (
            <div className="space-y-3">
              {scoped.scratchProjects.map((proj) => (
                <div
                  key={proj.id}
                  className="rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 bg-slate-50/60"
                >
                  <div>
                    <p className="font-bold text-slate-900">
                      {proj.fichier_nom || proj.titre}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Envoyé le {formatShortDate(proj.dateCreation)}
                      {proj.note ? ` · Note : ${proj.note}` : ''}
                    </p>
                    {proj.commentaireProf && (
                      <p className="text-xs font-semibold text-indigo-700 mt-1">
                        💬 Professeur : {proj.commentaireProf}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {proj.statutEvaluation === 'bravo' && (
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-700">
                        👏 Bravo
                      </span>
                    )}
                    {proj.statutEvaluation === 'a_refaire' && (
                      <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800">
                        🔁 À refaire
                      </span>
                    )}
                    {proj.fichier_data && (
                      <button
                        type="button"
                        onClick={() =>
                          triggerSb3Download(
                            proj.fichier_data!,
                            proj.fichier_nom || `${proj.titre}.sb3`
                          )
                        }
                        className="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-xs font-bold inline-flex items-center gap-1"
                      >
                        <span>📥 Télécharger .sb3</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Badges obtenus et verrouillés */}
        <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
          <h2 className="font-display text-xl font-extrabold text-slate-900">
            🏅 Badges de {child.prenom} ({summary.unlockedBadges.length} / {summary.badgeStatuses.length})
          </h2>
          {summary.unlockedBadges.length === 0 ? (
            <p className="text-sm text-slate-500">
              {child.prenom} débloquera bientôt son premier badge !
            </p>
          ) : (
            <div className="flex flex-wrap gap-3">
              {summary.unlockedBadges.map((badge) => (
                <div
                  key={badge.id}
                  className={`px-4 py-3 rounded-2xl border flex items-center gap-2.5 ${badge.colorClass}`}
                >
                  <span className="text-2xl" aria-hidden="true">
                    {badge.emoji}
                  </span>
                  <div>
                    <p className="text-xs font-extrabold">{badge.nom}</p>
                    <p className="text-[11px] opacity-80">
                      {badge.description}
                      {badge.unlockedAt ? ` · ${formatShortDate(badge.unlockedAt)}` : ''}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {summary.lockedBadges.length > 0 && (
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <p className="text-xs font-bold text-slate-500">Badges à débloquer</p>
              <div className="flex flex-wrap gap-2">
                {summary.lockedBadges.map((badge) => (
                  <span
                    key={badge.id}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-500 inline-flex items-center gap-1.5"
                  >
                    <Lock className="w-3 h-3 text-slate-500" aria-hidden="true" />
                    <span>{badge.nom}</span>
                    <span className="text-[11px] text-slate-400">· {badge.lockedReason}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Ateliers de l'enfant */}
        {scoped.ateliers.length > 0 && (
          <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <h2 className="font-display text-xl font-extrabold text-slate-900">
              🔧 Projets d&apos;Ateliers ({scoped.ateliers.length})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {scoped.ateliers.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200 p-4 bg-slate-50/50 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-slate-900">{item.titre}</h3>
                    <span className="text-xs font-bold text-slate-500">
                      {item.statut === 'publie' ? '✅ Publié' : '⏳ En validation'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{item.description}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            🤖 <span className="robotix-logo-brand font-extrabold text-blue-600">ROBOTIX</span> ·{' '}
            {school?.nomEcole || t.footerSchoolFallback}
          </span>
          <span>{t.footerCopyright}</span>
        </div>
      </footer>
    </div>
  );
}
