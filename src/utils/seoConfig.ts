import type { AppLang } from './i18n';
import type { RobotiqueSubView } from '../components/RobotiqueView';
import type { ScratchFormationSection } from '../components/FormationScratchDropdown';

export type PublicRouteId =
  | 'home'
  | 'formation_scratch'
  | 'cours_scratch'
  | 'exercices_scratch'
  | 'robotique_thymio'
  | 'cours_thymio'
  | 'concours'
  | 'contact';

export interface RouteSeoMeta {
  title: string;
  description: string;
  keywords: string;
  ogTitle: string;
  ogDescription: string;
  schemaType: 'website' | 'course' | 'learning_resource' | 'collection' | 'contact';
  courseName?: string;
}

export interface PublicRouteDefinition {
  id: PublicRouteId;
  frPath: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  priority: string;
  ogImagePath: string;
  meta: Record<AppLang, RouteSeoMeta>;
}

export const DEFAULT_PUBLIC_ORIGIN = 'https://robotix-mahfoud3.vercel.app';
export const SUPPORTED_SEO_LANGS: readonly AppLang[] = ['fr', 'ar', 'en'];

export const PRIVATE_DISALLOW_PATHS = [
  '/api/',
  '/__/auth/',
  '/espace-eleve',
  '/espace-parent',
  '/espace-prof',
  '/admin',
  '/connexion',
] as const;

export const PUBLIC_SEO_ROUTES: readonly PublicRouteDefinition[] = [
  {
    id: 'home',
    frPath: '/',
    changefreq: 'weekly',
    priority: '1.0',
    ogImagePath: '/og-robotix.jpg',
    meta: {
      fr: {
        title: 'ROBOTIX | Apprendre Scratch et la Robotique Éducative',
        description:
          "Plateforme d'éducation numérique au Maroc : apprendre Scratch, cours pour débutants, robot Thymio et préparation pour apprendre l'informatique au collège.",
        keywords:
          "Apprendre Scratch, Robotique éducative, Éducation numérique, Robot Thymio, Apprendre l'informatique au collège, ROBOTIX Maroc",
        ogTitle: 'ROBOTIX — Apprendre Scratch & Robotique Éducative au Maroc',
        ogDescription:
          "Cours Scratch pour débutants, exercices corrigés, robotique éducative Thymio II et concours scolaires sur la plateforme ROBOTIX.",
        schemaType: 'website',
      },
      en: {
        title: 'ROBOTIX | Learn Scratch Coding & Educational Robotics',
        description:
          'Digital education platform in Morocco: beginner Scratch coding courses, corrected exercises, Thymio educational robotics, and student competitions.',
        keywords:
          'Learn Scratch, Educational Robotics, Thymio Robot, Digital Education Morocco, Coding for Beginners',
        ogTitle: 'ROBOTIX — Learn Scratch & Educational Robotics',
        ogDescription:
          'Interactive Scratch courses, corrected exercises, Thymio II programming lessons, and school coding competitions.',
        schemaType: 'website',
      },
      ar: {
        title: 'روبوتيكس | تعلم سكراتش والروبوتيك التربوي بالمغرب',
        description:
          'منصة التربية الرقمية بالمغرب: تعلم برمجة سكراتش للمبتدئين، تمارين مصححة، برمجة روبوت ثيميو، والتهيؤ لتعلم المعلوميات بالإعدادي.',
        keywords:
          'تعلم سكراتش, الروبوتيك التربوي, روبوت ثيميو, التربية الرقمية, برمجة الأطفال المغرب',
        ogTitle: 'روبوتيكس — تعلم سكراتش والروبوتيك التربوي',
        ogDescription:
          'دروس سكراتش للمبتدئين، تمارين مصححة بصيغة PDF، دروس برمجة روبوت ثيميو، ومسابقات الأقسام.',
        schemaType: 'website',
      },
    },
  },
  {
    id: 'formation_scratch',
    frPath: '/formation-scratch',
    changefreq: 'weekly',
    priority: '0.9',
    ogImagePath: '/src/assets/images/lms-lesson-scratch.webp',
    meta: {
      fr: {
        title: 'Formation Scratch | Cours & Exercices de Programmation',
        description:
          'Formation Scratch complète pour débutants et élèves francophones : cours Scratch interactifs, blocs visuels, projets créatifs et exercices Scratch corrigés.',
        keywords:
          'Formation Scratch, Apprendre Scratch, Programmation Scratch, Cours Scratch pour débutants, Exercices Scratch corrigés',
        ogTitle: 'Formation Scratch complète — Cours & Exercices corrigés',
        ogDescription:
          'Maîtrise la programmation Scratch pas à pas grâce à 10 modules progressifs et 10 exercices corrigés avec fiches PDF.',
        schemaType: 'course',
        courseName: 'Formation Scratch de A à Z',
      },
      en: {
        title: 'Scratch Training | Beginner Coding Courses & Exercises',
        description:
          'Complete Scratch programming training for beginners: 10 structured coding modules, visual blocks, interactive games, and corrected exercises in PDF.',
        keywords:
          'Scratch Training, Learn Scratch, Scratch Programming, Scratch Course for Beginners',
        ogTitle: 'Complete Scratch Training — Courses & Corrected Exercises',
        ogDescription:
          'Master visual Scratch programming step by step with 10 structured lessons and 10 corrected exercises.',
        schemaType: 'course',
        courseName: 'Complete Scratch Programming Course',
      },
      ar: {
        title: 'تكوين سكراتش | دروس وتمارين البرمجة بالكتل المصححة',
        description:
          'تكوين شامل في برمجة سكراتش للمبتدئين والتلاميذ: 10 وحدات تعليمية متدرجة، برمجة الألعاب، و10 تمارين مصححة قابلة للتحميل.',
        keywords: 'تكوين سكراتش, تعلم سكراتش, برمجة سكراتش للمبتدئين, تمارين سكراتش مصححة',
        ogTitle: 'تكوين سكراتش من الألف إلى الياء — دروس وتمارين مصححة',
        ogDescription:
          'تعلم برمجة سكراتش خطوة بخطوة عبر 10 وحدات تعليمية و10 تمارين مصححة.',
        schemaType: 'course',
        courseName: 'تكوين برمجة سكراتش من الألف إلى الياء',
      },
    },
  },
  {
    id: 'cours_scratch',
    frPath: '/cours-scratch',
    changefreq: 'weekly',
    priority: '0.9',
    ogImagePath: '/src/assets/images/lms-lesson-scratch.webp',
    meta: {
      fr: {
        title: 'Cours Scratch pour Débutants | 10 Modules Progressifs',
        description:
          'Découvre nos cours Scratch pour débutants en 10 modules illustrés : boucles, variables, conditions et animation pour maîtriser la programmation Scratch.',
        keywords:
          'Cours Scratch pour débutants, Apprendre Scratch, Programmation Scratch, Éducation numérique, Blocs Scratch',
        ogTitle: 'Cours Scratch pour Débutants — 10 Modules Illustrés',
        ogDescription:
          'Apprends la logique algorithmique avec nos cours Scratch gratuits : mouvement, apparence, boucles, capteurs et variables.',
        schemaType: 'course',
        courseName: 'Cours Scratch pour Débutants (Modules 1 à 10)',
      },
      en: {
        title: 'Scratch Course for Beginners | 10 Structured Modules',
        description:
          'Discover our beginner Scratch coding course in 10 illustrated modules covering loops, events, conditions, variables, and game design.',
        keywords: 'Scratch Course for Beginners, Learn Scratch, Scratch Coding Modules',
        ogTitle: 'Scratch Course for Beginners — 10 Structured Modules',
        ogDescription:
          'Step-by-step Scratch lessons covering motion, looks, loops, sensing, and variables.',
        schemaType: 'course',
        courseName: 'Scratch Course for Beginners (Modules 1–10)',
      },
      ar: {
        title: 'دروس سكراتش للمبتدئين | 10 وحدات تعليمية متدرجة',
        description:
          'اكتشف دروس سكراتش للمبتدئين في 10 وحدات مبسطة: الحركة، المظاهر، الحلقات التكرارية، الشروط والمتغيرات لبناء ألعاب تعليمية.',
        keywords: 'دروس سكراتش للمبتدئين, تعلم سكراتش, وحدات سكراتش, البرمجة للأطفال',
        ogTitle: 'دروس سكراتش للمبتدئين — 10 وحدات مبسطة',
        ogDescription:
          'تعلم منطق البرمجة في سكراتش خطوة بخطوة مع أمثلة تفاعلية وملفات PDF.',
        schemaType: 'course',
        courseName: 'دروس سكراتش للمبتدئين (الوحدات 1 إلى 10)',
      },
    },
  },
  {
    id: 'exercices_scratch',
    frPath: '/exercices-scratch-corriges',
    changefreq: 'weekly',
    priority: '0.9',
    ogImagePath: '/src/assets/images/lms-lesson-scratch.webp',
    meta: {
      fr: {
        title: 'Exercices Scratch Corrigés & Fiches PDF | ROBOTIX',
        description:
          'Pratique la programmation Scratch avec 10 exercices Scratch corrigés pas à pas par niveau de difficulté et fiches pédagogiques PDF téléchargeables.',
        keywords:
          "Exercices Scratch corrigés, Programmation Scratch, Apprendre Scratch, Apprendre l'informatique au collège",
        ogTitle: 'Exercices Scratch Corrigés avec Fiches PDF',
        ogDescription:
          '10 défis pratiques Scratch classés par niveau (Facile, Moyen, Difficile) avec solutions détaillées et export PDF.',
        schemaType: 'learning_resource',
        courseName: 'Exercices Scratch corrigés (Niveaux Facile à Difficile)',
      },
      en: {
        title: 'Corrected Scratch Exercises & PDF Sheets | ROBOTIX',
        description:
          'Practice Scratch coding with 10 step-by-step corrected exercises sorted by difficulty level and downloadable PDF worksheets.',
        keywords: 'Corrected Scratch Exercises, Scratch Practice, Scratch PDF Worksheets',
        ogTitle: 'Corrected Scratch Exercises & PDF Worksheets',
        ogDescription:
          '10 practical Scratch programming challenges across Easy, Medium, and Hard levels with full solutions.',
        schemaType: 'learning_resource',
        courseName: 'Corrected Scratch Exercises',
      },
      ar: {
        title: 'تمارين سكراتش مصححة بصيغة PDF | روبوتيكس',
        description:
          'تدرب على برمجة سكراتش عبر 10 تمارين مصححة خطوة بخطوة حسب المستوى مع أوراق عمل PDF قابلة للطباعة والتحميل.',
        keywords: 'تمارين سكراتش مصححة, تطبيقات سكراتش, أوراق عمل سكراتش PDF',
        ogTitle: 'تمارين سكراتش مصححة مع أوراق عمل PDF',
        ogDescription:
          '10 تحديات تطبيقية في سكراتش مصنفة حسب الصعوبة مع الحلول الكاملة.',
        schemaType: 'learning_resource',
        courseName: 'تمارين سكراتش المصححة',
      },
    },
  },
  {
    id: 'robotique_thymio',
    frPath: '/robotique-thymio',
    changefreq: 'weekly',
    priority: '0.9',
    ogImagePath: '/src/assets/images/thymio-robot-hero.webp',
    meta: {
      fr: {
        title: 'Robotique Éducative & Robot Thymio | ROBOTIX Maroc',
        description:
          "Explore la robotique éducative avec le robot Thymio II : découverte des capteurs, Aseba Studio et initiation à l'éducation numérique du primaire au collège.",
        keywords:
          "Robotique éducative, Robot Thymio, Programmation robot Thymio, Éducation numérique, Apprendre l'informatique au collège",
        ogTitle: 'Robotique Éducative avec le Robot Thymio II & Aseba Studio',
        ogDescription:
          'Découvre le robot Thymio II, ses capteurs infrarouges, ses moteurs et ses exercices pratiques de robotique éducative.',
        schemaType: 'course',
        courseName: 'Robotique Éducative : Robot Thymio II & Aseba Studio',
      },
      en: {
        title: 'Educational Robotics & Thymio II Robot | ROBOTIX',
        description:
          'Explore educational robotics with the Thymio II robot: infrared sensors, motors, Aseba Studio simulator, and hands-on programming lessons.',
        keywords: 'Educational Robotics, Thymio Robot, Thymio Programming, Aseba Studio',
        ogTitle: 'Educational Robotics — Thymio II & Aseba Studio',
        ogDescription:
          'Discover Thymio II sensors, actuators, and beginner robotics lessons in Aseba Studio.',
        schemaType: 'course',
        courseName: 'Educational Robotics with Thymio II',
      },
      ar: {
        title: 'الروبوتيك التربوي وروبوت ثيميو II | روبوتيكس المغرب',
        description:
          'استكشف الروبوتيك التربوي مع روبوت ثيميو II: التعرف على المستشعرات، المحركات، وبرنامج أسيبا ستوديو للتربية الرقمية.',
        keywords: 'الروبوتيك التربوي, روبوت ثيميو, برمجة روبوت ثيميو, أسيبا ستوديو',
        ogTitle: 'الروبوتيك التربوي — روبوت ثيميو II وأسيبا ستوديو',
        ogDescription:
          'تعرف على مكونات روبوت ثيميو II ومستشعراته مع دروس وتمارين تطبيقية.',
        schemaType: 'course',
        courseName: 'الروبوتيك التربوي مع روبوت ثيميو II',
      },
    },
  },
  {
    id: 'cours_thymio',
    frPath: '/cours-programmation-thymio',
    changefreq: 'weekly',
    priority: '0.9',
    ogImagePath: '/src/assets/images/aseba-studio-desk.webp',
    meta: {
      fr: {
        title: 'Cours de Programmation Robot Thymio & Aseba Studio',
        description:
          "Suis nos cours de programmation robot Thymio avec Aseba Studio : événements, capteurs infrarouges, suiveur de ligne et évitement d'obstacles avec corrigés.",
        keywords:
          'Programmation robot Thymio, Robot Thymio, Robotique éducative, Aseba Studio, Cours robotique',
        ogTitle: 'Cours de Programmation Robot Thymio II — Aseba Studio',
        ogDescription:
          'Apprends à programmer les comportements du robot Thymio II en langage Aseba grâce à nos chapitres progressifs et exercices corrigés.',
        schemaType: 'course',
        courseName: 'Cours de programmation robot Thymio II (Aseba Studio)',
      },
      en: {
        title: 'Thymio Robot Programming Course & Aseba Studio',
        description:
          'Follow our Thymio II robot programming course using Aseba Studio: events, proximity sensors, line following, and obstacle avoidance with solutions.',
        keywords: 'Thymio Programming Course, Thymio Robot, Aseba Studio, Educational Robotics',
        ogTitle: 'Thymio II Programming Course — Aseba Studio',
        ogDescription:
          'Learn how to code Thymio II behaviors in Aseba language with structured chapters and corrected labs.',
        schemaType: 'course',
        courseName: 'Thymio II Programming Course (Aseba Studio)',
      },
      ar: {
        title: 'دروس برمجة روبوت ثيميو II وبرنامج أسيبا ستوديو',
        description:
          'تابع دروس برمجة روبوت ثيميو II باستعمال أسيبا ستوديو: الأحداث، مستشعرات الأشعة تحت الحمراء، تتبع الخط وتفادي العقبات مع الحلول.',
        keywords: 'دروس برمجة روبوت ثيميو, روبوت ثيميو, أسيبا ستوديو, الروبوتيك التربوي',
        ogTitle: 'دروس برمجة روبوت ثيميو II — أسيبا ستوديو',
        ogDescription:
          'تعلم برمجة سلوكيات روبوت ثيميو II بلغة أسيبا عبر فصول متدرجة وتمارين مصححة.',
        schemaType: 'course',
        courseName: 'دروس برمجة روبوت ثيميو II',
      },
    },
  },
  {
    id: 'concours',
    frPath: '/concours',
    changefreq: 'daily',
    priority: '0.8',
    ogImagePath: '/src/assets/images/concours-trophy-boy.webp',
    meta: {
      fr: {
        title: 'Espace Concours & Classement Robotique Scratch | ROBOTIX',
        description:
          "Consulte le classement par classe des concours Scratch et robotique éducative sur ROBOTIX : podium en temps réel du CP à la 6ème à l'École Jall Al Amal.",
        keywords:
          'Concours Scratch, Concours robotique éducative, Classement ROBOTIX, École Jall Al Amal',
        ogTitle: 'Espace Concours ROBOTIX — Classement par classe',
        ogDescription:
          'Découvre les podiums par classe (CP à 6ème) pour les défis Scratch et robotique éducative.',
        schemaType: 'collection',
      },
      en: {
        title: 'Coding Competitions & Class Leaderboard | ROBOTIX',
        description:
          'Check live class leaderboards for Scratch coding and educational robotics challenges at Jall Al Amal School on ROBOTIX.',
        keywords: 'Scratch Competition, Robotics Leaderboard, ROBOTIX Contests',
        ogTitle: 'ROBOTIX Competition Space — Live Class Leaderboards',
        ogDescription:
          'Explore top class rankings across robotics and Scratch challenges.',
        schemaType: 'collection',
      },
      ar: {
        title: 'فضاء المسابقات والترتيب حسب القسم | روبوتيكس',
        description:
          'اطلع على الترتيب المباشر حسب القسم في مسابقات سكراتش والروبوتيك التربوي على منصة روبوتيكس بمدرسة جل الأمل.',
        keywords: 'مسابقات سكراتش, مسابقات الروبوتيك, ترتيب الأقسام روبوتيكس',
        ogTitle: 'فضاء المسابقات روبوتيكس — الترتيب حسب القسم',
        ogDescription:
          'تابع منصة التتويج لكل قسم في تحديات سكراتش والروبوتيك التربوي.',
        schemaType: 'collection',
      },
    },
  },
  {
    id: 'contact',
    frPath: '/contact',
    changefreq: 'monthly',
    priority: '0.7',
    ogImagePath: '/og-robotix.jpg',
    meta: {
      fr: {
        title: 'Contact ROBOTIX | École Jall Al Amal & Prof. Mahfoud',
        description:
          "Contacte l'équipe pédagogique ROBOTIX à l'École Jall Al Amal (Maroc) pour toute question sur nos cours Scratch, robotique Thymio et projets scolaires.",
        keywords:
          'Contact ROBOTIX, École Jall Al Amal, Prof Mahfoud Mustapha, Robotique éducative Maroc',
        ogTitle: 'Contacter ROBOTIX — École Jall Al Amal (Maroc)',
        ogDescription:
          "Écris à l'équipe pédagogique ROBOTIX au sujet des cours Scratch, de la robotique Thymio et de l'éducation numérique.",
        schemaType: 'contact',
      },
      en: {
        title: 'Contact ROBOTIX | Jall Al Amal School & Prof. Mahfoud',
        description:
          'Contact the ROBOTIX teaching team at Jall Al Amal School in Morocco for inquiries about Scratch courses, Thymio robotics, and school projects.',
        keywords: 'Contact ROBOTIX, Jall Al Amal School, Educational Robotics Morocco',
        ogTitle: 'Contact ROBOTIX — Jall Al Amal School',
        ogDescription:
          'Send a message to the ROBOTIX teaching team regarding Scratch and robotics education.',
        schemaType: 'contact',
      },
      ar: {
        title: 'تواصل معنا | روبوتيكس — مدرسة جل الأمل المغرب',
        description:
          'تواصل مع الفريق التربوي لمنصة روبوتيكس بمدرسة جل الأمل بالمغرب لأي استفسار حول دروس سكراتش والروبوتيك التربوي.',
        keywords: 'تواصل روبوتيكس, مدرسة جل الأمل, الروبوتيك التربوي المغرب',
        ogTitle: 'تواصل مع منصة روبوتيكس — مدرسة جل الأمل',
        ogDescription:
          'راسل الأستاذ والمشرف التربوي لمنصة روبوتيكس حول دروس سكراتش والروبوتيك.',
        schemaType: 'contact',
      },
    },
  },
];

export interface ParsedSeoRoute {
  matched: boolean;
  routeId: PublicRouteId | null;
  lang: AppLang;
  canonicalPath: string;
  isPrivateRoute: boolean;
  isNotFound: boolean;
}

export function normalizePathname(rawPathname: string): string {
  const withoutQuery = String(rawPathname || '/').split('?')[0].split('#')[0];
  const collapsed = withoutQuery.replace(/\/{2,}/g, '/');
  if (collapsed.length > 1 && collapsed.endsWith('/')) {
    return collapsed.slice(0, -1);
  }
  return collapsed || '/';
}

export function buildPathForRouteAndLang(routeId: PublicRouteId, lang: AppLang): string {
  const def = PUBLIC_SEO_ROUTES.find((r) => r.id === routeId) ?? PUBLIC_SEO_ROUTES[0];
  if (lang === 'fr') {
    return def.frPath;
  }
  if (def.frPath === '/') {
    return `/${lang}`;
  }
  return `/${lang}${def.frPath}`;
}

export function parsePublicRoute(rawPathname: string): ParsedSeoRoute {
  const pathname = normalizePathname(rawPathname);

  const isPrivate = PRIVATE_DISALLOW_PATHS.some((prefix) => {
    const cleanPrefix = normalizePathname(prefix);
    return pathname === cleanPrefix || pathname.startsWith(`${cleanPrefix}/`);
  });

  if (isPrivate) {
    return {
      matched: false,
      routeId: null,
      lang: 'fr',
      canonicalPath: pathname,
      isPrivateRoute: true,
      isNotFound: false,
    };
  }

  let detectedLang: AppLang = 'fr';
  let subPath = pathname;

  if (pathname === '/en' || pathname.startsWith('/en/')) {
    detectedLang = 'en';
    subPath = pathname === '/en' ? '/' : pathname.slice(3) || '/';
  } else if (pathname === '/ar' || pathname.startsWith('/ar/')) {
    detectedLang = 'ar';
    subPath = pathname === '/ar' ? '/' : pathname.slice(3) || '/';
  }

  const route = PUBLIC_SEO_ROUTES.find((r) => r.frPath === subPath);
  if (route) {
    return {
      matched: true,
      routeId: route.id,
      lang: detectedLang,
      canonicalPath: buildPathForRouteAndLang(route.id, detectedLang),
      isPrivateRoute: false,
      isNotFound: false,
    };
  }

  return {
    matched: false,
    routeId: null,
    lang: detectedLang,
    canonicalPath: pathname,
    isPrivateRoute: false,
    isNotFound: true,
  };
}

export function getPublicRouteDefinition(routeId: PublicRouteId): PublicRouteDefinition {
  return PUBLIC_SEO_ROUTES.find((r) => r.id === routeId) ?? PUBLIC_SEO_ROUTES[0];
}

export function resolveGuestStateForRoute(routeId: PublicRouteId): {
  mode: 'portal' | 'formation_scratch' | 'robotique' | 'concours' | 'contact';
  scratchSection?: ScratchFormationSection;
  robotiqueSection?: RobotiqueSubView;
} {
  switch (routeId) {
    case 'formation_scratch':
    case 'cours_scratch':
      return { mode: 'formation_scratch', scratchSection: 'cours' };
    case 'exercices_scratch':
      return { mode: 'formation_scratch', scratchSection: 'exercices' };
    case 'robotique_thymio':
      return { mode: 'robotique', robotiqueSection: 'home' };
    case 'cours_thymio':
      return { mode: 'robotique', robotiqueSection: 'cours' };
    case 'concours':
      return { mode: 'concours' };
    case 'contact':
      return { mode: 'contact' };
    case 'home':
    default:
      return { mode: 'portal' };
  }
}

export function sanitizeSiteOrigin(rawOrigin?: string | null): string {
  const value = String(rawOrigin ?? '').trim().replace(/\/+$/, '');
  if (!value) return DEFAULT_PUBLIC_ORIGIN;
  if (/^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(value)) {
    return value;
  }
  if (/^https?:\/\/[a-z0-9.-]+(:\d+)?$/i.test(value)) {
    return value;
  }
  return DEFAULT_PUBLIC_ORIGIN;
}

export function buildStructuredDataJsonLd(
  routeId: PublicRouteId,
  lang: AppLang,
  origin: string
): Record<string, unknown> {
  const cleanOrigin = sanitizeSiteOrigin(origin);
  const def = getPublicRouteDefinition(routeId);
  const meta = def.meta[lang];
  const canonicalUrl = `${cleanOrigin}${buildPathForRouteAndLang(routeId, lang)}`;
  const imageUrl = `${cleanOrigin}${def.ogImagePath}`;

  const orgNode = {
    '@type': 'EducationalOrganization',
    '@id': `${cleanOrigin}/#organization`,
    name: 'ROBOTIX — École Jall Al Amal',
    alternateName: 'Informatique Primaire ROBOTIX',
    url: cleanOrigin,
    logo: `${cleanOrigin}/logo-ecole.png`,
    address: {
      '@type': 'PostalAddress',
      addressCountry: 'MA',
    },
    founder: {
      '@type': 'Person',
      name: 'Prof. Mahfoud Mustapha',
    },
  };

  if (meta.schemaType === 'website') {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        orgNode,
        {
          '@type': 'WebSite',
          '@id': `${cleanOrigin}/#website`,
          url: canonicalUrl,
          name: 'ROBOTIX',
          description: meta.description,
          inLanguage: ['fr', 'ar', 'en'],
          publisher: { '@id': `${cleanOrigin}/#organization` },
        },
      ],
    };
  }

  if (meta.schemaType === 'course') {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        orgNode,
        {
          '@type': 'Course',
          name: meta.courseName || meta.title,
          description: meta.description,
          url: canonicalUrl,
          image: imageUrl,
          inLanguage: lang,
          isAccessibleForFree: true,
          educationalLevel: 'Primaire et début collège',
          provider: { '@id': `${cleanOrigin}/#organization` },
        },
      ],
    };
  }

  if (meta.schemaType === 'learning_resource') {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        orgNode,
        {
          '@type': 'LearningResource',
          name: meta.courseName || meta.title,
          description: meta.description,
          url: canonicalUrl,
          image: imageUrl,
          inLanguage: lang,
          learningResourceType: 'Exercices corrigés',
          isAccessibleForFree: true,
          educationalLevel: 'Primaire et début collège',
          provider: { '@id': `${cleanOrigin}/#organization` },
        },
      ],
    };
  }

  if (meta.schemaType === 'contact') {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        orgNode,
        {
          '@type': 'ContactPage',
          name: meta.title,
          description: meta.description,
          url: canonicalUrl,
          inLanguage: lang,
          mainEntity: { '@id': `${cleanOrigin}/#organization` },
        },
      ],
    };
  }

  return {
    '@context': 'https://schema.org',
    '@graph': [
      orgNode,
      {
        '@type': 'CollectionPage',
        name: meta.title,
        description: meta.description,
        url: canonicalUrl,
        image: imageUrl,
        inLanguage: lang,
        isPartOf: { '@id': `${cleanOrigin}/#website` },
      },
    ],
  };
}

function escapeHtmlAttr(input: string): string {
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function renderSeoHeadTags(
  parsed: ParsedSeoRoute,
  originInput?: string
): {
  htmlLang: AppLang;
  htmlDir: 'ltr' | 'rtl';
  headTags: string;
} {
  const origin = sanitizeSiteOrigin(originInput);
  const lang = parsed.lang;
  const htmlDir: 'ltr' | 'rtl' = lang === 'ar' ? 'rtl' : 'ltr';

  if (parsed.isPrivateRoute || parsed.isNotFound || !parsed.routeId) {
    const title = parsed.isNotFound
      ? 'Page introuvable (404) | ROBOTIX'
      : 'Espace protégé | ROBOTIX';
    const description = parsed.isNotFound
      ? 'La page demandée est introuvable sur la plateforme éducative ROBOTIX.'
      : 'Espace privé authentifié de la plateforme éducative ROBOTIX.';
    const headTags = [
      `<title>${escapeHtmlAttr(title)}</title>`,
      `<meta name="description" content="${escapeHtmlAttr(description)}" />`,
      `<meta name="robots" content="noindex, nofollow, noarchive" />`,
      `<meta property="og:title" content="${escapeHtmlAttr(title)}" />`,
      `<meta property="og:description" content="${escapeHtmlAttr(description)}" />`,
      `<meta property="og:type" content="website" />`,
      `<meta name="twitter:card" content="summary" />`,
    ].join('\n    ');

    return { htmlLang: lang, htmlDir, headTags };
  }

  const def = getPublicRouteDefinition(parsed.routeId);
  const meta = def.meta[lang];
  const canonicalUrl = `${origin}${buildPathForRouteAndLang(def.id, lang)}`;
  const ogImageUrl = `${origin}${def.ogImagePath}`;
  const ogLocale = lang === 'ar' ? 'ar_MA' : lang === 'en' ? 'en_US' : 'fr_MA';
  const jsonLd = JSON.stringify(buildStructuredDataJsonLd(def.id, lang, origin)).replace(
    /</g,
    '\\u003c'
  );

  const hreflangLinks = [
    ...SUPPORTED_SEO_LANGS.map(
      (l) =>
        `<link rel="alternate" hreflang="${l}" href="${escapeHtmlAttr(
          `${origin}${buildPathForRouteAndLang(def.id, l)}`
        )}" />`
    ),
    `<link rel="alternate" hreflang="x-default" href="${escapeHtmlAttr(
      `${origin}${buildPathForRouteAndLang(def.id, 'fr')}`
    )}" />`,
  ].join('\n    ');

  const headTags = [
    `<title>${escapeHtmlAttr(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtmlAttr(meta.description)}" />`,
    `<meta name="keywords" content="${escapeHtmlAttr(meta.keywords)}" />`,
    `<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />`,
    `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`,
    hreflangLinks,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="ROBOTIX" />`,
    `<meta property="og:locale" content="${ogLocale}" />`,
    `<meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />`,
    `<meta property="og:title" content="${escapeHtmlAttr(meta.ogTitle)}" />`,
    `<meta property="og:description" content="${escapeHtmlAttr(meta.ogDescription)}" />`,
    `<meta property="og:image" content="${escapeHtmlAttr(ogImageUrl)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtmlAttr(meta.ogTitle)}" />`,
    `<meta name="twitter:description" content="${escapeHtmlAttr(meta.ogDescription)}" />`,
    `<meta name="twitter:image" content="${escapeHtmlAttr(ogImageUrl)}" />`,
    `<script id="robotix-jsonld" type="application/ld+json">${jsonLd}</script>`,
  ].join('\n    ');

  return { htmlLang: lang, htmlDir, headTags };
}

/**
 * Remplace proprement les balises SEO statiques d'index.html par les métadonnées
 * exactes de la route demandée (utilisé pour le pré-rendu build + rendu serveur Express).
 */
export function injectSeoIntoHtml(
  templateHtml: string,
  pathname: string,
  originInput?: string
): string {
  const parsed = parsePublicRoute(pathname);
  const { htmlLang, htmlDir, headTags } = renderSeoHeadTags(parsed, originInput);

  let html = templateHtml.replace(
    /<html\b[^>]*>/i,
    `<html lang="${htmlLang}" dir="${htmlDir}">`
  );

  // Strip managed SEO tags if already present in template so we never duplicate tags
  html = html
    .replace(/<title>[\s\S]*?<\/title>\s*/gi, '')
    .replace(/<meta\s+name="(?:description|keywords|robots|twitter:[^"]+)"[^>]*>\s*/gi, '')
    .replace(/<meta\s+property="og:[^"]+"[^>]*>\s*/gi, '')
    .replace(/<link\s+rel="(?:canonical|alternate)"[^>]*>\s*/gi, '')
    .replace(/<script\s+id="robotix-jsonld"[^>]*>[\s\S]*?<\/script>\s*/gi, '');

  const headCloseIdx = html.indexOf('</head>');
  if (headCloseIdx !== -1) {
    html =
      html.slice(0, headCloseIdx) +
      `    ${headTags}\n  ` +
      html.slice(headCloseIdx);
  }

  return html;
}

export function generateSitemapXml(
  originInput?: string,
  lastmod = new Date().toISOString().slice(0, 10)
): string {
  const origin = sanitizeSiteOrigin(originInput);
  const urls: string[] = [];

  for (const def of PUBLIC_SEO_ROUTES) {
    const alternates = [
      ...SUPPORTED_SEO_LANGS.map(
        (l) =>
          `    <xhtml:link rel="alternate" hreflang="${l}" href="${origin}${buildPathForRouteAndLang(
            def.id,
            l
          )}" />`
      ),
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${origin}${buildPathForRouteAndLang(
        def.id,
        'fr'
      )}" />`,
    ].join('\n');

    for (const lang of SUPPORTED_SEO_LANGS) {
      const loc = `${origin}${buildPathForRouteAndLang(def.id, lang)}`;
      urls.push(
        `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${def.changefreq}</changefreq>\n    <priority>${def.priority}</priority>\n${alternates}\n  </url>`
      );
    }
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
    '        xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}

export function generateRobotsTxt(originInput?: string): string {
  const origin = sanitizeSiteOrigin(originInput);
  return [
    'User-agent: *',
    'Allow: /',
    ...PRIVATE_DISALLOW_PATHS.map((p) => `Disallow: ${p}`),
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n');
}
