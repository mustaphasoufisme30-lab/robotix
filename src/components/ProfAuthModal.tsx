import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Lock, Mail, ShieldCheck, X } from 'lucide-react';
import {
  getFirebaseAuthErrorContext,
  signInProfWithEmailPassword,
  signInProfWithGoogle,
  signInProfWithGoogleRedirect,
  signOutProf,
  verifyAuthorizedProfUser,
} from '../firebase';
import { formatFirebaseAuthError } from '../utils/robotixLogic';
import { useLanguage } from '../context/LanguageContext';

interface ProfAuthModalProps {
  initialError?: string | null;
  onSuccess?: () => void;
  onClose: () => void;
}

function GoogleLogoIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.08.72-2.45 1.16-4.23 1.16-3.26 0-6.02-2.2-7-5.16H1.01v3.14C3.03 21.14 7.21 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5 13.99c-.25-.74-.39-1.53-.39-2.34s.14-1.6.39-2.34V6.17H1.01C.37 7.45 0 8.89 0 10.42v2.46c0 1.53.37 2.97 1.01 4.25l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.84c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.08 1.19 15.3 0 12 0 7.21 0 3.03 2.86 1.01 6.87l3.99 3.14c.98-2.96 3.74-5.17 7-5.17Z"
      />
    </svg>
  );
}

export function ProfAuthModal({ initialError = null, onSuccess, onClose }: ProfAuthModalProps) {
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [lastAttemptMethod, setLastAttemptMethod] = useState<'email' | 'google' | null>(null);
  const inFlightRef = useRef(false);

  useEffect(() => {
    setError(initialError);
  }, [initialError]);

  const handleEmailSignIn = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlightRef.current || signingIn) return;

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      setError('Veuillez saisir votre adresse e-mail.');
      return;
    }
    if (!password) {
      setError('Veuillez saisir votre mot de passe.');
      return;
    }

    inFlightRef.current = true;
    setLastAttemptMethod('email');
    setError(null);
    setSigningIn(true);

    void signInProfWithEmailPassword(trimmedEmail, password)
      .then(async (user) => {
        const roleCheck = await verifyAuthorizedProfUser(user);
        if (!roleCheck.authorized) {
          await signOutProf().catch(() => {});
          setError(
            roleCheck.reason ||
              "Accès refusé : ce compte n'est pas autorisé comme Professeur sur ROBOTIX."
          );
          return;
        }
        onSuccess?.();
      })
      .catch((err) => {
        setError(formatFirebaseAuthError(err, getFirebaseAuthErrorContext(false)));
      })
      .finally(() => {
        inFlightRef.current = false;
        setSigningIn(false);
      });
  };

  const handleGoogleSignIn = () => {
    if (inFlightRef.current || signingIn) return;
    inFlightRef.current = true;
    setLastAttemptMethod('google');
    setError(null);
    setSigningIn(true);

    // Exécution synchrone au clic pour conserver le jeton d'activation utilisateur sur Chrome Android
    void signInProfWithGoogle()
      .then(async (user) => {
        if (user) {
          const roleCheck = await verifyAuthorizedProfUser(user);
          if (!roleCheck.authorized) {
            await signOutProf().catch(() => {});
            setError(
              roleCheck.reason ||
                "Accès refusé : ce compte Google n'est pas autorisé comme Professeur sur ROBOTIX."
            );
            return;
          }
          onSuccess?.();
        }
      })
      .catch((err) => {
        setError(formatFirebaseAuthError(err, getFirebaseAuthErrorContext(false)));
      })
      .finally(() => {
        inFlightRef.current = false;
        setSigningIn(false);
      });
  };

  const handleGoogleRedirectFallback = () => {
    if (inFlightRef.current || signingIn) return;
    inFlightRef.current = true;
    setLastAttemptMethod('google');
    setError(null);
    setSigningIn(true);

    void signInProfWithGoogleRedirect().catch((err) => {
      inFlightRef.current = false;
      setSigningIn(false);
      setError(formatFirebaseAuthError(err, getFirebaseAuthErrorContext(true)));
    });
  };

  const showRedirectFallbackButton =
    lastAttemptMethod === 'google' &&
    Boolean(error) &&
    !String(error).toLowerCase().includes('accès refusé');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="prof-auth-title"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-3xl border border-slate-200 max-w-sm w-full p-6 space-y-5 shadow-xl">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="prof-auth-title"
                className="font-display text-lg font-extrabold text-slate-900"
              >
                {t.profAuthTitle}
              </h2>
              <p className="text-xs text-slate-500">{t.profAuthSubtitle}</p>
            </div>
          </div>
          <button
            type="button"
            aria-label={t.profCancelBtn}
            onClick={onClose}
            disabled={signingIn}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 disabled:opacity-50"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-bold text-rose-700 leading-relaxed"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleEmailSignIn} className="space-y-3.5" noValidate>
          <div className="space-y-1.5">
            <label
              htmlFor="prof-email-input"
              className="block text-xs font-extrabold text-slate-700"
            >
              E-mail
            </label>
            <div className="relative">
              <Mail
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="prof-email-input"
                data-testid="prof-email-input"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="mustaphasoufisme@gmail.com"
                disabled={signingIn}
                required
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 border border-slate-300 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 text-sm text-slate-900 placeholder:text-slate-400 disabled:opacity-60"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="prof-password-input"
              className="block text-xs font-extrabold text-slate-700"
            >
              Mot de passe
            </label>
            <div className="relative">
              <Lock
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="prof-password-input"
                data-testid="prof-password-input"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                disabled={signingIn}
                required
                className="w-full pl-9 pr-10 py-2.5 rounded-xl bg-slate-50 border border-slate-300 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 text-sm text-slate-900 placeholder:text-slate-400 disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                disabled={signingIn}
                aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-600 disabled:opacity-50"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            data-testid="prof-email-signin-btn"
            disabled={signingIn}
            className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-extrabold shadow-xs transition-colors"
          >
            {signingIn && lastAttemptMethod === 'email'
              ? t.profGoogleSigningIn
              : 'Se connecter'}
          </button>
        </form>

        <div className="relative flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-200" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">ou</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            data-testid="prof-google-signin-btn"
            onClick={handleGoogleSignIn}
            disabled={signingIn}
            className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 hover:border-slate-400 disabled:opacity-60 text-slate-700 text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <GoogleLogoIcon />
            <span>
              {signingIn && lastAttemptMethod === 'google'
                ? t.profGoogleSigningIn
                : t.profGoogleSignInBtn}
            </span>
          </button>

          {showRedirectFallbackButton && (
            <button
              type="button"
              data-testid="prof-google-redirect-btn"
              onClick={handleGoogleRedirectFallback}
              disabled={signingIn}
              className="w-full py-2 px-4 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 disabled:opacity-60 text-blue-800 text-xs font-extrabold transition-colors"
            >
              Essayer la connexion par redirection Google
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            disabled={signingIn}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-700 text-xs font-bold transition-colors"
          >
            {t.profCancelBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
