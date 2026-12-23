import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Bot,
  Gamepad2,
  GraduationCap,
  Home,
  Play,
  Presentation,
  School as SchoolIcon,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import type { School } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { LanguageSwitcher } from './LanguageSwitcher';
import {
  FormationScratchDropdown,
  type ScratchFormationSection,
} from './FormationScratchDropdown';

import type { PublicRouteId } from '../utils/seoConfig';
import { buildPathForRouteAndLang } from '../utils/seoConfig';
import {
  PRIMAIRE_JEUX_BANNER_IMAGE,
  PRIMAIRE_JEUX_PATH,
  PRIMAIRE_JEUX_SUBTITLE,
  PRIMAIRE_JEUX_TITLE,
} from '../utils/primaireJeuxConfig';

interface PortalHomeViewProps {
  school: School | null;
  firestoreWarning: string | null;
  mutationError?: string | null;
  onDismissMutationError?: () => void;
  onOpenStudentAuth: () => void;
  onOpenParentAuth: () => void;
  onOpenProfAuth: () => void;
  onOpenConcours: () => void;
  onOpenFormationScratch?: (section: ScratchFormationSection) => void;
  onOpenRobotique?: () => void;
  onOpenPrimaireJeux?: () => void;
  onOpenPublicRoute?: (routeId: PublicRouteId) => void;
}

export function PortalHomeView({
  school,
  firestoreWarning,
  mutationError,
  onDismissMutationError,
  onOpenStudentAuth,
  onOpenParentAuth,
  onOpenProfAuth,
  onOpenConcours,
  onOpenFormationScratch,
  onOpenRobotique,
  onOpenPrimaireJeux,
  onOpenPublicRoute,
}: PortalHomeViewProps) {
  const { lang, t } = useLanguage();
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});

  const markImgError = (key: string) => {
    setImgErrors((prev) => ({ ...prev, [key]: true }));
  };

  const scrollToSpaces = () => {
    const target = document.getElementById('lms-spaces-grid');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cards = [
    {
      id: 'student',
      title: t.portalCardStudentTitle,
      description: t.portalCardStudentDesc,
      buttonLabel: t.portalCardStudentBtn,
      onClick: onOpenStudentAuth,
      icon: GraduationCap,
      imageSrc: '/src/assets/images/student-boy.webp',
      imageAlt: t.portalCardStudentTitle,
      circleGradient: 'bg-gradient-to-br from-[#2B85FF] to-[#0D57DA] shadow-[0_6px_16px_rgba(22,101,232,0.3)]',
      buttonGradient:
        'bg-gradient-to-r from-[#1A73F8] to-[#0D56D9] hover:from-[#1262DF] hover:to-[#0A47B8] shadow-[0_8px_18px_rgba(22,101,232,0.28)]',
      cardHover: 'hover:border-blue-300/90 hover:shadow-[0_18px_36px_rgba(22,101,232,0.12)]',
      softPanelClass: 'from-[#E5F0FF] via-[#EEF5FF] to-[#DCEBFF]',
      watermarkIcon: BookOpen,
      watermarkColor: 'text-blue-300/60',
      delayClass: '',
    },
    {
      id: 'parent',
      title: t.portalCardParentTitle,
      description: t.portalCardParentDesc,
      buttonLabel: t.portalCardParentBtn,
      onClick: onOpenParentAuth,
      icon: Users,
      imageSrc: '/src/assets/images/parent-family.webp',
      imageAlt: t.portalCardParentTitle,
      circleGradient: 'bg-gradient-to-br from-[#22C56A] to-[#099448] shadow-[0_6px_16px_rgba(15,169,88,0.28)]',
      buttonGradient:
        'bg-gradient-to-r from-[#15B85D] to-[#099145] hover:from-[#11A351] hover:to-[#077A39] shadow-[0_8px_18px_rgba(15,169,88,0.26)]',
      cardHover: 'hover:border-emerald-300/90 hover:shadow-[0_18px_36px_rgba(15,169,88,0.12)]',
      softPanelClass: 'from-[#E4F9EE] via-[#ECFBF3] to-[#D6F5E4]',
      watermarkIcon: Home,
      watermarkColor: 'text-emerald-300/65',
      delayClass: 'animate-card-delay-1',
    },
    {
      id: 'prof',
      title: t.portalCardProfTitle,
      description: t.portalCardProfDesc,
      buttonLabel: t.portalCardProfBtn,
      onClick: onOpenProfAuth,
      icon: Presentation,
      imageSrc: '/src/assets/images/teacher.webp',
      imageAlt: t.portalCardProfTitle,
      circleGradient: 'bg-gradient-to-br from-[#163B82] to-[#081F4E] shadow-[0_6px_16px_rgba(13,45,107,0.28)]',
      buttonGradient:
        'bg-gradient-to-r from-[#14377A] to-[#09214F] hover:from-[#102E68] hover:to-[#06183D] shadow-[0_8px_18px_rgba(13,45,107,0.26)]',
      cardHover: 'hover:border-slate-300 hover:shadow-[0_18px_36px_rgba(13,45,107,0.12)]',
      softPanelClass: 'from-[#E7EFFA] via-[#EFF4FC] to-[#DCE7F7]',
      watermarkIcon: Presentation,
      watermarkColor: 'text-blue-200/70',
      delayClass: 'animate-card-delay-2',
    },
    {
      id: 'concours',
      title: t.portalCardConcoursTitle,
      description: t.portalCardConcoursDesc,
      buttonLabel: t.portalCardConcoursBtn,
      onClick: onOpenConcours,
      icon: Trophy,
      imageSrc: '/src/assets/images/concours-trophy-boy.webp',
      imageAlt: `${t.portalCardConcoursTitle} — robotique éducative et Scratch`,
      circleGradient: 'bg-gradient-to-br from-[#FBBF24] to-[#D97706] shadow-[0_6px_16px_rgba(245,158,11,0.3)]',
      buttonGradient:
        'bg-gradient-to-r from-[#FF9800] to-[#F57C00] hover:from-[#F59E0B] hover:to-[#EA580C] shadow-[0_8px_18px_rgba(245,124,0,0.28)]',
      cardHover: 'hover:border-amber-300/90 hover:shadow-[0_18px_36px_rgba(245,158,11,0.14)]',
      softPanelClass: 'from-[#FFF4E0] via-[#FFF8EB] to-[#FFE7C2]',
      watermarkIcon: Trophy,
      watermarkColor: 'text-amber-300/65',
      delayClass: 'animate-card-delay-3',
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#EAF2FF] via-[#F3F8FF] to-[#EAF2FF] flex flex-col">
      {/* 1. Barre de navigation blanche moderne, arrondie et responsive */}
      <div className="sticky top-0 z-30 pt-2.5 sm:pt-3.5 px-3 sm:px-6">
        <header className="max-w-[1220px] mx-auto bg-white/95 backdrop-blur-md rounded-2xl border border-blue-100/90 shadow-[0_8px_24px_rgba(15,43,98,0.06)]">
          <div className="px-3.5 sm:px-6 h-14 sm:h-[68px] flex items-center justify-between gap-2 sm:gap-4">
            {/* À gauche : Logo académique + Informatique Primaire */}
            <button
              type="button"
              onClick={scrollToTop}
              className="flex items-center gap-2 sm:gap-2.5 min-w-0 shrink-0 text-start rounded-xl py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1665E8]"
            >
              <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-[#2B85FF] to-[#0D56D9] text-white flex items-center justify-center shadow-[0_4px_12px_rgba(22,101,232,0.25)] shrink-0">
                <GraduationCap className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
              </span>
              <span className="font-display leading-[1.08] flex flex-col min-w-0">
                <span className="text-[13px] sm:text-[15px] font-extrabold text-[#0D2D6B] whitespace-nowrap">
                  {t.portalBrandLine1}
                </span>
                <span className="text-[14px] sm:text-[16px] font-extrabold text-[#1665E8] whitespace-nowrap">
                  {t.portalBrandLine2}
                </span>
              </span>
            </button>

            {/* Au centre (tablette/desktop) : Accueil + Formation Scratch (Cours / Exercices corrigés) */}
            <nav
              aria-label="Navigation principale"
              className="hidden md:flex items-center justify-center gap-3 lg:gap-5"
            >
              <button
                type="button"
                onClick={scrollToTop}
                aria-current="page"
                className="relative inline-flex items-center gap-1.5 px-3 py-1.5 text-[#1665E8] font-extrabold text-sm whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1665E8] rounded-xl"
              >
                <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.navAccueil}</span>
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 inset-x-3 h-[2.5px] rounded-full bg-[#1665E8]"
                />
              </button>

              {onOpenFormationScratch && (
                <FormationScratchDropdown
                  variant="portal"
                  onSelectSection={onOpenFormationScratch}
                />
              )}

              {onOpenRobotique && (
                <button
                  type="button"
                  data-testid="nav-robotique-btn"
                  onClick={onOpenRobotique}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold text-[#0D2D6B] hover:text-[#1665E8] hover:bg-blue-50/70 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1665E8]"
                >
                  <Bot className="w-4 h-4 text-[#0EA5E9] shrink-0" aria-hidden="true" />
                  <span>{t.navRobotique}</span>
                </button>
              )}
            </nav>

            {/* À droite : Sélecteur FR / EN / AR */}
            <LanguageSwitcher variant="portal" order={['fr', 'en', 'ar']} />
          </div>

          {/* Barre secondaire compacte sur téléphone pour accéder à Accueil, Formation Scratch & Robotique */}
          {(onOpenFormationScratch || onOpenRobotique) && (
            <nav
              aria-label="Menu mobile Formation Scratch et Robotique"
              className="md:hidden border-t border-blue-50 px-2.5 py-1.5 flex items-center justify-center flex-wrap gap-2"
            >
              <button
                type="button"
                onClick={scrollToTop}
                aria-current="page"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-extrabold text-[#1665E8] bg-blue-50/70 whitespace-nowrap"
              >
                <Home className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.navAccueil}</span>
              </button>
              {onOpenFormationScratch && (
                <FormationScratchDropdown
                  variant="portal"
                  align="center"
                  onSelectSection={onOpenFormationScratch}
                />
              )}
              {onOpenRobotique && (
                <button
                  type="button"
                  data-testid="nav-robotique-btn-mobile"
                  onClick={onOpenRobotique}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-extrabold text-[#0D2D6B] hover:text-[#1665E8] bg-slate-50 border border-slate-200 whitespace-nowrap"
                >
                  <Bot className="w-3.5 h-3.5 text-[#0EA5E9] shrink-0" aria-hidden="true" />
                  <span>{t.navRobotique}</span>
                </button>
              )}
            </nav>
          )}
        </header>
      </div>

      <main className="flex-1 max-w-[1220px] w-full mx-auto px-3 sm:px-6 pt-4 sm:pt-5 pb-8 sm:pb-10 space-y-5 sm:space-y-6">
        {firestoreWarning && (
          <div
            role="alert"
            className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900"
          >
            <strong>⚠️ Firestore :</strong> {firestoreWarning}
          </div>
        )}

        {mutationError && (
          <div
            role="alert"
            className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm font-semibold text-rose-800 flex items-center justify-between gap-3"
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

        {/* 2. Grande bannière principale lumineuse */}
        <section className="animate-card-enter relative overflow-hidden rounded-[26px] sm:rounded-[28px] bg-gradient-to-r from-[#0F5CE2] via-[#1C74F4] to-[#2991FC] text-white shadow-[0_18px_42px_rgba(22,101,232,0.24)]">
          {/* Rayons et formes décoratives douces */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -start-16 w-72 h-72 rounded-full bg-white/10 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 start-1/3 w-64 h-64 rounded-full bg-sky-300/15 blur-2xl"
          />

          <div className="relative grid grid-cols-1 lg:grid-cols-12 items-center">
            {/* Partie gauche : Textes et bouton jaune */}
            <div className="lg:col-span-6 p-6 sm:p-9 lg:ps-11 lg:py-10 space-y-4 sm:space-y-5 z-10">
              <h1 className="font-display font-extrabold tracking-tight leading-[1.12] text-[1.95rem] sm:text-[2.55rem] lg:text-[2.85rem] text-white">
                <span className="block">{t.portalBannerLine1}</span>
                <span className="block mt-1">
                  {t.portalBrandLine1}{' '}
                  <span className="text-[#FFD836]">{t.portalBrandLine2}</span>
                </span>
              </h1>

              <p className="text-sm sm:text-lg font-semibold text-blue-50/95 max-w-xl leading-relaxed">
                {t.portalWelcomeSubtitle}
              </p>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={scrollToSpaces}
                  className="inline-flex items-center gap-2.5 px-5 sm:px-6 py-3 sm:py-3.5 rounded-full bg-gradient-to-b from-[#FFE259] to-[#F7B500] hover:from-[#FFE875] hover:to-[#FFC107] text-[#0D2D6B] font-extrabold text-sm sm:text-base shadow-[0_10px_24px_rgba(247,181,0,0.38)] transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <span className="w-6 h-6 rounded-full bg-white text-[#1665E8] flex items-center justify-center shrink-0 shadow-2xs">
                    <Play className="w-3.5 h-3.5 fill-current ms-0.5 rtl:rotate-180" aria-hidden="true" />
                  </span>
                  <span>{t.portalHeroCta}</span>
                  <ArrowRight className="w-4 h-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Partie droite : Illustration 3D des deux enfants sur ordinateur */}
            <div className="lg:col-span-6 relative h-[220px] sm:h-[285px] lg:h-[340px] w-full overflow-hidden">
              {!imgErrors.hero ? (
                <>
                  <img
                    src="/src/assets/images/hero-children.webp"
                    alt="Élèves apprenant Scratch et la robotique éducative sur ROBOTIX"
                    width={960}
                    height={540}
                    fetchPriority="high"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => markImgError('hero')}
                    className="w-full h-full object-cover object-center"
                  />
                  {/* Fondu doux entre le texte bleu et l'illustration 3D */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none hidden lg:block absolute inset-y-0 start-0 w-24 bg-gradient-to-r rtl:bg-gradient-to-l from-[#1C74F4] to-transparent"
                  />
                </>
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-sky-400/20 to-indigo-700/30 flex flex-col items-center justify-center p-6 text-center">
                  <GraduationCap className="w-16 h-16 text-[#FFD836] mb-2 animate-hero-float" aria-hidden="true" />
                  <p className="font-display text-xl font-extrabold text-white">
                    {t.portalBrandName}
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 3. Grille des 4 cartes LMS (2 colonnes sur mobile et ordinateur, ordre exact) */}
        <section id="lms-spaces-grid" aria-label="Espaces de la plateforme">
          <div className="grid grid-cols-2 gap-2.5 sm:gap-6">
            {cards.map((card) => {
              const Icon = card.icon;
              const Watermark = card.watermarkIcon;
              const hasImgError = Boolean(imgErrors[card.id]);

              return (
                <article
                  key={card.id}
                  data-testid={`portal-card-${card.id}`}
                  className={`animate-card-enter ${card.delayClass} card-interactive group relative overflow-hidden rounded-[20px] sm:rounded-[24px] bg-white border border-slate-200/80 shadow-[0_10px_28px_rgba(15,43,98,0.06)] ${card.cardHover} flex flex-col justify-between min-h-[218px] sm:min-h-[285px]`}
                >
                  {/* Fond décoratif courbé pastel sur le côté illustration */}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-y-0 end-0 w-[44%] sm:w-[44%] rounded-s-[60px] sm:rounded-s-[90px] bg-gradient-to-br ${card.softPanelClass}`}
                  />

                  {/* Contenu principal : Colonne texte (gauche) + Colonne illustration (droite) */}
                  <div className="relative z-10 flex-1 grid grid-cols-12 items-stretch">
                    {/* Partie gauche : Icône circulaire + Titre + Description + Bouton (sur lg+) */}
                    <div className="col-span-7 sm:col-span-7 p-2.5 sm:p-7 flex flex-col justify-between gap-2 sm:gap-4">
                      <div className="space-y-1.5 sm:space-y-3">
                        <div
                          className={`w-8 h-8 sm:w-14 sm:h-14 rounded-full text-white flex items-center justify-center ${card.circleGradient}`}
                        >
                          <Icon className="w-4 h-4 sm:w-7 sm:h-7" aria-hidden="true" />
                        </div>

                        <div className="space-y-1 sm:space-y-1.5">
                          <h2 className="font-display text-[13px] sm:text-[1.45rem] font-extrabold text-[#0D2D6B] leading-tight">
                            {card.title}
                          </h2>
                          <p className="text-[9.8px] sm:text-sm text-slate-600 leading-[1.32] sm:leading-relaxed">
                            {card.description}
                          </p>
                        </div>
                      </div>

                      <div className="hidden lg:block pt-1">
                        <button
                          type="button"
                          onClick={card.onClick}
                          className={`inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full text-white text-sm font-extrabold transition-all duration-200 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1665E8] ${card.buttonGradient}`}
                        >
                          <span>{card.buttonLabel}</span>
                          <ArrowRight className="w-4 h-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {/* Partie droite : Illustration 3D du personnage */}
                    <div className="col-span-5 sm:col-span-5 relative flex items-stretch justify-end overflow-hidden">
                      {/* Filigrane discret */}
                      <Watermark
                        aria-hidden="true"
                        className={`pointer-events-none absolute top-2 sm:top-4 start-1 sm:start-2 z-20 w-6 h-6 sm:w-12 sm:h-12 opacity-40 ${card.watermarkColor}`}
                      />

                      {!hasImgError ? (
                        <img
                          src={card.imageSrc}
                          alt={card.imageAlt}
                          width={320}
                          height={320}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={() => markImgError(card.id)}
                          className="relative z-10 w-full h-[138px] sm:h-full object-cover object-top"
                        />
                      ) : (
                        <div className="relative z-10 w-full h-[138px] sm:h-full flex items-center justify-center p-2 sm:p-4">
                          <Icon className="w-10 h-10 sm:w-16 sm:h-16 text-[#0D2D6B]/30" aria-hidden="true" />
                        </div>
                      )}

                      {/* Dégradé subtil côté texte pour intégrer harmonieusement le personnage */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 start-0 w-5 sm:w-10 bg-gradient-to-r rtl:bg-gradient-to-l from-white via-white/40 to-transparent z-10"
                      />
                    </div>
                  </div>

                  {/* Bouton large tactile sur téléphone et tablette (< lg) */}
                  <div className="relative z-20 lg:hidden px-1.5 pb-2.5 pt-1 sm:px-5 sm:pb-5 sm:pt-2">
                    <button
                      type="button"
                      onClick={card.onClick}
                      className={`w-full py-2 sm:py-3.5 px-1.5 sm:px-4 rounded-full text-white text-[9px] sm:text-sm font-extrabold transition-all flex items-center justify-center gap-1 sm:gap-2 whitespace-nowrap min-h-[34px] sm:min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1665E8] ${card.buttonGradient}`}
                    >
                      <span>{card.buttonLabel}</span>
                      <ArrowRight className="w-3 h-3 sm:w-4 sm:h-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}

            {onOpenPrimaireJeux && (
              <article
                data-testid="portal-card-primaire-jeux"
                className="col-span-2 animate-card-enter animate-card-delay-3 card-interactive group relative overflow-hidden rounded-[22px] sm:rounded-[28px] bg-gradient-to-r from-[#0B63F6] via-[#0B78FA] to-[#0B84FD] text-white shadow-[0_14px_34px_rgba(22,101,232,0.22)] hover:shadow-[0_20px_42px_rgba(22,101,232,0.3)]"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-16 -start-12 w-56 h-56 rounded-full bg-white/15 blur-2xl"
                />
                <div className="relative grid grid-cols-1 md:grid-cols-12 items-stretch">
                  <div className="md:col-span-7 p-5 sm:p-8 flex flex-col justify-between gap-4 z-10">
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        <span className="w-11 h-11 sm:w-14 sm:h-14 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center shrink-0">
                          <Gamepad2 className="w-6 h-6 sm:w-7 sm:h-7 text-white" aria-hidden="true" />
                        </span>
                        <span className="w-11 h-11 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-[#FFE259] to-[#F59E0B] text-[#0D2D6B] flex items-center justify-center shadow-sm shrink-0">
                          <Trophy className="w-6 h-6 sm:w-7 sm:h-7" aria-hidden="true" />
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <h2 className="font-display text-xl sm:text-[1.85rem] font-extrabold text-white leading-tight text-balance">
                          {PRIMAIRE_JEUX_TITLE}
                        </h2>
                        <p className="text-sm sm:text-base font-semibold text-blue-50/95 leading-relaxed max-w-xl">
                          {PRIMAIRE_JEUX_SUBTITLE}
                        </p>
                      </div>
                    </div>

                    <div className="pt-1">
                      <a
                        href={PRIMAIRE_JEUX_PATH}
                        data-testid="portal-card-primaire-jeux-btn"
                        onClick={(e) => {
                          e.preventDefault();
                          onOpenPrimaireJeux();
                        }}
                        className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 min-h-[48px] rounded-full bg-gradient-to-b from-[#FFE259] to-[#F7B500] hover:from-[#FFE875] hover:to-[#FFC107] text-[#0D2D6B] text-sm sm:text-base font-extrabold shadow-[0_10px_24px_rgba(247,181,0,0.36)] transition-all duration-200 group-hover:translate-x-0.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      >
                        <Gamepad2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                        <span>Découvrir les jeux</span>
                        <ArrowRight className="w-4 h-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
                      </a>
                    </div>
                  </div>

                  <div className="md:col-span-5 relative h-[180px] sm:h-[220px] md:h-auto overflow-hidden">
                    {!imgErrors.primaireJeux ? (
                      <>
                        <img
                          src={PRIMAIRE_JEUX_BANNER_IMAGE}
                          alt="Manette de jeu colorée et coupe dorée — Jeux et défis informatiques"
                          width={640}
                          height={360}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={() => markImgError('primaireJeux')}
                          className="w-full h-full object-cover object-center"
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none hidden md:block absolute inset-y-0 start-0 w-32 bg-gradient-to-r rtl:bg-gradient-to-l from-[#0B7DFB] via-[#0B7DFB]/65 to-transparent"
                        />
                      </>
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-sky-400/25 to-indigo-800/35 flex items-center justify-center gap-4 p-6">
                        <Gamepad2 className="w-14 h-14 text-white/90" aria-hidden="true" />
                        <Trophy className="w-14 h-14 text-[#FFD836]" aria-hidden="true" />
                      </div>
                    )}
                  </div>
                </div>
              </article>
            )}
          </div>
        </section>
      </main>

      {/* 4. Pied de page blanc avec séparateurs verticaux et vagues bleues décoratives */}
      <footer className="bg-white border-t border-blue-100/90 mt-auto">
        <div className="max-w-[1220px] mx-auto px-4 sm:px-6 pt-5 pb-4">
          <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-y-2.5 sm:gap-y-2 sm:divide-x sm:rtl:divide-x-reverse divide-slate-300 text-xs sm:text-sm font-bold text-[#0D2D6B]">
            <span className="inline-flex items-center gap-2 sm:px-5">
              <BookOpen className="w-4 h-4 text-[#1665E8] shrink-0" aria-hidden="true" />
              <span>{t.portalBrandName}</span>
            </span>
            <span className="inline-flex items-center gap-2 sm:px-5">
              <SchoolIcon className="w-4 h-4 text-[#0D2D6B] shrink-0" aria-hidden="true" />
              <span>{t.portalFooterSchool}</span>
            </span>
            <span className="inline-flex items-center gap-2 sm:px-5">
              <User className="w-4 h-4 text-[#0D2D6B] shrink-0" aria-hidden="true" />
              <span>{t.portalFooterTeacher}</span>
            </span>
            <span className="inline-flex items-center sm:px-5 tabular-nums text-[#0D2D6B]">
              {t.portalFooterYear}
            </span>
          </div>

          <nav
            aria-label="Liens rapides"
            className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[11px] sm:text-xs font-semibold text-slate-600"
          >
            {(
              [
                { id: 'formation_scratch', label: 'Formation Scratch' },
                { id: 'cours_scratch', label: 'Cours Scratch' },
                { id: 'exercices_scratch', label: 'Exercices Scratch corrigés' },
                { id: 'robotique_thymio', label: 'Robotique Thymio' },
                { id: 'cours_thymio', label: 'Programmation Thymio' },
                { id: 'concours', label: 'Concours' },
                { id: 'contact', label: 'Contact' },
              ] as Array<{ id: PublicRouteId; label: string }>
            ).map((item) => {
              const href = buildPathForRouteAndLang(item.id, lang);
              return (
                <a
                  key={item.id}
                  href={href}
                  onClick={(e) => {
                    if (onOpenPublicRoute) {
                      e.preventDefault();
                      onOpenPublicRoute(item.id);
                    }
                  }}
                  className="hover:text-[#1665E8] transition-colors"
                >
                  {item.label}
                </a>
              );
            })}
          </nav>
        </div>

        {/* Décoration de vagues bleues en bas du pied de page */}
        <div aria-hidden="true" className="w-full overflow-hidden leading-none">
          <svg
            viewBox="0 0 1440 72"
            preserveAspectRatio="none"
            className="w-full h-9 sm:h-12 block"
          >
            <path
              d="M0,36 C240,8 480,62 720,34 C960,6 1200,56 1440,26 L1440,72 L0,72 Z"
              fill="#60A5FA"
              fillOpacity="0.42"
            />
            <path
              d="M0,48 C280,22 520,68 820,40 C1080,16 1280,52 1440,38 L1440,72 L0,72 Z"
              fill="#2563EB"
              fillOpacity="0.72"
            />
            <path
              d="M0,56 C320,38 620,74 960,48 C1180,32 1320,58 1440,46 L1440,72 L0,72 Z"
              fill="#0E5CE6"
            />
          </svg>
        </div>
      </footer>
    </div>
  );
}
