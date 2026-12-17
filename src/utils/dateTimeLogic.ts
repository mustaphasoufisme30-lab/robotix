import type { AppLang } from './i18n';

export interface FormattedSystemDateTime {
  formattedDate: string;
  formattedTime: string;
}

const LOCALE_MAP: Record<AppLang, string> = {
  fr: 'fr-FR',
  en: 'en-GB',
  ar: 'ar-MA',
};

/**
 * Formate la date et l'heure système actuelles sans forcer de fuseau horaire fixe,
 * afin de refléter exactement l'horloge système de l'utilisateur en temps réel.
 */
export function formatSystemDateTime(
  date: Date,
  lang: AppLang = 'fr'
): FormattedSystemDateTime {
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const locale = LOCALE_MAP[lang] ?? 'fr-FR';

  const rawDate = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...(lang === 'ar' ? { numberingSystem: 'latn' } : {}),
  }).format(safeDate);

  const formattedDate = rawDate.charAt(0).toUpperCase() + rawDate.slice(1);

  const formattedTime = new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    ...(lang === 'ar' ? { numberingSystem: 'latn' } : {}),
  }).format(safeDate);

  return { formattedDate, formattedTime };
}
