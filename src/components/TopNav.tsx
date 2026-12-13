import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Bot,
  ChevronDown,
  Lock,
  LogOut,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import type { ActiveTab, Student } from '../types';
import { getAvatarEmoji } from '../utils/robotixLogic';
import { useLanguage } from '../context/LanguageContext';
import { LanguageSwitcher } from './LanguageSwitcher';
import {
  FormationScratchDropdown,
  type ScratchFormationSection,
} from './FormationScratchDropdown';

interface TopNavProps {
  activeTab: ActiveTab;
  scratchFormationSection?: ScratchFormationSection;
  onSelectTab: (tab: ActiveTab) => void;
  onSelectScratchFormation?: (section: ScratchFormationSection) => void;
  student?: Student | null;
  onLogoutStudent?: () => void;
  isProfMode: boolean;
  pendingCount: number;
  pendingRequestsCount?: number;
  pendingAteliersCount?: number;
  availableEvaluationsCount?: number;
  onClickModeProf: () => void;
}

export function TopNav({
  activeTab,
  scratchFormationSection = 'cours',
  onSelectTab,
  onSelectScratchFormation,
  student,
  onLogoutStudent,
  isProfMode,
  pendingCount,
  pendingRequestsCount = 0,
  pendingAteliersCount = 0,
  availableEvaluationsCount = 0,
  onClickModeProf,
}: TopNavProps) {
  const { t } = useLanguage();
  const [mascotErr, setMascotErr] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const totalBadge = isProfMode ? pendingCount : availableEvaluationsCount;

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/90">
      <div className="max-w-[1440px] mx-auto px-2.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-1.5 sm:gap-4">
        {/* Zone 1 : Logo Robot Mascotte + Plateforme */}
        <button
          type="button"
          onClick={() => onSelectTab('accueil')}
          className="flex items-center gap-1.5 sm:gap-3 min-w-0 shrink-0 text-start rounded-xl px-0.5 sm:px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155EEF]"
        >
          <div className="w-8 h-8 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-[#EEF4FF] border border-blue-100 overflow-hidden flex items-center justify-center shrink-0">
            {!mascotErr ? (
              <img
                src="/src/assets/images/lms_robot_mascot_1796907861633.jpg"
                alt="ROBOTIX"
                referrerPolicy="no-referrer"
                onError={() => setMascotErr(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <span aria-hidden="true" className="text-base sm:text-lg">
                🤖
              </span>
            )}
          </div>
          <div className="min-w-0 leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="robotix-logo-brand font-display text-[15px] sm:text-lg font-extrabold text-[#102A63] tracking-tight">
                ROBOTIX
              </span>
              <span className="hidden md:inline text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="hidden md:inline text-xs sm:text-sm font-bold text-[#102A63] truncate">
                {t.lmsHeaderSubtitle}
              </span>
            </div>
            <p className="hidden sm:block text-[11px] font-bold text-[#155EEF] truncate">
              {t.lmsPlatformSubtitle}
            </p>
          </div>
        </button>

        {/* Zone 2 : Formation Scratch + Sélecteur AR/FR/EN + Notifications + Profil + Espace Prof */}
        <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
          {onSelectScratchFormation && (
            <div className="hidden md:flex items-center gap-1.5">
              <FormationScratchDropdown
                variant="lms"
                align="end"
                isActive={activeTab === 'formation_scratch'}
                activeSection={scratchFormationSection}
                onSelectSection={onSelectScratchFormation}
              />
              <button
                type="button"
                data-testid="nav-robotique-btn"
                onClick={() => onSelectTab('robotique')}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155EEF] ${
                  activeTab === 'robotique'
                    ? 'bg-sky-50 text-sky-700 border-sky-300 shadow-2xs'
                    : 'bg-white text-[#0D2D6B] border-slate-200 hover:border-sky-300 hover:bg-sky-50/60'
                }`}
              >
                <Bot className="w-4 h-4 text-[#0EA5E9] shrink-0" aria-hidden="true" />
                <span>{t.navRobotique}</span>
              </button>
            </div>
          )}

          <LanguageSwitcher compact />

          {/* Cloche Notifications (données réelles Firebase) */}
          <div ref={notifRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setNotifOpen((prev) => !prev);
                setProfileMenuOpen(false);
              }}
              aria-expanded={notifOpen}
              aria-label={t.lmsNotificationsLabel}
              className="relative w-8 h-8 sm:w-10 sm:h-10 rounded-full border border-slate-200 bg-slate-50 hover:bg-[#EEF4FF] hover:border-blue-200 text-slate-700 hover:text-[#155EEF] flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155EEF]"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              {totalBadge > 0 && (
                <span className="absolute -top-1 -end-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#155EEF] text-white font-mono text-[10px] font-extrabold flex items-center justify-center leading-none">
                  {totalBadge}
                </span>
              )}
            </button>

            {notifOpen && (
              <div
                role="dialog"
                aria-label={t.lmsNotificationsLabel}
                className="absolute end-0 mt-2 w-72 bg-white rounded-2xl border border-slate-200 shadow-xl p-3.5 space-y-2.5 z-50"
              >
                <p className="text-xs font-extrabold text-[#102A63] pb-2 border-b border-slate-100">
                  {t.lmsNotificationsLabel}
                </p>

                {totalBadge === 0 ? (
                  <p className="text-xs text-slate-500 py-2">{t.lmsNotificationsEmpty}</p>
                ) : isProfMode ? (
                  <div className="space-y-2">
                    {pendingRequestsCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          onSelectTab('prof');
                        }}
                        className="w-full text-start px-3 py-2 rounded-xl bg-[#EEF4FF] hover:bg-blue-100/80 text-xs font-bold text-[#155EEF] transition-colors"
                      >
                        {t.lmsNotificationsPendingReq(pendingRequestsCount)}
                      </button>
                    )}
                    {pendingAteliersCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          onSelectTab('prof');
                        }}
                        className="w-full text-start px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-xs font-bold text-amber-800 transition-colors"
                      >
                        {t.lmsNotificationsPendingAteliers(pendingAteliersCount)}
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      onSelectTab('lecons');
                    }}
                    className="w-full text-start px-3 py-2 rounded-xl bg-[#EEF4FF] hover:bg-blue-100/80 text-xs font-bold text-[#155EEF] transition-colors"
                  >
                    {t.lmsNotificationsReadyEvals(availableEvaluationsCount)}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Menu Utilisateur / Accès Profil */}
          <div ref={profileRef} className="relative">
            {student ? (
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((prev) => !prev);
                  setNotifOpen(false);
                }}
                aria-expanded={profileMenuOpen}
                aria-label={t.lmsProfileMenuLabel}
                className={`h-8 sm:h-10 px-1.5 sm:px-2.5 rounded-full border transition-colors flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155EEF] ${
                  activeTab === 'profil'
                    ? 'bg-[#EEF4FF] border-blue-300 text-[#155EEF]'
                    : 'bg-white border-slate-200 hover:border-blue-300 text-slate-800'
                }`}
              >
                <span className="w-5 h-5 sm:w-7 sm:h-7 rounded-full bg-[#155EEF] text-white flex items-center justify-center text-[11px] sm:text-xs shrink-0">
                  {getAvatarEmoji(student.avatar)}
                </span>
                <span className="hidden md:inline text-xs font-bold max-w-[96px] truncate">
                  {student.prenom}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onSelectTab('profil')}
                aria-label={t.navProfil}
                className={`w-8 h-8 sm:w-10 sm:h-10 rounded-full border flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155EEF] ${
                  activeTab === 'profil'
                    ? 'bg-[#155EEF] border-[#155EEF] text-white'
                    : 'bg-[#EEF4FF] border-blue-200 text-[#155EEF] hover:bg-blue-100'
                }`}
              >
                <UserIcon className="w-4 h-4" aria-hidden="true" />
              </button>
            )}

            {profileMenuOpen && student && (
              <div
                role="menu"
                aria-label={t.lmsProfileMenuLabel}
                className="absolute end-0 mt-2 w-56 bg-white rounded-2xl border border-slate-200 shadow-xl p-2 space-y-1 z-50"
              >
                <div className="px-3 py-2 border-b border-slate-100">
                  <p className="text-xs font-extrabold text-[#102A63] truncate">
                    {student.prenom} {student.nom}
                  </p>
                  <p className="text-[11px] font-semibold text-slate-500">
                    {student.classe} · {student.groupe}
                  </p>
                </div>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    onSelectTab('profil');
                  }}
                  className="w-full text-start px-3 py-2 rounded-xl hover:bg-[#EEF4FF] text-xs font-bold text-slate-700 hover:text-[#155EEF] flex items-center gap-2 transition-colors"
                >
                  <UserIcon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.navProfil}</span>
                </button>

                {onLogoutStudent && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onLogoutStudent();
                    }}
                    className="w-full text-start px-3 py-2 rounded-xl hover:bg-rose-50 text-xs font-bold text-rose-700 flex items-center gap-2 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.logout}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Bouton Espace Prof */}
          <button
            type="button"
            onClick={onClickModeProf}
            aria-label={isProfMode ? t.espaceProf : t.modeProf}
            className={`w-8 h-8 sm:w-auto sm:h-auto sm:px-3 sm:py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155EEF] ${
              isProfMode
                ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200'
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
              <span className="hidden sm:inline font-mono text-[11px] font-extrabold">
                ({pendingCount})
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Sous-barre compacte mobile pour accéder directement à Formation Scratch & Robotique */}
      {onSelectScratchFormation && (
        <div className="md:hidden border-t border-slate-100 px-3 py-1 flex items-center justify-center gap-2 bg-slate-50/70">
          <FormationScratchDropdown
            variant="lms"
            align="center"
            isActive={activeTab === 'formation_scratch'}
            activeSection={scratchFormationSection}
            onSelectSection={onSelectScratchFormation}
          />
          <button
            type="button"
            data-testid="nav-robotique-btn-mobile"
            onClick={() => onSelectTab('robotique')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 border ${
              activeTab === 'robotique'
                ? 'bg-sky-50 text-sky-700 border-sky-300'
                : 'bg-white text-[#0D2D6B] border-slate-200 hover:border-sky-300'
            }`}
          >
            <Bot className="w-3.5 h-3.5 text-[#0EA5E9] shrink-0" aria-hidden="true" />
            <span>{t.navRobotique}</span>
          </button>
        </div>
      )}
    </header>
  );
}
