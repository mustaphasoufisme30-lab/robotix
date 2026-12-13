import { useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronDown, FileCheck2 } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export type ScratchFormationSection = 'cours' | 'exercices';

interface FormationScratchDropdownProps {
  activeSection?: ScratchFormationSection | null;
  isActive?: boolean;
  onSelectSection: (section: ScratchFormationSection) => void;
  variant?: 'portal' | 'lms';
  align?: 'center' | 'end';
}

function ScratchNavIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" aria-hidden="true" className={className}>
      <path
        d="M5 12L7.2 4L12.5 8.5Z"
        fill="#FF8C1A"
        stroke="#C25E00"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M23 12L20.8 4L15.5 8.5Z"
        fill="#FF8C1A"
        stroke="#C25E00"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <ellipse cx="14" cy="15.5" rx="9.2" ry="8.2" fill="#FF9F1C" stroke="#C25E00" strokeWidth="1.2" />
      <ellipse cx="14" cy="19" rx="5.6" ry="3.5" fill="#FFFFFF" />
      <circle cx="10.8" cy="14.2" r="1.4" fill="#0F172A" />
      <circle cx="17.2" cy="14.2" r="1.4" fill="#0F172A" />
      <polygon points="12.8,17.2 15.2,17.2 14,18.7" fill="#1E293B" />
    </svg>
  );
}

export function FormationScratchDropdown({
  activeSection = null,
  isActive = false,
  onSelectSection,
  variant = 'portal',
  align = 'center',
}: FormationScratchDropdownProps) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);
  const hoverOpenTimeRef = useRef<number>(0);

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
      clearCloseTimer();
    };
  }, []);

  const handleMouseEnter = () => {
    clearCloseTimer();
    setOpen((prev) => {
      if (!prev) {
        hoverOpenTimeRef.current = Date.now();
      }
      return true;
    });
  };

  const handleMouseLeave = () => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => setOpen(false), 160);
  };

  const handleButtonClick = () => {
    clearCloseTimer();
    if (Date.now() - hoverOpenTimeRef.current < 450) {
      hoverOpenTimeRef.current = 0;
      setOpen(true);
      return;
    }
    setOpen((prev) => !prev);
  };

  const handleChoose = (section: ScratchFormationSection) => {
    clearCloseTimer();
    setOpen(false);
    onSelectSection(section);
  };

  const isPortal = variant === 'portal';

  return (
    <div
      ref={containerRef}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className="relative inline-flex items-center shrink-0"
    >
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        data-testid="nav-formation-scratch-btn"
        onClick={handleButtonClick}
        className={
          isPortal
            ? `relative inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1665E8] ${
                isActive
                  ? 'text-[#1665E8] bg-blue-50/90'
                  : 'text-[#0D2D6B] hover:text-[#1665E8] hover:bg-blue-50/70'
              }`
            : `inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155EEF] ${
                isActive
                  ? 'bg-orange-50 text-orange-700 border-orange-300 shadow-2xs'
                  : 'bg-white text-[#0D2D6B] border-slate-200 hover:border-orange-300 hover:bg-orange-50/60'
              }`
        }
      >
        <ScratchNavIcon className="w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0" />
        <span>{t.navFormationScratch}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={t.navFormationScratch}
          data-testid="nav-formation-scratch-menu"
          className={`absolute top-full mt-2 w-64 bg-white rounded-2xl border border-slate-200 shadow-[0_18px_40px_rgba(15,43,98,0.16)] p-2 space-y-1 z-50 ${
            align === 'end' ? 'end-0' : 'start-1/2 -translate-x-1/2 rtl:translate-x-1/2'
          }`}
        >
          <button
            type="button"
            role="menuitem"
            data-testid="nav-scratch-cours"
            onClick={() => handleChoose('cours')}
            className={`w-full text-start px-3 py-2.5 rounded-xl transition-colors flex items-center gap-3 min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1665E8] ${
              isActive && activeSection === 'cours'
                ? 'bg-[#EEF4FF] text-[#1665E8]'
                : 'hover:bg-blue-50/70 text-[#0D2D6B]'
            }`}
          >
            <span className="w-9 h-9 rounded-xl bg-blue-100 text-[#1665E8] flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-extrabold leading-tight">
                {t.navScratchCours}
              </span>
              <span className="block text-[11px] font-semibold text-slate-500 mt-0.5 truncate">
                10 modules · De A à Z
              </span>
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            data-testid="nav-scratch-exercices"
            onClick={() => handleChoose('exercices')}
            className={`w-full text-start px-3 py-2.5 rounded-xl transition-colors flex items-center gap-3 min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1665E8] ${
              isActive && activeSection === 'exercices'
                ? 'bg-orange-50 text-orange-700'
                : 'hover:bg-orange-50/70 text-[#0D2D6B]'
            }`}
          >
            <span className="w-9 h-9 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
              <FileCheck2 className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-extrabold leading-tight">
                {t.navScratchExercices}
              </span>
              <span className="block text-[11px] font-semibold text-slate-500 mt-0.5 truncate">
                3 niveaux · Corrections PDF
              </span>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
