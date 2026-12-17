import type { ExerciseQuestion, Lesson, NiveauClasse, TargetGroupe } from '../types';

export type AppLang = 'ar' | 'fr' | 'en';

export const DEFAULT_LANG: AppLang = 'fr';
export const LANG_STORAGE_KEY = 'robotix_lang';

export const LANGUAGE_OPTIONS: { code: AppLang; label: string; flag: string; nativeName: string }[] = [
  { code: 'ar', label: 'AR', flag: '🇲🇦', nativeName: 'العربية' },
  { code: 'fr', label: 'FR', flag: '🇫🇷', nativeName: 'Français' },
  { code: 'en', label: 'EN', flag: '🇬🇧', nativeName: 'English' },
];

export function isValidLang(value: unknown): value is AppLang {
  return value === 'ar' || value === 'fr' || value === 'en';
}

export function isRtlLanguage(lang: AppLang): boolean {
  return lang === 'ar';
}

export function getSavedLanguage(storage?: Pick<Storage, 'getItem'> | null): AppLang {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    const saved = store?.getItem(LANG_STORAGE_KEY);
    if (isValidLang(saved)) return saved;
  } catch {
    // Fallback to default language if storage is restricted
  }
  return DEFAULT_LANG;
}

export function saveLanguage(lang: AppLang, storage?: Pick<Storage, 'setItem'> | null): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    store?.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export interface UiTranslations {
  // Navigation
  navAccueil: string;
  navLecons: string;
  navScratch: string;
  navScratchMobile: string;
  navFormationScratch: string;
  navScratchCours: string;
  navScratchExercices: string;
  navRobotique: string;
  navAteliers: string;
  navAssistant: string;
  navAssistantMobile: string;
  navProfil: string;
  navProfilMobile: string;
  logout: string;
  modeProf: string;
  espaceProf: string;
  espaceParent: string;
  loadingSchool: string;
  footerSchoolFallback: string;
  footerCopyright: string;

  // Identification
  idTopSubtitle: string;
  idWelcomeBadge: string;
  idHeroTitle: string;
  idHeroBodyPrefix: string;
  idHeroBodyCode: string;
  idHeroBodySuffix: string;
  idFeatureLevels: string;
  idFeatureBadges: string;
  idFeatureAteliers: string;
  idFormTitle: string;
  idFormSubtitle: string;
  idTabRegister: string;
  idTabLogin: string;
  idSchoolCodeLabel: string;
  idFirstNameLabel: string;
  idLastNameLabel: string;
  idLastNameFrLabel: string;
  idFirstNameFrLabel: string;
  idFrenchNameHint: string;
  idFrenchNameRequiredError: string;
  idLastNameArLabel: string;
  idFirstNameArLabel: string;
  idClassLabel: string;
  idGroupLabel: string;
  idAvatarLabel: string;
  idGirl: string;
  idBoy: string;
  idSubmitBtn: string;
  idSubmittingBtn: string;
  idQuickLoginTitle: string;
  idQuickLoginSubtitle: string;
  idQuickLoginLastName: string;
  idQuickLoginBtn: string;
  idQuickLoginChecking: string;
  idPendingSent: string;
  idPendingTitle: string;
  idPendingWait: string;
  idPendingReset: string;
  idAlreadySentMessage: string;
  idPendingLocalTitle: string;

  // Home
  homeDefaultSchool: string;
  homeWelcomeGuest: string;
  homeWelcomeStudent: (prenom: string, emoji: string) => string;
  homeSubtitle: string;
  homeBtnAteliers: string;
  homeCurrentLevel: string;
  homeRobotixPoints: string;
  homePointsToNext: (pts: number) => string;
  homeMaxLevel: string;
  homeMyBadges: string;
  homeSeeCollection: string;
  homeLatestLessons: string;
  homeStudentLessons: (classe: string, groupe: string) => string;
  homeSeeAll: string;
  homeNoLessons: string;
  homeNoLessonsSub: string;
  homeLessonMeta: string;
  homeProjectOfWeek: string;
  homeGallery: string;
  homeLikes: string;
  homeFirstProject: string;
  homeFirstProjectSub: string;
  homeGoAteliers: string;

  // Lessons list & detail
  lessonsPageTitle: string;
  lessonsPageSubProf: string;
  lessonsPageSubStudent: (classe: string, groupe: string) => string;
  lessonsAddRecherche: string;
  lessonsCreateLesson: string;
  lessonsViewByClass: string;
  lessonsGroupFilter: string;
  lessonsAllClasses: string;
  lessonsAllGroups: string;
  lessonsSearchPlaceholderProf: string;
  lessonsSearchPlaceholderStudent: (classe: string) => string;
  lessonsRecherchesTitle: string;
  lessonsViewBtn: string;
  lessonsEditBtn: string;
  lessonsDeleteBtn: string;
  lessonsBackToLessons: string;
  lessonsDeleteThisLesson: string;
  lessonsShowBtn: string;
  lessonsHideBtn: string;
  lessonsHiddenBadge: string;
  lessonsPublished: string;
  lessonsDraft: string;
  lessonsTabResume: string;
  lessonsTabExercise: string;
  lessonsTabEvaluation: string;
  lessonsTabRecherche: string;
  lessonsSeeRecherche: string;
  lessonsEmptyTitle: string;
  lessonsEmptySearch: string;
  lessonsEmptySubProf: string;
  lessonsEmptySubStudent: string;
  lessonsNumberLabel: (n: number) => string;
  lessonsReadyExercise: string;
  lessonsReadyEval: string;
  lessonsReadyRecherche: string;

  // LMS Lessons Redesign
  lmsBackHome: string;
  lmsHeaderTitle: string;
  lmsHeaderSubtitle: string;
  lmsStatsTotal: string;
  lmsStatsPublished: string;
  lmsStatsCompleted: string;
  lmsStatsRemaining: string;
  lmsFilterAllLevels: string;
  lmsFilterAllYears: string;
  lmsFilterAllGroups: string;
  lmsFilterAllStatuses: string;
  lmsFilterPublished: string;
  lmsFilterDrafts: string;
  lmsFilterReset: string;
  lmsProgressLabel: (done: number, total: number) => string;
  lmsRemainingLabel: (count: number) => string;
  lmsStatusAvailable: string;
  lmsStatusUnavailable: string;
  lmsStatusDone: string;
  lmsStatusConsulted: string;
  lmsStatusPending: string;
  lmsDescResume: string;
  lmsDescExercises: string;
  lmsDescEvaluation: string;
  lmsDescRecherche: string;
  lmsReadAction: string;
  lmsViewAction: string;
  lmsExosCount: (count: number) => string;
  lmsQuestionsCount: (count: number) => string;
  lmsFileReady: string;
  lmsStartLesson: string;
  lmsContinueLesson: string;
  lmsReviewLesson: string;
  lmsPrevBtn: string;
  lmsNextBtn: string;
  lmsPublishedPill: string;
  lmsDraftPill: string;
  lmsProgressOverview: string;
  lmsScoreResult: (score: number) => string;
  lmsCatRobotics: string;
  lmsCatScratch: string;
  lmsCatComputing: string;
  lmsPlatformSubtitle: string;
  lmsWelcomeTitle: string;
  lmsWelcomeSubtitle: string;
  lmsKpiLessons: string;
  lmsKpiCompleted: string;
  lmsKpiProgress: string;
  lmsKpiRemaining: string;
  lmsStudentInClass: (classe: string, groupe: string) => string;
  lmsProfSpaceTitle: string;
  lmsSeeDetails: string;
  lmsAvailableLessonsChip: (count: number) => string;
  lmsAvailableEvalsChip: (count: number) => string;
  lmsMyLearnings: string;
  lmsLessonsCountFound: (count: number) => string;
  lmsSearchPlaceholder: string;
  lmsFiltersBtn: string;
  lmsFilterAvailability: string;
  lmsFilterAvailAll: string;
  lmsFilterAvailResume: string;
  lmsFilterAvailExercice: string;
  lmsFilterAvailEval: string;
  lmsFilterAvailRecherche: string;
  lmsContinueLearningCta: string;
  lmsStartLearningCta: string;
  lmsReviewLearningCta: string;
  lmsSidebarCollapse: string;
  lmsSidebarExpand: string;
  lmsNotificationsLabel: string;
  lmsNotificationsEmpty: string;
  lmsNotificationsPendingReq: (count: number) => string;
  lmsNotificationsPendingAteliers: (count: number) => string;
  lmsNotificationsReadyEvals: (count: number) => string;
  lmsProfileMenuLabel: string;

  // Résumé
  resumeTitle: string;
  resumeSubtitle: (niveau: string, published: boolean) => string;
  resumeDownloadBtn: string;
  resumeDownloadingBtn: string;
  resumeEditBtn: string;
  resumeWriteBtn: string;
  resumeDeleteBtn: string;
  resumeEmptyTitle: string;
  resumeEmptySubProf: string;
  resumeEmptySubStudent: string;
  resumeOpenFileBtn: string;
  resumePdfTitle: string;
  resumePdfSubtitle: (lessonTitle: string, niveau: string) => string;
  resumePdfEmptyFallback: string;

  // Quiz / Exercises / Evaluation
  quizNotReadyEval: string;
  quizNotReadyEx: string;
  quizNotReadySub: string;
  quizEvalHeader: string;
  quizExHeader: string;
  quizVerifiedCount: (checked: number, total: number) => string;
  quizDownloadPdf: string;
  quizDownloadEvalPdf: string;
  quizLiveScore: string;
  quizPointsScale: (pts: number) => string;
  quizAnswerPlaceholder: string;
  quizCheckAnswer: string;
  quizCorrectMsg: (pts: number) => string;
  quizWrongMsg: (expected: string) => string;
  quizFinishSeeResult: string;
  quizFinishCalculate: string;
  quizYourGrade: (score: number) => string;
  quizSummaryLine: (correct: number, total: number, xp: number) => string;
  quizAddedToProfile: string;
  quizAlreadyDoneEval: string;
  quizAlreadyDoneEx: string;
  quizDoneOn: (date: string) => string;

  // Recherche
  rechercheNoneTitle: string;
  rechercheNoneProf: string;
  rechercheNoneStudent: string;
  rechercheLoadingVideo: (provider: string) => string;
  rechercheBlockedMsg: string;
  rechercheOpenExternal: string;

  // Profile / Parent
  profileNotConnected: string;
  profileOpenIdentification: string;
  parentSpaceBadge: string;
  parentNotFound: string;
  parentBackHome: string;

  // Prof Validated Students Filter
  profValidatedStudentsTitle: string;
  profSearchStudentPlaceholder: string;
  profAllClasses: string;
  profAllGroups: string;
  profClearFilterBtn: string;
  profNoStudentFound: string;
  profValidatedCount: (count: number) => string;
  profFoundCount: (count: number) => string;

  // Prof Google Auth
  profAuthTitle: string;
  profAuthSubtitle: string;
  profGoogleSignInBtn: string;
  profGoogleSigningIn: string;
  profCancelBtn: string;
  profLogoutBtn: string;
  profConnectedAs: string;

  // Portail d'accueil & Assistant IA
  portalBrandName: string;
  portalBrandLine1: string;
  portalBrandLine2: string;
  portalBannerLine1: string;
  portalWelcomeTitle: string;
  portalWelcomeSubtitle: string;
  portalHeroCta: string;
  portalIntroText: string;
  portalBackHome: string;
  portalCardStudentTitle: string;
  portalCardStudentDesc: string;
  portalCardStudentBtn: string;
  portalCardParentTitle: string;
  portalCardParentDesc: string;
  portalCardParentBtn: string;
  portalCardProfTitle: string;
  portalCardProfDesc: string;
  portalCardProfBtn: string;
  portalCardAiTitle: string;
  portalCardAiDesc: string;
  portalCardAiBtn: string;
  portalCardConcoursTitle: string;
  portalCardConcoursDesc: string;
  portalCardConcoursBtn: string;
  concoursPageTitle: string;
  concoursPageSubtitle: string;
  concoursParticipantsCount: (count: number) => string;
  concoursEmptyClass: string;
  concoursNoGradesTitle: string;
  concoursNoGradesSubtitle: string;
  concoursNoGradeYet: string;
  concoursViewFullClassBtn: string;
  concoursFullClassTitle: (classe: string) => string;
  concoursCloseModal: string;
  portalFooterSchool: string;
  portalFooterTeacher: string;
  portalFooterYear: string;
  aiTitle: string;
  aiSubtitle: string;
  aiNewConversation: string;
  aiLevelLabel: string;
  aiInputPlaceholder: string;
  aiSendBtn: string;
  aiThinking: string;
  aiWelcomeHeading: string;
  aiWelcomeHint: string;
  aiStarter1: string;
  aiStarter2: string;
  aiStarter3: string;
  aiStarter4: string;
  aiQuotaAvailable: (remaining: number, limit: number) => string;
  aiQuotaExhausted: (limit: number) => string;
  aiQuotaResetInfo: string;
}

export const TRANSLATIONS: Record<AppLang, UiTranslations> = {
  ar: {
    navAccueil: 'الرئيسية',
    navLecons: 'الدروس',
    navScratch: 'استوديو سكراتش',
    navScratchMobile: 'سكراتش',
    navFormationScratch: 'تكوين سكراتش',
    navScratchCours: 'الدروس',
    navScratchExercices: 'تمارين مصححة',
    navRobotique: 'الروبوتيك',
    navAteliers: 'الورشات',
    navAssistant: 'المساعد الذكي',
    navAssistantMobile: 'المساعد',
    navProfil: 'ملفي',
    navProfilMobile: 'ملفي',
    logout: 'خروج',
    modeProf: 'فضاء الأستاذ',
    espaceProf: 'فضاء الأستاذ',
    espaceParent: 'فضاء الولي',
    loadingSchool: 'جاري الاتصال المباشر بمدرستك…',
    footerSchoolFallback: 'المدرسة الابتدائية بالمغرب',
    footerCopyright: 'الروبوتيك وسكراتش · Prof Mahfoud Mustapha · Copyright@Mahfoud2026',

    idTopSubtitle: '🇲🇦 الروبوتيك وسكراتش · من الأول إلى السادس ابتدائي',
    idWelcomeBadge: '👋 مرحباً بك في ROBOTIX !',
    idHeroTitle: 'هل أنت مستعد لبرمجة الروبوتات واللعب بسكراتش؟ 🚀',
    idHeroBodyPrefix: 'قبل اكتشاف دروسك والاختبارات وورشات الإبداع، سجل دخولك بواسطة ',
    idHeroBodyCode: 'رمز المدرسة',
    idHeroBodySuffix: ' الذي أعطاك إياه أستاذك.',
    idFeatureLevels: '📚 من الأول إلى السادس ابتدائي',
    idFeatureBadges: '🏅 الشارات والنقاط',
    idFeatureAteliers: '🔧 معرض الورشات',
    idFormTitle: '🔑 تسجيل التلميذ',
    idFormSubtitle: 'املأ بطاقتك للانضمام إلى مدرستك.',
    idTabRegister: 'تسجيل',
    idTabLogin: 'دخول',
    idSchoolCodeLabel: '🔐 رمز المدرسة السري',
    idFirstNameLabel: '🙂 الاسم الشخصي',
    idLastNameLabel: '📛 الاسم العائلي',
    idLastNameFrLabel: 'Nom en français *',
    idFirstNameFrLabel: 'Prénom en français *',
    idFrenchNameHint: 'حروف فرنسية فقط — تتحول تلقائياً إلى أحرف كبيرة (MAJUSCULE)',
    idFrenchNameRequiredError: 'اكتب اسمك العائلي والشخصي بالفرنسية، هذا إجباري',
    idLastNameArLabel: '📛 الاسم العائلي بالعربية',
    idFirstNameArLabel: '🙂 الاسم الشخصي بالعربية',
    idClassLabel: '🎒 القسم / المستوى',
    idGroupLabel: '👥 الفوج',
    idAvatarLabel: '🎭 اختر صورتك الرمزية',
    idGirl: 'بنت',
    idBoy: 'ولد',
    idSubmitBtn: 'إرسال طلب الدخول',
    idSubmittingBtn: 'جاري الإرسال…',
    idQuickLoginTitle: 'تسجيل الدخول السريع',
    idQuickLoginSubtitle: 'هل أنت مسجل ومقبول مسبقاً؟ أدخل اسمك العائلي والشخصي للدخول مباشرة إلى فضائك.',
    idQuickLoginLastName: '📛 الاسم العائلي',
    idQuickLoginBtn: 'دخول',
    idQuickLoginChecking: 'جاري التحقق…',
    idPendingSent: 'تم إرسال الطلب بنجاح',
    idPendingTitle: 'تم إرسال الطلب! اطلب من أستاذك الموافقة 🎉',
    idPendingWait: 'في انتظار موافقة الأستاذ مباشرة…',
    idPendingReset: 'تعديل معلوماتي أو تغيير التلميذ',
    idAlreadySentMessage: 'تم إرسال الطلب مسبقاً! انتظر حتى يوافق أستاذك.',
    idPendingLocalTitle: 'في انتظار المصادقة',

    homeDefaultSchool: '🇲🇦 مدرسة ROBOTIX الابتدائية',
    homeWelcomeGuest: 'مرحباً بك في مختبر ROBOTIX ! 🤖',
    homeWelcomeStudent: (prenom, emoji) => `مرحباً ${prenom} ${emoji} ! هل أنت مستعد لمهمة جديدة؟`,
    homeSubtitle: 'اكتشف أسرار الروبوتيك وبرمجة سكراتش، أنجز التحديات لتربح الميداليات 🥇 وشارك اختراعاتك في معرض الورشات!',
    homeBtnAteliers: 'مشاهدة الورشات',
    homeCurrentLevel: 'مستواي الحالي',
    homeRobotixPoints: 'نقاط ROBOTIX',
    homePointsToNext: (pts) => `تبقى لك ${pts} نقطة للانتقال للمستوى التالي!`,
    homeMaxLevel: 'بلغت المستوى الأقصى 👑',
    homeMyBadges: 'شاراتي المكتسبة',
    homeSeeCollection: 'عرض مجموعتي',
    homeLatestLessons: '📚 أحدث الدروس',
    homeStudentLessons: (classe, groupe) => `📚 دروس ${classe} - ${groupe}`,
    homeSeeAll: 'عرض الكل ←',
    homeNoLessons: 'لا يوجد أي درس منشور حالياً',
    homeNoLessonsSub: 'أستاذك يحضر لك مغامرات جديدة في الروبوتيك وسكراتش!',
    homeLessonMeta: 'ملخص، تمارين وتقويم',
    homeProjectOfWeek: 'مشروع الأسبوع',
    homeGallery: 'المعرض ←',
    homeLikes: 'إعجاب',
    homeFirstProject: 'كن أول من ينشر مشروعه!',
    homeFirstProjectSub: 'صوّر روبوتك أو لعبتك على سكراتش وشاركها في الورشات.',
    homeGoAteliers: 'الذهاب إلى الورشات',

    lessonsPageTitle: '📚 دروس الروبوتيك وسكراتش',
    lessonsPageSubProf: 'إدارة الدروس والملخصات والتمارين لجميع الأقسام والأفواج.',
    lessonsPageSubStudent: (classe, groupe) => `الدروس المخصصة لقسمك ${classe} - ${groupe}`,
    lessonsAddRecherche: '➕ إضافة بحث',
    lessonsCreateLesson: 'إنشاء درس',
    lessonsViewByClass: '🏫 عرض حسب القسم:',
    lessonsGroupFilter: 'الفوج:',
    lessonsAllClasses: 'الكل',
    lessonsAllGroups: 'جميع الأفواج',
    lessonsSearchPlaceholderProf: 'ابحث عن درس بالعنوان أو المحتوى…',
    lessonsSearchPlaceholderStudent: (classe) => `ابحث في دروسي لمستوى ${classe}…`,
    lessonsRecherchesTitle: '🔍 أبحاث الدروس',
    lessonsViewBtn: '▶ مشاهدة',
    lessonsEditBtn: '✏️ تعديل',
    lessonsDeleteBtn: '🗑️ حذف',
    lessonsBackToLessons: 'العودة إلى الدروس',
    lessonsDeleteThisLesson: 'حذف هذا الدرس',
    lessonsShowBtn: '👁️ إظهار',
    lessonsHideBtn: '🙈 إخفاء',
    lessonsHiddenBadge: '🙈 مخفي',
    lessonsPublished: 'منشور ✅',
    lessonsDraft: 'مسودة ✏️',
    lessonsTabResume: 'الملخص',
    lessonsTabExercise: 'تمارين',
    lessonsTabEvaluation: 'التقويم',
    lessonsTabRecherche: 'البحث',
    lessonsSeeRecherche: '🔍 مشاهدة البحث',
    lessonsEmptyTitle: 'لا توجد دروس متاحة حالياً',
    lessonsEmptySearch: 'لم يتم العثور على أي درس لهذا البحث',
    lessonsEmptySubProf: 'اضغط على « إنشاء درس » لإضافة درس جديد.',
    lessonsEmptySubStudent: 'سيضيف أستاذك دروساً جديدة لقسمك قريباً!',
    lessonsNumberLabel: (n) => `الدرس ${n}`,
    lessonsReadyExercise: '🧩 تمرين جاهز',
    lessonsReadyEval: '🎯 تقويم جاهز',
    lessonsReadyRecherche: '🔍 بحث جاهز',

    lmsBackHome: 'رجوع',
    lmsHeaderTitle: 'الدروس',
    lmsHeaderSubtitle: 'المعلوميات ابتدائي',
    lmsStatsTotal: 'مجموع الدروس',
    lmsStatsPublished: 'دروس منشورة',
    lmsStatsCompleted: 'دروس مكتملة',
    lmsStatsRemaining: 'دروس متبقية',
    lmsFilterAllLevels: 'جميع المستويات',
    lmsFilterAllYears: 'جميع السنوات',
    lmsFilterAllGroups: 'جميع الأفواج',
    lmsFilterAllStatuses: 'كل الحالات',
    lmsFilterPublished: 'الدروس المنشورة',
    lmsFilterDrafts: 'المسودات',
    lmsFilterReset: 'إعادة الضبط',
    lmsProgressLabel: (done, total) => `التقدم: ${done}/${total} مكتملة`,
    lmsRemainingLabel: (count) => `${count} متبقية`,
    lmsStatusAvailable: 'متاح',
    lmsStatusUnavailable: 'غير متاح',
    lmsStatusDone: 'مكتمل',
    lmsStatusConsulted: 'تم الاطلاع',
    lmsStatusPending: 'قيد الإنجاز',
    lmsDescResume: 'الدرس والشروحات',
    lmsDescExercises: 'تدريب تفاعلي',
    lmsDescEvaluation: 'اختبار وتنقيط',
    lmsDescRecherche: 'استكشاف وبحث',
    lmsReadAction: 'قراءة',
    lmsViewAction: 'عرض',
    lmsExosCount: (count) => `${count} تمارين`,
    lmsQuestionsCount: (count) => `${count} سؤال`,
    lmsFileReady: 'ملف جاهز',
    lmsStartLesson: 'ابدأ الدرس',
    lmsContinueLesson: 'متابعة الدرس',
    lmsReviewLesson: 'مراجعة الدرس',
    lmsPrevBtn: 'السابق',
    lmsNextBtn: 'التالي',
    lmsPublishedPill: 'منشورة',
    lmsDraftPill: 'مسودة',
    lmsProgressOverview: 'تتبع تقدمك في هذا الدرس',
    lmsScoreResult: (score) => `النقطة: ${score}/20`,
    lmsCatRobotics: 'الروبوتيك',
    lmsCatScratch: 'سكراتش والبرمجة',
    lmsCatComputing: 'المعلوميات',
    lmsPlatformSubtitle: 'تعلم. تدرّب. تقدّم.',
    lmsWelcomeTitle: 'مرحباً بك في فضاء التعلم الخاص بك!',
    lmsWelcomeSubtitle: 'استكشف الدروس وأنجز أنشطتك التفاعلية.',
    lmsKpiLessons: 'الدروس',
    lmsKpiCompleted: 'المكتملة',
    lmsKpiProgress: 'التقدم',
    lmsKpiRemaining: 'المتبقية',
    lmsStudentInClass: (classe, groupe) => `أنت في ${classe} - ${groupe}`,
    lmsProfSpaceTitle: 'إدارة المدرسة والأقسام',
    lmsSeeDetails: 'عرض التفاصيل',
    lmsAvailableLessonsChip: (count) => `${count} درس متاح`,
    lmsAvailableEvalsChip: (count) => `${count} تقويم متاح`,
    lmsMyLearnings: 'تعلّماتي',
    lmsLessonsCountFound: (count) => `${count} دروس متوفرة`,
    lmsSearchPlaceholder: 'ابحث عن درس…',
    lmsFiltersBtn: 'تصفية',
    lmsFilterAvailability: 'المحتوى المتوفر',
    lmsFilterAvailAll: 'كل الدروس',
    lmsFilterAvailResume: 'مع ملخص',
    lmsFilterAvailExercice: 'مع تمارين',
    lmsFilterAvailEval: 'مع تقويم',
    lmsFilterAvailRecherche: 'مع بحث',
    lmsContinueLearningCta: 'مواصلة التعلم',
    lmsStartLearningCta: 'بدء التعلم الآن',
    lmsReviewLearningCta: 'مراجعة دروسي',
    lmsSidebarCollapse: 'طي القائمة',
    lmsSidebarExpand: 'توسيع القائمة',
    lmsNotificationsLabel: 'الإشعارات',
    lmsNotificationsEmpty: 'لا توجد إشعارات جديدة حالياً',
    lmsNotificationsPendingReq: (count) => `${count} طلب تسجيل بانتظار القبول`,
    lmsNotificationsPendingAteliers: (count) => `${count} ورشة بانتظار النشر`,
    lmsNotificationsReadyEvals: (count) => `${count} تقويمات جاهزة لإنجازها`,
    lmsProfileMenuLabel: 'قائمة الحساب',

    resumeTitle: '📖 ملخص الدرس',
    resumeSubtitle: (niveau, published) =>
      `المستوى ${niveau} - ${published ? 'نسخة منشورة' : 'مسودة'}`,
    resumeDownloadBtn: 'تحميل PDF',
    resumeDownloadingBtn: 'جاري التحضير…',
    resumeEditBtn: 'تعديل الملخص',
    resumeWriteBtn: 'كتابة الملخص',
    resumeDeleteBtn: 'حذف الملخص',
    resumeEmptyTitle: 'الأستاذ لا يزال يحضر ملخص هذا الدرس!',
    resumeEmptySubProf: 'استعمل الأدوات أسفله ثم اضغط على « نشر الملخص ».',
    resumeEmptySubStudent: 'عُد قريباً لاكتشاف كل أسرار هذا الدرس.',
    resumeOpenFileBtn: 'فتح / تحميل الملف',
    resumePdfTitle: 'ملخص الدرس',
    resumePdfSubtitle: (lessonTitle, niveau) =>
      lessonTitle ? `${lessonTitle}  -  المستوى ${niveau} - نسخة منشورة` : `المستوى ${niveau} - نسخة منشورة`,
    resumePdfEmptyFallback: 'الملخص غير متوفر حالياً.',

    quizNotReadyEval: 'الأستاذ لا يزال يحضر التقويم',
    quizNotReadyEx: 'الأستاذ لا يزال يحضر التمرين',
    quizNotReadySub: 'بمجرد أن يضغط أستاذك على نشر، سيظهر المحتوى هنا تلقائياً!',
    quizEvalHeader: '🎯 تقويم منقط على 20',
    quizExHeader: '🧩 تمرين تفاعلي',
    quizVerifiedCount: (checked, total) => `${checked}/${total} إجابات تم التحقق منها`,
    quizDownloadPdf: 'تحميل PDF',
    quizDownloadEvalPdf: 'تحميل تقويمي بصيغة PDF',
    quizLiveScore: 'النقطة المباشرة',
    quizPointsScale: (pts) => `السلم: ${pts} نقط`,
    quizAnswerPlaceholder: 'اكتب إجابتك هنا…',
    quizCheckAnswer: 'التحقق من إجابتي',
    quizCorrectMsg: (pts) => `أحسنت! إجابة صحيحة +${pts} نقطة 🎉`,
    quizWrongMsg: (expected) => `عفواً! الإجابة الصحيحة هي: « ${expected} »`,
    quizFinishSeeResult: 'عرض نتيجتي وشارتي!',
    quizFinishCalculate: 'إنهاء وحساب نقطتي /20',
    quizYourGrade: (score) => `نقطتك: ${score} / 20`,
    quizSummaryLine: (correct, total, xp) =>
      `${correct} إجابة صحيحة من أصل ${total} · +${xp} نقطة ROBOTIX`,
    quizAddedToProfile: 'تمت إضافتها إلى ملفك!',
    quizAlreadyDoneEval: 'تم إنجاز هذا التقويم مسبقاً',
    quizAlreadyDoneEx: 'تم إنجاز هذا التمرين مسبقاً',
    quizDoneOn: (date) => `أُنجز بتاريخ ${date} · النتيجة محفوظة في ملفك!`,

    rechercheNoneTitle: 'لم يتم إضافة أي بحث لهذا الدرس',
    rechercheNoneProf: 'أضف رابط Google Drive أو YouTube أو موقع تعليمي لتلاميذك.',
    rechercheNoneStudent: 'لم يضف أستاذك بحثاً لهذا الدرس بعد.',
    rechercheLoadingVideo: (provider) => `جاري تحميل الفيديو (${provider})…`,
    rechercheBlockedMsg: 'لا يمكن عرض هذا الموقع هنا. اضغط لفتح البحث:',
    rechercheOpenExternal: '🔗 فتح البحث',

    profileNotConnected: 'ملف التلميذ غير متصل',
    profileOpenIdentification: 'فتح صفحة تسجيل التلميذ',
    parentSpaceBadge: '👨‍👩‍👧 فضاء الولي',
    parentNotFound: 'حساب الطفل غير موجود',
    parentBackHome: 'العودة إلى الرئيسية',

    profValidatedStudentsTitle: '👨‍🎓 التلاميذ المقبولون',
    profSearchStudentPlaceholder: 'البحث عن تلميذ...',
    profAllClasses: 'جميع الأقسام',
    profAllGroups: 'جميع الأفواج',
    profClearFilterBtn: 'مسح',
    profNoStudentFound: 'لا يوجد أي تلميذ',
    profValidatedCount: (n) => `${n} تلميذ مقبول`,
    profFoundCount: (n) => `${n} تلميذ موجود`,

    profAuthTitle: 'فضاء الأستاذ',
    profAuthSubtitle: 'دخول آمن مخصص لحساب الأستاذ على Google',
    profGoogleSignInBtn: 'تسجيل الدخول عبر Google',
    profGoogleSigningIn: 'جاري الاتصال بـ Google…',
    profCancelBtn: 'إلغاء',
    profLogoutBtn: 'تسجيل الخروج',
    profConnectedAs: 'متصل بحساب:',

    portalBrandName: 'المعلوميات ابتدائي',
    portalBrandLine1: 'المعلوميات',
    portalBrandLine2: 'ابتدائي',
    portalBannerLine1: 'مرحباً بكم في',
    portalWelcomeTitle: 'مرحباً بكم في منصتكم التعليمية',
    portalWelcomeSubtitle: 'تعلّم وتدرّب وتقدّم حسب وتيرتك',
    portalHeroCta: 'اكتشف الدروس والتكوينات',
    portalIntroText:
      'منصة رقمية حديثة للمستوى الابتدائي (من الأول إلى السادس): دروس تفاعلية، برمجة سكراتش، أساسيات الويب وبايثون، تمارين وتقويمات مع متابعة للأولياء والأساتذة.',
    portalBackHome: 'العودة إلى الرئيسية',
    portalCardStudentTitle: 'فضاء التلميذ',
    portalCardStudentDesc: 'ادخل إلى دروسك وتمارينك وتقويماتك وتابع تقدمك خطوة بخطوة.',
    portalCardStudentBtn: 'الدخول إلى فضائي',
    portalCardParentTitle: 'فضاء الولي',
    portalCardParentDesc: 'تابع نتائج وأنشطة وتقدم طفلك الدراسي بكل سهولة.',
    portalCardParentBtn: 'الدخول إلى فضاء الولي',
    portalCardProfTitle: 'فضاء الأستاذ',
    portalCardProfDesc: 'أدِر دروسك وتمارينك وتلاميذك واطلع على نتائجهم مباشرة.',
    portalCardProfBtn: 'تسجيل دخول الأستاذ',
    portalCardAiTitle: 'المساعد التربوي الذكي',
    portalCardAiDesc: 'اطرح أسئلتك واحصل على مساعدة ذكية لفهم دروسك وحل الصعوبات.',
    portalCardAiBtn: 'التحدث مع المساعد',
    portalCardConcoursTitle: 'فضاء المسابقات',
    portalCardConcoursDesc:
      'شارك في مسابقات الروبوتيك والتمارين وسكراتش، ارفع التحدي واحجز مكانك على منصة التتويج!',
    portalCardConcoursBtn: 'عرض المسابقات',
    concoursPageTitle: 'الترتيب حسب القسم — فضاء المسابقات',
    concoursPageSubtitle:
      'يتم تحديث منصة التتويج تلقائياً انطلاقاً من النقاط المحصلة في الدروس والتمارين والتقويمات.',
    concoursParticipantsCount: (count) => `${count} تلميذ مصنف`,
    concoursEmptyClass: 'لا يوجد تلاميذ مصنفون في هذا القسم حالياً.',
    concoursNoGradesTitle: '⏳ لا توجد نقط حالياً',
    concoursNoGradesSubtitle: 'سيظهر الترتيب بمجرد أن يضيف الأستاذ نقطة.',
    concoursNoGradeYet: 'لا توجد نقطة بعد',
    concoursViewFullClassBtn: 'عرض الترتيب الكامل للقسم',
    concoursFullClassTitle: (classe) => `الترتيب الكامل — ${classe}`,
    concoursCloseModal: 'إغلاق',
    portalFooterSchool: 'مدرسة جل الأمل',
    portalFooterTeacher: 'الأستاذ محفوظ م.',
    portalFooterYear: '© 2026',
    aiTitle: 'المساعد التربوي الذكي',
    aiSubtitle: 'شرح الدروس، سكراتش، HTML/CSS، بايثون والروبوتيك للمستوى الابتدائي',
    aiNewConversation: 'محادثة جديدة',
    aiLevelLabel: 'المستوى',
    aiInputPlaceholder: 'اكتب سؤالك حول الدرس أو البرمجة هنا…',
    aiSendBtn: 'إرسال',
    aiThinking: 'المساعد يفكر في الشرح…',
    aiWelcomeHeading: 'أهلاً بك! كيف يمكنني مساعدتك اليوم؟',
    aiWelcomeHint:
      'اسألني عن أي درس في المنصة، أو اطلب مثالاً تطبيقياً أو تمريناً أو مساعدة لتصحيح خطأ برمجي.',
    aiStarter1: 'اشرح لي دور الفأرة ولوحة المفاتيح بأسلوب بسيط',
    aiStarter2: 'كيف أستعمل الحلقات في برنامج سكراتش؟',
    aiStarter3: 'ما هي علامات HTML الأساسية لصفحة ويب؟',
    aiStarter4: 'اقترح عليّ تمريناً صغيراً مناسباً لمستواي',
    aiQuotaAvailable: (remaining, limit) => `يتبقى لديك ${remaining} / ${limit} أسئلة اليوم`,
    aiQuotaExhausted: (limit) =>
      `لقد استعملت أسئلتك الـ ${limit} لهذا اليوم. عُد غداً!`,
    aiQuotaResetInfo: 'تُجدد الحصة تلقائياً عند منتصف الليل (توقيت المغرب)',
  },

  fr: {
    navAccueil: 'Accueil',
    navLecons: 'Leçons',
    navScratch: 'Studio Scratch',
    navScratchMobile: 'Scratch',
    navFormationScratch: 'Formation Scratch',
    navScratchCours: 'Cours',
    navScratchExercices: 'Exercices corrigés',
    navRobotique: 'Robotique',
    navAteliers: 'Ateliers',
    navAssistant: 'Assistant IA',
    navAssistantMobile: 'IA',
    navProfil: 'Mon Profil',
    navProfilMobile: 'Profil',
    logout: 'Déconnexion',
    modeProf: 'Mode Prof',
    espaceProf: 'Espace Prof',
    espaceParent: 'Espace Parent',
    loadingSchool: 'Connexion en temps réel à ton école…',
    footerSchoolFallback: 'École Primaire au Maroc',
    footerCopyright: 'Robotique & Scratch · Prof Mahfoud Mustapha · Copyright@Mahfoud2026',

    idTopSubtitle: '🇲🇦 Robotique & Scratch · CP à 6ème',
    idWelcomeBadge: '👋 Bienvenue sur ROBOTIX !',
    idHeroTitle: 'Prêt à programmer des robots et jouer avec Scratch ? 🚀',
    idHeroBodyPrefix: 'Avant de découvrir tes leçons, quiz et ateliers créatifs, identifie-toi avec le ',
    idHeroBodyCode: 'Code École',
    idHeroBodySuffix: ' donné par ton Professeur.',
    idFeatureLevels: '📚 Du CP à la 6ème',
    idFeatureBadges: '🏅 Badges & Points',
    idFeatureAteliers: "🔧 Galerie d'Ateliers",
    idFormTitle: '🔑 Identification Élève',
    idFormSubtitle: 'Remplis ta fiche pour rejoindre ton école.',
    idTabRegister: 'Inscrire',
    idTabLogin: 'Connexion',
    idSchoolCodeLabel: '🔐 Code École secret',
    idFirstNameLabel: '🙂 Prénom',
    idLastNameLabel: '📛 Nom de famille',
    idLastNameFrLabel: 'Nom en français *',
    idFirstNameFrLabel: 'Prénom en français *',
    idFrenchNameHint: 'Lettres uniquement — conversion automatique en MAJUSCULES',
    idFrenchNameRequiredError: "Écris ton nom et prénom en français, c'est obligatoire",
    idLastNameArLabel: '📛 Nom en arabe (facultatif)',
    idFirstNameArLabel: '🙂 Prénom en arabe (facultatif)',
    idClassLabel: '🎒 Classe',
    idGroupLabel: '👥 Groupe',
    idAvatarLabel: '🎭 Choisis ton Avatar',
    idGirl: 'Fille',
    idBoy: 'Garçon',
    idSubmitBtn: "Envoyer ma demande d'accès",
    idSubmittingBtn: 'Envoi en cours...',
    idQuickLoginTitle: 'Connexion',
    idQuickLoginSubtitle: 'Tu es déjà inscrit et validé ? Entre ton Nom et ton Prénom pour accéder directement à ton espace élève.',
    idQuickLoginLastName: '📛 Nom',
    idQuickLoginBtn: 'Connecter',
    idQuickLoginChecking: 'Vérification…',
    idPendingSent: 'Demande envoyée avec succès',
    idPendingTitle: 'Demande envoyée ! Demande à ton Prof de valider 🎉',
    idPendingWait: 'En attente de validation en temps réel par le Professeur…',
    idPendingReset: "Modifier mes informations ou changer d'élève",
    idAlreadySentMessage: 'Demande déjà envoyée ! Attends que ton Prof valide.',
    idPendingLocalTitle: 'En attente de validation',

    homeDefaultSchool: '🇲🇦 École Primaire ROBOTIX',
    homeWelcomeGuest: 'Bienvenue dans ton laboratoire ROBOTIX ! 🤖',
    homeWelcomeStudent: (prenom, emoji) =>
      `Bonjour ${prenom} ${emoji} ! Prêt pour une nouvelle mission ?`,
    homeSubtitle:
      'Découvre les secrets de la robotique et de Scratch, réussis tes défis pour gagner des médailles 🥇 et partage tes inventions dans la galerie des Ateliers !',
    homeBtnAteliers: 'Voir les Ateliers',
    homeCurrentLevel: 'Mon niveau actuel',
    homeRobotixPoints: 'Points Robotix',
    homePointsToNext: (pts) => `Encore ${pts} pts pour monter !`,
    homeMaxLevel: 'Niveau maximum atteint 👑',
    homeMyBadges: 'Mes Badges gagnés',
    homeSeeCollection: 'Voir ma collection',
    homeLatestLessons: '📚 Dernières Leçons',
    homeStudentLessons: (classe, groupe) => `📚 Leçons de ${classe} - ${groupe}`,
    homeSeeAll: 'Tout voir →',
    homeNoLessons: 'Aucune leçon publiée pour le moment',
    homeNoLessonsSub: 'Ton Professeur prépare tes prochaines aventures Scratch et robotique !',
    homeLessonMeta: 'Résumé, Exercice & Évaluation',
    homeProjectOfWeek: 'Projet de la semaine',
    homeGallery: 'Galerie →',
    homeLikes: "J'aime",
    homeFirstProject: 'Sois le premier à publier ton projet !',
    homeFirstProjectSub: 'Prends en photo ton robot ou ton jeu Scratch et partage-le dans les Ateliers.',
    homeGoAteliers: 'Aller aux Ateliers',

    lessonsPageTitle: '📚 Leçons de Robotique & Scratch',
    lessonsPageSubProf: 'Gère les leçons et évaluations de toutes les classes et groupes en temps réel.',
    lessonsPageSubStudent: (classe, groupe) => `Tes leçons dédiées pour ${classe} - ${groupe}`,
    lessonsAddRecherche: '➕ Ajouter une Recherche',
    lessonsCreateLesson: 'Créer une leçon',
    lessonsViewByClass: '🏫 Voir par Classe :',
    lessonsGroupFilter: 'Groupe :',
    lessonsAllClasses: 'Toutes',
    lessonsAllGroups: 'Tous les groupes',
    lessonsSearchPlaceholderProf: 'Rechercher une leçon par titre ou contenu…',
    lessonsSearchPlaceholderStudent: (classe) => `Rechercher dans mes leçons de ${classe}…`,
    lessonsRecherchesTitle: '🔍 Recherches des leçons',
    lessonsViewBtn: '▶ Voir',
    lessonsEditBtn: '✏️ Modifier',
    lessonsDeleteBtn: '🗑️ Supprimer',
    lessonsBackToLessons: 'Retour aux leçons',
    lessonsDeleteThisLesson: 'Supprimer cette leçon',
    lessonsShowBtn: '👁️ Afficher',
    lessonsHideBtn: '🙈 Masquer',
    lessonsHiddenBadge: '🙈 Masquée',
    lessonsPublished: 'Publiée ✅',
    lessonsDraft: 'Brouillon ✏️',
    lessonsTabResume: 'Résumé',
    lessonsTabExercise: 'Exercice',
    lessonsTabEvaluation: 'Évaluation',
    lessonsTabRecherche: 'Recherche',
    lessonsSeeRecherche: '🔍 Voir la Recherche',
    lessonsEmptyTitle: 'Aucune leçon disponible pour le moment',
    lessonsEmptySearch: 'Aucune leçon trouvée pour cette recherche',
    lessonsEmptySubProf: 'Clique sur « Créer une leçon » pour ajouter une nouvelle leçon en choisissant sa Classe et son Groupe.',
    lessonsEmptySubStudent: 'Ton Professeur ajoutera bientôt de nouvelles leçons pour ta classe !',
    lessonsNumberLabel: (n) => `Leçon ${n}`,
    lessonsReadyExercise: '🧩 Exercice prêt',
    lessonsReadyEval: '🎯 Évaluation prête',
    lessonsReadyRecherche: '🔍 Recherche prête',

    lmsBackHome: 'Retour',
    lmsHeaderTitle: 'Leçons',
    lmsHeaderSubtitle: 'Informatique Primaire',
    lmsStatsTotal: 'Total des leçons',
    lmsStatsPublished: 'Leçons publiées',
    lmsStatsCompleted: 'Leçons terminées',
    lmsStatsRemaining: 'Leçons restantes',
    lmsFilterAllLevels: 'Tous les niveaux',
    lmsFilterAllYears: 'Toutes les années',
    lmsFilterAllGroups: 'Tous les groupes',
    lmsFilterAllStatuses: 'Tous les statuts',
    lmsFilterPublished: 'Leçons publiées',
    lmsFilterDrafts: 'Brouillons',
    lmsFilterReset: 'Réinitialiser',
    lmsProgressLabel: (done, total) => `Progression : ${done}/${total} terminées`,
    lmsRemainingLabel: (count) => `${count} restante${count > 1 ? 's' : ''}`,
    lmsStatusAvailable: 'Disponible',
    lmsStatusUnavailable: 'Non disponible',
    lmsStatusDone: 'Terminée',
    lmsStatusConsulted: 'Consultée',
    lmsStatusPending: 'À faire',
    lmsDescResume: 'Cours et explications',
    lmsDescExercises: 'Pratique interactive',
    lmsDescEvaluation: 'Quiz et notation',
    lmsDescRecherche: 'Découverte et exploration',
    lmsReadAction: 'Lire',
    lmsViewAction: 'Voir',
    lmsExosCount: (count) => `${count} exo${count > 1 ? 's' : ''}`,
    lmsQuestionsCount: (count) => `${count} Q`,
    lmsFileReady: 'Fichier',
    lmsStartLesson: 'Commencer la leçon',
    lmsContinueLesson: 'Continuer la leçon',
    lmsReviewLesson: 'Revoir la leçon',
    lmsPrevBtn: 'Précédent',
    lmsNextBtn: 'Suivant',
    lmsPublishedPill: 'Publiée',
    lmsDraftPill: 'Brouillon',
    lmsProgressOverview: 'Suivi de ta progression',
    lmsScoreResult: (score) => `Note : ${score}/20`,
    lmsCatRobotics: 'Robotique',
    lmsCatScratch: 'Scratch & Code',
    lmsCatComputing: 'Informatique',
    lmsPlatformSubtitle: 'Apprends. Pratique. Progresse.',
    lmsWelcomeTitle: 'Bienvenue dans ton espace d’apprentissage !',
    lmsWelcomeSubtitle: 'Explore les leçons et réalise tes activités.',
    lmsKpiLessons: 'Leçons',
    lmsKpiCompleted: 'Terminées',
    lmsKpiProgress: 'Progression',
    lmsKpiRemaining: 'Restantes',
    lmsStudentInClass: (classe, groupe) => `Tu es en ${classe} - ${groupe}`,
    lmsProfSpaceTitle: 'Pilotage des classes et contenus',
    lmsSeeDetails: 'Voir détails',
    lmsAvailableLessonsChip: (count) => `${count} leçon${count > 1 ? 's' : ''} disponible${count > 1 ? 's' : ''}`,
    lmsAvailableEvalsChip: (count) => `${count} évaluation${count > 1 ? 's' : ''} disponible${count > 1 ? 's' : ''}`,
    lmsMyLearnings: 'Mes apprentissages',
    lmsLessonsCountFound: (count) => `${count} leçon${count > 1 ? 's' : ''} disponible${count > 1 ? 's' : ''}`,
    lmsSearchPlaceholder: 'Rechercher une leçon…',
    lmsFiltersBtn: 'Filtres',
    lmsFilterAvailability: 'Disponibilité',
    lmsFilterAvailAll: 'Toutes les leçons',
    lmsFilterAvailResume: 'Avec résumé',
    lmsFilterAvailExercice: 'Avec exercices',
    lmsFilterAvailEval: 'Avec évaluation',
    lmsFilterAvailRecherche: 'Avec recherche',
    lmsContinueLearningCta: 'Continuer mon apprentissage',
    lmsStartLearningCta: 'Commencer mon apprentissage',
    lmsReviewLearningCta: 'Revoir mes leçons',
    lmsSidebarCollapse: 'Réduire le menu',
    lmsSidebarExpand: 'Déplier le menu',
    lmsNotificationsLabel: 'Notifications',
    lmsNotificationsEmpty: 'Aucune notification en attente',
    lmsNotificationsPendingReq: (count) => `${count} demande${count > 1 ? 's' : ''} élève à valider`,
    lmsNotificationsPendingAteliers: (count) => `${count} atelier${count > 1 ? 's' : ''} à valider`,
    lmsNotificationsReadyEvals: (count) => `${count} évaluation${count > 1 ? 's' : ''} prête${count > 1 ? 's' : ''}`,
    lmsProfileMenuLabel: 'Menu utilisateur',

    resumeTitle: '📖 Résumé de la leçon',
    resumeSubtitle: (niveau, published) =>
      `Niveau ${niveau} - ${published ? 'Version publiée' : 'Version brouillon'}`,
    resumeDownloadBtn: 'Télécharger PDF',
    resumeDownloadingBtn: 'Préparation…',
    resumeEditBtn: 'Modifier le résumé',
    resumeWriteBtn: 'Rédiger le résumé',
    resumeDeleteBtn: 'Supprimer le résumé',
    resumeEmptyTitle: 'Le Prof prépare encore le résumé de cette leçon !',
    resumeEmptySubProf: 'Utilise les outils ci-dessous (import manuel ou génération IA) puis clique sur « Publier le Résumé ».',
    resumeEmptySubStudent: 'Reviens très vite pour découvrir tous les secrets de cette leçon.',
    resumeOpenFileBtn: 'Ouvrir / Télécharger le fichier',
    resumePdfTitle: 'Résumé de la leçon',
    resumePdfSubtitle: (lessonTitle, niveau) =>
      lessonTitle ? `${lessonTitle}  -  Niveau ${niveau} - Version publiée` : `Niveau ${niveau} - Version publiée`,
    resumePdfEmptyFallback: 'Résumé non renseigné.',

    quizNotReadyEval: "Le Prof prépare encore l'évaluation",
    quizNotReadyEx: "Le Prof prépare encore l'exercice",
    quizNotReadySub: 'Dès que ton Professeur cliquera sur Publier, le contenu apparaîtra ici automatiquement !',
    quizEvalHeader: '🎯 Évaluation notée sur 20',
    quizExHeader: '🧩 Exercice interactif',
    quizVerifiedCount: (checked, total) => `${checked}/${total} réponses vérifiées`,
    quizDownloadPdf: 'Télécharger en PDF',
    quizDownloadEvalPdf: 'Télécharger mon Évaluation en PDF',
    quizLiveScore: 'Score en direct',
    quizPointsScale: (pts) => `Barème : ${pts} pts`,
    quizAnswerPlaceholder: 'Écris ta réponse ici…',
    quizCheckAnswer: 'Vérifier ma réponse',
    quizCorrectMsg: (pts) => `Bravo ! +${pts} points 🎉`,
    quizWrongMsg: (expected) => `Oups ! La bonne réponse était : « ${expected} »`,
    quizFinishSeeResult: 'Voir mon résultat et mon Badge !',
    quizFinishCalculate: 'Terminer et calculer ma note /20',
    quizYourGrade: (score) => `Ta note : ${score} / 20`,
    quizSummaryLine: (correct, total, xp) =>
      `${correct} bonne(s) réponse(s) sur ${total} · +${xp} Points Robotix`,
    quizAddedToProfile: 'ajoutés à ton profil !',
    quizAlreadyDoneEval: 'Évaluation déjà terminée',
    quizAlreadyDoneEx: 'Exercice déjà terminé',
    quizDoneOn: (date) => `Terminé le ${date} · Résultat enregistré dans ton profil !`,

    rechercheNoneTitle: 'Aucune recherche ajoutée pour cette leçon',
    rechercheNoneProf: 'Ajoute un lien Google Drive, YouTube, Wikipedia ou tout autre site éducatif pour tes élèves.',
    rechercheNoneStudent: "Ton Professeur n'a pas encore ajouté de recherche pour cette leçon.",
    rechercheLoadingVideo: (provider) => `Chargement de la vidéo (${provider})…`,
    rechercheBlockedMsg: "Ce site ne peut pas s'afficher ici. Clique pour ouvrir la recherche :",
    rechercheOpenExternal: '🔗 Ouvrir la recherche',

    profileNotConnected: 'Profil Élève non connecté',
    profileOpenIdentification: 'Ouvrir la page Identification Élève',
    parentSpaceBadge: '👨‍👩‍👧 Espace Parent',
    parentNotFound: 'Compte enfant introuvable',
    parentBackHome: "Retour à l'accueil",

    profValidatedStudentsTitle: '👨‍🎓 Élèves validés',
    profSearchStudentPlaceholder: 'Rechercher un élève...',
    profAllClasses: 'Toutes les classes',
    profAllGroups: 'Tous les groupes',
    profClearFilterBtn: 'Effacer',
    profNoStudentFound: 'Aucun élève trouvé',
    profValidatedCount: (n) => `${n} ${n > 1 ? 'élèves validés' : 'élève validé'}`,
    profFoundCount: (n) => `${n} ${n > 1 ? 'élèves trouvés' : 'élève trouvé'}`,

    profAuthTitle: 'Espace Professeur',
    profAuthSubtitle: "Accès réservé à l'enseignant via Google",
    profGoogleSignInBtn: 'Connexion avec Google',
    profGoogleSigningIn: 'Connexion en cours…',
    profCancelBtn: 'Annuler',
    profLogoutBtn: 'Déconnexion',
    profConnectedAs: 'Connecté :',

    portalBrandName: 'Informatique Primaire',
    portalBrandLine1: 'Informatique',
    portalBrandLine2: 'Primaire',
    portalBannerLine1: 'Bienvenue sur',
    portalWelcomeTitle: 'Bienvenue sur votre plateforme éducative',
    portalWelcomeSubtitle: 'Apprendre, pratiquer et progresser à son rythme',
    portalHeroCta: 'Découvrir les formations',
    portalIntroText:
      'Une plateforme scolaire interactive dédiée au primaire (CP à 6ème) : cours clairs, exercices, évaluations notées, Studio Scratch, bases HTML/CSS/Python et suivi en temps réel.',
    portalBackHome: "Retour à l'accueil",
    portalCardStudentTitle: 'Espace Élève',
    portalCardStudentDesc:
      'Accédez à vos cours, exercices, évaluations et suivez votre progression.',
    portalCardStudentBtn: 'Accéder à mon espace',
    portalCardParentTitle: 'Espace Parent',
    portalCardParentDesc:
      'Suivez les résultats, les activités et la progression scolaire de votre enfant.',
    portalCardParentBtn: "Accéder à l'espace parent",
    portalCardProfTitle: 'Espace Professeur',
    portalCardProfDesc: 'Gérez vos cours, vos exercices, vos élèves et leurs résultats.',
    portalCardProfBtn: 'Connexion professeur',
    portalCardAiTitle: 'Assistant IA éducatif',
    portalCardAiDesc:
      'Posez vos questions et obtenez une aide intelligente pour comprendre vos leçons et résoudre vos difficultés.',
    portalCardAiBtn: "Discuter avec l'assistant",
    portalCardConcoursTitle: 'Espace Concours',
    portalCardConcoursDesc:
      'Participe aux concours de robotique , exercices et de Scratch,relève le défi et gagne ta place sur le podium !',
    portalCardConcoursBtn: 'Voir les concours',
    concoursPageTitle: 'Classement par classe — Espace Concours',
    concoursPageSubtitle:
      'Le podium de chaque classe se met à jour automatiquement à partir des points obtenus aux exercices, évaluations, projets et ateliers.',
    concoursParticipantsCount: (count) =>
      `${count} élève${count > 1 ? 's' : ''} classé${count > 1 ? 's' : ''}`,
    concoursEmptyClass: 'Aucun élève classé dans cette classe pour le moment.',
    concoursNoGradesTitle: '⏳ Aucune note pour le moment',
    concoursNoGradesSubtitle: 'Le classement apparaîtra dès que le prof ajoute une note.',
    concoursNoGradeYet: 'Pas encore de note',
    concoursViewFullClassBtn: 'Voir tout le classement de la classe',
    concoursFullClassTitle: (classe) => `Classement complet — ${classe}`,
    concoursCloseModal: 'Fermer',
    portalFooterSchool: 'École Jall Al Amal',
    portalFooterTeacher: 'Prof. Mahfoud M.',
    portalFooterYear: '© 2026',
    aiTitle: 'Assistant IA éducatif',
    aiSubtitle: 'Aide aux leçons, Scratch, HTML, CSS, Python et informatique au primaire',
    aiNewConversation: 'Nouvelle conversation',
    aiLevelLabel: 'Niveau',
    aiInputPlaceholder: 'Pose ta question sur une leçon, Scratch, HTML, CSS ou Python…',
    aiSendBtn: 'Envoyer',
    aiThinking: "L'assistant prépare une explication…",
    aiWelcomeHeading: 'Bonjour ! Comment puis-je t’aider aujourd’hui ?',
    aiWelcomeHint:
      'Je t’aide à réfléchir étape par étape avec des exemples simples adaptés au niveau primaire.',
    aiStarter1: 'Explique-moi le rôle de la souris et du clavier',
    aiStarter2: 'Comment faire avancer un lutin avec une boucle en Scratch ?',
    aiStarter3: 'Donne-moi un exemple simple en HTML et CSS',
    aiStarter4: 'Propose-moi un petit exercice sur ma leçon',
    aiQuotaAvailable: (remaining, limit) =>
      `Il te reste ${remaining} / ${limit} questions aujourd'hui`,
    aiQuotaExhausted: (limit) =>
      `Tu as utilisé tes ${limit} questions du jour. Reviens demain !`,
    aiQuotaResetInfo: 'Réinitialisation automatique à minuit (Africa/Casablanca)',
  },

  en: {
    navAccueil: 'Home',
    navLecons: 'Lessons',
    navScratch: 'Scratch Studio',
    navScratchMobile: 'Scratch',
    navFormationScratch: 'Scratch Training',
    navScratchCours: 'Courses',
    navScratchExercices: 'Solved Exercises',
    navRobotique: 'Robotics',
    navAteliers: 'Workshops',
    navAssistant: 'AI Assistant',
    navAssistantMobile: 'AI',
    navProfil: 'My Profile',
    navProfilMobile: 'Profile',
    logout: 'Sign out',
    modeProf: 'Teacher Mode',
    espaceProf: 'Teacher Space',
    espaceParent: 'Parent Space',
    loadingSchool: 'Connecting to your school in real time…',
    footerSchoolFallback: 'Primary School in Morocco',
    footerCopyright: 'Robotics & Scratch · Prof Mahfoud Mustapha · Copyright@Mahfoud2026',

    idTopSubtitle: '🇲🇦 Robotics & Scratch · Grade 1 to Grade 6',
    idWelcomeBadge: '👋 Welcome to ROBOTIX!',
    idHeroTitle: 'Ready to code robots and build with Scratch? 🚀',
    idHeroBodyPrefix: 'Before exploring your lessons, quizzes, and creative workshops, sign in with the ',
    idHeroBodyCode: 'School Code',
    idHeroBodySuffix: ' given by your Teacher.',
    idFeatureLevels: '📚 Grade 1 to Grade 6',
    idFeatureBadges: '🏅 Badges & Points',
    idFeatureAteliers: '🔧 Workshop Gallery',
    idFormTitle: '🔑 Student Registration',
    idFormSubtitle: 'Fill in your profile to join your school.',
    idTabRegister: 'Register',
    idTabLogin: 'Login',
    idSchoolCodeLabel: '🔐 Secret School Code',
    idFirstNameLabel: '🙂 First Name',
    idLastNameLabel: '📛 Last Name',
    idLastNameFrLabel: 'Nom en français *',
    idFirstNameFrLabel: 'Prénom en français *',
    idFrenchNameHint: 'Letters only — automatically converted to UPPERCASE',
    idFrenchNameRequiredError: 'Please write your last name and first name in French, it is required',
    idLastNameArLabel: '📛 Last name in Arabic (optional)',
    idFirstNameArLabel: '🙂 First name in Arabic (optional)',
    idClassLabel: '🎒 Class',
    idGroupLabel: '👥 Group',
    idAvatarLabel: '🎭 Choose your Avatar',
    idGirl: 'Girl',
    idBoy: 'Boy',
    idSubmitBtn: 'Send my access request',
    idSubmittingBtn: 'Sending…',
    idQuickLoginTitle: 'Sign In',
    idQuickLoginSubtitle: 'Already registered and approved? Enter your Last Name and First Name to enter directly.',
    idQuickLoginLastName: '📛 Last Name',
    idQuickLoginBtn: 'Sign In',
    idQuickLoginChecking: 'Checking…',
    idPendingSent: 'Request sent successfully',
    idPendingTitle: 'Request sent! Ask your Teacher to approve 🎉',
    idPendingWait: 'Waiting for real-time approval from your Teacher…',
    idPendingReset: 'Edit my info or switch student',
    idAlreadySentMessage: 'Request already sent! Please wait for your Teacher to approve.',
    idPendingLocalTitle: 'Waiting for approval',

    homeDefaultSchool: '🇲🇦 ROBOTIX Primary School',
    homeWelcomeGuest: 'Welcome to your ROBOTIX Lab! 🤖',
    homeWelcomeStudent: (prenom, emoji) =>
      `Hello ${prenom} ${emoji}! Ready for a new mission?`,
    homeSubtitle:
      'Discover the secrets of robotics and Scratch, complete challenges to earn medals 🥇 and share your creations in the Workshops gallery!',
    homeBtnAteliers: 'View Workshops',
    homeCurrentLevel: 'My current level',
    homeRobotixPoints: 'Robotix Points',
    homePointsToNext: (pts) => `${pts} more pts to level up!`,
    homeMaxLevel: 'Maximum level reached 👑',
    homeMyBadges: 'My Earned Badges',
    homeSeeCollection: 'View my collection',
    homeLatestLessons: '📚 Latest Lessons',
    homeStudentLessons: (classe, groupe) => `📚 Lessons for ${classe} - ${groupe}`,
    homeSeeAll: 'See all →',
    homeNoLessons: 'No published lessons yet',
    homeNoLessonsSub: 'Your Teacher is preparing your next Scratch and robotics adventures!',
    homeLessonMeta: 'Summary, Exercise & Quiz',
    homeProjectOfWeek: 'Project of the Week',
    homeGallery: 'Gallery →',
    homeLikes: 'Likes',
    homeFirstProject: 'Be the first to share your project!',
    homeFirstProjectSub: 'Take a photo of your robot or Scratch game and share it in Workshops.',
    homeGoAteliers: 'Go to Workshops',

    lessonsPageTitle: '📚 Robotics & Scratch Lessons',
    lessonsPageSubProf: 'Manage lessons, summaries, and evaluations for all classes and groups.',
    lessonsPageSubStudent: (classe, groupe) => `Your lessons for ${classe} - ${groupe}`,
    lessonsAddRecherche: '➕ Add Research',
    lessonsCreateLesson: 'Create Lesson',
    lessonsViewByClass: '🏫 Filter by Class:',
    lessonsGroupFilter: 'Group:',
    lessonsAllClasses: 'All',
    lessonsAllGroups: 'All groups',
    lessonsSearchPlaceholderProf: 'Search a lesson by title or content…',
    lessonsSearchPlaceholderStudent: (classe) => `Search my ${classe} lessons…`,
    lessonsRecherchesTitle: '🔍 Lesson Research Links',
    lessonsViewBtn: '▶ View',
    lessonsEditBtn: '✏️ Edit',
    lessonsDeleteBtn: '🗑️ Delete',
    lessonsBackToLessons: 'Back to lessons',
    lessonsDeleteThisLesson: 'Delete this lesson',
    lessonsShowBtn: '👁️ Show',
    lessonsHideBtn: '🙈 Hide',
    lessonsHiddenBadge: '🙈 Hidden',
    lessonsPublished: 'Published ✅',
    lessonsDraft: 'Draft ✏️',
    lessonsTabResume: 'Summary',
    lessonsTabExercise: 'Exercise',
    lessonsTabEvaluation: 'Quiz',
    lessonsTabRecherche: 'Research',
    lessonsSeeRecherche: '🔍 View Research',
    lessonsEmptyTitle: 'No lessons available yet',
    lessonsEmptySearch: 'No lessons found for this search',
    lessonsEmptySubProf: 'Click "Create Lesson" to add a new lesson with its Class and Group.',
    lessonsEmptySubStudent: 'Your Teacher will add new lessons for your class soon!',
    lessonsNumberLabel: (n) => `Lesson ${n}`,
    lessonsReadyExercise: '🧩 Exercise ready',
    lessonsReadyEval: '🎯 Quiz ready',
    lessonsReadyRecherche: '🔍 Research ready',

    lmsBackHome: 'Back',
    lmsHeaderTitle: 'Lessons',
    lmsHeaderSubtitle: 'Primary Computing',
    lmsStatsTotal: 'Total lessons',
    lmsStatsPublished: 'Published lessons',
    lmsStatsCompleted: 'Completed lessons',
    lmsStatsRemaining: 'Remaining lessons',
    lmsFilterAllLevels: 'All levels',
    lmsFilterAllYears: 'All years',
    lmsFilterAllGroups: 'All groups',
    lmsFilterAllStatuses: 'All statuses',
    lmsFilterPublished: 'Published lessons',
    lmsFilterDrafts: 'Drafts',
    lmsFilterReset: 'Reset',
    lmsProgressLabel: (done, total) => `Progress: ${done}/${total} completed`,
    lmsRemainingLabel: (count) => `${count} remaining`,
    lmsStatusAvailable: 'Available',
    lmsStatusUnavailable: 'Unavailable',
    lmsStatusDone: 'Completed',
    lmsStatusConsulted: 'Viewed',
    lmsStatusPending: 'To do',
    lmsDescResume: 'Course & explanations',
    lmsDescExercises: 'Interactive practice',
    lmsDescEvaluation: 'Quiz & grading',
    lmsDescRecherche: 'Discovery & exploration',
    lmsReadAction: 'Read',
    lmsViewAction: 'View',
    lmsExosCount: (count) => `${count} ex.`,
    lmsQuestionsCount: (count) => `${count} Q`,
    lmsFileReady: 'File',
    lmsStartLesson: 'Start lesson',
    lmsContinueLesson: 'Continue lesson',
    lmsReviewLesson: 'Review lesson',
    lmsPrevBtn: 'Previous',
    lmsNextBtn: 'Next',
    lmsPublishedPill: 'Published',
    lmsDraftPill: 'Draft',
    lmsProgressOverview: 'Your lesson progress',
    lmsScoreResult: (score) => `Score: ${score}/20`,
    lmsCatRobotics: 'Robotics',
    lmsCatScratch: 'Scratch & Code',
    lmsCatComputing: 'Computer Science',
    lmsPlatformSubtitle: 'Learn. Practice. Progress.',
    lmsWelcomeTitle: 'Welcome to your learning space!',
    lmsWelcomeSubtitle: 'Explore your lessons and complete your activities.',
    lmsKpiLessons: 'Lessons',
    lmsKpiCompleted: 'Completed',
    lmsKpiProgress: 'Progress',
    lmsKpiRemaining: 'Remaining',
    lmsStudentInClass: (classe, groupe) => `You are in ${classe} - ${groupe}`,
    lmsProfSpaceTitle: 'Classes & Content Management',
    lmsSeeDetails: 'View details',
    lmsAvailableLessonsChip: (count) => `${count} available lesson${count > 1 ? 's' : ''}`,
    lmsAvailableEvalsChip: (count) => `${count} available quiz${count > 1 ? 'zes' : ''}`,
    lmsMyLearnings: 'My Learning Library',
    lmsLessonsCountFound: (count) => `${count} available lesson${count > 1 ? 's' : ''}`,
    lmsSearchPlaceholder: 'Search a lesson…',
    lmsFiltersBtn: 'Filters',
    lmsFilterAvailability: 'Availability',
    lmsFilterAvailAll: 'All lessons',
    lmsFilterAvailResume: 'With summary',
    lmsFilterAvailExercice: 'With exercises',
    lmsFilterAvailEval: 'With quiz',
    lmsFilterAvailRecherche: 'With research',
    lmsContinueLearningCta: 'Continue my learning',
    lmsStartLearningCta: 'Start my learning',
    lmsReviewLearningCta: 'Review my lessons',
    lmsSidebarCollapse: 'Collapse menu',
    lmsSidebarExpand: 'Expand menu',
    lmsNotificationsLabel: 'Notifications',
    lmsNotificationsEmpty: 'No pending notifications',
    lmsNotificationsPendingReq: (count) => `${count} student request${count > 1 ? 's' : ''} pending`,
    lmsNotificationsPendingAteliers: (count) => `${count} workshop${count > 1 ? 's' : ''} pending`,
    lmsNotificationsReadyEvals: (count) => `${count} quiz${count > 1 ? 'zes' : ''} ready to take`,
    lmsProfileMenuLabel: 'User menu',

    resumeTitle: '📖 Lesson Summary',
    resumeSubtitle: (niveau, published) =>
      `Level ${niveau} - ${published ? 'Published version' : 'Draft version'}`,
    resumeDownloadBtn: 'Download PDF',
    resumeDownloadingBtn: 'Preparing…',
    resumeEditBtn: 'Edit summary',
    resumeWriteBtn: 'Write summary',
    resumeDeleteBtn: 'Delete summary',
    resumeEmptyTitle: 'Your Teacher is still preparing this lesson summary!',
    resumeEmptySubProf: 'Use the tools below and click "Publish Summary".',
    resumeEmptySubStudent: 'Come back soon to discover all the secrets of this lesson.',
    resumeOpenFileBtn: 'Open / Download file',
    resumePdfTitle: 'Lesson Summary',
    resumePdfSubtitle: (lessonTitle, niveau) =>
      lessonTitle ? `${lessonTitle}  -  Level ${niveau} - Published version` : `Level ${niveau} - Published version`,
    resumePdfEmptyFallback: 'No summary available yet.',

    quizNotReadyEval: 'Your Teacher is still preparing this quiz',
    quizNotReadyEx: 'Your Teacher is still preparing this exercise',
    quizNotReadySub: 'As soon as your Teacher clicks Publish, it will appear here automatically!',
    quizEvalHeader: '🎯 Graded Quiz (/20)',
    quizExHeader: '🧩 Interactive Exercise',
    quizVerifiedCount: (checked, total) => `${checked}/${total} answers checked`,
    quizDownloadPdf: 'Download PDF',
    quizDownloadEvalPdf: 'Download my Quiz PDF',
    quizLiveScore: 'Live Score',
    quizPointsScale: (pts) => `Points: ${pts} pts`,
    quizAnswerPlaceholder: 'Type your answer here…',
    quizCheckAnswer: 'Check my answer',
    quizCorrectMsg: (pts) => `Well done! +${pts} points 🎉`,
    quizWrongMsg: (expected) => `Oops! The right answer was: "${expected}"`,
    quizFinishSeeResult: 'See my result and Badge!',
    quizFinishCalculate: 'Finish and calculate my score /20',
    quizYourGrade: (score) => `Your score: ${score} / 20`,
    quizSummaryLine: (correct, total, xp) =>
      `${correct} correct answer(s) out of ${total} · +${xp} Robotix Points`,
    quizAddedToProfile: 'added to your profile!',
    quizAlreadyDoneEval: 'Quiz already completed',
    quizAlreadyDoneEx: 'Exercise already completed',
    quizDoneOn: (date) => `Completed on ${date} · Saved to your profile!`,

    rechercheNoneTitle: 'No research added for this lesson',
    rechercheNoneProf: 'Add a Google Drive, YouTube, Wikipedia, or any educational link for your students.',
    rechercheNoneStudent: 'Your Teacher has not added research for this lesson yet.',
    rechercheLoadingVideo: (provider) => `Loading video (${provider})…`,
    rechercheBlockedMsg: 'This site cannot be displayed here. Click to open the research:',
    rechercheOpenExternal: '🔗 Open research',

    profileNotConnected: 'Student profile not signed in',
    profileOpenIdentification: 'Open Student Sign-In page',
    parentSpaceBadge: '👨‍👩‍👧 Parent Space',
    parentNotFound: 'Child account not found',
    parentBackHome: 'Back to Home',

    profValidatedStudentsTitle: '👨‍🎓 Validated Students',
    profSearchStudentPlaceholder: 'Search a student...',
    profAllClasses: 'All classes',
    profAllGroups: 'All groups',
    profClearFilterBtn: 'Clear',
    profNoStudentFound: 'No student found',
    profValidatedCount: (n) => `${n} ${n === 1 ? 'validated student' : 'validated students'}`,
    profFoundCount: (n) => `${n} ${n === 1 ? 'student found' : 'students found'}`,

    profAuthTitle: 'Teacher Space',
    profAuthSubtitle: 'Secure access reserved for the teacher via Google',
    profGoogleSignInBtn: 'Sign in with Google',
    profGoogleSigningIn: 'Signing in…',
    profCancelBtn: 'Cancel',
    profLogoutBtn: 'Sign out',
    profConnectedAs: 'Signed in:',

    portalBrandName: 'Primary Computing',
    portalBrandLine1: 'Primary',
    portalBrandLine2: 'Computing',
    portalBannerLine1: 'Welcome to',
    portalWelcomeTitle: 'Welcome to your educational platform',
    portalWelcomeSubtitle: 'Learn, practice and progress at your own pace',
    portalHeroCta: 'Explore courses',
    portalIntroText:
      'An interactive primary school learning platform (Grade 1 to Grade 6) with structured lessons, exercises, quizzes, Scratch Studio, coding basics, and real-time progress tracking.',
    portalBackHome: 'Back to Home',
    portalCardStudentTitle: 'Student Space',
    portalCardStudentDesc:
      'Access your lessons, exercises, quizzes and track your learning progress.',
    portalCardStudentBtn: 'Access my space',
    portalCardParentTitle: 'Parent Space',
    portalCardParentDesc:
      "Follow your child's results, activities and school progress in real time.",
    portalCardParentBtn: 'Access parent space',
    portalCardProfTitle: 'Teacher Space',
    portalCardProfDesc: 'Manage your lessons, exercises, students and their results.',
    portalCardProfBtn: 'Teacher login',
    portalCardAiTitle: 'Educational AI Assistant',
    portalCardAiDesc:
      'Ask your questions and get smart help to understand your lessons and solve difficulties.',
    portalCardAiBtn: 'Chat with assistant',
    portalCardConcoursTitle: 'Competition Space',
    portalCardConcoursDesc:
      'Take part in robotics, exercises and Scratch competitions, take on the challenge and earn your spot on the podium!',
    portalCardConcoursBtn: 'View competitions',
    concoursPageTitle: 'Class Leaderboard — Competition Space',
    concoursPageSubtitle:
      'Each class podium updates automatically from points earned across exercises, assessments, and projects.',
    concoursParticipantsCount: (count) =>
      `${count} ranked student${count === 1 ? '' : 's'}`,
    concoursEmptyClass: 'No ranked students in this class yet.',
    concoursNoGradesTitle: '⏳ No grades yet',
    concoursNoGradesSubtitle: 'The leaderboard will appear as soon as the teacher adds a grade.',
    concoursNoGradeYet: 'No grade yet',
    concoursViewFullClassBtn: 'See full class ranking',
    concoursFullClassTitle: (classe) => `Full Ranking — ${classe}`,
    concoursCloseModal: 'Close',
    portalFooterSchool: 'Jall Al Amal School',
    portalFooterTeacher: 'Prof. Mahfoud M.',
    portalFooterYear: '© 2026',
    aiTitle: 'Educational AI Assistant',
    aiSubtitle: 'Guided help for lessons, Scratch, HTML, CSS, Python and primary computing',
    aiNewConversation: 'New conversation',
    aiLevelLabel: 'Level',
    aiInputPlaceholder: 'Ask a question about a lesson, Scratch, HTML, CSS or Python…',
    aiSendBtn: 'Send',
    aiThinking: 'The assistant is preparing a clear explanation…',
    aiWelcomeHeading: 'Hello! How can I help you learn today?',
    aiWelcomeHint:
      'I guide you step by step with simple examples tailored to primary school students.',
    aiStarter1: 'Explain the role of the mouse and keyboard simply',
    aiStarter2: 'How do loops work in Scratch?',
    aiStarter3: 'Show me a simple HTML and CSS example',
    aiStarter4: 'Give me a short practice exercise for my level',
    aiQuotaAvailable: (remaining, limit) => `You have ${remaining} / ${limit} questions left today`,
    aiQuotaExhausted: (limit) =>
      `You have used your ${limit} questions for today. Come back tomorrow!`,
    aiQuotaResetInfo: 'Resets automatically at midnight (Africa/Casablanca)',
  },
};

export function formatLevelForLang(classe: NiveauClasse, lang: AppLang): string {
  if (lang === 'ar') {
    const map: Record<NiveauClasse, string> = {
      CP: 'المستوى الأول ابتدائي (CP)',
      CE1: 'المستوى الثاني ابتدائي (CE1)',
      CE2: 'المستوى الثالث ابتدائي (CE2)',
      CM1: 'المستوى الرابع ابتدائي (CM1)',
      CM2: 'المستوى الخامس ابتدائي (CM2)',
      '6ème': 'المستوى السادس ابتدائي (6ème)',
    };
    return map[classe] ?? classe;
  }
  if (lang === 'en') {
    const map: Record<NiveauClasse, string> = {
      CP: 'Grade 1 (CP)',
      CE1: 'Grade 2 (CE1)',
      CE2: 'Grade 3 (CE2)',
      CM1: 'Grade 4 (CM1)',
      CM2: 'Grade 5 (CM2)',
      '6ème': 'Grade 6 (6ème)',
    };
    return map[classe] ?? classe;
  }
  const map: Record<NiveauClasse, string> = {
    CP: '1ère année',
    CE1: '2ème année',
    CE2: '3ème année',
    CM1: '4ème année',
    CM2: '5ème année',
    '6ème': '6ème année',
  };
  return map[classe] ?? classe;
}

export function formatTargetGroupForLang(groupe: TargetGroupe, lang: AppLang): string {
  if (lang === 'ar') {
    if (groupe === 'A') return 'الفوج A';
    if (groupe === 'B') return 'الفوج B';
    return 'جميع الأفواج';
  }
  if (lang === 'en') {
    if (groupe === 'A') return 'Group A';
    if (groupe === 'B') return 'Group B';
    return 'All groups';
  }
  if (groupe === 'A') return 'Groupe A';
  if (groupe === 'B') return 'Groupe B';
  return 'Tous les groupes';
}

export function translateRobotixLevelName(frenchName: string, lang: AppLang): string {
  if (lang === 'fr') return frenchName;
  const map: Record<string, { ar: string; en: string }> = {
    Apprenti: { ar: 'مبتدئ', en: 'Apprentice' },
    Roboticien: { ar: 'مبرمج روبوت', en: 'Roboticist' },
    'Super Roboticien': { ar: 'بطل الروبوتيك', en: 'Super Roboticist' },
    'Maître Roboticien': { ar: 'أستاذ الروبوتيك', en: 'Master Roboticist' },
  };
  return map[frenchName]?.[lang] ?? frenchName;
}

/**
 * Dictionnaire pédagogique trilingue (FR -> AR / EN) pour traduire instantanément les titres,
 * textes de résumés, questions QCM et réponses des leçons de robotique & informatique du primaire.
 */
const EXACT_PHRASE_MAP: Record<string, { ar: string; en: string }> = {
  'la souris': { ar: 'الفأرة', en: 'The Mouse' },
  'le clavier': { ar: 'لوحة المفاتيح', en: 'The Keyboard' },
  "l'écran": { ar: 'الشاشة', en: 'The Screen' },
  'l’écran': { ar: 'الشاشة', en: 'The Screen' },
  "l'ordinateur": { ar: 'الحاسوب', en: 'The Computer' },
  'l’ordinateur': { ar: 'الحاسوب', en: 'The Computer' },
  "l'unité centrale": { ar: 'الوحدة المركزية', en: 'The System Unit' },
  "les éléments essentiels de l'ordinateur": {
    ar: 'العناصر الأساسية للحاسوب',
    en: 'Essential Parts of the Computer',
  },
  'les composants de l’ordinateur': {
    ar: 'مكونات الحاسوب',
    en: 'Components of the Computer',
  },
  'le lutin': { ar: 'الكائن (القط سكراتش)', en: 'The Sprite' },
  'scratch 1 : le lutin': { ar: 'سكراتش 1: الكائن', en: 'Scratch 1: The Sprite' },
  'les boucles': { ar: 'الحلقات التكرارية', en: 'Loops' },
  'les robots': { ar: 'الروبوتات', en: 'Robots' },
  'vrai': { ar: 'صحيح', en: 'True' },
  'faux': { ar: 'خطأ', en: 'False' },
  'clic gauche': { ar: 'النقر بالزر الأيسر', en: 'Left click' },
  'le clic gauche': { ar: 'الزر الأيسر', en: 'The left button' },
  'clic droit': { ar: 'النقر بالزر الأيمن', en: 'Right click' },
  'le clic droit': { ar: 'الزر الأيمن', en: 'The right button' },
  'la molette': { ar: 'العجلة (الرووليت)', en: 'The scroll wheel' },
  'la roulette': { ar: 'العجلة (الرووليت)', en: 'The scroll wheel' },
  'bouton gauche': { ar: 'الزر الأيسر', en: 'Left button' },
  'bouton droit': { ar: 'الزر الأيمن', en: 'Right button' },
  'entrée': { ar: 'مفتاح الإدخال (Entrée)', en: 'Enter key' },
  'espace': { ar: 'مفتاح المسافة (Espace)', en: 'Spacebar' },
  'retour arrière': { ar: 'مفتاح المسح (Retour arrière)', en: 'Backspace' },
  'maj': { ar: 'مفتاح الحروف الكبيرة (Maj)', en: 'Shift' },
};

const SENTENCE_REPLACEMENTS: { pattern: RegExp; ar: string; en: string }[] = [
  // Leçon "La souris" (texte exact Firestore + variante pédagogique)
  {
    pattern: /Bonjour les enfants\s*!\s*Aujourd['’]hui,\s*nous d[ée]couvrons la souris de l['’]ordinateur/gi,
    ar: 'مرحباً يا أطفال! اليوم نكتشف فأرة الحاسوب',
    en: 'Hello kids! Today, we are discovering the computer mouse',
  },
  {
    pattern: /Elle a deux petits boutons\s*:\s*le clic gauche pour choisir et ouvrir les jeux,\s*et le clic droit pour afficher les options/gi,
    ar: 'لديها زران صغيران: الزر الأيسر للاختيار وفتح الألعاب، والزر الأيمن لإظهار الخيارات',
    en: 'It has two small buttons: the left click to choose and open games, and the right click to show options',
  },
  {
    pattern: /On la d[ée]place doucement avec sa main sur le tapis pour faire bouger la fl[èe]che sur l['’][ée]cran/gi,
    ar: 'نحركها بلطف بيدنا فوق لوحة الفأرة لتحريك السهم على الشاشة',
    en: 'We move it gently with our hand on the mouse pad to move the arrow on the screen',
  },
  {
    pattern: /Par exemple,\s*pour lancer ton jeu pr[ée]f[ée]r[ée],\s*tu poses ton doigt sur le bouton gauche et tu appuies un coup sec\s*!\s*C['’]est magique/gi,
    ar: 'مثلاً، لتشغيل لعبتك المفضلة، تضع إصبعك على الزر الأيسر وتضغط نقرة سريعة! إنه أمر سحري',
    en: 'For example, to launch your favorite game, place your finger on the left button and press once quickly! It is magic',
  },
  {
    pattern: /Et au milieu de la souris il y a la molette/gi,
    ar: 'وفي وسط الفأرة توجد العجلة (الرووليت)',
    en: 'And in the middle of the mouse there is the scroll wheel',
  },
  {
    pattern: /C['’]est un p[ée]riph[ée]rique d['’]entr[ée]e\.\s*Elle permet de d[ée]placer le curseur/gi,
    ar: 'هي جهاز إدخال. تسمح بتحريك المؤشر',
    en: 'It is an input device. It allows you to move the cursor',
  },
  // Leçon "Le clavier" & général informatique primaire
  {
    pattern: /Bonjour les enfants\s*!\s*Aujourd['’]hui,\s*nous d[ée]couvrons le clavier de l['’]ordinateur/gi,
    ar: 'مرحباً يا أطفال! اليوم نكتشف لوحة مفاتيح الحاسوب',
    en: 'Hello kids! Today, we are discovering the computer keyboard',
  },
  {
    pattern: /Le clavier permet d['’][ée]crire des lettres,\s*des chiffres et des mots/gi,
    ar: 'تسمح لوحة المفاتيح بكتابة الحروف والأرقام والكلمات',
    en: 'The keyboard lets us type letters, numbers, and words',
  },
  {
    pattern: /Dans cette le[çc]on,\s*on d[ée]couvre/gi,
    ar: 'في هذا الدرس، نكتشف',
    en: 'In this lesson, we discover',
  },
  {
    pattern: /On apprend [àa]/gi,
    ar: 'نتعلم كيف',
    en: 'We learn how to',
  },
  {
    pattern: /[ÀA] la fin,\s*l['’][ée]l[èe]ve sait/gi,
    ar: 'في النهاية، يستطيع التلميذ',
    en: 'By the end, the student knows how to',
  },
  {
    pattern: /Quelle touche sert [àa] effacer un caract[èe]re\s*\?/gi,
    ar: 'أي مفتاح يُستعمل لمسح حرف؟',
    en: 'Which key is used to delete a character?',
  },
  {
    pattern: /[ÀA] quoi sert la souris\s*\?/gi,
    ar: 'فيما تُستعمل الفأرة؟',
    en: 'What is the mouse used for?',
  },
  {
    pattern: /[ÀA] quoi sert le clic gauche\s*\?/gi,
    ar: 'فيما يُستعمل الزر الأيسر للفأرة؟',
    en: 'What is the left click used for?',
  },
  {
    pattern: /[ÀA] quoi sert le clic droit\s*\?/gi,
    ar: 'فيما يُستعمل الزر الأيمن للفأرة؟',
    en: 'What is the right click used for?',
  },
  {
    pattern: /[ÀA] quoi sert la molette\s*\?/gi,
    ar: 'فيما تُستعمل عجلة الفأرة؟',
    en: 'What is the scroll wheel used for?',
  },
  {
    pattern: /Combien de boutons a la souris\s*\?/gi,
    ar: 'كم عدد الأزرار في الفأرة؟',
    en: 'How many buttons does a mouse have?',
  },
  {
    pattern: /pour choisir et ouvrir/gi,
    ar: 'للاختيار والفتح',
    en: 'to choose and open',
  },
  {
    pattern: /pour afficher les options/gi,
    ar: 'لإظهار الخيارات',
    en: 'to show options',
  },
  {
    pattern: /pour faire d[ée]filer la page/gi,
    ar: 'لتمرير الصفحة لأعلى وأسفل',
    en: 'to scroll the page',
  },
  {
    pattern: /la souris de l['’]ordinateur/gi,
    ar: 'فأرة الحاسوب',
    en: 'the computer mouse',
  },
  {
    pattern: /le clavier de l['’]ordinateur/gi,
    ar: 'لوحة مفاتيح الحاسوب',
    en: 'the computer keyboard',
  },
  {
    pattern: /p[ée]riph[ée]rique d['’]entr[ée]e/gi,
    ar: 'جهاز إدخال',
    en: 'input device',
  },
  {
    pattern: /p[ée]riph[ée]rique de sortie/gi,
    ar: 'جهاز إخراج',
    en: 'output device',
  },
  {
    pattern: /\bla souris\b/gi,
    ar: 'الفأرة',
    en: 'the mouse',
  },
  {
    pattern: /\ble clavier\b/gi,
    ar: 'لوحة المفاتيح',
    en: 'the keyboard',
  },
  {
    pattern: /\bl['’][ée]cran\b/gi,
    ar: 'الشاشة',
    en: 'the screen',
  },
  {
    pattern: /\bl['’]ordinateur\b/gi,
    ar: 'الحاسوب',
    en: 'the computer',
  },
  {
    pattern: /\bla molette\b/gi,
    ar: 'العجلة',
    en: 'the scroll wheel',
  },
  {
    pattern: /\ble clic gauche\b/gi,
    ar: 'النقر بالزر الأيسر',
    en: 'the left click',
  },
  {
    pattern: /\ble clic droit\b/gi,
    ar: 'النقر بالزر الأيمن',
    en: 'the right click',
  },
  {
    pattern: /\ble bouton gauche\b/gi,
    ar: 'الزر الأيسر',
    en: 'the left button',
  },
  {
    pattern: /\ble bouton droit\b/gi,
    ar: 'الزر الأيمن',
    en: 'the right button',
  },
  {
    pattern: /\ble curseur\b/gi,
    ar: 'المؤشر',
    en: 'the cursor',
  },
];

export function translateDynamicText(text: string, lang: AppLang): string {
  const raw = text ?? '';
  if (!raw.trim() || lang === 'fr') return raw;

  const trimmedLower = raw.trim().toLowerCase();
  const exact = EXACT_PHRASE_MAP[trimmedLower];
  if (exact) {
    return exact[lang];
  }

  let output = raw;
  for (const rule of SENTENCE_REPLACEMENTS) {
    output = output.replace(rule.pattern, rule[lang]);
  }
  return output;
}

export function hasArabicChars(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text ?? '');
}

export function getTranslatedLessonTitle(lesson: Lesson, lang: AppLang): string {
  if (lang === 'ar' || lang === 'fr') return lesson.titre;
  return translateDynamicText(lesson.titre, lang);
}

export function getTranslatedLessonResume(lesson: Lesson, lang: AppLang): string {
  if (lang === 'ar' || lang === 'fr') return lesson.resume;
  return translateDynamicText(lesson.resume, lang);
}

export function getTranslatedQuestion(question: ExerciseQuestion, lang: AppLang): {
  question: string;
  choix: { raw: string; label: string }[];
  bonneReponseLabel: string;
  explication: string;
} {
  if (lang === 'ar' || lang === 'fr') {
    return {
      question: question.question,
      choix: question.choix.map((raw) => ({ raw, label: raw })),
      bonneReponseLabel: question.bonneReponse,
      explication: question.explication,
    };
  }
  return {
    question: translateDynamicText(question.question, lang),
    choix: question.choix.map((raw) => ({
      raw,
      label: translateDynamicText(raw, lang),
    })),
    bonneReponseLabel: translateDynamicText(question.bonneReponse, lang),
    explication: translateDynamicText(question.explication, lang),
  };
}
