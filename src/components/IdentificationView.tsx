import { useEffect, useRef, useState } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Lock,
  LogIn,
  RotateCcw,
  School as SchoolIcon,
  Sparkles,
  Users,
  Wrench,
} from 'lucide-react';
import { db } from '../firebase';
import type {
  AvatarKey,
  GroupeClasse,
  NiveauClasse,
  School,
  Student,
  StudentRequest,
} from '../types';
import {
  AVATARS,
  CLASSES,
  GROUPES,
  clearDemandeRobotixPending,
  findStudentByNomPrenom,
  getAvatarEmoji,
  markDemandeRobotixPending,
  readDemandeRobotixStatus,
  sanitizeFrenchNameInput,
  verifySchoolCode,
} from '../utils/robotixLogic';
import { useLanguage } from '../context/LanguageContext';
import { formatTargetGroupForLang } from '../utils/i18n';
import { clampString, validateHumanSubmission } from '../utils/security';
import { LanguageSwitcher } from './LanguageSwitcher';

interface IdentificationViewProps {
  schools: School[];
  students: Student[];
  pendingRequest: StudentRequest | null;
  wasRefused: boolean;
  firestoreWarning: string | null;
  mutationError?: string | null;
  onDismissMutationError?: () => void;
  onSubmitRequest: (payload: {
    codeEcole: string;
    nom: string;
    prenom: string;
    nomArabe?: string;
    prenomArabe?: string;
    classe: NiveauClasse;
    groupe: GroupeClasse;
    avatar: AvatarKey;
  }) => Promise<{ requestId: string; alreadyPending: boolean }>;
  onReconnectValidatedStudent: (studentId: string) => void;
  onResetPending: () => void;
  onOpenProfModal: () => void;
  onOpenParentModal: () => void;
  onBackToPortal?: () => void;
}

export function IdentificationView({
  schools,
  students,
  pendingRequest,
  wasRefused,
  firestoreWarning,
  mutationError,
  onDismissMutationError,
  onSubmitRequest,
  onReconnectValidatedStudent,
  onResetPending,
  onOpenProfModal,
  onOpenParentModal,
  onBackToPortal,
}: IdentificationViewProps) {
  const { lang, t } = useLanguage();
  const [codeEcole, setCodeEcole] = useState('');
  const [nomFr, setNomFr] = useState('');
  const [prenomFr, setPrenomFr] = useState('');
  const [nomArabe, setNomArabe] = useState('');
  const [prenomArabe, setPrenomArabe] = useState('');
  const [classe, setClasse] = useState<NiveauClasse>('CE2');
  const [groupe, setGroupe] = useState<GroupeClasse>('Groupe A');
  const [avatar, setAvatar] = useState<AvatarKey>('fille');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [localPending, setLocalPending] = useState<boolean>(
    () => readDemandeRobotixStatus() === 'en_attente'
  );
  const [duplicateNotice, setDuplicateNotice] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  const [authTab, setAuthTab] = useState<'inscrire' | 'connexion'>('inscrire');
  const [loginNom, setLoginNom] = useState('');
  const [loginPrenom, setLoginPrenom] = useState('');
  const [connexionError, setConnexionError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const formLoadedAtRef = useRef<number>(Date.now());
  const failedAttemptsRef = useRef<number>(0);
  const submittingRef = useRef<boolean>(false);

  const primarySchool = schools[0] ?? null;
  const isWaitingValidation = Boolean(pendingRequest) || (localPending && !wasRefused);

  useEffect(() => {
    if (wasRefused) {
      clearDemandeRobotixPending();
      setLocalPending(false);
      setDuplicateNotice(null);
    }
  }, [wasRefused]);

  const handleConnexion = async (e: React.FormEvent) => {
    e.preventDefault();
    setConnexionError(null);

    const humanCheck = validateHumanSubmission({
      honeypotValue: honeypot,
      formLoadedAtMs: formLoadedAtRef.current,
      minDelayMs: 600,
    });
    if (!humanCheck.ok) {
      setConnexionError(humanCheck.error);
      return;
    }

    if (failedAttemptsRef.current >= 8) {
      setConnexionError('Trop de tentatives rapides. Patiente un instant avant de réessayer.');
      return;
    }

    if (!loginNom.trim() || !loginPrenom.trim()) {
      setConnexionError('Entre ton Nom et ton Prénom pour te connecter.');
      return;
    }

    // 1. Vérification instantanée dans la liste temps réel déjà synchronisée
    const localMatch = findStudentByNomPrenom(loginNom, loginPrenom, students);
    if (localMatch) {
      onReconnectValidatedStudent(localMatch.id);
      return;
    }

    // 2. Vérification fraîche directe dans Firestore "students" au cas où un élève vient d'être validé
    setConnecting(true);
    try {
      const snap = await getDocs(collection(db, 'students'));
      const freshStudents: Student[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          nom: String(data.nom ?? ''),
          prenom: String(data.prenom ?? ''),
          classe: (data.classe as NiveauClasse) ?? 'CP',
          groupe: (data.groupe as GroupeClasse) ?? 'Groupe A',
          avatar: (data.avatar === 'fille' ? 'fille' : 'garcon') as AvatarKey,
          points: Number(data.points ?? 0),
          badges: Array.isArray(data.badges) ? data.badges.map(String) : [],
          derniereActivite: String(data.derniereActivite ?? ''),
        };
      });
      const freshMatch = findStudentByNomPrenom(loginNom, loginPrenom, freshStudents);
      if (freshMatch) {
        failedAttemptsRef.current = 0;
        onReconnectValidatedStudent(freshMatch.id);
        return;
      }
      failedAttemptsRef.current += 1;
      setConnexionError("Faire ta demande d'accès d'abord pour ton prof Mahfoud");
    } catch {
      failedAttemptsRef.current += 1;
      setConnexionError("Faire ta demande d'accès d'abord pour ton prof Mahfoud");
    } finally {
      setConnecting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || submitting) return;
    setErrorMsg(null);
    setDuplicateNotice(null);

    const humanCheck = validateHumanSubmission({
      honeypotValue: honeypot,
      formLoadedAtMs: formLoadedAtRef.current,
      minDelayMs: 800,
    });
    if (!humanCheck.ok) {
      setErrorMsg(humanCheck.error);
      return;
    }

    const cleanNomFr = clampString(sanitizeFrenchNameInput(nomFr), 80);
    const cleanPrenomFr = clampString(sanitizeFrenchNameInput(prenomFr), 80);

    if (!cleanNomFr || !cleanPrenomFr) {
      setErrorMsg(t.idFrenchNameRequiredError);
      return;
    }

    const matchedSchool = verifySchoolCode(codeEcole, schools);
    if (!matchedSchool) {
      failedAttemptsRef.current += 1;
      setErrorMsg('Code incorrect, demande à ton Prof');
      return;
    }

    // Si l'élève est déjà validé dans Firestore (même nom + prénom, même inversés), on le reconnecte directement !
    const existingStudent = findStudentByNomPrenom(cleanNomFr, cleanPrenomFr, students);
    if (existingStudent) {
      clearDemandeRobotixPending();
      setLocalPending(false);
      onReconnectValidatedStudent(existingStudent.id);
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const result = await onSubmitRequest({
        codeEcole: matchedSchool.codeEcole,
        nom: cleanNomFr,
        prenom: cleanPrenomFr,
        nomArabe: clampString(nomArabe, 80),
        prenomArabe: clampString(prenomArabe, 80),
        classe,
        groupe,
        avatar,
      });
      markDemandeRobotixPending();
      setLocalPending(true);
      if (result.alreadyPending) {
        setDuplicateNotice(t.idAlreadySentMessage);
      }
    } catch {
      setErrorMsg(
        "Impossible d'envoyer ta demande à Firestore pour le moment. Réessaie ou demande à ton Prof."
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] flex flex-col">
      {/* Top Bar minimaliste pour Identification + sélecteur de langue + accès Espace Parent & Mode Prof */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-2.5 sm:px-6 min-h-16 py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {onBackToPortal && (
              <button
                type="button"
                onClick={onBackToPortal}
                aria-label={t.portalBackHome}
                className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 hover:bg-[#EEF4FF] text-slate-700 hover:text-[#155EEF] border border-slate-200 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">{t.portalBackHome}</span>
              </button>
            )}
            <div
              className="text-base sm:text-xl font-extrabold tracking-tight text-blue-600 flex items-center gap-1 sm:gap-2 whitespace-nowrap shrink-0"
              dir="ltr"
            >
              <span aria-hidden="true">🤖</span>
              <span className="robotix-logo-brand">ROBOTIX</span>
            </div>
          </div>
          <div className="hidden lg:flex items-center gap-1.5 text-sm text-slate-500 truncate">
            <SchoolIcon className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
            <span>{primarySchool ? primarySchool.nomEcole : t.idTopSubtitle}</span>
          </div>
          <div className="flex items-center flex-wrap gap-1.5 sm:gap-2 shrink-0">
            <LanguageSwitcher compact />
            <button
              type="button"
              onClick={onOpenParentModal}
              aria-label={t.espaceParent}
              className="px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t.espaceParent}</span>
            </button>
            <button
              type="button"
              onClick={onOpenProfModal}
              aria-label={t.modeProf}
              className="px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{t.modeProf}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 lg:py-10">
        {firestoreWarning && (
          <div
            role="alert"
            className="mb-6 rounded-2xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900"
          >
            <strong>⚠️ Firestore :</strong> {firestoreWarning}
          </div>
        )}

        {mutationError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm font-semibold text-rose-800 flex items-center justify-between gap-3"
          >
            <span>⚠️ {mutationError}</span>
            {onDismissMutationError && (
              <button
                type="button"
                onClick={onDismissMutationError}
                className="px-2.5 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-900 text-xs font-bold shrink-0"
              >
                OK
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8 items-stretch">
          {/* Colonne gauche : Bannière d'accueil moderne et personnalisée + image légèrement réduite */}
          <div className="animate-card-enter lg:col-span-5 relative overflow-hidden bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 text-white rounded-3xl p-6 sm:p-7 flex flex-col justify-between shadow-sm">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 -end-16 w-56 h-56 rounded-full bg-sky-300/20 blur-2xl"
            />
            <div className="relative">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-blue-100 mb-2.5">
                <SchoolIcon className="w-4 h-4 text-sky-200 shrink-0" aria-hidden="true" />
                <span>{primarySchool ? primarySchool.nomEcole : t.idWelcomeBadge}</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-tight mb-3">
                {t.idHeroTitle}
              </h1>
              <p className="text-blue-100/95 text-sm sm:text-base leading-relaxed mb-5">
                {t.idHeroBodyPrefix}
                <strong className="text-white font-bold">{t.idHeroBodyCode}</strong>
                {t.idHeroBodySuffix}
              </p>
            </div>

            <div className="relative max-w-[290px] sm:max-w-[320px] mx-auto w-full rounded-2xl bg-white p-2 shadow-md ring-1 ring-white/25 h-[168px] sm:h-[190px] flex items-center justify-center overflow-hidden">
              {!imgError ? (
                <img
                  src="/src/assets/images/identification_robot_mascot_1796152916359.jpg"
                  alt="ROBOTIX"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover rounded-xl"
                />
              ) : (
                <div className="text-center p-4">
                  <div className="text-5xl mb-2">🤖</div>
                  <p className="robotix-logo-brand font-bold text-blue-700">ROBOTIX</p>
                </div>
              )}
            </div>

            <div className="relative mt-5 pt-4 border-t border-white/15 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-blue-100">
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-sky-200 shrink-0" aria-hidden="true" />
                <span>{t.idFeatureLevels.replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\uFE0F]+\s*/u, '')}</span>
              </span>
              <span aria-hidden="true" className="text-white/40">·</span>
              <span className="inline-flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                <span>{t.idFeatureBadges.replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\uFE0F]+\s*/u, '')}</span>
              </span>
              <span aria-hidden="true" className="text-white/40">·</span>
              <span className="inline-flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5 text-sky-200 shrink-0" aria-hidden="true" />
                <span>{t.idFeatureAteliers.replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\uFE0F]+\s*/u, '')}</span>
              </span>
            </div>
          </div>

          {/* Colonne droite : Formulaire d'identification ou état d'attente */}
          <div
            className={`animate-card-enter animate-card-delay-1 lg:col-span-7 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 flex flex-col ${
              isWaitingValidation ? 'justify-center' : 'justify-start'
            }`}
          >
            {isWaitingValidation ? (
              <div className="text-center py-8 px-4 max-w-md mx-auto">
                <div className="w-20 h-20 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-center text-5xl mx-auto mb-5">
                  {pendingRequest ? getAvatarEmoji(pendingRequest.avatar) : '⏳'}
                </div>

                {duplicateNotice && (
                  <div
                    role="status"
                    className="mb-4 rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm font-bold text-amber-900"
                  >
                    {duplicateNotice}
                  </div>
                )}

                <div className="inline-flex items-center gap-2 text-emerald-700 font-semibold text-sm mb-3">
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                  <span>{pendingRequest ? t.idPendingSent : t.idPendingLocalTitle}</span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 mb-3">
                  {pendingRequest ? t.idPendingTitle : t.idPendingLocalTitle}
                </h2>
                {pendingRequest && (
                  <p className="text-slate-600 text-sm leading-relaxed mb-6">
                    <strong className="text-slate-900 uppercase">
                      {pendingRequest.prenom} {pendingRequest.nom}
                    </strong>{' '}
                    ({pendingRequest.classe} · {pendingRequest.groupe})
                  </p>
                )}

                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 mb-6 flex items-center justify-center gap-3 text-sm text-slate-600">
                  <Clock className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                  <span>{t.idPendingWait}</span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    clearDemandeRobotixPending();
                    setLocalPending(false);
                    setDuplicateNotice(null);
                    onResetPending();
                  }}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.idPendingReset}</span>
                </button>
              </div>
            ) : (
              <div>
                <div className="mb-5">
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                    {t.idFormTitle}
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">{t.idFormSubtitle}</p>
                </div>

                {/* Onglets bascule : [ Inscrire ] [ Connexion ] */}
                <div
                  role="tablist"
                  aria-label={t.idFormTitle}
                  className="grid grid-cols-2 gap-2.5 mb-6"
                >
                  <button
                    type="button"
                    role="tab"
                    id="tab-inscrire"
                    aria-selected={authTab === 'inscrire'}
                    aria-controls="panel-inscrire"
                    onClick={() => setAuthTab('inscrire')}
                    className={`py-3 px-4 rounded-xl text-sm sm:text-base font-extrabold border transition-all text-center ${
                      authTab === 'inscrire'
                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                        : 'bg-slate-100 hover:bg-slate-200/70 text-slate-700 border-slate-200'
                    }`}
                  >
                    {t.idTabRegister}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    id="tab-connexion"
                    aria-selected={authTab === 'connexion'}
                    aria-controls="panel-connexion"
                    onClick={() => setAuthTab('connexion')}
                    className={`py-3 px-4 rounded-xl text-sm sm:text-base font-extrabold border transition-all text-center ${
                      authTab === 'connexion'
                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                        : 'bg-slate-100 hover:bg-slate-200/70 text-slate-700 border-slate-200'
                    }`}
                  >
                    {t.idTabLogin}
                  </button>
                </div>

                {authTab === 'inscrire' ? (
                  <div id="panel-inscrire" role="tabpanel" aria-labelledby="tab-inscrire">
                    {schools.length === 0 && (
                      <div className="mb-5 rounded-2xl bg-blue-50 border border-blue-200 p-4 text-sm text-blue-900">
                        <p className="font-semibold mb-1">
                          🏫 Aucune école n&apos;est encore configurée !
                        </p>
                        <p className="text-blue-800">
                          Si tu es le <strong>Professeur</strong>, clique sur{' '}
                          <button
                            type="button"
                            onClick={onOpenProfModal}
                            className="underline font-bold hover:text-blue-950"
                          >
                            {t.modeProf}
                          </button>{' '}
                          pour créer ton École et choisir ton Code École secret (ex : ROBOTIX-FEZ-2026).
                        </p>
                      </div>
                    )}

                    {wasRefused && (
                      <div
                        role="alert"
                        className="mb-5 rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800"
                      >
                        ❌ Ta demande précédente n&apos;a pas été validée par le Prof. Vérifie tes
                        informations et réessaie !
                      </div>
                    )}

                    {errorMsg && (
                      <div
                        role="alert"
                        className="mb-5 rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm font-semibold text-rose-700"
                      >
                        ⚠️ {errorMsg}
                      </div>
                    )}

                    <form onSubmit={handleSubmit} noValidate className="space-y-5">
                      <div aria-hidden="true" className="sr-only">
                        <label htmlFor="id-robotix-website">Site web</label>
                        <input
                          id="id-robotix-website"
                          type="text"
                          name="website"
                          tabIndex={-1}
                          autoComplete="off"
                          value={honeypot}
                          onChange={(e) => setHoneypot(e.target.value)}
                        />
                      </div>
                  {/* Code École */}
                  <div>
                    <label
                      htmlFor="id-code-ecole"
                      className="block text-sm font-semibold text-slate-700 mb-1.5"
                    >
                      {t.idSchoolCodeLabel}
                    </label>
                    <input
                      id="id-code-ecole"
                      type="text"
                      required
                      value={codeEcole}
                      onChange={(e) => {
                        setCodeEcole(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="ROBOTIX-FEZ-2026"
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none font-mono uppercase tracking-wider text-slate-900"
                    />
                  </div>

                  {/* Nom & Prénom en français (TOUJOURS obligatoires, en rouge avec *, MAJUSCULES automatiques) */}
                  <div className="rounded-2xl bg-red-50/45 border border-red-200 p-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="id-nom-fr"
                          dir="ltr"
                          className="block text-sm font-extrabold text-red-600 mb-1.5 text-left"
                        >
                          {t.idLastNameFrLabel}
                        </label>
                        <input
                          id="id-nom-fr"
                          data-testid="input-nom-fr"
                          type="text"
                          dir="ltr"
                          required
                          autoCapitalize="characters"
                          value={nomFr}
                          onChange={(e) => {
                            setNomFr(sanitizeFrenchNameInput(e.target.value));
                            if (errorMsg) setErrorMsg(null);
                          }}
                          placeholder="BENALI"
                          className="w-full px-4 py-3 rounded-xl border border-red-300 bg-white focus:border-red-500 focus:ring-2 focus:ring-red-200 outline-none uppercase font-bold tracking-wide text-slate-900"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="id-prenom-fr"
                          dir="ltr"
                          className="block text-sm font-extrabold text-red-600 mb-1.5 text-left"
                        >
                          {t.idFirstNameFrLabel}
                        </label>
                        <input
                          id="id-prenom-fr"
                          data-testid="input-prenom-fr"
                          type="text"
                          dir="ltr"
                          required
                          autoCapitalize="characters"
                          value={prenomFr}
                          onChange={(e) => {
                            setPrenomFr(sanitizeFrenchNameInput(e.target.value));
                            if (errorMsg) setErrorMsg(null);
                          }}
                          placeholder="AYA"
                          className="w-full px-4 py-3 rounded-xl border border-red-300 bg-white focus:border-red-500 focus:ring-2 focus:ring-red-200 outline-none uppercase font-bold tracking-wide text-slate-900"
                        />
                      </div>
                    </div>
                    <p className="text-xs font-semibold text-red-700/90">{t.idFrenchNameHint}</p>
                  </div>

                  {/* Nom & Prénom en arabe (affichés en AR comme avant, facultatifs en FR/EN) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="id-prenom-ar"
                        className="block text-sm font-semibold text-slate-700 mb-1.5"
                      >
                        {t.idFirstNameArLabel}
                      </label>
                      <input
                        id="id-prenom-ar"
                        data-testid="input-prenom-ar"
                        type="text"
                        dir="rtl"
                        value={prenomArabe}
                        onChange={(e) => setPrenomArabe(e.target.value)}
                        placeholder="آية"
                        className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none text-slate-900"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="id-nom-ar"
                        className="block text-sm font-semibold text-slate-700 mb-1.5"
                      >
                        {t.idLastNameArLabel}
                      </label>
                      <input
                        id="id-nom-ar"
                        data-testid="input-nom-ar"
                        type="text"
                        dir="rtl"
                        value={nomArabe}
                        onChange={(e) => setNomArabe(e.target.value)}
                        placeholder="بنعلي"
                        className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none text-slate-900"
                      />
                    </div>
                  </div>

                  {/* Classe et Groupe */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="id-classe"
                        className="block text-sm font-semibold text-slate-700 mb-1.5"
                      >
                        {t.idClassLabel}
                      </label>
                      <select
                        id="id-classe"
                        value={classe}
                        onChange={(e) => setClasse(e.target.value as NiveauClasse)}
                        className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none text-slate-900 font-medium"
                      >
                        {CLASSES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <span className="block text-sm font-semibold text-slate-700 mb-1.5">
                        {t.idGroupLabel}
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        {GROUPES.map((g) => {
                          const active = groupe === g;
                          return (
                            <button
                              key={g}
                              type="button"
                              onClick={() => setGroupe(g)}
                              className={`py-3 px-3 rounded-xl text-sm font-semibold border transition-all whitespace-nowrap ${
                                active
                                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {formatTargetGroupForLang(g === 'Groupe A' ? 'A' : 'B', lang)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Choix Avatar (Fille ou Garçon) */}
                  <div>
                    <span className="block text-sm font-semibold text-slate-700 mb-2">
                      {t.idAvatarLabel}
                    </span>
                    <div className="grid grid-cols-2 gap-3">
                      {AVATARS.map((item) => {
                        const selected = avatar === item.key;
                        const avatarLabel = item.key === 'fille' ? t.idGirl : t.idBoy;
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => setAvatar(item.key)}
                            aria-label={avatarLabel}
                            aria-pressed={selected}
                            className={`flex items-center justify-center gap-3 py-3.5 px-4 rounded-2xl border-2 transition-all ${
                              selected
                                ? 'border-blue-600 bg-blue-50 shadow-sm'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                            }`}
                          >
                            <span className="text-4xl" aria-hidden="true">
                              {item.emoji}
                            </span>
                            <span className="text-sm font-bold text-slate-800">
                              {avatarLabel}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3.5 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-base transition-colors flex items-center justify-center gap-2 shadow-sm"
                  >
                    <Sparkles className="w-5 h-5" aria-hidden="true" />
                    <span>{submitting ? t.idSubmittingBtn : t.idSubmitBtn}</span>
                    <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
                  </button>
                </form>
                  </div>
                ) : (
                  <div id="panel-connexion" role="tabpanel" aria-labelledby="tab-connexion">
                    {/* Section Connexion rapide pour les élèves déjà validés */}
                    <div className="rounded-2xl bg-gradient-to-br from-emerald-50 via-teal-50/60 to-white border border-emerald-200 p-5">
                      <div className="mb-4">
                        <h3 className="font-display text-xl font-extrabold flex items-center gap-2">
                          <span aria-hidden="true">🔓</span>
                          <span className="bg-gradient-to-r from-emerald-600 via-teal-600 to-blue-600 bg-clip-text text-transparent">
                            {t.idQuickLoginTitle}
                          </span>
                        </h3>
                        <p className="text-xs text-slate-600 mt-1">{t.idQuickLoginSubtitle}</p>
                      </div>

                      {connexionError && (
                        <div
                          role="alert"
                          className="mb-4 rounded-xl bg-red-50 border border-red-300 px-4 py-3 text-sm font-bold text-red-600"
                        >
                          ⚠️ {connexionError}
                        </div>
                      )}

                      <form onSubmit={handleConnexion} className="space-y-4">
                        <div aria-hidden="true" className="sr-only">
                          <label htmlFor="connexion-robotix-website">Site web</label>
                          <input
                            id="connexion-robotix-website"
                            type="text"
                            name="website"
                            tabIndex={-1}
                            autoComplete="off"
                            value={honeypot}
                            onChange={(e) => setHoneypot(e.target.value)}
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <div>
                            <label
                              htmlFor="connexion-nom"
                              className="block text-sm font-semibold text-slate-700 mb-1.5"
                            >
                              {t.idQuickLoginLastName}
                            </label>
                            <input
                              id="connexion-nom"
                              type="text"
                              value={loginNom}
                              onChange={(e) => {
                                setLoginNom(e.target.value);
                                if (connexionError) setConnexionError(null);
                              }}
                              placeholder="El Amrani"
                              className="w-full px-4 py-2.5 rounded-xl border border-emerald-200 bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-slate-900"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="connexion-prenom"
                              className="block text-sm font-semibold text-slate-700 mb-1.5"
                            >
                              {t.idFirstNameLabel}
                            </label>
                            <input
                              id="connexion-prenom"
                              type="text"
                              value={loginPrenom}
                              onChange={(e) => {
                                setLoginPrenom(e.target.value);
                                if (connexionError) setConnexionError(null);
                              }}
                              placeholder="Youssef"
                              className="w-full px-4 py-2.5 rounded-xl border border-emerald-200 bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-slate-900"
                            />
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={connecting}
                          className="w-full py-3 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-base transition-colors flex items-center justify-center gap-2 shadow-sm"
                        >
                          <LogIn className="w-5 h-5" aria-hidden="true" />
                          <span>{connecting ? t.idQuickLoginChecking : t.idQuickLoginBtn}</span>
                        </button>
                      </form>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
