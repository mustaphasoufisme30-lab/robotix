import {
  Award,
  BookOpen,
  Bot,
  Home,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import type { ActiveTab, Student } from '../types';
import { useLanguage } from '../context/LanguageContext';
import type { ScratchFormationSection } from './FormationScratchDropdown';

interface LmsSidebarProps {
  activeTab: ActiveTab;
  scratchFormationSection?: ScratchFormationSection;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSelectTab: (tab: ActiveTab) => void;
  onSelectScratchFormation?: (section: ScratchFormationSection) => void;
  student?: Student | null;
  isProfMode: boolean;
  pendingCount: number;
  scratchCount?: number;
}

function OrangeScratchCatIcon() {
  return (
    <svg viewBox="0 0 28 28" fill="none" aria-hidden="true" className="w-5 h-5 shrink-0">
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

export function LmsSidebar({
  activeTab,
  scratchFormationSection = 'cours',
  collapsed,
  onToggleCollapse,
  onSelectTab,
  onSelectScratchFormation,
  student,
  isProfMode,
  pendingCount,
  scratchCount = 0,
}: LmsSidebarProps) {
  const { t } = useLanguage();

  const items: {
    id: ActiveTab;
    label: string;
    icon?: typeof Home;
    isScratch?: boolean;
    badge?: number;
    isProf?: boolean;
  }[] = [
    { id: 'accueil', label: t.navAccueil, icon: Home },
    { id: 'lecons', label: t.navLecons, icon: BookOpen },
    {
      id: 'scratch',
      label: t.navScratch,
      isScratch: true,
      badge: scratchCount > 0 ? scratchCount : undefined,
    },
    {
      id: 'formation_scratch',
      label: t.navFormationScratch,
      isScratch: true,
    },
    { id: 'robotique', label: t.navRobotique, icon: Bot },
    { id: 'ateliers', label: t.navAteliers, icon: Wrench },
    { id: 'assistant', label: t.navAssistant, icon: Bot },
    { id: 'profil', label: t.navProfil, icon: Award },
  ];

  if (isProfMode) {
    items.push({
      id: 'prof',
      label: t.espaceProf,
      icon: ShieldCheck,
      badge: pendingCount > 0 ? pendingCount : undefined,
      isProf: true,
    });
  }

  return (
    <aside
      aria-label="Navigation latérale LMS"
      className={`hidden lg:flex flex-col shrink-0 bg-white border-e border-slate-200/90 transition-[width] duration-200 ease-out sticky top-16 h-[calc(100vh-4rem)] z-20 ${
        collapsed ? 'w-[78px]' : 'w-60'
      }`}
    >
      <div className="p-3 flex-1 flex flex-col justify-between gap-4 overflow-y-auto">
        <nav aria-label="Menu principal" className="space-y-1.5">
          {items.map((item) => {
            const isActive = activeTab === item.id;
            const Icon = item.icon;
            return (
              <div key={item.id} className="space-y-1">
              <button
                type="button"
                onClick={() => onSelectTab(item.id)}
                title={collapsed ? item.label : undefined}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full rounded-2xl px-3 py-2.5 flex items-center gap-3 text-sm font-bold transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155EEF] ${
                  collapsed ? 'justify-center px-2' : ''
                } ${
                  isActive
                    ? item.isScratch
                      ? 'bg-orange-50 text-orange-700 border border-orange-200/80 shadow-2xs'
                      : item.isProf
                        ? 'bg-amber-50 text-amber-900 border border-amber-200/80 shadow-2xs'
                        : 'bg-[#EEF4FF] text-[#155EEF] border border-blue-200/70 shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent'
                }`}
              >
                {item.isScratch ? (
                  <OrangeScratchCatIcon />
                ) : (
                  Icon && (
                    <Icon
                      className={`w-5 h-5 shrink-0 ${
                        isActive
                          ? item.isProf
                            ? 'text-amber-600'
                            : 'text-[#155EEF]'
                          : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                  )
                )}
                {!collapsed && <span className="truncate flex-1 text-start">{item.label}</span>}
                {!collapsed && item.badge !== undefined && (
                  <span
                    className={`px-2 py-0.5 rounded-full font-mono text-[11px] font-extrabold ${
                      item.isScratch
                        ? 'bg-orange-500 text-white'
                        : 'bg-[#155EEF] text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>

              {!collapsed &&
                item.id === 'formation_scratch' &&
                onSelectScratchFormation && (
                  <div className="ms-4 ps-3 border-s border-orange-200 space-y-1 py-0.5">
                    <button
                      type="button"
                      onClick={() => onSelectScratchFormation('cours')}
                      className={`w-full text-start px-2.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                        activeTab === 'formation_scratch' &&
                        scratchFormationSection === 'cours'
                          ? 'bg-blue-50 text-[#1665E8]'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      {t.navScratchCours}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectScratchFormation('exercices')}
                      className={`w-full text-start px-2.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                        activeTab === 'formation_scratch' &&
                        scratchFormationSection === 'exercices'
                          ? 'bg-orange-50 text-orange-700'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      {t.navScratchExercices}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="space-y-2.5 pt-3 border-t border-slate-100">
          {!collapsed && student && (
            <div className="rounded-2xl bg-[#F7F9FC] border border-slate-200/80 p-3">
              <p className="text-xs font-extrabold text-slate-900 truncate">
                {student.prenom} {student.nom}
              </p>
              <p className="text-[11px] font-semibold text-[#155EEF] mt-0.5 truncate">
                {student.classe} · {student.groupe}
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? t.lmsSidebarExpand : t.lmsSidebarCollapse}
            title={collapsed ? t.lmsSidebarExpand : t.lmsSidebarCollapse}
            className={`w-full rounded-xl px-3 py-2 border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-600 hover:text-slate-900 flex items-center gap-2 transition-colors ${
              collapsed ? 'justify-center px-2' : ''
            }`}
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
            ) : (
              <>
                <PanelLeftClose className="w-4 h-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
                <span className="truncate">{t.lmsSidebarCollapse}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </aside>
  );
}
