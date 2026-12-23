import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  History,
  KeyRound,
  Lock,
  RefreshCw,
  Save,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import type {
  GroupeClasse,
  InformatiqueNoteHistoryEntry,
  NiveauClasse,
  ProfInformatiqueStudentRecord,
  Student,
} from '../types';
import { getProfIdToken } from '../firebase';
import {
  CLASSES,
  GROUPES,
  filterValidatedStudentsForProf,
  formatShortDate,
  getAvatarEmoji,
} from '../utils/robotixLogic';
import {
  buildStudentUsername,
  computeClientSemesterAverage,
  formatInformatiqueGrade,
  resetStudentSecretCode,
  saveProfInformatiqueNotes,
  syncAndFetchProfInformatiqueNotes,
} from '../utils/studentApi';

interface ProfInformatiqueNotesSectionProps {
  students: Student[];
  isAdmin?: boolean;
}

interface GradeDraft {
  s1c1: string;
  s1c2: string;
  s2c1: string;
  s2c2: string;
}

function toInputString(val: number | null | undefined): string {
  if (typeof val !== 'number' || !Number.isFinite(val)) return '';
  return String(val);
}

function isValidDraftGrade(raw: string): boolean {
  const trimmed = raw.trim().replace(',', '.');
  if (trimmed === '') return true;
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return false;
  const n = Number(trimmed);
  return Number.isFinite(n) && n >= 0 && n <= 20;
}

function buildDraftsFromRecords(
  records: ProfInformatiqueStudentRecord[]
): Record<string, GradeDraft> {
  const map: Record<string, GradeDraft> = {};
  for (const rec of records) {
    const s1 = rec.semesters.find((s) => s.semestre === 1);
    const s2 = rec.semesters.find((s) => s.semestre === 2);
    map[rec.student.eleveId] = {
      s1c1: toInputString(s1?.controle1),
      s1c2: toInputString(s1?.controle2),
      s2c1: toInputString(s2?.controle1),
      s2c2: toInputString(s2?.controle2),
    };
  }
  return map;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // ignore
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

export function ProfInformatiqueNotesSection({
  students,
  isAdmin = true,
}: ProfInformatiqueNotesSectionProps) {
  const [records, setRecords] = useState<ProfInformatiqueStudentRecord[]>([]);
  const [drafts, setDrafts] = useState<Record<string, GradeDraft>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterClasse, setFilterClasse] = useState<'Toutes' | NiveauClasse>('Toutes');
  const [filterGroupe, setFilterGroupe] = useState<'Tous' | GroupeClasse>('Tous');

  const [historyModal, setHistoryModal] = useState<{
    studentName: string;
    entries: Array<InformatiqueNoteHistoryEntry & { semestre: 1 | 2 }>;
  } | null>(null);

  const [resetBusyId, setResetBusyId] = useState<string | null>(null);
  const [resetResult, setResetResult] = useState<{
    studentName: string;
    username: string;
    temporaryCode: string;
  } | null>(null);
  const [copiedTemp, setCopiedTemp] = useState(false);

  const loadNotes = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const token = await getProfIdToken();
      if (!token) {
        setErrorMsg('Session Professeur expirée. Reconnecte-toi avec Google.');
        return;
      }
      const res = await syncAndFetchProfInformatiqueNotes(token, students);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setRecords(res.records);
      setDrafts(buildDraftsFromRecords(res.records));
    } catch {
      setErrorMsg('Erreur réseau lors du chargement des notes Informatique.');
    } finally {
      setLoading(false);
    }
  }, [students]);

  useEffect(() => {
    void loadNotes();
  }, [loadNotes]);

  const recordMap = useMemo(() => {
    const map = new Map<string, ProfInformatiqueStudentRecord>();
    for (const r of records) {
      map.set(r.student.eleveId, r);
    }
    return map;
  }, [records]);

  const filteredStudents = useMemo(
    () =>
      filterValidatedStudentsForProf(students, {
        searchQuery,
        classe: filterClasse,
        groupe: filterGroupe,
      }),
    [students, searchQuery, filterClasse, filterGroupe]
  );

  const updateDraftField = (studentId: string, field: keyof GradeDraft, value: string) => {
    setSuccessMsg(null);
    setErrorMsg(null);
    setDrafts((prev) => ({
      ...prev,
      [studentId]: {
        s1c1: prev[studentId]?.s1c1 ?? '',
        s1c2: prev[studentId]?.s1c2 ?? '',
        s2c1: prev[studentId]?.s2c1 ?? '',
        s2c2: prev[studentId]?.s2c2 ?? '',
        [field]: value,
      },
    }));
  };

  const handleSaveAll = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);

    const payloadNotes: Array<{
      eleveId: string;
      semestre: 1 | 2;
      controle1: string | null;
      controle2: string | null;
    }> = [];

    for (const st of filteredStudents) {
      const d = drafts[st.id] ?? { s1c1: '', s1c2: '', s2c1: '', s2c2: '' };
      if (
        !isValidDraftGrade(d.s1c1) ||
        !isValidDraftGrade(d.s1c2) ||
        !isValidDraftGrade(d.s2c1) ||
        !isValidDraftGrade(d.s2c2)
      ) {
        setErrorMsg(
          `Note invalide pour ${st.prenom} ${st.nom}. Utilise des nombres entre 0 et 20 (ex : 14.50) ou laisse vide.`
        );
        return;
      }

      payloadNotes.push({
        eleveId: st.id,
        semestre: 1,
        controle1: d.s1c1.trim() === '' ? null : d.s1c1.trim().replace(',', '.'),
        controle2: d.s1c2.trim() === '' ? null : d.s1c2.trim().replace(',', '.'),
      });
      payloadNotes.push({
        eleveId: st.id,
        semestre: 2,
        controle1: d.s2c1.trim() === '' ? null : d.s2c1.trim().replace(',', '.'),
        controle2: d.s2c2.trim() === '' ? null : d.s2c2.trim().replace(',', '.'),
      });
    }

    setSaving(true);
    try {
      const token = await getProfIdToken();
      if (!token) {
        setErrorMsg('Session Professeur expirée. Reconnecte-toi avec Google.');
        return;
      }
      const res = await saveProfInformatiqueNotes(token, students, payloadNotes);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setRecords(res.records);
      setDrafts(buildDraftsFromRecords(res.records));
      setSuccessMsg('Notes enregistrées');
    } catch {
      setErrorMsg("Erreur réseau lors de l'enregistrement des notes.");
    } finally {
      setSaving(false);
    }
  };

  const handleResetCode = async (st: Student) => {
    setResetBusyId(st.id);
    setErrorMsg(null);
    setCopiedTemp(false);
    try {
      const token = await getProfIdToken();
      if (!token) {
        setErrorMsg('Session Professeur expirée. Reconnecte-toi avec Google.');
        return;
      }
      const res = await resetStudentSecretCode(token, st);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setResetResult({
        studentName: `${st.prenom} ${st.nom}`.trim(),
        username: res.username,
        temporaryCode: res.temporaryCode,
      });
      await loadNotes();
    } catch {
      setErrorMsg('Impossible de réinitialiser le code secret pour le moment.');
    } finally {
      setResetBusyId(null);
    }
  };

  const openHistoryModal = (st: Student) => {
    const rec = recordMap.get(st.id);
    const entries: Array<InformatiqueNoteHistoryEntry & { semestre: 1 | 2 }> = [];
    if (rec) {
      for (const sem of rec.semesters) {
        for (const h of sem.historique ?? []) {
          entries.push({ ...h, semestre: sem.semestre });
        }
      }
    }
    entries.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
    setHistoryModal({
      studentName: `${st.prenom} ${st.nom}`.trim(),
      entries,
    });
  };

  return (
    <section className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-extrabold text-slate-900">
            Notes Informatique — Saisie S1 &amp; S2
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Saisis les notes de 0 à 20 (décimales autorisées). Un champ vide reste en attente
            (jamais 0 par défaut). Moyenne automatique : (Contrôle 1 + Contrôle 2) / 2.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading || saving}
            onClick={() => void loadNotes()}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Actualiser</span>
          </button>
          <button
            type="button"
            data-testid="prof-save-informatique-notes-btn"
            disabled={loading || saving || filteredStudents.length === 0}
            onClick={() => void handleSaveAll()}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-sm"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>{saving ? 'Enregistrement…' : 'Enregistrer'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-semibold text-rose-700"
        >
          ⚠️ {errorMsg}
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          data-testid="prof-notes-saved-banner"
          className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-bold text-emerald-800 flex items-center gap-2"
        >
          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher un élève…"
            aria-label="Rechercher un élève"
            className="w-full ps-10 pe-4 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-sm font-medium text-slate-900"
          />
        </div>
        <select
          aria-label="Filtrer par classe"
          value={filterClasse}
          onChange={(e) => setFilterClasse(e.target.value as 'Toutes' | NiveauClasse)}
          className="px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs sm:text-sm font-bold text-slate-800"
        >
          <option value="Toutes">Toutes les classes</option>
          {CLASSES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          aria-label="Filtrer par groupe"
          value={filterGroupe}
          onChange={(e) => setFilterGroupe(e.target.value as 'Tous' | GroupeClasse)}
          className="px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs sm:text-sm font-bold text-slate-800"
        >
          <option value="Tous">Tous les groupes</option>
          {GROUPES.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="py-10 text-center text-sm text-slate-500 font-semibold">
          Chargement des notes Informatique…
        </div>
      ) : filteredStudents.length === 0 ? (
        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-8 text-center text-sm text-slate-500">
          Aucun élève trouvé pour ce filtre.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                <th className="py-3 pr-3" rowSpan={2}>Élève</th>
                <th className="py-3 px-2" rowSpan={2}>Identifiant &amp; Code</th>
                <th className="py-2 px-2 text-center bg-blue-50/70 text-blue-900 rounded-tl-xl" colSpan={3}>
                  Semestre 1 (S1)
                </th>
                <th className="py-2 px-2 text-center bg-indigo-50/70 text-indigo-900 rounded-tr-xl" colSpan={3}>
                  Semestre 2 (S2)
                </th>
                <th className="py-3 pl-3 text-right" rowSpan={2}>Actions</th>
              </tr>
              <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-500">
                <th className="py-2 px-1.5 text-center bg-blue-50/40">C1</th>
                <th className="py-2 px-1.5 text-center bg-blue-50/40">C2</th>
                <th className="py-2 px-1.5 text-center bg-blue-50/70 text-blue-800">Moy</th>
                <th className="py-2 px-1.5 text-center bg-indigo-50/40">C1</th>
                <th className="py-2 px-1.5 text-center bg-indigo-50/40">C2</th>
                <th className="py-2 px-1.5 text-center bg-indigo-50/70 text-indigo-800">Moy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudents.map((st) => {
                const rec = recordMap.get(st.id);
                const username = rec?.student.username || buildStudentUsername(st.nom, st.prenom);
                const draft = drafts[st.id] ?? { s1c1: '', s1c2: '', s2c1: '', s2c2: '' };
                const moy1 = computeClientSemesterAverage(draft.s1c1, draft.s1c2);
                const moy2 = computeClientSemesterAverage(draft.s2c1, draft.s2c2);
                const historyCount = rec
                  ? rec.semesters.reduce((acc, s) => acc + (s.historique?.length ?? 0), 0)
                  : 0;
                const isLocked = Boolean(rec?.student.isLocked);
                const needsSetup = !rec?.student.hasCodeSecret;
                const needsChange = Boolean(rec?.student.hasCodeSecret && rec?.student.mustChangeCodeSecret);

                return (
                  <tr key={st.id} className="hover:bg-slate-50/60 align-middle">
                    <td className="py-3 pr-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="text-xl" aria-hidden="true">
                          {getAvatarEmoji(st.avatar)}
                        </span>
                        <div>
                          <p className="font-bold text-slate-900">
                            {st.prenom} {st.nom}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {st.classe} · {st.groupe}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-2 whitespace-nowrap">
                      <div className="font-mono text-xs font-bold text-slate-800">{username}</div>
                      <div className="mt-1">
                        {isLocked ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md">
                            <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                            Bloqué
                          </span>
                        ) : needsSetup ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            À créer
                          </span>
                        ) : needsChange ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-800 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md">
                            <KeyRound className="w-3 h-3" aria-hidden="true" />
                            Temp.
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                            <Lock className="w-3 h-3" aria-hidden="true" />
                            Protégé
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2 px-1 bg-blue-50/20 text-center">
                      <input
                        type="number"
                        min={0}
                        max={20}
                        step="0.01"
                        placeholder="-"
                        aria-label={`S1 Contrôle 1 ${st.prenom} ${st.nom}`}
                        data-testid={`note-${st.id}-s1-c1`}
                        value={draft.s1c1}
                        onChange={(e) => updateDraftField(st.id, 's1c1', e.target.value)}
                        className="w-16 px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-center font-mono text-xs font-bold text-slate-900 focus:border-blue-500 outline-none"
                      />
                    </td>
                    <td className="py-2 px-1 bg-blue-50/20 text-center">
                      <input
                        type="number"
                        min={0}
                        max={20}
                        step="0.01"
                        placeholder="-"
                        aria-label={`S1 Contrôle 2 ${st.prenom} ${st.nom}`}
                        data-testid={`note-${st.id}-s1-c2`}
                        value={draft.s1c2}
                        onChange={(e) => updateDraftField(st.id, 's1c2', e.target.value)}
                        className="w-16 px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-center font-mono text-xs font-bold text-slate-900 focus:border-blue-500 outline-none"
                      />
                    </td>
                    <td className="py-2 px-2 bg-blue-50/40 text-center font-mono text-xs font-extrabold text-blue-700 tabular-nums">
                      {formatInformatiqueGrade(moy1)}
                    </td>
                    <td className="py-2 px-1 bg-indigo-50/20 text-center">
                      <input
                        type="number"
                        min={0}
                        max={20}
                        step="0.01"
                        placeholder="-"
                        aria-label={`S2 Contrôle 1 ${st.prenom} ${st.nom}`}
                        data-testid={`note-${st.id}-s2-c1`}
                        value={draft.s2c1}
                        onChange={(e) => updateDraftField(st.id, 's2c1', e.target.value)}
                        className="w-16 px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-center font-mono text-xs font-bold text-slate-900 focus:border-indigo-500 outline-none"
                      />
                    </td>
                    <td className="py-2 px-1 bg-indigo-50/20 text-center">
                      <input
                        type="number"
                        min={0}
                        max={20}
                        step="0.01"
                        placeholder="-"
                        aria-label={`S2 Contrôle 2 ${st.prenom} ${st.nom}`}
                        data-testid={`note-${st.id}-s2-c2`}
                        value={draft.s2c2}
                        onChange={(e) => updateDraftField(st.id, 's2c2', e.target.value)}
                        className="w-16 px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-center font-mono text-xs font-bold text-slate-900 focus:border-indigo-500 outline-none"
                      />
                    </td>
                    <td className="py-2 px-2 bg-indigo-50/40 text-center font-mono text-xs font-extrabold text-indigo-700 tabular-nums">
                      {formatInformatiqueGrade(moy2)}
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openHistoryModal(st)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1"
                        >
                          <History className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Historique{historyCount > 0 ? ` (${historyCount})` : ''}</span>
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            disabled={resetBusyId === st.id}
                            onClick={() => void handleResetCode(st)}
                            className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 ${resetBusyId === st.id ? 'animate-spin' : ''}`}
                              aria-hidden="true"
                            />
                            <span>Réinitialiser le code</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Historique de modification */}
      {historyModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-lg w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-lg font-extrabold text-slate-900">
                Historique — {historyModal.studentName}
              </h3>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setHistoryModal(null)}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {historyModal.entries.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">
                Aucune modification enregistrée pour cet élève.
              </p>
            ) : (
              <div className="space-y-2">
                {historyModal.entries.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 font-bold text-slate-900">
                      <span>
                        S{entry.semestre} · {entry.field === 'controle1' ? 'Contrôle 1' : 'Contrôle 2'}
                      </span>
                      <span className="text-slate-500 font-medium">
                        {formatShortDate(entry.modifiedAt)}
                      </span>
                    </div>
                    <div className="font-mono text-slate-700">
                      Ancienne valeur :{' '}
                      <strong>{entry.oldValue === null ? '-' : entry.oldValue.toFixed(2)}</strong>
                      {' → '}
                      Nouvelle valeur :{' '}
                      <strong className="text-blue-700">
                        {entry.newValue === null ? '-' : entry.newValue.toFixed(2)}
                      </strong>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Modifié par : {entry.modifiedBy}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Code secret temporaire après réinitialisation */}
      {resetResult && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-amber-300 shadow-xl max-w-md w-full p-6 space-y-4">
            <h3 className="font-display text-lg font-extrabold text-slate-900">
              Code secret réinitialisé
            </h3>
            <p className="text-sm text-slate-700 leading-relaxed">
              Nouveau code temporaire pour{' '}
              <strong className="font-mono text-slate-900">{resetResult.username}</strong> :{' '}
              <strong className="font-mono text-amber-900">{resetResult.temporaryCode}</strong> -
              Donne-le à l&apos;élève, il devra le changer.
            </p>
            <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 space-y-2 text-center">
              <div className="text-xs font-bold text-amber-900">
                Identifiant : <span className="font-mono">{resetResult.username}</span>
              </div>
              <div className="font-mono text-3xl font-extrabold tracking-widest text-amber-950 select-all">
                {resetResult.temporaryCode}
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={async () => {
                  await copyText(
                    `Identifiant : ${resetResult.username}\nCode temporaire : ${resetResult.temporaryCode}`
                  );
                  setCopiedTemp(true);
                }}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5"
              >
                {copiedTemp ? <Check className="w-4 h-4" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
                <span>{copiedTemp ? 'Copié' : 'Copier'}</span>
              </button>
              <button
                type="button"
                onClick={() => setResetResult(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
