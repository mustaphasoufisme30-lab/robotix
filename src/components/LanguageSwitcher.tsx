import { useLanguage } from '../context/LanguageContext';
import { LANGUAGE_OPTIONS, type AppLang } from '../utils/i18n';

interface LanguageSwitcherProps {
  compact?: boolean;
  order?: AppLang[];
  variant?: 'default' | 'portal';
}

export function LanguageSwitcher({
  compact = false,
  order,
  variant = 'default',
}: LanguageSwitcherProps) {
  const { lang, setLang } = useLanguage();

  const orderedOptions = order
    ? order
        .map((code) => LANGUAGE_OPTIONS.find((opt) => opt.code === code))
        .filter((opt): opt is (typeof LANGUAGE_OPTIONS)[number] => Boolean(opt))
    : LANGUAGE_OPTIONS;

  if (variant === 'portal') {
    return (
      <div
        dir="ltr"
        role="group"
        aria-label="Sélecteur de langue / Language / اللغة"
        data-testid="language-switcher"
        className="inline-flex items-center gap-1 sm:gap-1.5 rounded-full border border-slate-200/90 bg-slate-50/90 p-1 shadow-2xs shrink-0"
      >
        {orderedOptions.map((opt) => {
          const active = lang === opt.code;
          return (
            <button
              key={opt.code}
              type="button"
              aria-pressed={active}
              aria-label={`${opt.label} - ${opt.nativeName}`}
              data-lang={opt.code}
              onClick={() => setLang(opt.code)}
              className={`inline-flex items-center gap-1 sm:gap-1.5 rounded-full px-2 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-extrabold transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1665E8] ${
                active
                  ? 'bg-[#1665E8] text-white shadow-[0_4px_12px_rgba(22,101,232,0.3)]'
                  : 'bg-white text-[#0D2D6B] border border-slate-200/80 hover:border-blue-300 hover:bg-blue-50/50'
              }`}
            >
              <span aria-hidden="true" className="text-sm leading-none">
                {opt.flag}
              </span>
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      dir="ltr"
      role="group"
      aria-label="Sélecteur de langue / Language / اللغة"
      data-testid="language-switcher"
      className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100/90 p-0.5 shrink-0"
    >
      {orderedOptions.map((opt) => {
        const active = lang === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            aria-pressed={active}
            aria-label={`${opt.label} - ${opt.nativeName}`}
            data-lang={opt.code}
            onClick={() => setLang(opt.code)}
            className={`inline-flex items-center rounded-lg font-bold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              compact
                ? 'gap-0.5 sm:gap-1 px-1 sm:px-1.5 py-1 text-[10px] sm:text-[11px]'
                : 'gap-1 px-2 py-1 text-[11px] sm:text-xs'
            } ${
              active
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-950 hover:bg-white/80'
            }`}
          >
            <span aria-hidden="true" className="leading-none">
              {opt.flag}
            </span>
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
