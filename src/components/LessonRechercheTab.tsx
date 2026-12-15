import { useEffect, useState } from 'react';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import type { Lesson } from '../types';
import { formatAnneePrimaire, resolveRechercheLink } from '../utils/robotixLogic';
import { useLanguage } from '../context/LanguageContext';
import { formatLevelForLang, getTranslatedLessonTitle } from '../utils/i18n';
import { sanitizeSafeUrl } from '../utils/security';

interface LessonRechercheTabProps {
  lesson: Lesson;
  isProfMode: boolean;
  onBackToLessons: () => void;
  onOpenEditRecherche?: (lesson: Lesson) => void;
  onDeleteRecherche?: (lesson: Lesson) => Promise<void>;
}

export function LessonRechercheTab({
  lesson,
  isProfMode,
  onBackToLessons,
  onOpenEditRecherche,
  onDeleteRecherche,
}: LessonRechercheTabProps) {
  const { lang, t } = useLanguage();
  const translatedTitle = getTranslatedLessonTitle(lesson, lang);
  const rawUrl = (lesson.recherche_URL ?? '').trim();
  const [iframeBlocked, setIframeBlocked] = useState(false);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setIframeBlocked(false);
    setIframeLoaded(false);
  }, [lesson.id, rawUrl]);

  const handleDelete = async () => {
    if (!onDeleteRecherche) return;
    setDeleting(true);
    try {
      await onDeleteRecherche(lesson);
    } finally {
      setDeleting(false);
    }
  };

  if (!rawUrl) {
    return (
      <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 text-center space-y-4">
        <div className="text-5xl" aria-hidden="true">
          🔍
        </div>
        <h2 className="font-display text-xl font-extrabold text-slate-900">
          {t.rechercheNoneTitle}
        </h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          {isProfMode ? t.rechercheNoneProf : t.rechercheNoneStudent}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {isProfMode && onOpenEditRecherche && (
            <button
              type="button"
              onClick={() => onOpenEditRecherche(lesson)}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold inline-flex items-center gap-2 shadow-sm transition-colors"
            >
              <span>{t.lessonsAddRecherche}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onBackToLessons}
            className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold inline-flex items-center gap-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
            <span>{t.lessonsBackToLessons}</span>
          </button>
        </div>
      </section>
    );
  }

  const resolved = resolveRechercheLink(rawUrl);
  const safeOriginalUrl = sanitizeSafeUrl(resolved.originalUrl, { allowRelativePath: false });
  const safeEmbedUrl = sanitizeSafeUrl(resolved.embedUrl, { allowRelativePath: false });
  const isVideoEmbed = resolved.kind === 'drive' || resolved.kind === 'youtube';

  if (!safeOriginalUrl || !safeEmbedUrl) {
    return (
      <section className="bg-white rounded-3xl border border-rose-200 p-6 sm:p-8 text-center space-y-4">
        <div className="text-4xl" aria-hidden="true">🛡️</div>
        <h2 className="font-display text-xl font-extrabold text-slate-900">
          Lien bloqué pour sécurité
        </h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Seuls les liens sécurisés commençant par https:// sont autorisés dans ROBOTIX.
        </p>
        <button
          type="button"
          onClick={onBackToLessons}
          className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold inline-flex items-center gap-2 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
          <span>{t.lessonsBackToLessons}</span>
        </button>
      </section>
    );
  }

  return (
    <section
      data-testid="lesson-recherche-viewer"
      className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-8 space-y-5"
    >
      {/* En-tête de la recherche */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-blue-600 uppercase tracking-wide">
            🔍 {t.lessonsTabRecherche} ·{' '}
            {lang === 'fr' ? formatAnneePrimaire(lesson.classe) : formatLevelForLang(lesson.classe, lang)} ({lesson.classe}) ·{' '}
            {resolved.providerLabel}
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 mt-0.5">
            {translatedTitle}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isProfMode && onOpenEditRecherche && (
            <button
              type="button"
              onClick={() => onOpenEditRecherche(lesson)}
              className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <span>{t.lessonsEditBtn}</span>
            </button>
          )}
          {isProfMode && onDeleteRecherche && (
            <button
              type="button"
              disabled={deleting}
              onClick={handleDelete}
              className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 disabled:opacity-60 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <span>{deleting ? '…' : t.lessonsDeleteBtn}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onBackToLessons}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
            <span>{t.lessonsBackToLessons}</span>
          </button>
        </div>
      </div>

      {/* Affichage intelligent selon le type de lien */}
      {isVideoEmbed ? (
        <div className="space-y-4">
          <div className="relative w-full aspect-video min-h-[240px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-950">
            {!iframeLoaded && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-white/90 gap-2 pointer-events-none">
                <span className="text-3xl" aria-hidden="true">
                  🎬
                </span>
                <p className="text-xs sm:text-sm font-bold">
                  {t.rechercheLoadingVideo(resolved.providerLabel)}
                </p>
              </div>
            )}
            <iframe
              src={safeEmbedUrl}
              title={translatedTitle}
              className="relative z-10 w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
              allowFullScreen
              referrerPolicy="no-referrer"
              onLoad={() => setIframeLoaded(true)}
              onError={() => setIframeBlocked(true)}
            />
          </div>

          {iframeBlocked && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-5 text-center space-y-3">
              <p className="text-sm font-bold text-slate-900">{t.rechercheBlockedMsg}</p>
              <a
                href={safeOriginalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-extrabold shadow-sm transition-colors"
              >
                <span>{t.rechercheOpenExternal}</span>
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {!iframeBlocked ? (
            <>
              <div className="relative w-full h-[460px] sm:h-[560px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-50">
                {!iframeLoaded && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-600 gap-2 p-6 text-center pointer-events-none">
                    <span className="text-3xl" aria-hidden="true">
                      🌐
                    </span>
                    <p className="text-sm font-bold text-slate-800">
                      Chargement de la recherche dans ROBOTIX…
                    </p>
                    <p className="text-xs text-slate-500">
                      Si la page reste vide, utilise le bouton « 🔗 Ouvrir la recherche » juste en dessous.
                    </p>
                  </div>
                )}
                <iframe
                  src={safeEmbedUrl}
                  title={`Recherche : ${lesson.titre}`}
                  className="relative z-10 w-full h-full border-0 bg-white"
                  sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                  allow="autoplay; fullscreen; picture-in-picture"
                  allowFullScreen
                  referrerPolicy="no-referrer"
                  onLoad={() => setIframeLoaded(true)}
                  onError={() => setIframeBlocked(true)}
                />
              </div>

              {/* Carte de secours toujours disponible pour ne jamais bloquer l'élève sur une page blanche */}
              <div className="rounded-2xl bg-blue-50 border border-blue-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-900">
                    Ce site ne peut pas s&apos;afficher ici. Clique pour ouvrir la recherche :
                  </p>
                  <button
                    type="button"
                    onClick={() => setIframeBlocked(true)}
                    className="text-xs font-semibold text-blue-700 hover:underline"
                  >
                    Masquer l&apos;aperçu bloqué
                  </button>
                </div>
                <a
                  href={safeOriginalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 whitespace-nowrap shadow-sm transition-colors"
                >
                  <span>🔗 Ouvrir la recherche</span>
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>
              </div>
            </>
          ) : (
            <div className="rounded-2xl bg-blue-50 border-2 border-blue-200 p-8 text-center space-y-4">
              <div className="text-5xl" aria-hidden="true">
                🌐
              </div>
              <p className="font-display text-lg font-extrabold text-slate-900 max-w-lg mx-auto">
                Ce site ne peut pas s&apos;afficher ici. Clique pour ouvrir la recherche :
              </p>
              <a
                href={safeOriginalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-base font-extrabold shadow-sm transition-colors"
              >
                <span>🔗 Ouvrir la recherche</span>
                <ExternalLink className="w-5 h-5" aria-hidden="true" />
              </a>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
