import { type ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  History,
  RefreshCw,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import type { Student } from '../types';
import {
  BACKUP_RESTORE_CONFIRM_WORD,
  buildBackupCsvFromSnapshots,
  buildBackupCsvFromStudents,
  computeRestorePlan,
  formatBackupCsvFilename,
  parseBackupCsv,
  type BackupCsvRow,
  type BackupDocument,
  type XpLogEntry,
} from '../utils/backupLogic';

interface ProfBackupsSectionProps {
  students: Student[];
  backups: BackupDocument[];
  xpLogs: XpLogEntry[];
  backupsLoading: boolean;
  backupsError: string | null;
  onLoadBackupsAndLogs: () => Promise<void> | void;
  onCreateManualBackup: () => Promise<BackupDocument | null>;
  onRestorePoints: (params: {
    rows: BackupCsvRow[];
    sourceDate: string;
  }) => Promise<{
    restoredCount: number;
    missingMessages: string[];
    logEntry: XpLogEntry;
  }>;
}

function triggerCsvDownload(csvContent: string, filename: string) {
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatDateTimeFr(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ProfBackupsSection({
  students,
  backups,
  xpLogs,
  backupsLoading,
  backupsError,
  onLoadBackupsAndLogs,
  onCreateManualBackup,
  onRestorePoints,
}: ProfBackupsSectionProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const loadedOnceRef = useRef(false);

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [creatingBackup, setCreatingBackup] = useState(false);

  // État d'aperçu obligatoire avant restauration CSV
  const [pendingImport, setPendingImport] = useState<{
    fileName: string;
    sourceDate: string;
    sampleSummary: string;
    rows: BackupCsvRow[];
  } | null>(null);
  const [stepOneAccepted, setStepOneAccepted] = useState(false);
  const [confirmWord, setConfirmWord] = useState('');
  const [restoring, setRestoring] = useState(false);
  const [restoreResult, setRestoreResult] = useState<{
    restoredCount: number;
    missingMessages: string[];
    logMessage: string;
  } | null>(null);

  useEffect(() => {
    if (loadedOnceRef.current) return;
    loadedOnceRef.current = true;
    void onLoadBackupsAndLogs();
  }, [onLoadBackupsAndLogs]);

  const totalCurrentXP = useMemo(
    () =>
      Math.round(
        students.reduce((acc, s) => acc + (Number.isFinite(Number(s.points)) ? Number(s.points) : 0), 0) *
          10
      ) / 10,
    [students]
  );

  const restorePlan = useMemo(() => {
    if (!pendingImport) return null;
    return computeRestorePlan(pendingImport.rows, students);
  }, [pendingImport, students]);

  const handleDownloadCurrentCsv = () => {
    if (students.length === 0) {
      setFeedback({
        type: 'error',
        text: 'Aucun élève chargé pour générer la sauvegarde CSV.',
      });
      return;
    }
    const now = new Date();
    const csv = buildBackupCsvFromStudents(students, now);
    const filename = formatBackupCsvFilename(now);
    triggerCsvDownload(csv, filename);
    setFeedback({
      type: 'success',
      text: `Sauvegarde téléchargée : ${filename} (${students.length} élèves, sans e-mail). Aucune donnée n’a été modifiée.`,
    });
  };

  const handleDownloadSnapshotCsv = (backup: BackupDocument) => {
    const csv = buildBackupCsvFromSnapshots(backup.students, backup.dateSauvegarde);
    const baseDate = backup.createdAt ? new Date(backup.createdAt) : new Date();
    const filename = formatBackupCsvFilename(Number.isNaN(baseDate.getTime()) ? new Date() : baseDate);
    triggerCsvDownload(csv, filename);
    setFeedback({
      type: 'success',
      text: `Instantané du ${backup.dateSauvegarde} téléchargé (${backup.studentCount} élèves).`,
    });
  };

  const handleCreateManualSnapshot = async () => {
    if (creatingBackup) return;
    setCreatingBackup(true);
    setFeedback(null);
    try {
      const created = await onCreateManualBackup();
      if (created) {
        setFeedback({
          type: 'success',
          text: `Sauvegarde interne enregistrée (${created.studentCount} élèves, ${created.totalXPSum} XP au total). Les anciennes sauvegardes sont conservées.`,
        });
      } else {
        setFeedback({
          type: 'info',
          text: 'Aucun élève à sauvegarder pour le moment.',
        });
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erreur lors de la sauvegarde interne.',
      });
    } finally {
      setCreatingBackup(false);
    }
  };

  const resetRestoreFlow = () => {
    setPendingImport(null);
    setStepOneAccepted(false);
    setConfirmWord('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setFeedback(null);
    setRestoreResult(null);
    setStepOneAccepted(false);
    setConfirmWord('');

    try {
      const text = await file.text();
      const parsed = parseBackupCsv(text);
      if (!parsed.ok) {
        setPendingImport(null);
        setFeedback({ type: 'error', text: parsed.error });
        if (fileInputRef.current) fileInputRef.current.value = '';
        return;
      }

      setPendingImport({
        fileName: file.name,
        sourceDate: parsed.sourceDate,
        sampleSummary: parsed.sampleSummary,
        rows: parsed.rows,
      });
    } catch {
      setPendingImport(null);
      setFeedback({
        type: 'error',
        text: 'Impossible de lire ce fichier CSV. Vérifiez qu’il s’agit bien d’une sauvegarde UTF-8 valide.',
      });
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingImport || !stepOneAccepted || restoring) return;
    if (confirmWord.trim() !== BACKUP_RESTORE_CONFIRM_WORD) return;

    setRestoring(true);
    setFeedback(null);
    try {
      const result = await onRestorePoints({
        rows: pendingImport.rows,
        sourceDate: pendingImport.sourceDate,
      });
      setRestoreResult({
        restoredCount: result.restoredCount,
        missingMessages: result.missingMessages,
        logMessage: result.logEntry.message,
      });
      setFeedback({
        type: 'success',
        text: `Restauration terminée : ${result.restoredCount} élève(s) mis à jour par studentId. Journal : "${result.logEntry.message}".`,
      });
      resetRestoreFlow();
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Erreur lors de la restauration. Vérifiez votre connexion et réessayez.',
      });
    } finally {
      setRestoring(false);
    }
  };

  const canExecuteRestore =
    Boolean(pendingImport) &&
    stepOneAccepted &&
    confirmWord.trim() === BACKUP_RESTORE_CONFIRM_WORD &&
    !restoring;

  return (
    <div className="space-y-6" data-testid="prof-backups-section">
      {/* En-tête + sécurité */}
      <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-extrabold text-slate-900 flex items-center gap-2">
              <Database className="w-5 h-5 text-emerald-600" aria-hidden="true" />
              <span>Sauvegardes et Restauration des points XP</span>
            </h2>
            <p className="text-sm text-slate-600">
              Téléchargez une copie CSV complète sans e-mail, consultez les sauvegardes
              quotidiennes automatiques et restaurez uniquement après double confirmation.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-600">
            <span className="px-3 py-1.5 rounded-xl bg-slate-100">
              {students.length} élèves chargés
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200">
              {totalCurrentXP} XP au total
            </span>
          </div>
        </div>

        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs font-semibold text-emerald-900 flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            Sécurité active : aucun point n&apos;est modifié automatiquement à l&apos;ouverture
            d&apos;une page. Aucun e-mail d&apos;élève n&apos;est jamais écrit dans le CSV ni dans
            les sauvegardes internes. La restauration utilise exclusivement{' '}
            <strong>studentId</strong> et ne supprime aucun élève.
          </p>
        </div>

        {feedback && (
          <div
            role="alert"
            data-testid="backup-feedback-banner"
            className={`rounded-2xl p-3.5 text-sm font-bold flex items-start justify-between gap-3 border ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : feedback.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : 'bg-blue-50 border-blue-200 text-blue-800'
            }`}
          >
            <div className="flex items-start gap-2">
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <span>{feedback.text}</span>
            </div>
            <button
              type="button"
              aria-label="Fermer le message"
              onClick={() => setFeedback(null)}
              className="p-1 rounded-lg hover:bg-black/5 shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Deux actions principales : Télécharger CSV + Importer / Restaurer CSV */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 flex flex-col justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-slate-900 font-extrabold text-base">
                <FileSpreadsheet className="w-5 h-5 text-emerald-600" aria-hidden="true" />
                <span>Copie CSV locale</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Exporte tous les élèves avec les colonnes obligatoires :{' '}
                <code className="text-[11px] bg-white px-1.5 py-0.5 rounded border border-slate-200">
                  studentId, nom, prenom, classe, totalXP, badges, niveau, dateSauvegarde
                </code>
                . Ne modifie rien dans la base.
              </p>
            </div>
            <button
              type="button"
              data-testid="backup-download-csv-btn"
              onClick={handleDownloadCurrentCsv}
              disabled={students.length === 0}
              className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Télécharger une sauvegarde (CSV)</span>
            </button>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 flex flex-col justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-amber-950 font-extrabold text-base">
                <Upload className="w-5 h-5 text-amber-700" aria-hidden="true" />
                <span>Restauration depuis un CSV</span>
              </div>
              <p className="text-xs text-amber-900/80 leading-relaxed">
                Importez un fichier CSV téléchargé précédemment. Un aperçu complet s&apos;affiche
                avant toute modification. Rien ne change sans cliquer sur <strong>OUI</strong> et
                taper <strong>RESTAURER</strong>.
              </p>
            </div>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                data-testid="backup-import-csv-input"
                onChange={handleFileSelected}
                className="sr-only"
              />
              <button
                type="button"
                data-testid="backup-import-csv-btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={restoring}
                className="w-full py-3 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>Importer / Restaurer une sauvegarde (CSV)</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Résultat détaillé d'une restauration terminée */}
      {restoreResult && (
        <section
          data-testid="restore-result-summary"
          className="bg-white rounded-3xl border border-emerald-200 p-5 sm:p-6 space-y-3"
        >
          <h3 className="font-display text-base font-extrabold text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" aria-hidden="true" />
            <span>Rapport de restauration</span>
          </h3>
          <p className="text-sm text-slate-700">
            <strong>{restoreResult.restoredCount}</strong> élève(s) restauré(s) avec succès.
            Journal enregistré : <em>&laquo; {restoreResult.logMessage} &raquo;</em>.
          </p>
          {restoreResult.missingMessages.length > 0 && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 space-y-1.5">
              <p className="text-xs font-extrabold text-amber-900">
                Élèves ignorés (non créés car leur studentId n&apos;existe plus) :
              </p>
              <ul className="text-xs text-amber-900 space-y-1 list-disc list-inside">
                {restoreResult.missingMessages.map((msg, i) => (
                  <li key={`${msg}-${i}`}>{msg}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Aperçu obligatoire avant restauration */}
      {pendingImport && restorePlan && (
        <section
          role="dialog"
          aria-modal="false"
          aria-labelledby="restore-preview-title"
          data-testid="restore-preview-panel"
          className="bg-white rounded-3xl border-2 border-amber-400 p-5 sm:p-6 space-y-5 shadow-md"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <h3
                id="restore-preview-title"
                className="font-display text-lg font-extrabold text-slate-900 flex items-center gap-2"
              >
                <AlertTriangle className="w-5 h-5 text-amber-600" aria-hidden="true" />
                <span>Aperçu obligatoire avant restauration</span>
              </h3>
              <p className="text-xs text-slate-500">
                Fichier : <strong>{pendingImport.fileName}</strong> · Date du fichier :{' '}
                <strong>{pendingImport.sourceDate}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={resetRestoreFlow}
              disabled={restoring}
              className="p-2 rounded-xl hover:bg-slate-100 text-slate-500"
              aria-label="Annuler la restauration"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 space-y-2 text-sm text-slate-900">
            <p className="font-bold" data-testid="restore-preview-summary">
              Ce fichier contient {pendingImport.rows.length} élèves. Exemple :{' '}
              {pendingImport.sampleSummary}
            </p>
            <p className="font-extrabold text-rose-700">
              Voulez-vous vraiment écraser les points actuels ?
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-xs font-bold">
              <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700">
                {restorePlan.toUpdate.length} élève(s) retrouvé(s) par studentId
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900">
                {restorePlan.changedCount} avec changement de XP/badges
              </span>
              {restorePlan.missing.length > 0 && (
                <span className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-900">
                  {restorePlan.missing.length} introuvable(s) (ignorés)
                </span>
              )}
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                {restorePlan.untouchedCount} élève(s) absent(s) du CSV (intacts)
              </span>
            </div>
          </div>

          {/* Tableau aperçu détaillé */}
          <div className="overflow-x-auto max-h-72 overflow-y-auto border border-slate-200 rounded-2xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 sticky top-0 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-bold">Élève</th>
                  <th className="py-2.5 px-3 font-bold">studentId</th>
                  <th className="py-2.5 px-3 font-bold">Classe</th>
                  <th className="py-2.5 px-3 font-bold text-right">XP actuel</th>
                  <th className="py-2.5 px-3 font-bold text-right">XP fichier</th>
                  <th className="py-2.5 px-3 font-bold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {restorePlan.toUpdate.map((item) => (
                  <tr
                    key={item.studentId}
                    className={item.changed ? 'bg-amber-50/40' : 'bg-white'}
                  >
                    <td className="py-2 px-3 font-bold text-slate-900">
                      {item.prenom} {item.nom}
                    </td>
                    <td className="py-2 px-3 font-mono text-[11px] text-slate-500">
                      {item.studentId}
                    </td>
                    <td className="py-2 px-3 text-slate-600">{item.classe}</td>
                    <td className="py-2 px-3 text-right font-semibold text-slate-600">
                      {item.previousXP} XP
                    </td>
                    <td className="py-2 px-3 text-right font-extrabold text-slate-900">
                      {item.restoredXP} XP
                    </td>
                    <td className="py-2 px-3">
                      {item.changed ? (
                        <span className="text-amber-800 font-bold">Mettre à jour</span>
                      ) : (
                        <span className="text-slate-400 font-semibold">Identique</span>
                      )}
                    </td>
                  </tr>
                ))}
                {restorePlan.missing.map((miss) => (
                  <tr key={miss.studentId} className="bg-rose-50/60">
                    <td className="py-2 px-3 font-bold text-rose-800">{miss.displayLabel}</td>
                    <td className="py-2 px-3 font-mono text-[11px] text-rose-600">
                      {miss.studentId}
                    </td>
                    <td className="py-2 px-3 text-rose-700">{miss.classe}</td>
                    <td className="py-2 px-3 text-right text-rose-400">—</td>
                    <td className="py-2 px-3 text-right font-bold text-rose-700">
                      {miss.restoredXP} XP
                    </td>
                    <td className="py-2 px-3 font-bold text-rose-700">
                      Élève introuvable : {miss.displayLabel}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Étape 1 : OUI / NON */}
          {!stepOneAccepted ? (
            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                data-testid="restore-step1-no-btn"
                onClick={() => {
                  resetRestoreFlow();
                  setFeedback({
                    type: 'info',
                    text: 'Restauration annulée. Aucun point n’a été modifié.',
                  });
                }}
                className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-extrabold transition-colors"
              >
                NON
              </button>
              <button
                type="button"
                data-testid="restore-step1-yes-btn"
                onClick={() => setStepOneAccepted(true)}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-extrabold transition-colors"
              >
                OUI
              </button>
            </div>
          ) : (
            /* Étape 2 : taper RESTAURER */
            <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 space-y-3">
              <label
                htmlFor="restore-confirm-word"
                className="block text-xs font-extrabold text-rose-900"
              >
                Dernière vérification : tapez exactement{' '}
                <span className="font-mono bg-white px-1.5 py-0.5 rounded border border-rose-300">
                  {BACKUP_RESTORE_CONFIRM_WORD}
                </span>{' '}
                pour lancer la restauration des points par studentId.
              </label>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  id="restore-confirm-word"
                  data-testid="restore-confirm-input"
                  type="text"
                  value={confirmWord}
                  onChange={(e) => setConfirmWord(e.target.value)}
                  placeholder="Tapez RESTAURER"
                  disabled={restoring}
                  autoComplete="off"
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-white border border-rose-300 focus:border-rose-600 focus:outline-none text-sm font-bold text-slate-900"
                />
                <button
                  type="button"
                  onClick={() => {
                    resetRestoreFlow();
                    setFeedback({
                      type: 'info',
                      text: 'Restauration annulée. Aucun point n’a été modifié.',
                    });
                  }}
                  disabled={restoring}
                  className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-sm font-bold"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  data-testid="restore-final-confirm-btn"
                  onClick={handleConfirmRestore}
                  disabled={!canExecuteRestore}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-sm font-extrabold transition-colors"
                >
                  {restoring ? 'Restauration en cours…' : 'Confirmer la restauration'}
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Liste des sauvegardes automatiques internes */}
      <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <History className="w-5 h-5 text-blue-600" aria-hidden="true" />
              <span>Sauvegardes internes par date</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Une copie complète des élèves (sans e-mail) est enregistrée chaque jour dans la
              collection <strong>backups</strong>. Les anciennes sauvegardes ne sont jamais
              supprimées.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void onLoadBackupsAndLogs()}
              disabled={backupsLoading}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${backupsLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Actualiser</span>
            </button>
            <button
              type="button"
              data-testid="backup-create-manual-btn"
              onClick={() => void handleCreateManualSnapshot()}
              disabled={creatingBackup}
              className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <Database className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{creatingBackup ? 'Sauvegarde…' : 'Sauvegarder maintenant'}</span>
            </button>
          </div>
        </div>

        {backupsError && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-bold text-rose-700">
            {backupsError}
          </div>
        )}

        {backupsLoading && backups.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center">Chargement des sauvegardes…</p>
        ) : backups.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200">
            Aucune sauvegarde interne enregistrée pour le moment. Cliquez sur « Sauvegarder
            maintenant » pour créer le premier instantané.
          </p>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-2xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-bold">Date</th>
                  <th className="py-2.5 px-3 font-bold">Enregistrée le</th>
                  <th className="py-2.5 px-3 font-bold">Type</th>
                  <th className="py-2.5 px-3 font-bold text-right">Élèves</th>
                  <th className="py-2.5 px-3 font-bold text-right">Total XP</th>
                  <th className="py-2.5 px-3 font-bold text-right">Export</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {backups.map((bk) => (
                  <tr key={bk.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-extrabold text-slate-900">
                      {bk.dateSauvegarde || bk.id}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {formatDateTimeFr(bk.createdAt)}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                          bk.source === 'manual'
                            ? 'bg-blue-50 text-blue-800 border border-blue-200'
                            : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        }`}
                      >
                        {bk.source === 'manual' ? 'Manuelle' : 'Automatique'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-700">
                      {bk.studentCount}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                      {bk.totalXPSum} XP
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleDownloadSnapshotCsv(bk)}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold inline-flex items-center gap-1"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>CSV</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Journal des restaurations (xp_logs) */}
      <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-3">
        <h3 className="font-display text-base font-extrabold text-slate-900">
          Journal des restaurations (xp_logs)
        </h3>
        {xpLogs.length === 0 ? (
          <p className="text-xs text-slate-500">Aucune restauration effectuée pour le moment.</p>
        ) : (
          <ul className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
            {xpLogs.map((log) => (
              <li key={log.id} className="p-3.5 text-xs flex flex-col gap-1 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">{log.message}</span>
                  <span className="text-slate-500">{formatDateTimeFr(log.createdAt)}</span>
                </div>
                <div className="text-slate-600">
                  {log.restoredCount} élève(s) restauré(s)
                  {log.missingCount > 0 ? ` · ${log.missingCount} introuvable(s)` : ''}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
