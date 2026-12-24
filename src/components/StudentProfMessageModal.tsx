import { useState } from 'react';

const STORAGE_KEY = 'message_prof_points_vu';

function hasSeenProfMessage(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function StudentProfMessageModal() {
  const [visible, setVisible] = useState<boolean>(() => !hasSeenProfMessage());

  if (!visible) return null;

  const handleConfirm = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, 'true');
    } catch {
      // ignore storage errors
    }
    setVisible(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-prof-message-title"
      data-testid="student-prof-message-modal"
      className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-xl w-full p-6 sm:p-8 space-y-6">
        <h2
          id="student-prof-message-title"
          className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 text-center"
        >
          Message de ton prof
        </h2>

        <div className="space-y-4 text-lg sm:text-xl font-medium text-slate-800 leading-relaxed text-start">
          <p>Bonjour mes élèves,</p>
          <p>On a eu un problème sur le site hier.</p>
          <p>Tous les points sont revenus à 0. Ce n&apos;est pas de votre faute.</p>
          <p>
            Vous pouvez refaire les exercices et les évaluations des leçons pour récupérer vos
            points.
          </p>
          <p>Ce que vous avez déjà appris, vous le connaissez déjà, ça va aller très vite.</p>
          <p>On recommence ensemble. Je suis fier de vous.</p>
          <p className="font-extrabold text-slate-900">Votre prof, Mustapha</p>
        </div>

        <div className="pt-2">
          <button
            type="button"
            data-testid="student-prof-message-confirm-btn"
            onClick={handleConfirm}
            className="w-full py-4 px-6 rounded-2xl bg-[#1665E8] hover:bg-blue-700 text-white font-display text-lg sm:text-xl font-extrabold shadow-md transition-colors cursor-pointer"
          >
            J&apos;ai compris, je recommence
          </button>
        </div>
      </div>
    </div>
  );
}
