import { Award, BookOpen, Home, Lock, LogOut, ShieldCheck, Wrench } from 'lucide-react';
import type { ActiveTab, Student } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { LanguageSwitcher } from './LanguageSwitcher';

interface TopNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  student?: Student | null;
  onLogoutStudent?: () => void;
  isProfMode: boolean;
  pendingCount: number;
  scratchCount?: number;
  onClickModeProf: () => void;
}

function OrangeScratchCatIcon() {
  return (
    <svg viewBox="0 0 28 28" fill="none" aria-hidden="true" className="w-4 h-4 shrink-0">
      <path d="M5 12L7.2 4L12.5 8.5Z" fill="#FF8C1A" stroke="#C25E00" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M23 12L20.8 4L15.5 8.5Z" fill="#FF8C1A" stroke="#C25E00" strokeWidth="1.2" strokeLinejoin="round" />
      <ellipse cx="14" cy="15.5" rx="9.2" ry="8.2" fill="#FF9F1C" stroke="#C25E00" strokeWidth="1.2" />
      <ellipse cx="14" cy="19" rx="5.6" ry="3.5" fill="#FFFFFF" />
      <circle cx="10.8" cy="14.2" r="1.4" fill="#0F172A" />
      <circle cx="17.2" cy="14.2" r="1.4" fill="#0F172A" />
      <polygon points="12.8,17.2 15.2,17.2 14,18.7" fill="#1E293B" />
    </svg>
  );
}

export function TopNav({
  activeTab,
  onSelectTab,
  student,
  onLogoutStudent,
  isProfMode,
  pendingCount,
  scratchCount = 0,
  onClickModeProf,
}: TopNavProps) {
  const { t } = useLanguage();

  const navItems: {
    id: Exclude<ActiveTab, 'prof'>;
    label: string;
    mobileLabel?: string;
    icon?: typeof Home;
    isScratch?: boolean;
  }[] = [
    { id: 'accueil', label: t.navAccueil, icon: Home },
    { id: 'lecons', label: t.navLecons, icon: BookOpen },
    { id: 'scratch', label: t.navScratch, mobileLabel: t.navScratchMobile, isScratch: true },
    { id: 'ateliers', label: t.navAteliers, icon: Wrench },
    { id: 'profil', label: t.navProfil, mobileLabel: t.navProfilMobile, icon: Award },
  ];

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-2.5 sm:px-6 h-16 flex items-center justify-between gap-1.5 sm:gap-3">
        {/* Zone 1: Brand wordmark ALWAYS ROBOTIX in Latin */}
        <button
          type="button"
          onClick={() => onSelectTab('accueil')}
          className="text-base sm:text-xl font-extrabold tracking-tight text-blue-600 hover:text-blue-700 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 sm:gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg px-1"
          dir="ltr"
        >
          <span aria-hidden="true">🤖</span>
          <span className="robotix-logo-brand">ROBOTIX</span>
        </button>

        {/* Zone 2: 5 primary navigation tabs */}
        <nav
          aria-label="Navigation principale"
          className="hidden lg:flex items-center gap-2 xl:gap-4"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg px-2 ${
                  isActive
                    ? item.isScratch
                      ? 'text-orange-700 bg-orange-50'
                      : 'text-blue-600'
                    : item.isScratch
                      ? 'text-orange-700 hover:text-orange-800 hover:bg-orange-50/70'
                      : 'text-slate-600 hover:text-slate-900'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                {item.isScratch ? (
                  <OrangeScratchCatIcon />
                ) : (
                  Icon && <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>{item.label}</span>
                {item.isScratch && scratchCount > 0 && (
                  <span className="ms-0.5 px-1.5 py-0.5 rounded-md bg-orange-500 text-white font-mono text-[10px] font-extrabold leading-none">
                    {scratchCount}
                  </span>
                )}
                {isActive && (
                  <span
                    className={`absolute bottom-0 left-1 right-1 h-0.5 rounded-full ${
                      item.isScratch ? 'bg-orange-500' : 'bg-blue-600'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Language Switcher + Student Logout + Mode Prof */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <LanguageSwitcher compact />
          {student && onLogoutStudent && (
            <button
              type="button"
              onClick={onLogoutStudent}
              aria-label={t.logout}
              title={`${t.logout} (${student.prenom} ${student.nom})`}
              className="px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 border border-rose-200 bg-rose-50/90 text-rose-700 hover:bg-rose-100 hover:border-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{t.logout}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClickModeProf}
            aria-label={isProfMode ? t.espaceProf : t.modeProf}
            className={`px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              isProfMode
                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            {isProfMode ? (
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {isProfMode ? t.espaceProf : t.modeProf}
            </span>
            {isProfMode && pendingCount > 0 && (
              <span className="font-mono text-[11px] font-bold">({pendingCount})</span>
            )}
          </button>
        </div>
      </div>

      {/* Mobile & tablet navigation row */}
      <nav
        aria-label="Navigation mobile"
        className="lg:hidden border-t border-slate-100 bg-white px-1.5 py-1.5 grid grid-cols-5 gap-1"
      >
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative py-1.5 px-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap flex flex-col items-center justify-center gap-0.5 min-w-0 ${
                isActive
                  ? item.isScratch
                    ? 'bg-orange-500 text-white shadow-xs'
                    : 'bg-blue-50 text-blue-700'
                  : item.isScratch
                    ? 'bg-orange-50/80 text-orange-700 hover:bg-orange-100'
                    : 'text-slate-600 hover:text-slate-900'
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              {item.isScratch ? (
                <OrangeScratchCatIcon />
              ) : (
                Icon && <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span className="truncate max-w-full">{item.mobileLabel ?? item.label}</span>
              {item.isScratch && scratchCount > 0 && (
                <span
                  className={`absolute top-0.5 end-1 px-1 rounded font-mono text-[9px] font-extrabold leading-tight ${
                    isActive ? 'bg-white text-orange-600' : 'bg-orange-500 text-white'
                  }`}
                >
                  {scratchCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
