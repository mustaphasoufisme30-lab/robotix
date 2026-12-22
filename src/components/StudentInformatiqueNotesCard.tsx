import { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import type { Student, StudentInformatiqueNoteRow } from '../types';
import { fetchMyInformatiqueNotes, formatInformatiqueGrade } from '../utils/studentApi';

interface StudentInformatiqueNotesCardProps {
  student: Student | null;
  studentSessionToken?: string | null;
  title?: string;
  subtitle?: string;
  id?: string;
  sectionTestId?: string;
  highlighted?: boolean;
}

const EMPTY_SEMESTERS: [StudentInformatiqueNoteRow, StudentInformatiqueNoteRow] = [
  { semestre: 1, controle1: null, controle2: null, moyenne: null },
  { semestre: 2, controle1: null, controle2: null, moyenne: null },
];

export function StudentInformatiqueNotesCard({
  student,
  studentSessionToken = null,
  title = 'Notes Informatique',
  subtitle = 'Consultation en lecture seule de tes notes de Contrôle 1, Contrôle 2 et ta moyenne par semestre.',
  id,
  sectionTestId = 'student-informatique-notes-section',
  highlighted = false,
}: StudentInformatiqueNotesCardProps) {
  const [infoNotes, setInfoNotes] = useState<
    [StudentInformatiqueNoteRow, StudentInformatiqueNoteRow] | null
  >(null);
  const [infoLoading, setInfoLoading] = useState(false);
  const [infoError, setInfoError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!student || !studentSessionToken) {
      setInfoNotes(null);
      setInfoError(null);
      setInfoLoading(false);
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

  return (
    <section
      id={id}
      data-testid={sectionTestId}
      className={`bg-white rounded-3xl border p-6 sm:p-8 space-y-4 scroll-mt-24 transition-shadow duration-300 ${
        highlighted
          ? 'border-blue-400 ring-4 ring-blue-100 shadow-sm'
          : 'border-slate-200'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-slate-900">
            {title}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{subtitle}</p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-600">
          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Lecture seule</span>
        </span>
      </div>

      {infoLoading ? (
        <p className="text-sm text-slate-500 py-4 font-medium">
          Chargement de tes notes…
        </p>
      ) : infoError ? (
        <div
          role="alert"
          className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm font-semibold text-amber-900"
        >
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
              {(infoNotes ?? EMPTY_SEMESTERS).map((row) => (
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
  );
}
