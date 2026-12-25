import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  auth,
  clearParentSession,
  clearStudentSession,
  consumeGoogleRedirectResult,
  getFirebaseAuthErrorContext,
  getPendingRequestId,
  getSavedParentId,
  onAuthStateChanged,
  saveParentId,
  savePendingRequestId,
  signOutProf,
  verifyAuthorizedProfUser,
  type User,
} from './firebase';
import { useRobotixData } from './hooks/useRobotixData';
import { StudentProfMessageModal } from './components/StudentProfMessageModal';
import { useSeoMetadata } from './hooks/useSeoMetadata';
import type { ActiveTab, Lesson, NiveauClasse, StudentAuthProfile } from './types';
import {
  clearDemandeRobotixPending,
  computeStudentStatsAndBadges,
  deduplicatePendingRequests,
  filterLessonsForStudent,
  filterScratchExercisesForStudent,
  formatFirebaseAuthError,
  markDemandeRobotixPending,
} from './utils/robotixLogic';
import {
  PRIMAIRE_JEUX_PATH,
  buildPrimaireJeuPath,
  extractPrimaireJeuSlug,
  isAnyPrimaireJeuxRoute,
  isPrimaireJeuxPath,
} from './utils/primaireJeuxConfig';
import type { GameSlug } from './games/engine/types';
import { computeGameAccess } from './games/engine/unlockLogic';
import {
  buildPathForRouteAndLang,
  normalizePathname,
  parsePublicRoute,
  resolveGuestStateForRoute,
  type PublicRouteId,
} from './utils/seoConfig';
import type { AppLang } from './utils/i18n';
import { PortalHomeView } from './components/PortalHomeView';
import { IdentificationView } from './components/IdentificationView';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { TopNav } from './components/TopNav';
import { LmsSidebar } from './components/LmsSidebar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { HomeView } from './components/HomeView';
import { ProfAuthModal } from './components/ProfAuthModal';
import { ParentAuthModal } from './components/ParentAuthModal';
import { Bot, Home } from 'lucide-react';
import {
  FormationScratchDropdown,
  type ScratchFormationSection,
} from './components/FormationScratchDropdown';
import type { RobotiqueSubView } from './components/RobotiqueView';
import { useLanguage } from './context/LanguageContext';

const ConcoursView = lazy(() =>
  import('./components/ConcoursView').then((m) => ({ default: m.ConcoursView }))
);
const AiAssistantView = lazy(() =>
  import('./components/AiAssistantView').then((m) => ({ default: m.AiAssistantView }))
);
const LessonsView = lazy(() =>
  import('./components/LessonsView').then((m) => ({ default: m.LessonsView }))
);
const StudioScratchView = lazy(() =>
  import('./components/StudioScratchView').then((m) => ({ default: m.StudioScratchView }))
);
const AteliersView = lazy(() =>
  import('./components/AteliersView').then((m) => ({ default: m.AteliersView }))
);
const ProfileView = lazy(() =>
  import('./components/ProfileView').then((m) => ({ default: m.ProfileView }))
);
const ProfDashboardView = lazy(() =>
  import('./components/ProfDashboardView').then((m) => ({ default: m.ProfDashboardView }))
);
const ParentDashboardView = lazy(() =>
  import('./components/ParentDashboardView').then((m) => ({ default: m.ParentDashboardView }))
);
const FormationScratchView = lazy(() =>
  import('./components/FormationScratchView').then((m) => ({ default: m.FormationScratchView }))
);
const RobotiqueView = lazy(() =>
  import('./components/RobotiqueView').then((m) => ({ default: m.RobotiqueView }))
);
const ContactView = lazy(() =>
  import('./components/ContactView').then((m) => ({ default: m.ContactView }))
);
const NotFoundView = lazy(() =>
  import('./components/NotFoundView').then((m) => ({ default: m.NotFoundView }))
);
const PrimaireJeuxView = lazy(() =>
  import('./components/PrimaireJeuxView').then((m) => ({ default: m.PrimaireJeuxView }))
);
const PrimaireGameRouter = lazy(() =>
  import('./games/PrimaireGameRouter').then((m) => ({ default: m.PrimaireGameRouter }))
);

function RouteLoadingFallback() {
  return (
    <div className="min-h-[45vh] flex flex-col items-center justify-center p-8 text-center">
      <div className="w-8 h-8 rounded-full border-3 border-blue-200 border-t-[#1665E8] animate-spin mb-3" />
      <p className="text-sm font-bold text-slate-500">Chargement…</p>
    </div>
  );
}

export default function App() {
  const { lang, setLang, t } = useLanguage();

  const initialParsedRoute = useMemo(() => {
    if (typeof window === 'undefined') return parsePublicRoute('/');
    return parsePublicRoute(window.location.pathname);
  }, []);

  const initialGuestState = useMemo(
    () => resolveGuestStateForRoute(initialParsedRoute.routeId ?? 'home'),
    [initialParsedRoute.routeId]
  );

  const initialPrivatePath =
    typeof window !== 'undefined' ? normalizePathname(window.location.pathname) : '/';

  const [studentId, setStudentId] = useState<string | null>(null);
  const [studentSessionToken, setStudentSessionToken] = useState<string | null>(null);
  const [studentAuthProfile, setStudentAuthProfile] = useState<StudentAuthProfile | null>(null);
  const [parentId, setParentId] = useState<string | null>(() => getSavedParentId());
  const [pendingRequestId, setPendingRequestId] = useState<string | null>(() =>
    getPendingRequestId()
  );
  const [wasRefused, setWasRefused] = useState(false);

  const [profUser, setProfUser] = useState<User | null>(null);
  const [profRole, setProfRole] = useState<'admin' | 'prof' | null>(null);
  const [isProfMode, setIsProfMode] = useState<boolean>(false);

  const [isConcoursRoute, setIsConcoursRoute] = useState<boolean>(
    () => initialParsedRoute.routeId === 'concours'
  );

  const data = useRobotixData({
    activeStudentId: studentId,
    isProfAuthenticated: isProfMode,
    activeParentId: parentId,
    includeLeaderboard: isConcoursRoute,
  });
  const [showAuthModal, setShowAuthModal] = useState<boolean>(
    () => initialPrivatePath === '/espace-prof' || initialPrivatePath === '/admin'
  );
  const [profAuthError, setProfAuthError] = useState<string | null>(null);
  const [showParentModal, setShowParentModal] = useState<boolean>(
    () => initialPrivatePath === '/espace-parent'
  );

  const [activePublicRoute, setActivePublicRoute] = useState<PublicRouteId>(
    () => initialParsedRoute.routeId ?? 'home'
  );
  const [isNotFoundRoute, setIsNotFoundRoute] = useState<boolean>(
    () => initialParsedRoute.isNotFound && !isAnyPrimaireJeuxRoute(initialPrivatePath)
  );
  const [guestEntryMode, setGuestEntryMode] = useState<
    'portal' | 'student_auth' | 'formation_scratch' | 'robotique' | 'contact'
  >(() => {
    if (initialPrivatePath === '/espace-eleve' || initialPrivatePath === '/connexion') {
      return 'student_auth';
    }
    if (initialGuestState.mode === 'concours') return 'portal';
    return initialGuestState.mode;
  });
  const [isPrimaireJeuxRoute, setIsPrimaireJeuxRoute] = useState<boolean>(() =>
    isAnyPrimaireJeuxRoute(initialPrivatePath)
  );
  const [activeJeuSlug, setActiveJeuSlug] = useState<GameSlug | null>(() =>
    extractPrimaireJeuSlug(initialPrivatePath)
  );
  const [returnToJeuxAfterLogin, setReturnToJeuxAfterLogin] = useState<boolean>(false);
  const [scratchFormationSection, setScratchFormationSection] =
    useState<ScratchFormationSection>(() => initialGuestState.scratchSection ?? 'cours');
  const [robotiqueSection, setRobotiqueSection] = useState<RobotiqueSubView>(
    () => initialGuestState.robotiqueSection ?? 'home'
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>('accueil');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [homeLessonId, setHomeLessonId] = useState<string | null>(null);
  const [scratchPreviewClasse, setScratchPreviewClasse] = useState<NiveauClasse | null>(null);
  const generatedCodeGuardRef = useRef<Set<string>>(new Set());
  const showAuthModalRef = useRef(false);
  showAuthModalRef.current = showAuthModal;
  const langRef = useRef<AppLang>(lang);
  langRef.current = lang;

  const navigatePublicRoute = (routeId: PublicRouteId, overrideLang?: AppLang) => {
    const targetLang = overrideLang ?? langRef.current;
    const nextPath = buildPathForRouteAndLang(routeId, targetLang);
    if (typeof window !== 'undefined' && window.location.pathname !== nextPath) {
      window.history.pushState(null, '', nextPath);
    }
    setIsNotFoundRoute(false);
    setIsPrimaireJeuxRoute(false);
    setActiveJeuSlug(null);
    setActivePublicRoute(routeId);
    const resolved = resolveGuestStateForRoute(routeId);
    if (resolved.mode === 'concours') {
      setIsConcoursRoute(true);
    } else {
      setIsConcoursRoute(false);
      setGuestEntryMode(resolved.mode);
      if (resolved.scratchSection) setScratchFormationSection(resolved.scratchSection);
      if (resolved.robotiqueSection) setRobotiqueSection(resolved.robotiqueSection);
    }
    if (typeof window !== 'undefined') {
      window.scrollTo(0, 0);
    }
  };

  useEffect(() => {
    const handlePopState = () => {
      const nextSlug = extractPrimaireJeuSlug(window.location.pathname);
      if (nextSlug) {
        setIsNotFoundRoute(false);
        setIsConcoursRoute(false);
        setIsPrimaireJeuxRoute(true);
        setActiveJeuSlug(nextSlug);
        return;
      }
      if (isPrimaireJeuxPath(window.location.pathname)) {
        setIsNotFoundRoute(false);
        setIsConcoursRoute(false);
        setIsPrimaireJeuxRoute(true);
        setActiveJeuSlug(null);
        return;
      }

      const parsed = parsePublicRoute(window.location.pathname);
      if (parsed.matched && parsed.routeId) {
        setIsNotFoundRoute(false);
        setIsPrimaireJeuxRoute(false);
        setActivePublicRoute(parsed.routeId);
        if (parsed.lang !== langRef.current) {
          setLang(parsed.lang);
        }
        const resolved = resolveGuestStateForRoute(parsed.routeId);
        if (resolved.mode === 'concours') {
          setIsConcoursRoute(true);
        } else {
          setIsConcoursRoute(false);
          setGuestEntryMode(resolved.mode);
          if (resolved.scratchSection) setScratchFormationSection(resolved.scratchSection);
          if (resolved.robotiqueSection) setRobotiqueSection(resolved.robotiqueSection);
        }
        return;
      }

      if (parsed.isPrivateRoute) {
        setIsNotFoundRoute(false);
        setIsConcoursRoute(false);
        setIsPrimaireJeuxRoute(false);
        const norm = normalizePathname(window.location.pathname);
        if (norm === '/espace-parent') {
          setGuestEntryMode('portal');
          setShowParentModal(true);
        } else if (norm === '/espace-prof' || norm === '/admin') {
          setGuestEntryMode('portal');
          setShowAuthModal(true);
        } else {
          setGuestEntryMode('student_auth');
        }
        return;
      }

      setIsConcoursRoute(false);
      setIsPrimaireJeuxRoute(false);
      setIsNotFoundRoute(true);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [setLang]);

  const openConcoursPage = () => {
    navigatePublicRoute('concours');
  };

  const closeConcoursPage = () => {
    navigatePublicRoute('home');
  };

  const openPrimaireJeuxPage = () => {
    if (typeof window !== 'undefined' && window.location.pathname !== PRIMAIRE_JEUX_PATH) {
      window.history.pushState(null, '', PRIMAIRE_JEUX_PATH);
    }
    setIsNotFoundRoute(false);
    setIsConcoursRoute(false);
    setIsPrimaireJeuxRoute(true);
    setActiveJeuSlug(null);
    if (typeof window !== 'undefined') {
      window.scrollTo(0, 0);
    }
  };

  const openPrimaireJeuPlay = (slug: GameSlug) => {
    const targetPath = buildPrimaireJeuPath(slug);
    if (typeof window !== 'undefined' && window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
    setIsNotFoundRoute(false);
    setIsConcoursRoute(false);
    setIsPrimaireJeuxRoute(true);
    setActiveJeuSlug(slug);
    if (typeof window !== 'undefined') {
      window.scrollTo(0, 0);
    }
  };

  const closePrimaireJeuxPage = () => {
    setIsPrimaireJeuxRoute(false);
    setActiveJeuSlug(null);
    setReturnToJeuxAfterLogin(false);
    if (isProfMode) {
      if (typeof window !== 'undefined' && window.location.pathname !== '/') {
        window.history.pushState(null, '', '/');
      }
      setActiveTab('prof');
      if (typeof window !== 'undefined') {
        window.scrollTo(0, 0);
      }
      return;
    }
    if (activeStudent && studentSessionToken) {
      if (typeof window !== 'undefined' && window.location.pathname !== '/') {
        window.history.pushState(null, '', '/');
      }
      setActiveTab('accueil');
      if (typeof window !== 'undefined') {
        window.scrollTo(0, 0);
      }
      return;
    }
    navigatePublicRoute('home');
  };

  const openLoginFromPrimaireJeux = () => {
    setReturnToJeuxAfterLogin(true);
    setIsPrimaireJeuxRoute(false);
    setActiveJeuSlug(null);
    setGuestEntryMode('student_auth');
    if (typeof window !== 'undefined') {
      window.scrollTo(0, 0);
    }
  };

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
      const shouldOpenProfTab = showAuthModalRef.current || !studentId;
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

  const activeStudent =
    (data.activeStudentProfile && data.activeStudentProfile.id === studentId
      ? data.activeStudentProfile
      : null) ??
    data.students.find((s) => s.id === studentId) ??
    null;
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

  // Vérification ponctuelle si une demande en attente a été acceptée ou refusée (sans onSnapshot global)
  useEffect(() => {
    if (!pendingRequestId || data.loading || isProfMode) return;
    if (data.students.some((s) => s.id === pendingRequestId)) {
      clearStudentSession();
      clearDemandeRobotixPending();
      setPendingRequestId(null);
      setWasRefused(false);
      setGuestEntryMode('student_auth');
    }
  }, [pendingRequestId, data.students, data.loading, isProfMode]);

  // Si un élève connecté n'existe plus dans le profil live/chargé, retour à l'identification
  useEffect(() => {
    if (
      studentId &&
      !data.loading &&
      !isProfMode &&
      data.students.length > 0 &&
      !data.activeStudentProfile &&
      !data.students.some((s) => s.id === studentId)
    ) {
      clearStudentSession();
      setStudentId(null);
      setStudentSessionToken(null);
      setStudentAuthProfile(null);
    }
  }, [studentId, data.students, data.activeStudentProfile, data.loading, isProfMode]);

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
      setActiveTab('accueil');
      navigatePublicRoute('home');
    }
  };

  const handleOpenLessonFromHome = (lesson: Lesson) => {
    setHomeLessonId(lesson.id);
    setActiveTab('lecons');
  };

  const handleStudentLogout = () => {
    clearStudentSession();
    clearDemandeRobotixPending();
    setStudentId(null);
    setStudentSessionToken(null);
    setStudentAuthProfile(null);
    setPendingRequestId(null);
    setWasRefused(false);
    setHomeLessonId(null);
    setScratchPreviewClasse(null);
    setIsProfMode(false);
    setActiveTab('accueil');
    navigatePublicRoute('home');
  };

  const handleParentLogout = () => {
    clearParentSession();
    setParentId(null);
    setShowParentModal(false);
    navigatePublicRoute('home');
  };

  const isStudentForceCodeChange = Boolean(
    activeStudent &&
      (studentAuthProfile?.mustChangeCodeSecret ||
        studentAuthProfile?.mustChangeCode ||
        studentAuthProfile?.tempCode)
  );
  const isAuthenticated =
    (Boolean(activeStudent) && Boolean(studentSessionToken) && !isStudentForceCodeChange) ||
    isProfMode;
  const isPrivateViewActive =
    isAuthenticated ||
    Boolean(activeParent) ||
    guestEntryMode === 'student_auth' ||
    isPrimaireJeuxRoute ||
    showAuthModal ||
    showParentModal;

  const activeStudentTotalXp = useMemo(() => {
    if (!activeStudent) return 0;
    return computeStudentStatsAndBadges(
      activeStudent,
      data.results,
      data.ateliers,
      data.scratchProjects
    ).totalPoints;
  }, [activeStudent, data.results, data.ateliers, data.scratchProjects]);

  // Synchronise la langue dans l'URL uniquement lors d'un changement explicite sur les routes publiques
  const isFirstLangSyncRef = useRef(true);
  useEffect(() => {
    if (isFirstLangSyncRef.current) {
      isFirstLangSyncRef.current = false;
      return;
    }
    if (typeof window === 'undefined' || isPrivateViewActive || isNotFoundRoute) {
      return;
    }
    const nextPath = buildPathForRouteAndLang(activePublicRoute, lang);
    if (window.location.pathname !== nextPath) {
      window.history.replaceState(null, '', nextPath);
    }
  }, [lang, activePublicRoute, isPrivateViewActive, isNotFoundRoute]);

  useSeoMetadata({
    routeId: isConcoursRoute ? 'concours' : activePublicRoute,
    lang,
    isPrivate: isPrivateViewActive && !isConcoursRoute && !isPrimaireJeuxRoute,
    isNotFound: isNotFoundRoute && !isPrivateViewActive && !isConcoursRoute && !isPrimaireJeuxRoute,
  });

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

  // Écran de chargement uniquement pour les sessions élève/parent sauvegardées (afin de ne jamais bloquer le LCP/SEO public)
  const hasStoredSession = Boolean(studentId || parentId || pendingRequestId);
  if (data.loading && !isProfMode && hasStoredSession) {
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
      <Suspense fallback={<RouteLoadingFallback />}>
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
      </Suspense>
    );
  }

  if (isPrimaireJeuxRoute && !isStudentForceCodeChange) {
    const loggedStudent = activeStudent && studentSessionToken ? activeStudent : null;
    if (activeJeuSlug) {
      const targetSetting = data.primaireJeuxSettings[activeJeuSlug];
      const access = computeGameAccess(
        targetSetting,
        loggedStudent ? activeStudentTotalXp : null,
        isProfMode
      );
      if (access.unlocked) {
        return (
          <Suspense fallback={<RouteLoadingFallback />}>
            <PrimaireGameRouter
              gameId={activeJeuSlug}
              studentId={loggedStudent?.id ?? null}
              onExitToHub={openPrimaireJeuxPage}
            />
          </Suspense>
        );
      }
    }
    return (
      <Suspense fallback={<RouteLoadingFallback />}>
        <PrimaireJeuxView
          student={loggedStudent}
          studentTotalXp={activeStudentTotalXp}
          jeuxSettings={data.primaireJeuxSettings}
          isProfMode={isProfMode}
          onPlayGame={openPrimaireJeuPlay}
          onBackHome={closePrimaireJeuxPage}
          onRequestLogin={openLoginFromPrimaireJeux}
        />
      </Suspense>
    );
  }

  if (isConcoursRoute) {
    const concoursStudents =
      data.leaderboardStudents.length > 0 ? data.leaderboardStudents : data.students;
    const concoursResults =
      data.leaderboardStudents.length > 0 ? data.leaderboardResults : data.results;
    return (
      <Suspense fallback={<RouteLoadingFallback />}>
        <ConcoursView
          school={primarySchool}
          students={concoursStudents}
          results={concoursResults}
          loading={data.leaderboardLoading && concoursStudents.length === 0}
          errorMessage={concoursStudents.length === 0 ? data.leaderboardError : null}
          onRetry={data.refreshLeaderboard}
          onBackHome={closeConcoursPage}
        />
      </Suspense>
    );
  }

  if (isNotFoundRoute && !isAuthenticated) {
    return (
      <Suspense fallback={<RouteLoadingFallback />}>
        <NotFoundView onNavigateRoute={(routeId) => navigatePublicRoute(routeId)} />
      </Suspense>
    );
  }

  // 1. PORTAIL D'ACCUEIL PREMIUM -> CHOIX ESPACE ÉLÈVE / PARENT / PROFESSEUR / CONCOURS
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
            onOpenConcours={openConcoursPage}
            onOpenFormationScratch={(section) => {
              navigatePublicRoute(section === 'exercices' ? 'exercices_scratch' : 'cours_scratch');
            }}
            onOpenRobotique={() => navigatePublicRoute('robotique_thymio')}
            onOpenPrimaireJeux={openPrimaireJeuxPage}
            onOpenPublicRoute={(routeId) => navigatePublicRoute(routeId)}
          />
        )}

        {guestEntryMode === 'contact' && (
          <Suspense fallback={<RouteLoadingFallback />}>
            <ContactView
              school={primarySchool}
              onBackHome={() => navigatePublicRoute('home')}
            />
          </Suspense>
        )}

        {(guestEntryMode === 'student_auth' || isStudentForceCodeChange) && (
          <IdentificationView
            schools={data.schools}
            students={data.students}
            pendingRequest={pendingRequest}
            wasRefused={wasRefused}
            firestoreWarning={data.firestoreWarning}
            mutationError={data.mutationError}
            onDismissMutationError={data.clearMutationError}
            forcedCodeChange={
              isStudentForceCodeChange && studentAuthProfile && studentSessionToken
                ? {
                    username: studentAuthProfile.username,
                    student: studentAuthProfile,
                    sessionToken: studentSessionToken,
                  }
                : null
            }
            onCancelForcedCodeChange={handleStudentLogout}
            onBackToPortal={() => navigatePublicRoute('home')}
            onSubmitRequest={async (payload) => {
              setWasRefused(false);
              const result = await data.createStudentRequest(payload);
              savePendingRequestId(result.requestId);
              markDemandeRobotixPending();
              setPendingRequestId(result.requestId);
              return result;
            }}
            onStudentAuthenticated={({ token, student: authProfile, mustChangeCodeSecret }) => {
              clearParentSession();
              clearDemandeRobotixPending();
              setParentId(null);
              setStudentSessionToken(token);
              setStudentAuthProfile({ ...authProfile, mustChangeCodeSecret });
              setStudentId(authProfile.id);
              setPendingRequestId(null);
              setWasRefused(false);
              if (!mustChangeCodeSecret) {
                if (returnToJeuxAfterLogin) {
                  setReturnToJeuxAfterLogin(false);
                  openPrimaireJeuxPage();
                } else {
                  setActiveTab('accueil');
                }
              }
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

        {guestEntryMode === 'formation_scratch' && (
          <div className="min-h-screen bg-[#F3F8FF] flex flex-col">
            <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-blue-100/90 shadow-2xs">
              <div className="max-w-[1220px] mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={() => navigatePublicRoute('home')}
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
                      onClick={() => navigatePublicRoute('home')}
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
                      onSelectSection={(sec) =>
                        navigatePublicRoute(sec === 'exercices' ? 'exercices_scratch' : 'cours_scratch')
                      }
                    />
                    <button
                      type="button"
                      data-testid="nav-robotique-btn"
                      onClick={() => navigatePublicRoute('robotique_thymio')}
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
                  onClick={() => navigatePublicRoute('home')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-extrabold text-[#0D2D6B] hover:text-[#1665E8] bg-white border border-slate-200 whitespace-nowrap"
                >
                  <span>{t.navAccueil}</span>
                </button>
                <FormationScratchDropdown
                  variant="portal"
                  align="center"
                  isActive
                  activeSection={scratchFormationSection}
                  onSelectSection={(sec) =>
                    navigatePublicRoute(sec === 'exercices' ? 'exercices_scratch' : 'cours_scratch')
                  }
                />
                <button
                  type="button"
                  data-testid="nav-robotique-btn-mobile"
                  onClick={() => navigatePublicRoute('robotique_thymio')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-extrabold text-[#0D2D6B] bg-white border border-slate-200 whitespace-nowrap"
                >
                  <Bot className="w-3.5 h-3.5 text-[#0EA5E9] shrink-0" aria-hidden="true" />
                  <span>{t.navRobotique}</span>
                </button>
              </nav>
            </header>

            <main className="flex-1 max-w-[1220px] w-full mx-auto px-3 sm:px-6 py-6">
              <Suspense fallback={<RouteLoadingFallback />}>
                <FormationScratchView
                  initialSection={scratchFormationSection}
                  school={primarySchool}
                  onBackHome={() => navigatePublicRoute('home')}
                  onSectionChange={(sec) =>
                    navigatePublicRoute(sec === 'exercices' ? 'exercices_scratch' : 'cours_scratch')
                  }
                />
              </Suspense>
            </main>
          </div>
        )}

        {guestEntryMode === 'robotique' && (
          <div className="min-h-screen bg-[#F3F8FF] flex flex-col">
            <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-blue-100/90 shadow-2xs">
              <div className="max-w-[1220px] mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={() => navigatePublicRoute('home')}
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
                      onClick={() => navigatePublicRoute('home')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold text-[#0D2D6B] hover:text-[#1665E8] hover:bg-blue-50/70 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{t.navAccueil}</span>
                    </button>
                    <FormationScratchDropdown
                      variant="portal"
                      align="end"
                      activeSection={scratchFormationSection}
                      onSelectSection={(sec) =>
                        navigatePublicRoute(sec === 'exercices' ? 'exercices_scratch' : 'cours_scratch')
                      }
                    />
                    <button
                      type="button"
                      data-testid="nav-robotique-btn"
                      onClick={() => navigatePublicRoute('robotique_thymio')}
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
                  onClick={() => navigatePublicRoute('home')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-extrabold text-[#0D2D6B] hover:text-[#1665E8] bg-white border border-slate-200 whitespace-nowrap"
                >
                  <span>{t.navAccueil}</span>
                </button>
                <FormationScratchDropdown
                  variant="portal"
                  align="center"
                  activeSection={scratchFormationSection}
                  onSelectSection={(sec) =>
                    navigatePublicRoute(sec === 'exercices' ? 'exercices_scratch' : 'cours_scratch')
                  }
                />
                <button
                  type="button"
                  data-testid="nav-robotique-btn-mobile"
                  onClick={() => navigatePublicRoute('robotique_thymio')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-extrabold text-[#0284C7] bg-sky-50 border border-sky-200 whitespace-nowrap"
                >
                  <Bot className="w-3.5 h-3.5 text-[#0EA5E9] shrink-0" aria-hidden="true" />
                  <span>{t.navRobotique}</span>
                </button>
              </nav>
            </header>

            <main className="flex-1 max-w-[1220px] w-full mx-auto px-3 sm:px-6 py-6">
              <Suspense fallback={<RouteLoadingFallback />}>
                <RobotiqueView
                  initialSection={robotiqueSection}
                  school={primarySchool}
                  onBackHome={() => navigatePublicRoute('home')}
                  onSectionChange={(sec) =>
                    navigatePublicRoute(sec === 'cours' ? 'cours_thymio' : 'robotique_thymio')
                  }
                />
              </Suspense>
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
            studentSessionToken={studentSessionToken}
            school={primarySchool}
            lessons={data.lessons}
            results={data.results}
            ateliers={data.ateliers}
            scratchProjects={data.scratchProjects}
            isProfMode={isProfMode}
            onNavigate={(tab) => setActiveTab(tab)}
            onOpenLessonFromHome={handleOpenLessonFromHome}
            onOpenPrimaireJeux={openPrimaireJeuxPage}
          />
        )}

        <Suspense fallback={<RouteLoadingFallback />}>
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
              onRecordAiUsage={data.recordStudentAiUsage}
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
              studentSessionToken={studentSessionToken}
              studentUsername={studentAuthProfile?.username ?? null}
              results={data.results}
              lessons={data.lessons}
              ateliers={data.ateliers}
              scratchProjects={data.scratchProjects}
              scratchCount={studentScratchCount}
              onStudentSessionUpdated={(newToken, updatedProfile) => {
                setStudentSessionToken(newToken);
                setStudentAuthProfile(updatedProfile);
              }}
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
              primaireJeuxSettings={data.primaireJeuxSettings}
              onSaveJeuSetting={data.savePrimaireJeuSetting}
              onBulkUpdateJeux={data.bulkUpdatePrimaireJeuxSettings}
              onPreviewJeu={openPrimaireJeuPlay}
              hasMoreStudents={data.hasMoreStudents}
              loadingMoreStudents={data.loadingMoreStudents}
              totalStudentsCount={data.totalStudentsCount}
              onLoadMoreStudents={data.loadMoreStudents}
              onLoadAllStudentsForDuplicates={data.loadAllStudentsForDuplicates}
              backups={data.backups}
              xpLogs={data.xpLogs}
              backupsLoading={data.backupsLoading}
              backupsError={data.backupsError}
              onLoadBackupsAndLogs={data.loadBackupsAndLogs}
              onCreateManualBackup={() => data.createInternalBackup('manual')}
              onRestorePoints={data.restorePointsFromBackupRows}
              onExitProfMode={handleProfLogout}
            />
          )}
        </Suspense>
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

      {!isProfMode && !parentId && activeStudent && <StudentProfMessageModal />}
    </div>
  );
}
