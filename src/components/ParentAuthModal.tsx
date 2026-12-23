import { useRef, useState } from 'react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { KeyRound, LogIn, UserCheck, X } from 'lucide-react';
import { db } from '../firebase';
import type {
  AvatarKey,
  GroupeClasse,
  NiveauClasse,
  ParentAccount,
  School,
  Student,
} from '../types';
import { verifyParentChildLink } from '../utils/robotixLogic';
import { clampString, validateHumanSubmission } from '../utils/security';

interface ParentAuthModalProps {
  schools: School[];
  students: Student[];
  parents: ParentAccount[];
  onLinkParent: (params: {
    parentNom: string;
    codeEcole: string;
    student: Student;
  }) => Promise<string>;
  onParentAuthenticated: (parentId: string) => void;
  onClose: () => void;
}

export function ParentAuthModal({
  schools,
  students,
  parents,
  onLinkParent,
  onParentAuthenticated,
  onClose,
}: ParentAuthModalProps) {
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [parentNom, setParentNom] = useState('');
  const [codeEcole, setCodeEcole] = useState('');
  const [codeEleve, setCodeEleve] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const openedAtRef = useRef<number>(Date.now());
  const failedAttemptsRef = useRef<number>(0);

  const findMatchingChild = async (): Promise<{
    ok: boolean;
    student?: Student;
    codeEcole?: string;
    error?: string;
  }> => {
    const localResult = verifyParentChildLink({
      codeEcoleInput: codeEcole,
      codeEleveInput: codeEleve,
      students,
      schools,
    });
    if (localResult.ok) return localResult;

    try {
      const cleanCode = codeEleve.trim().toUpperCase();
      if (!cleanCode) return localResult;
      const snap = await getDocs(
        query(collection(db, 'students'), where('codeEleve', '==', cleanCode), limit(1))
      );
      const freshStudents: Student[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          nom: String(data.nom ?? ''),
          prenom: String(data.prenom ?? ''),
          classe: (data.classe as NiveauClasse) ?? 'CP',
          groupe: (data.groupe as GroupeClasse) ?? 'Groupe A',
          codeEcole: String(data.codeEcole ?? ''),
          codeEleve:
            typeof data.codeEleve === 'string' && data.codeEleve.trim()
              ? data.codeEleve.trim().toUpperCase()
              : undefined,
          parentId:
            typeof data.parentId === 'string' && data.parentId.trim()
              ? data.parentId.trim()
              : undefined,
          parentNom:
            typeof data.parentNom === 'string' && data.parentNom.trim()
              ? data.parentNom.trim()
              : undefined,
          avatar: (data.avatar === 'fille' ? 'fille' : 'garcon') as AvatarKey,
          points: Number(data.points ?? 0),
          badges: Array.isArray(data.badges) ? data.badges.map(String) : [],
          derniereActivite: String(data.derniereActivite ?? ''),
        };
      });
      return verifyParentChildLink({
        codeEcoleInput: codeEcole,
        codeEleveInput: codeEleve,
        students: freshStudents,
        schools,
      });
    } catch {
      return localResult;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const humanCheck = validateHumanSubmission({
      honeypotValue: honeypot,
      formLoadedAtMs: openedAtRef.current,
      minDelayMs: 600,
    });
    if (!humanCheck.ok) {
      setError(humanCheck.error);
      return;
    }

    if (failedAttemptsRef.current >= 6) {
      setError('Trop de tentatives incorrectes. Patiente quelques instants avant de réessayer.');
      return;
    }

    if (mode === 'register' && !parentNom.trim()) {
      setError('Entre ton nom complet pour lier ton compte Parent à ton enfant.');
      return;
    }

    setBusy(true);
    try {
      const check = await findMatchingChild();
      if (!check.ok || !check.student || !check.codeEcole) {
        failedAttemptsRef.current += 1;
        setError('Code incorrect, demande le code à ton Prof');
        return;
      }
      failedAttemptsRef.current = 0;

      if (mode === 'login') {
        const existingParent = parents.find(
          (p) =>
            p.eleveId === check.student!.id ||
            (check.student!.parentId && p.id === check.student!.parentId)
        );
        if (existingParent) {
          onParentAuthenticated(existingParent.id);
          return;
        }
        // Si aucun parent n'était encore lié, on bascule sur l'inscription pour saisir le nom du parent
        setMode('register');
        setError(
          'Aucun compte Parent n’est encore lié à cet élève. Indique ton Nom ci-dessous pour finaliser la liaison.'
        );
        return;
      }

      const newParentId = await onLinkParent({
        parentNom: clampString(parentNom, 100),
        codeEcole: check.codeEcole,
        student: check.student,
      });
      onParentAuthenticated(newParentId);
    } catch {
      setError('Impossible de vérifier le code dans Firestore pour le moment. Réessaie.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="parent-auth-title"
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 sm:p-7 shadow-xl my-8">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-2xl shrink-0">
              👨‍👩‍👧
            </div>
            <div>
              <h2
                id="parent-auth-title"
                className="font-display text-xl font-extrabold text-slate-900"
              >
                Espace Parent
              </h2>
              <p className="text-xs text-slate-500">
                Suivez uniquement les progrès et projets de votre enfant
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Fermer Espace Parent"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Sélecteur Inscription / Connexion rapide */}
        <div
          role="tablist"
          aria-label="Mode d'accès Parent"
          className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-100 mb-5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`py-2 px-3 rounded-xl text-xs font-bold transition-colors ${
              mode === 'register'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Inscription Parent
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`py-2 px-3 rounded-xl text-xs font-bold transition-colors ${
              mode === 'login'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Déjà lié ? Connexion
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl bg-red-50 border border-red-300 px-4 py-3 text-sm font-bold text-red-600"
          >
            ⚠️ {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div aria-hidden="true" className="sr-only">
            <label htmlFor="parent-robotix-website">Site web</label>
            <input
              id="parent-robotix-website"
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>
          {mode === 'register' && (
            <div>
              <label
                htmlFor="parent-nom"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                👤 Nom du Parent
              </label>
              <input
                id="parent-nom"
                type="text"
                required
                value={parentNom}
                onChange={(e) => {
                  setParentNom(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Ex : Mme Fatima El Amrani"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none text-slate-900"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="parent-code-ecole"
              className="block text-sm font-semibold text-slate-700 mb-1.5"
            >
              🏫 Code École
            </label>
            <input
              id="parent-code-ecole"
              type="text"
              required
              value={codeEcole}
              onChange={(e) => {
                setCodeEcole(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Ex : ROBOTIX-FEZ-2026"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none font-mono uppercase tracking-wider text-slate-900"
            />
          </div>

          <div>
            <label
              htmlFor="parent-code-eleve"
              className="block text-sm font-semibold text-slate-700 mb-1.5"
            >
              🔑 Code Élève (donné par le Prof ou votre enfant)
            </label>
            <input
              id="parent-code-eleve"
              type="text"
              required
              value={codeEleve}
              onChange={(e) => {
                setCodeEleve(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Ex : YOUSSEF-6EME-4821"
              className="w-full px-4 py-2.5 rounded-xl border border-amber-300 bg-amber-50/50 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none font-mono uppercase tracking-wider font-bold text-slate-900"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold text-sm transition-colors flex items-center justify-center gap-2 shadow-sm"
          >
            {mode === 'register' ? (
              <>
                <UserCheck className="w-4 h-4" aria-hidden="true" />
                <span>{busy ? 'Vérification…' : 'Lier mon enfant et accéder'}</span>
              </>
            ) : (
              <>
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>{busy ? 'Connexion…' : "Ouvrir l'Espace Parent"}</span>
              </>
            )}
          </button>
        </form>

        <div className="mt-4 pt-4 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-500">
          <KeyRound className="w-4 h-4 text-amber-500 shrink-0" aria-hidden="true" />
          <span>
            Le Code Élève est visible sur le profil de votre enfant ou fourni par le Professeur.
          </span>
        </div>
      </div>
    </div>
  );
}
