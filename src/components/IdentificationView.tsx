import { useState } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { Lock, CheckCircle2, Clock, Sparkles, ArrowRight, RotateCcw, LogIn } from 'lucide-react';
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
  findStudentByNomPrenom,
  getAvatarEmoji,
  sanitizeFrenchNameInput,
  verifySchoolCode,
} from '../utils/robotixLogic';
import { useLanguage } from '../context/LanguageContext';
import { LANGUAGE_OPTIONS, formatTargetGroupForLang } from '../utils/i18n';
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
  }) => Promise<void>;
  onReconnectValidatedStudent: (studentId: string) => void;
  onResetPending: () => void;
  onOpenProfModal: () => void;
  onOpenParentModal: () => void;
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
}: IdentificationViewProps) {
  const { lang, setLang, t } = useLanguage();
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
  const [imgError, setImgError] = useState(false);

  const [loginNom, setLoginNom] = useState('');
  const [loginPrenom, setLoginPrenom] = useState('');
  const [connexionError, setConnexionError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);

  const primarySchool = schools[0] ?? null;

  const handleConnexion = async (e: React.FormEvent) => {
    e.preventDefault();
    setConnexionError(null);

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
        onReconnectValidatedStudent(freshMatch.id);
        return;
      }
      setConnexionError("Faire ta demande d'accès d'abord pour ton prof Mahfoud");
    } catch {
      setConnexionError("Faire ta demande d'accès d'abord pour ton prof Mahfoud");
    } finally {
      setConnecting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanNomFr = sanitizeFrenchNameInput(nomFr).trim();
    const cleanPrenomFr = sanitizeFrenchNameInput(prenomFr).trim();

    if (!cleanNomFr || !cleanPrenomFr) {
      setErrorMsg(t.idFrenchNameRequiredError);
      return;
    }

    const matchedSchool = verifySchoolCode(codeEcole, schools);
    if (!matchedSchool) {
      setErrorMsg('Code incorrect, demande à ton Prof');
      return;
    }

    // Si l'élève est déjà validé dans Firestore (même nom + prénom, même inversés), on le reconnecte directement !
    const existingStudent = findStudentByNomPrenom(cleanNomFr, cleanPrenomFr, students);
    if (existingStudent) {
      onReconnectValidatedStudent(existingStudent.id);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitRequest({
        codeEcole: matchedSchool.codeEcole,
        nom: cleanNomFr,
        prenom: cleanPrenomFr,
        nomArabe: nomArabe.trim(),
        prenomArabe: prenomArabe.trim(),
        classe,
        groupe,
        avatar,
      });
    } catch {
      setErrorMsg(
        "Impossible d'envoyer ta demande à Firestore pour le moment. Réessaie ou demande à ton Prof."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] flex flex-col">
      {/* Top Bar minimaliste pour Identification + sélecteur de langue + accès Espace Parent & Mode Prof */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-2.5 sm:px-6 h-16 flex items-center justify-between gap-1.5 sm:gap-4">
          <div
            className="text-base sm:text-xl font-extrabold tracking-tight text-blue-600 flex items-center gap-1 sm:gap-2 whitespace-nowrap shrink-0"
            dir="ltr"
          >
            <span aria-hidden="true">🤖</span>
            <span className="robotix-logo-brand">ROBOTIX</span>
          </div>
          <div className="hidden lg:block text-sm text-slate-500 truncate">
            {primarySchool ? `🏫 ${primarySchool.nomEcole}` : t.idTopSubtitle}
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <LanguageSwitcher compact />
            <button
              type="button"
              onClick={onOpenParentModal}
              aria-label={t.espaceParent}
              className="px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <span aria-hidden="true">👨‍👩‍👧</span>
              <span className="hidden sm:inline">{t.espaceParent}</span>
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

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 lg:py-12">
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

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Colonne gauche : Visuel de bienvenue + explication enfant */}
          <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <p className="text-sm font-semibold text-blue-600 mb-2">{t.idWelcomeBadge}</p>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 leading-tight mb-4">
                {t.idHeroTitle}
              </h1>
              <p className="text-slate-600 text-base leading-relaxed mb-6">
                {t.idHeroBodyPrefix}
                <strong className="text-slate-900">{t.idHeroBodyCode}</strong>
                {t.idHeroBodySuffix}
              </p>
            </div>

            <div className="rounded-2xl overflow-hidden bg-blue-50 border border-slate-100 aspect-[4/3] flex items-center justify-center">
              {!imgError ? (
                <img
                  src="/src/assets/images/identification_robot_mascot_1796152916359.jpg"
                  alt="ROBOTIX"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="text-center p-6">
                  <div className="text-6xl mb-2">🤖</div>
                  <p className="robotix-logo-brand font-bold text-blue-700">ROBOTIX</p>
                </div>
              )}
            </div>

            <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
              <span>{t.idFeatureLevels}</span>
              <span aria-hidden="true">·</span>
              <span>{t.idFeatureBadges}</span>
              <span aria-hidden="true">·</span>
              <span>{t.idFeatureAteliers}</span>
            </div>
          </div>

          {/* Colonne droite : Formulaire d'identification ou état d'attente */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 flex flex-col justify-center">
            {pendingRequest ? (
              <div className="text-center py-8 px-4 max-w-md mx-auto">
                <div className="w-20 h-20 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-center text-5xl mx-auto mb-5">
                  {getAvatarEmoji(pendingRequest.avatar)}
                </div>
                <div className="inline-flex items-center gap-2 text-emerald-700 font-semibold text-sm mb-3">
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                  <span>{t.idPendingSent}</span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 mb-3">
                  {t.idPendingTitle}
                </h2>
                <p className="text-slate-600 text-sm leading-relaxed mb-6">
                  <strong className="text-slate-900">
                    {pendingRequest.prenom} {pendingRequest.nom}
                  </strong>{' '}
                  ({pendingRequest.classe} · {pendingRequest.groupe})
                </p>

                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 mb-6 flex items-center justify-center gap-3 text-sm text-slate-600">
                  <Clock className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                  <span>{t.idPendingWait}</span>
                </div>

                <button
                  type="button"
                  onClick={onResetPending}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.idPendingReset}</span>
                </button>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between gap-4 mb-6">
                  <div>
                    <h2 className="font-display text-2xl font-extrabold text-slate-900">
                      {t.idFormTitle}
                    </h2>
                    <p className="text-sm text-slate-500 mt-1">{t.idFormSubtitle}</p>
                  </div>
                </div>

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
                  {/* 1. Choix de la langue d'abord : [ AR ] [ FR ] [ EN ] */}
                  <div
                    data-testid="registration-lang-picker"
                    className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5"
                  >
                    <span className="block text-xs font-extrabold text-slate-700 mb-2">
                      {t.idChooseLangLabel}
                    </span>
                    <div
                      role="group"
                      aria-label={t.idChooseLangLabel}
                      dir="ltr"
                      className="grid grid-cols-3 gap-2"
                    >
                      {LANGUAGE_OPTIONS.map((opt) => {
                        const active = lang === opt.code;
                        return (
                          <button
                            key={opt.code}
                            type="button"
                            aria-pressed={active}
                            onClick={() => {
                              setLang(opt.code);
                              if (errorMsg) setErrorMsg(null);
                            }}
                            className={`py-2 px-3 rounded-xl text-sm font-extrabold border transition-all flex items-center justify-center gap-1.5 ${
                              active
                                ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
                            }`}
                          >
                            <span aria-hidden="true">{opt.flag}</span>
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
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

                {/* Section Connexion rapide pour les élèves déjà validés */}
                <div className="mt-7 pt-6 border-t border-slate-200">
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

                {/* Accès Espace Parent */}
                <div className="mt-5 rounded-2xl bg-indigo-50/70 border border-indigo-200 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-display text-sm font-extrabold text-indigo-950">
                      {t.idParentBoxTitle}
                    </p>
                    <p className="text-xs text-indigo-800/80 mt-0.5">{t.idParentBoxSubtitle}</p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenParentModal}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold whitespace-nowrap transition-colors shadow-xs"
                  >
                    {t.idParentBoxBtn}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
