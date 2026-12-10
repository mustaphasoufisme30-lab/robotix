import { useLanguage } from '../context/LanguageContext';
import { LANGUAGE_OPTIONS } from '../utils/i18n';

interface LanguageSwitcherProps {
  compact?: boolean;
}

export function LanguageSwitcher({ compact = false }: LanguageSwitcherProps) {
  const { lang, setLang } = useLanguage();

  return (
    <div
      dir="ltr"
      role="group"
      aria-label="Sélecteur de langue / Language / اللغة"
      data-testid="language-switcher"
      className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100/90 p-0.5 shrink-0"
    >
      {LANGUAGE_OPTIONS.map((opt) => {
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
