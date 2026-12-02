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
  verifySchoolCode,
} from '../utils/robotixLogic';

interface IdentificationViewProps {
  schools: School[];
  students: Student[];
  pendingRequest: StudentRequest | null;
  wasRefused: boolean;
  firestoreWarning: string | null;
  onSubmitRequest: (payload: {
    codeEcole: string;
    nom: string;
    prenom: string;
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
  onSubmitRequest,
  onReconnectValidatedStudent,
  onResetPending,
  onOpenProfModal,
  onOpenParentModal,
}: IdentificationViewProps) {
  const [codeEcole, setCodeEcole] = useState('');
  const [nom, setNom] = useState('');
  const [prenom, setPrenom] = useState('');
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

    const matchedSchool = verifySchoolCode(codeEcole, schools);
    if (!matchedSchool) {
      setErrorMsg('Code incorrect, demande à ton Prof');
      return;
    }

    if (!prenom.trim() || !nom.trim()) {
      setErrorMsg('Écris bien ton Prénom et ton Nom pour continuer !');
      return;
    }

    // Si l'élève est déjà validé dans Firestore (même nom + prénom, même inversés), on le reconnecte directement !
    const existingStudent = findStudentByNomPrenom(nom, prenom, students);
    if (existingStudent) {
      onReconnectValidatedStudent(existingStudent.id);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitRequest({
        codeEcole: matchedSchool.codeEcole,
        nom: nom.trim(),
        prenom: prenom.trim(),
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
      {/* Top Bar minimaliste pour Identification + accès Espace Parent & Mode Prof */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-6">
          <div className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-blue-600 flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0">
            <span aria-hidden="true">🤖</span>
            <span>ROBOTIX</span>
          </div>
          <div className="hidden md:block text-sm text-slate-500 truncate">
            {primarySchool
              ? `🏫 ${primarySchool.nomEcole}`
              : '🇲🇦 Robotique & Scratch · CP à 6ème'}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenParentModal}
              className="px-2.5 sm:px-3.5 py-2 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <span aria-hidden="true">👨‍👩‍👧</span>
              <span>Espace Parent</span>
            </button>
            <button
              type="button"
              onClick={onOpenProfModal}
              className="px-2.5 sm:px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Mode Prof</span>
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
            <strong>⚠️ Connexion Firestore :</strong> {firestoreWarning}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Colonne gauche : Visuel de bienvenue + explication enfant */}
          <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <p className="text-sm font-semibold text-blue-600 mb-2">
                👋 Bienvenue sur ROBOTIX !
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 leading-tight mb-4">
                Prêt à programmer des robots et jouer avec Scratch ? 🚀
              </h1>
              <p className="text-slate-600 text-base leading-relaxed mb-6">
                Avant de découvrir tes leçons, quiz et ateliers créatifs, identifie-toi avec le{' '}
                <strong className="text-slate-900">Code École</strong> donné par ton Professeur.
              </p>
            </div>

            <div className="rounded-2xl overflow-hidden bg-blue-50 border border-slate-100 aspect-[4/3] flex items-center justify-center">
              {!imgError ? (
                <img
                  src="/src/assets/images/identification_robot_mascot_1796152916359.jpg"
                  alt="Mascotte robot ROBOTIX accueillant les élèves"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="text-center p-6">
                  <div className="text-6xl mb-2">🤖</div>
                  <p className="font-display font-bold text-blue-700">Atelier ROBOTIX</p>
                </div>
              )}
            </div>

            <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
              <span>📚 Du CP à la 6ème</span>
              <span aria-hidden="true">·</span>
              <span>🏅 Badges & Points</span>
              <span aria-hidden="true">·</span>
              <span>🔧 Galerie d&apos;Ateliers</span>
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
                  <span>Demande envoyée avec succès</span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 mb-3">
                  Demande envoyée ! Demande à ton Prof de valider 🎉
                </h2>
                <p className="text-slate-600 text-sm leading-relaxed mb-6">
                  Bonjour{' '}
                  <strong className="text-slate-900">
                    {pendingRequest.prenom} {pendingRequest.nom}
                  </strong>{' '}
                  ({pendingRequest.classe} · {pendingRequest.groupe}). Dès que ton Prof cliquera
                  sur <strong>Accepter</strong>, tu entreras automatiquement dans ROBOTIX !
                </p>

                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 mb-6 flex items-center justify-center gap-3 text-sm text-slate-600">
                  <Clock className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                  <span>En attente de validation en temps réel par le Professeur…</span>
                </div>

                <button
                  type="button"
                  onClick={onResetPending}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Modifier mes informations ou changer d&apos;élève</span>
                </button>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between gap-4 mb-6">
                  <div>
                    <h2 className="font-display text-2xl font-extrabold text-slate-900">
                      🔑 Identification Élève
                    </h2>
                    <p className="text-sm text-slate-500 mt-1">
                      Remplis ta fiche pour rejoindre ton école.
                    </p>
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
                        Mode Prof (code 1234)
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

                <form onSubmit={handleSubmit} className="space-y-5">
                  {/* Code École */}
                  <div>
                    <label
                      htmlFor="id-code-ecole"
                      className="block text-sm font-semibold text-slate-700 mb-1.5"
                    >
                      🔐 Code École secret
                    </label>
                    <input
                      id="id-code-ecole"
                      type="text"
                      required
                      value={codeEcole}
                      onChange={(e) => setCodeEcole(e.target.value)}
                      placeholder="Ex : ROBOTIX-FEZ-2026"
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none font-mono uppercase tracking-wider text-slate-900"
                    />
                  </div>

                  {/* Prénom et Nom */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="id-prenom"
                        className="block text-sm font-semibold text-slate-700 mb-1.5"
                      >
                        🙂 Prénom
                      </label>
                      <input
                        id="id-prenom"
                        type="text"
                        required
                        value={prenom}
                        onChange={(e) => setPrenom(e.target.value)}
                        placeholder="Ex : Youssef"
                        className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none text-slate-900"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="id-nom"
                        className="block text-sm font-semibold text-slate-700 mb-1.5"
                      >
                        📛 Nom de famille
                      </label>
                      <input
                        id="id-nom"
                        type="text"
                        required
                        value={nom}
                        onChange={(e) => setNom(e.target.value)}
                        placeholder="Ex : El Amrani"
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
                        🎒 Classe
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
                        👥 Groupe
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
                              {g}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Choix Avatar (Fille ou Garçon) */}
                  <div>
                    <span className="block text-sm font-semibold text-slate-700 mb-2">
                      🎭 Choisis ton Avatar
                    </span>
                    <div className="grid grid-cols-2 gap-3">
                      {AVATARS.map((item) => {
                        const selected = avatar === item.key;
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => setAvatar(item.key)}
                            aria-label={`Choisir avatar ${item.label}`}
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
                              {item.label}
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
                    <span>
                      {submitting ? 'Envoi en cours…' : "Envoyer ma demande d'accès"}
                    </span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </form>

                {/* Section Connexion rapide pour les élèves déjà validés */}
                <div className="mt-7 pt-6 border-t border-slate-200">
                  <div className="rounded-2xl bg-gradient-to-br from-emerald-50 via-teal-50/60 to-white border border-emerald-200 p-5">
                    <div className="mb-4">
                      <h3 className="font-display text-xl font-extrabold flex items-center gap-2">
                        <span aria-hidden="true">🔓</span>
                        <span className="bg-gradient-to-r from-emerald-600 via-teal-600 to-blue-600 bg-clip-text text-transparent">
                          Connexion
                        </span>
                      </h3>
                      <p className="text-xs text-slate-600 mt-1">
                        Tu es déjà inscrit et validé ? Entre ton Nom et ton Prénom pour accéder directement à ton espace élève.
                      </p>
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
                            📛 Nom
                          </label>
                          <input
                            id="connexion-nom"
                            type="text"
                            value={loginNom}
                            onChange={(e) => {
                              setLoginNom(e.target.value);
                              if (connexionError) setConnexionError(null);
                            }}
                            placeholder="Ex : El Amrani"
                            className="w-full px-4 py-2.5 rounded-xl border border-emerald-200 bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-slate-900"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="connexion-prenom"
                            className="block text-sm font-semibold text-slate-700 mb-1.5"
                          >
                            🙂 Prénom
                          </label>
                          <input
                            id="connexion-prenom"
                            type="text"
                            value={loginPrenom}
                            onChange={(e) => {
                              setLoginPrenom(e.target.value);
                              if (connexionError) setConnexionError(null);
                            }}
                            placeholder="Ex : Youssef"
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
                        <span>{connecting ? 'Vérification…' : 'Connecter'}</span>
                      </button>
                    </form>
                  </div>
                </div>

                {/* Accès Espace Parent */}
                <div className="mt-5 rounded-2xl bg-indigo-50/70 border border-indigo-200 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-display text-sm font-extrabold text-indigo-950">
                      👨‍👩‍👧 Vous êtes Parent ?
                    </p>
                    <p className="text-xs text-indigo-800/80 mt-0.5">
                      Suivez les progrès et projets de votre enfant avec le Code École + Code Élève.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenParentModal}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold whitespace-nowrap transition-colors shadow-xs"
                  >
                    Accéder à l&apos;Espace Parent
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
