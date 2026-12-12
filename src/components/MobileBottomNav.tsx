import { Award, BookOpen, Bot, Home, Wrench } from 'lucide-react';
import type { ActiveTab } from '../types';
import { useLanguage } from '../context/LanguageContext';

interface MobileBottomNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  scratchCount?: number;
}

function OrangeScratchCatIcon() {
  return (
    <svg viewBox="0 0 28 28" fill="none" aria-hidden="true" className="w-[18px] h-[18px] shrink-0">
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

export function MobileBottomNav({
  activeTab,
  onSelectTab,
  scratchCount = 0,
}: MobileBottomNavProps) {
  const { t } = useLanguage();

  const items: {
    id: Exclude<ActiveTab, 'prof'>;
    label: string;
    icon?: typeof Home;
    isScratch?: boolean;
  }[] = [
    { id: 'accueil', label: t.navAccueil, icon: Home },
    { id: 'lecons', label: t.navLecons, icon: BookOpen },
    { id: 'scratch', label: t.navScratchMobile, isScratch: true },
    { id: 'ateliers', label: t.navAteliers, icon: Wrench },
    { id: 'assistant', label: t.navAssistantMobile, icon: Bot },
    { id: 'profil', label: t.navProfilMobile, icon: Award },
  ];

  return (
    <nav
      aria-label="Navigation mobile"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200/90 shadow-[0_-4px_18px_rgba(15,23,42,0.06)] px-1.5 grid grid-cols-6 items-center"
    >
      {items.map((item) => {
        const isActive = activeTab === item.id;
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectTab(item.id)}
            aria-current={isActive ? 'page' : undefined}
            className={`relative h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors whitespace-nowrap min-w-0 px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155EEF] ${
              isActive
                ? item.isScratch
                  ? 'text-orange-600 bg-orange-50'
                  : 'text-[#155EEF] bg-[#EEF4FF]'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            {item.isScratch ? (
              <OrangeScratchCatIcon />
            ) : (
              Icon && <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
            )}
            <span className="truncate max-w-full leading-none">{item.label}</span>
            {item.isScratch && scratchCount > 0 && (
              <span className="absolute top-0.5 end-1.5 px-1 rounded font-mono text-[9px] font-extrabold leading-tight bg-orange-500 text-white">
                {scratchCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
