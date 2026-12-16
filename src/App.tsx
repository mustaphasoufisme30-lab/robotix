import { useEffect, useMemo, useRef, useState } from 'react';
import {
  auth,
  clearParentSession,
  clearStudentSession,
  consumeGoogleRedirectResult,
  ensureAssistantFirebaseAuth,
  getFirebaseAuthErrorContext,
  getPendingRequestId,
  getSavedParentId,
  getSavedStudentId,
  onAuthStateChanged,
  saveParentId,
  savePendingRequestId,
  saveStudentId,
  signOutAnonymousIfStudent,
  signOutProf,
  verifyAuthorizedProfUser,
  type User,
} from './firebase';
import { useRobotixData } from './hooks/useRobotixData';
import type { ActiveTab, Lesson, NiveauClasse } from './types';
import {
  clearDemandeRobotixPending,
  deduplicatePendingRequests,
  filterLessonsForStudent,
  filterScratchExercisesForStudent,
  formatFirebaseAuthError,
  markDemandeRobotixPending,
} from './utils/robotixLogic';
import { PortalHomeView } from './components/PortalHomeView';
import { IdentificationView } from './components/IdentificationView';
import { AiAssistantView } from './components/AiAssistantView';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { TopNav } from './components/TopNav';
import { LmsSidebar } from './components/LmsSidebar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { HomeView } from './components/HomeView';
import { LessonsView } from './components/LessonsView';
import { StudioScratchView } from './components/StudioScratchView';
import { AteliersView } from './components/AteliersView';
import { ProfileView } from './components/ProfileView';
import { ProfDashboardView } from './components/ProfDashboardView';
import { ProfAuthModal } from './components/ProfAuthModal';
import { ParentAuthModal } from './components/ParentAuthModal';
import { ParentDashboardView } from './components/ParentDashboardView';
import { Bot, Home } from 'lucide-react';
import { FormationScratchView } from './components/FormationScratchView';
import {
  FormationScratchDropdown,
  type ScratchFormationSection,
} from './components/FormationScratchDropdown';
import { RobotiqueView } from './components/RobotiqueView';
import { useLanguage } from './context/LanguageContext';

export default function App() {
  const { t } = useLanguage();
  const data = useRobotixData();

  const [studentId, setStudentId] = useState<string | null>(() => getSavedStudentId());
  const [parentId, setParentId] = useState<string | null>(() => getSavedParentId());
  const [pendingRequestId, setPendingRequestId] = useState<string | null>(() =>
    getPendingRequestId()
  );
  const [wasRefused, setWasRefused] = useState(false);

  const [profUser, setProfUser] = useState<User | null>(null);
  const [profRole, setProfRole] = useState<'admin' | 'prof' | null>(null);
  const [isProfMode, setIsProfMode] = useState<boolean>(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [profAuthError, setProfAuthError] = useState<string | null>(null);
  const [showParentModal, setShowParentModal] = useState(false);
  const [guestEntryMode, setGuestEntryMode] = useState<
    'portal' | 'student_auth' | 'assistant' | 'formation_scratch' | 'robotique'
  >('portal');
  const [scratchFormationSection, setScratchFormationSection] =
    useState<ScratchFormationSection>('cours');
  const [activeTab, setActiveTab] = useState<ActiveTab>('accueil');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [homeLessonId, setHomeLessonId] = useState<string | null>(null);
  const [scratchPreviewClasse, setScratchPreviewClasse] = useState<NiveauClasse | null>(null);
  const generatedCodeGuardRef = useRef<Set<string>>(new Set());
  const showAuthModalRef = useRef(false);
  showAuthModalRef.current = showAuthModal;

  useEffect(() => {
    let active = true;

    void consumeGoogleRedirectResult().then(async (redirectResult) => {
      if (!active) return;

      if (redirectResult.error) {
        setProfAuthError(
          formatFirebaseAuthError(redirectResult.error, getFirebaseAuthErrorContext(true))
        );
        setShowAuthModal(true);
        return;
      }

      if (redirectResult.user) {
        const roleCheck = await verifyAuthorizedProfUser(redirectResult.user);
        if (!active) return;

        if (!roleCheck.authorized) {
          setProfUser(null);
          setIsProfMode(false);
          setProfAuthError(
            roleCheck.reason ||
              "Accès refusé : ce compte Google n'est pas autorisé comme Professeur sur ROBOTIX."
          );
          setShowAuthModal(true);
          await signOutProf().catch(() => {});
          return;
        }

        setProfUser(redirectResult.user);
        setProfRole(roleCheck.role);
        setIsProfMode(true);
        setShowAuthModal(false);
        setShowParentModal(false);
        setProfAuthError(null);
        setActiveTab('prof');
      }
    });

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      if (!user) {
        setProfUser(null);
        setProfRole(null);
        setIsProfMode(false);
        return;
      }

      // Ne jamais traiter la session anonyme élève/visiteur comme une tentative Professeur
      if (user.isAnonymous) {
        setProfUser(null);
        setProfRole(null);
        setIsProfMode(false);
        return;
      }

      const roleCheck = await verifyAuthorizedProfUser(user);
      if (!active) return;

      if (!roleCheck.authorized) {
        setProfUser(null);
        setProfRole(null);
        setIsProfMode(false);
        setProfAuthError(
          roleCheck.reason ||
            "Accès refusé : ce compte Google n'est pas autorisé comme Professeur sur ROBOTIX."
        );
        if (showAuthModalRef.current) {
          setShowAuthModal(true);
        }
        await signOutProf().catch(() => {});
        return;
      }

      setProfUser(user);
      setProfRole(roleCheck.role);
      const shouldOpenProfTab = showAuthModalRef.current || !getSavedStudentId();
      setIsProfMode(true);
      setShowAuthModal(false);
      setShowParentModal(false);
      setProfAuthError(null);
      if (shouldOpenProfTab) {
        setActiveTab('prof');
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const activeStudent = data.students.find((s) => s.id === studentId) ?? null;
  const activeParent = data.parents.find((p) => p.id === parentId) ?? null;
  const pendingRequest =
    data.requests.find((r) => r.id === pendingRequestId) ?? null;
  const primarySchool = data.schools[0] ?? null;
  const existingStudentCodes = data.students
    .map((s) => s.codeEleve ?? '')
    .filter(Boolean);
  const studentScratchCount =
    activeStudent && !isProfMode
      ? filterScratchExercisesForStudent(
          data.scratchExercises,
          activeStudent,
          primarySchool?.codeEcole
        ).length
      : 0;

  // Synchronisation temps réel : dès que le Prof accepte la demande dans Firestore,
  // l'élève apparaît dans `students` avec le même ID et entre immédiatement !
  useEffect(() => {
    if (!pendingRequestId || data.loading) return;

    const acceptedStudent = data.students.find((s) => s.id === pendingRequestId);
    if (acceptedStudent) {
      saveStudentId(acceptedStudent.id);
      clearDemandeRobotixPending();
      setStudentId(acceptedStudent.id);
      setPendingRequestId(null);
      setWasRefused(false);
      setActiveTab('accueil');
      return;
    }

    const stillPending = data.requests.some((r) => r.id === pendingRequestId);
    if (!stillPending) {
      clearStudentSession();
      clearDemandeRobotixPending();
      setPendingRequestId(null);
      setWasRefused(true);
    }
  }, [pendingRequestId, data.students, data.requests, data.loading]);

  // Si un studentId mémorisé n'existe plus dans Firestore (une fois chargé), retour à l'identification
  useEffect(() => {
    if (studentId && !data.loading && !data.students.some((s) => s.id === studentId)) {
      clearStudentSession();
      setStudentId(null);
    }
  }, [studentId, data.students, data.loading]);

  // Génération sécurisée de codeEleve uniquement lorsqu'un Professeur authentifié est actif
  useEffect(() => {
    if (!isProfMode || !activeStudent || activeStudent.codeEleve) return;
    if (generatedCodeGuardRef.current.has(activeStudent.id)) return;
    generatedCodeGuardRef.current.add(activeStudent.id);
    const codes = data.students.map((s) => s.codeEleve ?? '').filter(Boolean);
    data.ensureStudentCode(activeStudent, codes).catch(() => {
      generatedCodeGuardRef.current.delete(activeStudent.id);
    });
  }, [isProfMode, activeStudent, data.students, data.ensureStudentCode]);

  const handleOpenModeProf = () => {
    if (isProfMode) {
      setActiveTab('prof');
    } else {
      setProfAuthError(null);
      setShowAuthModal(true);
    }
  };

  const handleUnlockProf = () => {
    setIsProfMode(true);
    setShowAuthModal(false);
    setShowParentModal(false);
    setProfAuthError(null);
    setActiveTab('prof');
  };

  const handleProfLogout = async () => {
    try {
      await signOutProf();
    } catch (error) {
      setProfAuthError(formatFirebaseAuthError(error, getFirebaseAuthErrorContext(false)));
    } finally {
      setScratchPreviewClasse(null);
      setIsProfMode(false);
      setGuestEntryMode('portal');
      setActiveTab('accueil');
    }
  };

  const handleOpenLessonFromHome = (lesson: Lesson) => {
    setHomeLessonId(lesson.id);
    setActiveTab('lecons');
  };

  // Assure silencieusement un UID Firebase Auth pour chaque élève connecté
  useEffect(() => {
    if (activeStudent && !isProfMode) {
      void ensureAssistantFirebaseAuth();
    }
  }, [activeStudent?.id, isProfMode]);

  const handleStudentLogout = () => {
    clearStudentSession();
    clearDemandeRobotixPending();
    void signOutAnonymousIfStudent();
    setStudentId(null);
    setPendingRequestId(null);
    setWasRefused(false);
    setHomeLessonId(null);
    setScratchPreviewClasse(null);
    setIsProfMode(false);
    setGuestEntryMode('portal');
    setActiveTab('accueil');
  };

  const handleParentLogout = () => {
    clearParentSession();
    setParentId(null);
    setShowParentModal(false);
  };

  const isAuthenticated = Boolean(activeStudent) || isProfMode;
  const deduplicatedRequests = useMemo(
    () => deduplicatePendingRequests(data.requests),
    [data.requests]
  );
  const pendingRequestsCount = deduplicatedRequests.length;
  const pendingAteliersCount = data.ateliers.filter((a) => a.statut === 'en_attente').length;
  const totalPendingNotifications = pendingRequestsCount + pendingAteliersCount;
  const studentAvailableEvalsCount =
    activeStudent && !isProfMode
      ? data.exercises.filter(
          (ex) =>
            ex.type === 'evaluation' &&
            ex.statut === 'publie' &&
            data.lessons.some(
              (l) =>
                l.id === ex.lessonId &&
                l.statut === 'publie' &&
                !l.masquee &&
                l.classe === activeStudent.classe &&
                (l.groupe === 'Tous' || `Groupe ${l.groupe}` === activeStudent.groupe)
            )
        ).length
      : 0;

  // Écran de chargement initial bref pendant la connexion Firestore
  if (data.loading && !isProfMode) {
    return (
      <div className="min-h-screen bg-[#F7F9FC] flex flex-col items-center justify-center p-6 text-center">
        <div className="text-5xl mb-4">🤖</div>
        <h1 className="robotix-logo-brand text-2xl font-extrabold text-blue-600">ROBOTIX</h1>
        <p className="text-sm text-slate-500 mt-2">{t.loadingSchool}</p>
      </div>
    );
  }

  // 0. ESPACE PARENT (Strictement limité à son unique enfant lié)
  if (activeParent && !isProfMode) {
    return (
      <ParentDashboardView
        parent={activeParent}
        school={primarySchool}
        students={data.students}
        lessons={data.lessons}
        results={data.results}
        scratchProjects={data.scratchProjects}
        ateliers={data.ateliers}
        onLogout={handleParentLogout}
      />
    );
  }

  // 1. PORTAIL D'ACCUEIL PREMIUM -> CHOIX ESPACE ÉLÈVE / PARENT / PROFESSEUR / ASSISTANT IA
  if (!isAuthenticated) {
    return (
      <>
        {guestEntryMode === 'portal' && (
          <PortalHomeView
            school={primarySchool}
            firestoreWarning={data.firestoreWarning}
            mutationError={data.mutationError}
            onDismissMutationError={data.clearMutationError}
            onOpenStudentAuth={() => setGuestEntryMode('student_auth')}
            onOpenParentAuth={() => setShowParentModal(true)}
            onOpenProfAuth={() => {
              setProfAuthError(null);
              setShowAuthModal(true);
            }}
            onOpenAssistant={() => setGuestEntryMode('assistant')}
            onOpenFormationScratch={(section) => {
              setScratchFormationSection(section);
              setGuestEntryMode('formation_scratch');
            }}
            onOpenRobotique={() => setGuestEntryMode('robotique')}
          />
        )}

        {guestEntryMode === 'student_auth' && (
          <IdentificationView
            schools={data.schools}
            students={data.students}
            pendingRequest={pendingRequest}
            wasRefused={wasRefused}
            firestoreWarning={data.firestoreWarning}
            mutationError={data.mutationError}
            onDismissMutationError={data.clearMutationError}
            onBackToPortal={() => setGuestEntryMode('portal')}
            onSubmitRequest={async (payload) => {
              setWasRefused(false);
              const result = await data.createStudentRequest(payload);
              savePendingRequestId(result.requestId);
              markDemandeRobotixPending();
              setPendingRequestId(result.requestId);
              return result;
            }}
            onReconnectValidatedStudent={(existingId) => {
              clearParentSession();
              clearDemandeRobotixPending();
              setParentId(null);
              saveStudentId(existingId);
              setStudentId(existingId);
              setPendingRequestId(null);
              setWasRefused(false);
              setActiveTab('accueil');
            }}
            onResetPending={() => {
              clearStudentSession();
              clearDemandeRobotixPending();
              setPendingRequestId(null);
              setWasRefused(false);
            }}
            onOpenProfModal={() => {
              setProfAuthError(null);
              setShowAuthModal(true);
            }}
            onOpenParentModal={() => setShowParentModal(true)}
          />
        )}

        {guestEntryMode === 'assistant' && (
          <div className="min-h-screen bg-[#F7F9FC] flex flex-col">
            <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/90">
              <div className="max-w-6xl mx-auto px-3 sm:px-6 h-full flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setGuestEntryMode('portal')}
                  className="flex items-center gap-2 text-start shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155EEF] rounded-xl px-1 py-0.5"
                >
                  <span aria-hidden="true" className="text-xl">
                    🤖
                  </span>
                  <span className="font-display text-base sm:text-lg font-extrabold text-[#102A63] whitespace-nowrap">
                    {t.portalBrandName}
                  </span>
                </button>
                <LanguageSwitcher compact />
              </div>
            </header>
            <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6">
              <AiAssistantView
                lessons={data.lessons}
                aiQuotaConfig={data.aiQuotaConfig}
                studentAiQuotas={data.studentAiQuotas}
                onBackHome={() => setGuestEntryMode('portal')}
              />
            </main>
          </div>
        )}

        {guestEntryMode === 'formation_scratch' && (
          <div className="min-h-screen bg-[#F3F8FF] flex flex-col">
            <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-blue-100/90 shadow-2xs">
              <div className="max-w-[1220px] mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={() => setGuestEntryMode('portal')}
                  className="flex items-center gap-2 text-start shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1665E8] rounded-xl px-1 py-0.5"
                >
                  <span className="font-display leading-[1.08] flex flex-col">
                    <span className="text-[13px] sm:text-[15px] font-extrabold text-[#0D2D6B] whitespace-nowrap">
                      {t.portalBrandLine1}
                    </span>
                    <span className="text-[14px] sm:text-[16px] font-extrabold text-[#1665E8] whitespace-nowrap">
                      {t.portalBrandLine2}
                    </span>
                  </span>
                </button>

                <div className="flex items-center gap-2 sm:gap-3">
                  <div className="hidden md:flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setGuestEntryMode('portal')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold text-[#0D2D6B] hover:text-[#1665E8] hover:bg-blue-50/70 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{t.navAccueil}</span>
                    </button>
                    <FormationScratchDropdown
                      variant="portal"
                      align="end"
                      isActive
                      activeSection={scratchFormationSection}
                      onSelectSection={(sec) => setScratchFormationSection(sec)}
                    />
                    <button
                      type="button"
                      data-testid="nav-robotique-btn"
                      onClick={() => setGuestEntryMode('robotique')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold text-[#0D2D6B] hover:text-[#1665E8] hover:bg-blue-50/70 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Bot className="w-4 h-4 text-[#0EA5E9] shrink-0" aria-hidden="true" />
                      <span>{t.navRobotique}</span>
                    </button>
                  </div>
                  <div className="hidden sm:block">
                    <LanguageSwitcher variant="portal" order={['fr', 'en', 'ar']} />
                  </div>
                  <div className="sm:hidden">
                    <LanguageSwitcher compact order={['fr', 'en', 'ar']} />
                  </div>
                </div>
              </div>

              <nav
                aria-label="Menu mobile Formation Scratch et Robotique"
                className="md:hidden border-t border-blue-50 px-3 py-1.5 flex items-center justify-center flex-wrap gap-2 bg-slate-50/60"
              >
                <button
                  type="button"
                  onClick={() => setGuestEntryMode('portal')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-extrabold text-[#0D2D6B] hover:text-[#1665E8] bg-white border border-slate-200 whitespace-nowrap"
                >
                  <span>{t.navAccueil}</span>
                </button>
                <FormationScratchDropdown
                  variant="portal"
                  align="center"
                  isActive
                  activeSection={scratchFormationSection}
                  onSelectSection={(sec) => setScratchFormationSection(sec)}
                />
                <button
                  type="button"
                  data-testid="nav-robotique-btn-mobile"
                  onClick={() => setGuestEntryMode('robotique')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-extrabold text-[#0D2D6B] bg-white border border-slate-200 whitespace-nowrap"
                >
                  <Bot className="w-3.5 h-3.5 text-[#0EA5E9] shrink-0" aria-hidden="true" />
                  <span>{t.navRobotique}</span>
                </button>
              </nav>
            </header>

            <main className="flex-1 max-w-[1220px] w-full mx-auto px-3 sm:px-6 py-6">
              <FormationScratchView
                initialSection={scratchFormationSection}
                school={primarySchool}
                onBackHome={() => setGuestEntryMode('portal')}
              />
            </main>
          </div>
        )}

        {guestEntryMode === 'robotique' && (
          <div className="min-h-screen bg-[#F3F8FF] flex flex-col">
            <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-blue-100/90 shadow-2xs">
              <div className="max-w-[1220px] mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={() => setGuestEntryMode('portal')}
                  className="flex items-center gap-2 text-start shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1665E8] rounded-xl px-1 py-0.5"
                >
                  <span className="font-display leading-[1.08] flex flex-col">
                    <span className="text-[13px] sm:text-[15px] font-extrabold text-[#0D2D6B] whitespace-nowrap">
                      {t.portalBrandLine1}
                    </span>
                    <span className="text-[14px] sm:text-[16px] font-extrabold text-[#1665E8] whitespace-nowrap">
                      {t.portalBrandLine2}
                    </span>
                  </span>
                </button>

                <div className="flex items-center gap-2 sm:gap-3">
                  <div className="hidden md:flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setGuestEntryMode('portal')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold text-[#0D2D6B] hover:text-[#1665E8] hover:bg-blue-50/70 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{t.navAccueil}</span>
                    </button>
                    <FormationScratchDropdown
                      variant="portal"
                      align="end"
                      activeSection={scratchFormationSection}
                      onSelectSection={(sec) => {
                        setScratchFormationSection(sec);
                        setGuestEntryMode('formation_scratch');
                      }}
                    />
                    <button
                      type="button"
                      data-testid="nav-robotique-btn"
                      onClick={() => setGuestEntryMode('robotique')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold text-[#0284C7] bg-sky-50 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Bot className="w-4 h-4 text-[#0EA5E9] shrink-0" aria-hidden="true" />
                      <span>{t.navRobotique}</span>
                    </button>
                  </div>
                  <div className="hidden sm:block">
                    <LanguageSwitcher variant="portal" order={['fr', 'en', 'ar']} />
                  </div>
                  <div className="sm:hidden">
                    <LanguageSwitcher compact order={['fr', 'en', 'ar']} />
                  </div>
                </div>
              </div>

              <nav
                aria-label="Menu mobile Formation Scratch et Robotique"
                className="md:hidden border-t border-blue-50 px-3 py-1.5 flex items-center justify-center flex-wrap gap-2 bg-slate-50/60"
              >
                <button
                  type="button"
                  onClick={() => setGuestEntryMode('portal')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-extrabold text-[#0D2D6B] hover:text-[#1665E8] bg-white border border-slate-200 whitespace-nowrap"
                >
                  <span>{t.navAccueil}</span>
                </button>
                <FormationScratchDropdown
                  variant="portal"
                  align="center"
                  activeSection={scratchFormationSection}
                  onSelectSection={(sec) => {
                    setScratchFormationSection(sec);
                    setGuestEntryMode('formation_scratch');
                  }}
                />
                <button
                  type="button"
                  data-testid="nav-robotique-btn-mobile"
                  onClick={() => setGuestEntryMode('robotique')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-extrabold text-[#0284C7] bg-sky-50 border border-sky-200 whitespace-nowrap"
                >
                  <Bot className="w-3.5 h-3.5 text-[#0EA5E9] shrink-0" aria-hidden="true" />
                  <span>{t.navRobotique}</span>
                </button>
              </nav>
            </header>

            <main className="flex-1 max-w-[1220px] w-full mx-auto px-3 sm:px-6 py-6">
              <RobotiqueView
                school={primarySchool}
                onBackHome={() => setGuestEntryMode('portal')}
              />
            </main>
          </div>
        )}

        {showAuthModal && (
          <ProfAuthModal
            initialError={profAuthError}
            onSuccess={handleUnlockProf}
            onClose={() => {
              setProfAuthError(null);
              setShowAuthModal(false);
            }}
          />
        )}
        {showParentModal && (
          <ParentAuthModal
            schools={data.schools}
            students={data.students}
            parents={data.parents}
            onLinkParent={data.linkParentToStudent}
            onParentAuthenticated={(newParentId) => {
              saveParentId(newParentId);
              setParentId(newParentId);
              setStudentId(null);
              setPendingRequestId(null);
              setShowParentModal(false);
            }}
            onClose={() => setShowParentModal(false)}
          />
        )}
      </>
    );
  }

  // 2. APPLICATION PRINCIPALE (Navigation LMS Sidebar Desktop + Bottom Nav Mobile + Vues)
  const handleSelectTab = (tab: ActiveTab) => {
    setHomeLessonId(null);
    if (tab !== 'scratch') setScratchPreviewClasse(null);
    setActiveTab(tab);
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] flex flex-col">
      <TopNav
        activeTab={activeTab}
        scratchFormationSection={scratchFormationSection}
        onSelectTab={handleSelectTab}
        onSelectScratchFormation={(section) => {
          setScratchFormationSection(section);
          setActiveTab('formation_scratch');
        }}
        student={activeStudent}
        onLogoutStudent={handleStudentLogout}
        isProfMode={isProfMode}
        pendingCount={totalPendingNotifications}
        pendingRequestsCount={pendingRequestsCount}
        pendingAteliersCount={pendingAteliersCount}
        availableEvaluationsCount={studentAvailableEvalsCount}
        onClickModeProf={() => {
          setScratchPreviewClasse(null);
          handleOpenModeProf();
        }}
      />

      <div className="flex-1 flex min-w-0">
        <LmsSidebar
          activeTab={activeTab}
          scratchFormationSection={scratchFormationSection}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
          onSelectTab={handleSelectTab}
          onSelectScratchFormation={(section) => {
            setScratchFormationSection(section);
            setActiveTab('formation_scratch');
          }}
          student={activeStudent}
          isProfMode={isProfMode}
          pendingCount={totalPendingNotifications}
          scratchCount={studentScratchCount}
        />

        <div className="flex-1 min-w-0 flex flex-col">
          <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-6 pt-5 sm:pt-7 pb-20 lg:pb-8">
        {data.firestoreWarning && (
          <div
            role="alert"
            className="mb-6 rounded-2xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900"
          >
            <strong>⚠️ Firestore :</strong> {data.firestoreWarning}
          </div>
        )}

        {data.mutationError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm font-semibold text-rose-800 flex items-center justify-between gap-3"
          >
            <span>⚠️ {data.mutationError}</span>
            <button
              type="button"
              onClick={data.clearMutationError}
              className="px-2.5 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-900 text-xs font-bold shrink-0"
            >
              OK
            </button>
          </div>
        )}

        {activeTab === 'accueil' && (
          <HomeView
            student={activeStudent}
            school={primarySchool}
            lessons={data.lessons}
            results={data.results}
            ateliers={data.ateliers}
            scratchProjects={data.scratchProjects}
            isProfMode={isProfMode}
            onNavigate={(tab) => setActiveTab(tab)}
            onOpenLessonFromHome={handleOpenLessonFromHome}
          />
        )}

        {activeTab === 'lecons' && (
          <LessonsView
            lessons={data.lessons}
            exercises={data.exercises}
            results={data.results}
            student={activeStudent}
            school={primarySchool}
            isProfMode={isProfMode}
            initialLessonId={homeLessonId}
            onBackToHome={() => {
              setHomeLessonId(null);
              setActiveTab('accueil');
            }}
            onClearInitialLesson={() => setHomeLessonId(null)}
            onCreateLesson={data.createLesson}
            onUpdateLesson={data.updateLesson}
            onDeleteLesson={data.deleteLesson}
            onSaveExercise={data.saveExerciseDoc}
            onDeleteExercise={data.deleteExerciseDoc}
            onRecordResult={data.recordQuizResult}
          />
        )}

        {activeTab === 'scratch' && (
          <StudioScratchView
            scratchExercises={data.scratchExercises}
            scratchProjects={data.scratchProjects}
            student={activeStudent}
            school={primarySchool}
            isProfMode={isProfMode}
            previewClasse={scratchPreviewClasse}
            onExitStudentPreview={() => {
              setScratchPreviewClasse(null);
              setActiveTab('prof');
            }}
            onSaveProject={data.saveScratchProject}
            onCreateScratchExercise={data.createScratchExercise}
            onDeleteScratchExercise={data.deleteScratchExercise}
          />
        )}

        {activeTab === 'formation_scratch' && (
          <FormationScratchView
            initialSection={scratchFormationSection}
            student={activeStudent}
            school={primarySchool}
            onBackHome={() => setActiveTab('accueil')}
          />
        )}

        {activeTab === 'robotique' && (
          <RobotiqueView
            student={activeStudent}
            school={primarySchool}
            onBackHome={() => setActiveTab('accueil')}
          />
        )}

        {activeTab === 'ateliers' && (
          <AteliersView
            ateliers={data.ateliers}
            student={activeStudent}
            isProfMode={isProfMode}
            onCreateAtelier={data.createAtelier}
            onToggleLike={data.toggleAtelierLike}
            onToggleProjetSemaine={(atelier) =>
              data.toggleProjetSemaine(atelier, data.students)
            }
            onDeleteAtelier={data.deleteAtelier}
          />
        )}

        {activeTab === 'assistant' && (
          <AiAssistantView
            student={activeStudent}
            isProfMode={isProfMode}
            aiQuotaConfig={data.aiQuotaConfig}
            studentAiQuotas={data.studentAiQuotas}
            lessons={
              activeStudent && !isProfMode
                ? filterLessonsForStudent(
                    data.lessons,
                    activeStudent,
                    primarySchool?.codeEcole
                  ).filter((l) => l.statut === 'publie')
                : data.lessons
            }
          />
        )}

        {activeTab === 'profil' && (
          <ProfileView
            student={activeStudent}
            results={data.results}
            lessons={data.lessons}
            ateliers={data.ateliers}
            scratchProjects={data.scratchProjects}
            scratchCount={studentScratchCount}
            onOpenScratch={() => setActiveTab('scratch')}
            onSwitchStudent={handleStudentLogout}
          />
        )}

        {activeTab === 'prof' && isProfMode && (
          <ProfDashboardView
            profEmail={profUser?.email ?? null}
            isAdmin={profRole === 'admin'}
            schools={data.schools}
            requests={data.requests}
            students={data.students}
            parents={data.parents}
            lessons={data.lessons}
            results={data.results}
            ateliers={data.ateliers}
            scratchExercises={data.scratchExercises}
            scratchProjects={data.scratchProjects}
            aiQuotaConfig={data.aiQuotaConfig}
            studentAiQuotas={data.studentAiQuotas}
            onSaveGlobalAiDailyLimit={data.saveGlobalAiDailyLimit}
            onSaveStudentAiCustomLimit={data.saveStudentAiCustomLimit}
            onSaveSchool={data.saveSchool}
            onAcceptRequest={(req, duplicateIds) =>
              data.acceptStudentRequest(req, existingStudentCodes, duplicateIds)
            }
            onRefuseRequest={(reqId, duplicateIds) =>
              data.refuseStudentRequest(reqId, duplicateIds)
            }
            onDeleteStudent={data.deleteStudent}
            onAddResult={data.addManualResult}
            onUpdateResultScore={data.updateResultScore}
            onDeleteResult={data.deleteResult}
            onRegenerateStudentCode={(st) =>
              data.regenerateStudentCode(st, existingStudentCodes)
            }
            onPublishAtelier={(atelier) =>
              data.publishAtelier(atelier, data.students)
            }
            onDeleteAtelier={data.deleteAtelier}
            onToggleProjetSemaine={(atelier) =>
              data.toggleProjetSemaine(atelier, data.students)
            }
            onCreateScratchExercise={data.createScratchExercise}
            onDeleteScratchExercise={data.deleteScratchExercise}
            onReviewScratchProject={data.reviewScratchProject}
            onDeleteScratchProject={data.deleteScratchProject}
            onPreviewScratchAsStudent={(classe) => {
              setScratchPreviewClasse(classe);
              setActiveTab('scratch');
            }}
            onExitProfMode={handleProfLogout}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-auto mb-14 lg:mb-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            🤖 <span className="robotix-logo-brand font-extrabold text-[#155EEF]">ROBOTIX</span> ·{' '}
            {primarySchool?.nomEcole || t.footerSchoolFallback}
          </span>
          <span>{t.footerCopyright}</span>
        </div>
      </footer>
        </div>
      </div>

      <MobileBottomNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        scratchCount={studentScratchCount}
      />

      {showAuthModal && (
        <ProfAuthModal
          initialError={profAuthError}
          onSuccess={handleUnlockProf}
          onClose={() => {
            setProfAuthError(null);
            setShowAuthModal(false);
          }}
        />
      )}
    </div>
  );
}
