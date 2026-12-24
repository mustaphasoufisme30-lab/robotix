import { useMemo, useState } from 'react';
import { ShieldCheck, Trash2, Users } from 'lucide-react';
import type { Atelier, Result, ScratchProject, Student } from '../types';
import {
  findDuplicateStudentGroups,
  formatDuplicatesSummaryLabel,
  type DuplicateStudentEntry,
} from '../utils/duplicateStudentsLogic';
import { formatFrenchNumber, formatShortDate } from '../utils/robotixLogic';

interface ProfDuplicatesPanelProps {
  students: Student[];
  results: Result[];
  ateliers: Atelier[];
  scratchProjects: ScratchProject[];
  loading?: boolean;
  onDeleteStudent: (studentId: string) => Promise<void>;
}

export function ProfDuplicatesPanel({
  students,
  results,
  ateliers,
  scratchProjects,
  loading = false,
  onDeleteStudent,
}: ProfDuplicatesPanelProps) {
  const [duplicateToDelete, setDuplicateToDelete] = useState<DuplicateStudentEntry | null>(null);
  const [deleting, setDeleting] = useState(false);

  const analysis = useMemo(
    () => findDuplicateStudentGroups(students, results, ateliers, scratchProjects),
    [students, results, ateliers, scratchProjects]
  );

  const summaryText = formatDuplicatesSummaryLabel(
    analysis.totalDuplicateGroups,
    analysis.totalDeletableZeroXpCount
  );

  return (
    <div data-testid="prof-duplicates-panel" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Users className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
          <span
            data-testid="duplicates-summary-counter"
            className="text-sm font-extrabold text-amber-950"
          >
            {summaryText}
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800">
          <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Aucune suppression automatique : seuls les comptes inactifs à 0 XP sont supprimables.</span>
        </span>
      </div>

      {loading && (
        <div
          role="status"
          className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center text-sm font-bold text-slate-600"
        >
          Chargement de tous les élèves pour analyser les doublons…
        </div>
      )}

      {!loading && analysis.groups.length === 0 ? (
        <div
          role="status"
          data-testid="duplicates-empty-state"
          className="rounded-2xl border border-emerald-200 bg-emerald-50 p-8 text-center space-y-1.5"
        >
          <p className="text-sm font-extrabold text-emerald-900">
            Aucun doublon détecté (même nom, prénom et classe).
          </p>
          <p className="text-xs font-medium text-emerald-700">
            Tous les comptes élèves actuellement enregistrés sont uniques.
          </p>
        </div>
      ) : (
        !loading && (
          <div className="space-y-4">
            {analysis.groups.map((group) => (
              <div
                key={group.key}
                data-testid={`duplicate-group-${group.key}`}
                className="rounded-2xl border border-slate-200 bg-white overflow-hidden"
              >
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm sm:text-base font-extrabold text-slate-900">
                      {group.displayName}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-lg bg-blue-100 text-blue-800 text-xs font-extrabold">
                      {group.classe}
                    </span>
                  </div>
                  <span className="text-xs font-bold text-slate-600">
                    {group.entries.length} comptes · {group.deletableCount} à 0 XP supprimable
                    {group.deletableCount > 1 ? 's' : ''}
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-start border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-100 text-xs font-bold text-slate-500 bg-white">
                        <th className="py-2.5 px-3 text-start">Nom</th>
                        <th className="py-2.5 px-3 text-start">Prénom</th>
                        <th className="py-2.5 px-3 text-start">Classe</th>
                        <th className="py-2.5 px-3 text-start">Username</th>
                        <th className="py-2.5 px-3 text-start">XP</th>
                        <th className="py-2.5 px-3 text-start">Niveau</th>
                        <th className="py-2.5 px-3 text-start">Résultats</th>
                        <th className="py-2.5 px-3 text-start">Date d&apos;inscription</th>
                        <th className="py-2.5 px-3 text-end">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {group.entries.map((entry) => {
                        const dateLabel = entry.registeredAt
                          ? formatShortDate(entry.registeredAt)
                          : '—';

                        return (
                          <tr
                            key={entry.student.id}
                            data-testid={`duplicate-row-${entry.student.id}`}
                            className={entry.isTopXp ? 'bg-emerald-50/40' : 'hover:bg-slate-50/60'}
                          >
                            <td className="py-3 px-3 font-bold text-slate-900 whitespace-nowrap">
                              {entry.student.nom}
                            </td>
                            <td className="py-3 px-3 font-bold text-slate-900 whitespace-nowrap">
                              {entry.student.prenom}
                            </td>
                            <td className="py-3 px-3 text-slate-700 font-semibold whitespace-nowrap">
                              {entry.student.classe}
                            </td>
                            <td className="py-3 px-3 font-mono text-xs font-bold text-slate-700 whitespace-nowrap">
                              {entry.username}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-extrabold tabular-nums ${
                                  entry.xp > 0
                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                    : 'bg-slate-100 text-slate-600 border border-slate-200'
                                }`}
                              >
                                {formatFrenchNumber(entry.xp)} XP
                              </span>
                            </td>
                            <td className="py-3 px-3 text-xs font-bold text-slate-700 whitespace-nowrap">
                              <span aria-hidden="true" className="me-1">
                                {entry.levelInfo.emoji}
                              </span>
                              <span>{entry.levelInfo.nom}</span>
                            </td>
                            <td className="py-3 px-3 text-xs font-bold text-slate-700 whitespace-nowrap tabular-nums">
                              {entry.resultsCount}
                              {entry.submissionsCount > 0 && (
                                <span className="ms-1.5 text-[11px] font-semibold text-amber-700">
                                  ({entry.submissionsCount} soum.)
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-xs font-semibold text-slate-600 whitespace-nowrap">
                              {dateLabel}
                            </td>
                            <td className="py-3 px-3 text-end whitespace-nowrap">
                              <div className="inline-flex flex-col items-end gap-1">
                                <button
                                  type="button"
                                  data-testid={`delete-duplicate-btn-${entry.student.id}`}
                                  disabled={!entry.canDelete}
                                  onClick={() => {
                                    if (!entry.canDelete) return;
                                    setDuplicateToDelete(entry);
                                  }}
                                  className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                                    entry.canDelete
                                      ? 'bg-rose-600 hover:bg-rose-700 text-white cursor-pointer'
                                      : 'bg-rose-50 text-rose-300 border border-rose-100 cursor-not-allowed'
                                  }`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Supprimer ce compte</span>
                                </button>
                                {!entry.canDelete && (
                                  <span className="text-[11px] font-bold text-emerald-700">
                                    Compte actif, ne pas supprimer
                                  </span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {duplicateToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-duplicate-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4">
            <h3
              id="confirm-delete-duplicate-title"
              className="font-display text-lg font-extrabold text-slate-900"
            >
              Supprimer {duplicateToDelete.student.nom} {duplicateToDelete.student.prenom} - 0 XP ?
              Cette action est définitive.
            </h3>
            <p className="text-xs font-semibold text-slate-500">
              {duplicateToDelete.student.classe} · {duplicateToDelete.username} · 0 résultat · 0
              soumission
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDuplicateToDelete(null)}
                className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold transition-colors"
              >
                Annuler
              </button>
              <button
                type="button"
                data-testid="confirm-delete-duplicate-btn"
                disabled={deleting}
                onClick={async () => {
                  const target = duplicateToDelete;
                  if (!target.canDelete) {
                    setDuplicateToDelete(null);
                    return;
                  }
                  setDeleting(true);
                  try {
                    await onDeleteStudent(target.student.id);
                    setDuplicateToDelete(null);
                  } finally {
                    setDeleting(false);
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-bold transition-colors"
              >
                {deleting ? 'Suppression…' : 'Supprimer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
