export const PRIMAIRE_JEUX_PATH = '/robotix/primaire/jeux';

export const PRIMAIRE_JEUX_TITLE = 'Jeux et défis informatiques';
export const PRIMAIRE_JEUX_SUBTITLE =
  "Apprends l'informatique en jouant et relève des défis !";
export const PRIMAIRE_JEUX_BANNER_IMAGE =
  '/src/assets/images/jeux_banner_gamepad_trophy_1798054278825.jpg';
export const PRIMAIRE_JEUX_HOME_CARD_IMAGE =
  '/assets/aistudio/file_00000000aff081f483bf1c109f19925f_45f69fca.png';

export const PRIMAIRE_JEUX_LOCKED_BADGE = 'Verrouillée par le professeur';
export const PRIMAIRE_JEUX_LOCKED_BUTTON = 'Verrouillée';

export type PrimaireJeuColorTheme =
  | 'blue'
  | 'green'
  | 'orange'
  | 'violet'
  | 'turquoise'
  | 'deep_violet';

export interface PrimaireJeuCategory {
  id:
    | 'decouvrir-ordinateur'
    | 'quiz-informatique'
    | 'defis-scratch'
    | 'defis-robotique'
    | 'dactylographie'
    | 'logique-algorithmes';
  order: 1 | 2 | 3 | 4 | 5 | 6;
  title: string;
  subtitle: string;
  theme: PrimaireJeuColorTheme;
  imageSrc: string | null;
  imageAlt: string;
  locked: boolean;
  badgeLabel: string;
  buttonLabel: string;
  /** Emplacement volontairement vide : le contenu des jeux sera ajouté ultérieurement. */
  contentPlaceholder: null;
  headerGradientClass: string;
  cardBorderClass: string;
  cardBgClass: string;
  titleColorClass: string;
  subtitleColorClass: string;
  lockCircleClass: string;
  fallbackGradientClass: string;
}

export const PRIMAIRE_JEUX_CATEGORIES: readonly PrimaireJeuCategory[] = [
  {
    id: 'decouvrir-ordinateur',
    order: 1,
    title: "1 - Découvrir l'ordinateur",
    subtitle: 'Reconnaître les composants',
    theme: 'blue',
    imageSrc: '/src/assets/images/jeux_card_ordinateur_1798054282093.jpg',
    imageAlt: "Illustration d'un ordinateur de bureau avec écran, clavier, souris et unité centrale",
    locked: true,
    badgeLabel: PRIMAIRE_JEUX_LOCKED_BADGE,
    buttonLabel: PRIMAIRE_JEUX_LOCKED_BUTTON,
    contentPlaceholder: null,
    headerGradientClass: 'from-[#1D4ED8] to-[#3B82F6]',
    cardBorderClass: 'border-blue-300',
    cardBgClass: 'bg-blue-50/45',
    titleColorClass: 'text-blue-950',
    subtitleColorClass: 'text-blue-800/85',
    lockCircleClass: 'bg-blue-700/85 text-white ring-blue-200/80',
    fallbackGradientClass: 'from-blue-200 via-blue-100 to-sky-200',
  },
  {
    id: 'quiz-informatique',
    order: 2,
    title: '2 - Quiz informatique',
    subtitle: 'Réponds aux questions',
    theme: 'green',
    imageSrc: '/src/assets/images/jeux_card_quiz_1798054281680.jpg',
    imageAlt: 'Illustration de cartes de quiz informatique, ampoule et bouton buzzer',
    locked: true,
    badgeLabel: PRIMAIRE_JEUX_LOCKED_BADGE,
    buttonLabel: PRIMAIRE_JEUX_LOCKED_BUTTON,
    contentPlaceholder: null,
    headerGradientClass: 'from-[#15803D] to-[#22C55E]',
    cardBorderClass: 'border-emerald-300',
    cardBgClass: 'bg-emerald-50/45',
    titleColorClass: 'text-emerald-950',
    subtitleColorClass: 'text-emerald-800/85',
    lockCircleClass: 'bg-emerald-700/85 text-white ring-emerald-200/80',
    fallbackGradientClass: 'from-emerald-200 via-green-100 to-lime-200',
  },
  {
    id: 'defis-scratch',
    order: 3,
    title: '3 - Défis Scratch',
    subtitle: 'Programme et crée',
    theme: 'orange',
    imageSrc: '/src/assets/images/jeux_card_scratch_1798054281107.jpg',
    imageAlt: 'Illustration de blocs de programmation visuels colorés',
    locked: true,
    badgeLabel: PRIMAIRE_JEUX_LOCKED_BADGE,
    buttonLabel: PRIMAIRE_JEUX_LOCKED_BUTTON,
    contentPlaceholder: null,
    headerGradientClass: 'from-[#C2410C] to-[#F97316]',
    cardBorderClass: 'border-orange-300',
    cardBgClass: 'bg-orange-50/45',
    titleColorClass: 'text-orange-950',
    subtitleColorClass: 'text-orange-900/80',
    lockCircleClass: 'bg-orange-600/90 text-white ring-orange-200/80',
    fallbackGradientClass: 'from-orange-200 via-amber-100 to-yellow-200',
  },
  {
    id: 'defis-robotique',
    order: 4,
    title: '4 - Défis de robotique',
    subtitle: 'Programmer un robot',
    theme: 'violet',
    imageSrc: '/src/assets/images/jeux_card_robotique_1798054281675.jpg',
    imageAlt: "Illustration d'un petit robot éducatif à roues sur un circuit",
    locked: true,
    badgeLabel: PRIMAIRE_JEUX_LOCKED_BADGE,
    buttonLabel: PRIMAIRE_JEUX_LOCKED_BUTTON,
    contentPlaceholder: null,
    headerGradientClass: 'from-[#7C3AED] to-[#A855F7]',
    cardBorderClass: 'border-purple-300',
    cardBgClass: 'bg-purple-50/45',
    titleColorClass: 'text-purple-950',
    subtitleColorClass: 'text-purple-800/85',
    lockCircleClass: 'bg-purple-700/85 text-white ring-purple-200/80',
    fallbackGradientClass: 'from-purple-200 via-violet-100 to-fuchsia-200',
  },
  {
    id: 'dactylographie',
    order: 5,
    title: '5 - Dactylographie',
    subtitle: 'Tape plus vite',
    theme: 'turquoise',
    imageSrc: '/src/assets/images/jeux_card_dactylographie_1798054283009.jpg',
    imageAlt: "Illustration d'un clavier coloré adapté à l'apprentissage de la frappe",
    locked: true,
    badgeLabel: PRIMAIRE_JEUX_LOCKED_BADGE,
    buttonLabel: PRIMAIRE_JEUX_LOCKED_BUTTON,
    contentPlaceholder: null,
    headerGradientClass: 'from-[#0F766E] to-[#14B8A6]',
    cardBorderClass: 'border-teal-300',
    cardBgClass: 'bg-teal-50/45',
    titleColorClass: 'text-teal-950',
    subtitleColorClass: 'text-teal-800/85',
    lockCircleClass: 'bg-teal-700/85 text-white ring-teal-200/80',
    fallbackGradientClass: 'from-teal-200 via-cyan-100 to-emerald-100',
  },
  {
    id: 'logique-algorithmes',
    order: 6,
    title: '6 - Logique et algorithmes',
    subtitle: 'Réfléchis et résous',
    theme: 'deep_violet',
    imageSrc: null,
    imageAlt: "Illustration schématique d'un labyrinthe de logique et d'étapes algorithmiques",
    locked: true,
    badgeLabel: PRIMAIRE_JEUX_LOCKED_BADGE,
    buttonLabel: PRIMAIRE_JEUX_LOCKED_BUTTON,
    contentPlaceholder: null,
    headerGradientClass: 'from-[#4C1D95] to-[#6D28D9]',
    cardBorderClass: 'border-indigo-300',
    cardBgClass: 'bg-indigo-50/50',
    titleColorClass: 'text-indigo-950',
    subtitleColorClass: 'text-indigo-900/80',
    lockCircleClass: 'bg-indigo-900/85 text-white ring-indigo-200/80',
    fallbackGradientClass: 'from-indigo-300 via-purple-200 to-violet-200',
  },
];

export function isPrimaireJeuxPath(rawPathname: string): boolean {
  const withoutQuery = String(rawPathname || '/').split('?')[0].split('#')[0];
  const collapsed = withoutQuery.replace(/\/{2,}/g, '/');
  const trimmed =
    collapsed.length > 1 && collapsed.endsWith('/') ? collapsed.slice(0, -1) : collapsed;
  return trimmed.toLowerCase() === PRIMAIRE_JEUX_PATH;
}

export function extractPrimaireJeuSlug(
  rawPathname: string
): PrimaireJeuCategory['id'] | null {
  const withoutQuery = String(rawPathname || '/').split('?')[0].split('#')[0];
  const collapsed = withoutQuery.replace(/\/{2,}/g, '/');
  const trimmed =
    collapsed.length > 1 && collapsed.endsWith('/') ? collapsed.slice(0, -1) : collapsed;
  const prefix = `${PRIMAIRE_JEUX_PATH}/`;
  if (!trimmed.toLowerCase().startsWith(prefix)) return null;
  const slug = trimmed.slice(prefix.length).toLowerCase();
  if (!slug || slug.includes('/')) return null;
  const found = PRIMAIRE_JEUX_CATEGORIES.find((c) => c.id === slug);
  return found ? found.id : null;
}

export function isAnyPrimaireJeuxRoute(rawPathname: string): boolean {
  return isPrimaireJeuxPath(rawPathname) || extractPrimaireJeuSlug(rawPathname) !== null;
}

export function buildPrimaireJeuPath(slug: PrimaireJeuCategory['id']): string {
  return `${PRIMAIRE_JEUX_PATH}/${slug}`;
}

export function getPrimaireJeuById(
  slug: PrimaireJeuCategory['id']
): PrimaireJeuCategory | undefined {
  return PRIMAIRE_JEUX_CATEGORIES.find((c) => c.id === slug);
}

export function formatStudentXpDisplay(points: number): string {
  const safe = Number.isFinite(points) ? Math.max(0, Math.round(points * 10) / 10) : 0;
  return `${String(safe).replace('.', ',')} XP`;
}
