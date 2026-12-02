import { Lock, ShieldCheck } from 'lucide-react';
import type { ActiveTab } from '../types';

interface TopNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  isProfMode: boolean;
  pendingCount: number;
  onClickModeProf: () => void;
}

const NAV_ITEMS: { id: Exclude<ActiveTab, 'prof'>; label: string; emoji: string }[] = [
  { id: 'accueil', label: 'Accueil', emoji: '🏠' },
  { id: 'lecons', label: 'Leçons', emoji: '📚' },
  { id: 'ateliers', label: 'Ateliers', emoji: '🔧' },
  { id: 'profil', label: 'Mon Profil', emoji: '🏅' },
];

export function TopNav({
  activeTab,
  onSelectTab,
  isProfMode,
  pendingCount,
  onClickModeProf,
}: TopNavProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand wordmark single-line */}
        <button
          type="button"
          onClick={() => onSelectTab('accueil')}
          className="font-display text-xl font-extrabold tracking-tight text-blue-600 hover:text-blue-700 transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg px-1"
        >
          <span aria-hidden="true">🤖</span>
          <span>ROBOTIX</span>
        </button>

        {/* Zone 2: 4 primary navigation tabs */}
        <nav
          aria-label="Navigation principale"
          className="hidden md:flex items-center gap-6"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-md px-1 ${
                  isActive
                    ? 'text-blue-600'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                <span aria-hidden="true">{item.emoji}</span>
                <span>{item.label}</span>
                {isActive && (
                  <span className="absolute bottom-0 left-1 right-1 h-0.5 bg-blue-600 rounded-full" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Discreet Mode Prof action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onClickModeProf}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              isProfMode
                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            {isProfMode ? (
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{isProfMode ? 'Espace Prof' : 'Mode Prof'}</span>
            {isProfMode && pendingCount > 0 && (
              <span className="ml-0.5 font-mono text-[11px] font-bold">({pendingCount})</span>
            )}
          </button>
        </div>
      </div>

      {/* Mobile navigation row (compact, stays well within 15% mobile sticky cap) */}
      <nav
        aria-label="Navigation mobile"
        className="md:hidden border-t border-slate-100 bg-white px-2 py-1.5 flex items-center justify-around gap-1"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap flex items-center justify-center gap-1 ${
                isActive
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              <span aria-hidden="true">{item.emoji}</span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}
