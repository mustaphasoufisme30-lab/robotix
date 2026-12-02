import { useState } from 'react';
import { KeyRound, Lock, X, CheckCircle2, ArrowLeft } from 'lucide-react';
import { validateProfCodeChange } from '../utils/robotixLogic';

interface ProfPinModalProps {
  currentCode: string;
  onSuccess: () => void;
  onClose: () => void;
  onChangeProfCode: (newCode: string) => Promise<void>;
}

export function ProfPinModal({
  currentCode,
  onSuccess,
  onClose,
  onChangeProfCode,
}: ProfPinModalProps) {
  const [mode, setMode] = useState<'login' | 'change'>('login');
  const [pin, setPin] = useState('');
  const [oldCode, setOldCode] = useState('');
  const [newCode, setNewCode] = useState('');
  const [confirmCode, setConfirmCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const expectedCode = (currentCode || '1234').trim();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg(null);
    if (pin.trim() === expectedCode) {
      setError(null);
      onSuccess();
    } else {
      setError('Code Professeur incorrect.');
    }
  };

  const handleChangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const check = validateProfCodeChange({
      currentInput: oldCode,
      expectedCode,
      newCode,
      confirmCode,
    });

    if (!check.ok || !check.nextCode) {
      setError(check.error || 'Vérifie les champs saisis.');
      return;
    }

    setSaving(true);
    try {
      await onChangeProfCode(check.nextCode);
      setOldCode('');
      setNewCode('');
      setConfirmCode('');
      setPin('');
      setMode('login');
      setSuccessMsg('Nouveau code Professeur validé et enregistré !');
    } catch {
      setError("Impossible d'enregistrer le nouveau code. Réessaie.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="prof-pin-title"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-3xl border border-slate-200 max-w-sm w-full p-6 space-y-5 shadow-xl">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
              {mode === 'change' ? (
                <KeyRound className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Lock className="w-5 h-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2
                id="prof-pin-title"
                className="font-display text-lg font-extrabold text-slate-900"
              >
                {mode === 'change' ? 'Changer le code Prof' : 'Mode Professeur'}
              </h2>
              <p className="text-xs text-slate-500">
                {mode === 'change'
                  ? 'Définis ton nouveau code secret'
                  : "Accès réservé à l'enseignant"}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Fermer"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-500"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-bold text-rose-700"
          >
            ⚠️ {error}
          </div>
        )}

        {successMsg && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-bold text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
            <span>{successMsg}</span>
          </div>
        )}

        {mode === 'login' ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="prof-pin-input"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                Entre le code Professeur
              </label>
              <input
                id="prof-pin-input"
                type="password"
                inputMode="numeric"
                autoFocus
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="••••"
                className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none font-mono text-center text-lg tracking-widest"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
              >
                Déverrouiller
              </button>
            </div>

            <div className="pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setSuccessMsg(null);
                  setMode('change');
                }}
                className="w-full py-2.5 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Changer le code prof</span>
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleChangeSubmit} className="space-y-3.5">
            <div>
              <label
                htmlFor="prof-old-code"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Code actuel
              </label>
              <input
                id="prof-old-code"
                type="password"
                inputMode="numeric"
                required
                autoFocus
                value={oldCode}
                onChange={(e) => setOldCode(e.target.value)}
                placeholder="••••"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none font-mono text-center tracking-widest text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="prof-new-code"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Nouveau code prof (4 caractères min.)
              </label>
              <input
                id="prof-new-code"
                type="password"
                inputMode="numeric"
                required
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                placeholder="••••"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none font-mono text-center tracking-widest text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="prof-confirm-code"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Confirmer le nouveau code
              </label>
              <input
                id="prof-confirm-code"
                type="password"
                inputMode="numeric"
                required
                value={confirmCode}
                onChange={(e) => setConfirmCode(e.target.value)}
                placeholder="••••"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none font-mono text-center tracking-widest text-sm"
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setMode('login');
                }}
                className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Retour</span>
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold"
              >
                {saving ? 'Validation…' : 'Valider le nouveau code'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
