import { useEffect, useRef, useState } from 'react';
import {
  Download,
  FileUp,
  Link as LinkIcon,
  Sparkles,
  Trash2,
  CheckCircle2,
  RefreshCw,
  FileText,
  Image as ImageIcon,
  Send,
} from 'lucide-react';
import type {
  Exercise,
  ExerciseQuestion,
  Lesson,
  NiveauClasse,
  School,
  TargetGroupe,
} from '../types';
import {
  compressImageToBase64,
  downloadResumePdf,
  extractResumeImagesForPdf,
  PHOTO_LOAD_ERROR_MESSAGE,
  readSmallPdfAsDataUrl,
  splitResumeParagraphs,
} from '../utils/mediaAndPdf';
import {
  generateUid,
  mapGeminiQuestionsToExerciseQuestions,
} from '../utils/robotixLogic';
import { callGoogleGemini, type GeminiPart } from '../utils/geminiClient';
import { sanitizeSafeUrl } from '../utils/security';
import { useLanguage } from '../context/LanguageContext';
import {
  getTranslatedLessonResume,
  getTranslatedLessonTitle,
  hasArabicChars,
} from '../utils/i18n';

interface LessonResumeTabProps {
  lesson: Lesson;
  school: School | null;
  isProfMode: boolean;
  onUpdateLesson: (lessonId: string, patch: Partial<Lesson>) => Promise<void>;
  onSaveExercise: (
    lessonId: string,
    type: 'exercice' | 'evaluation',
    questions: ExerciseQuestion[],
    statut: 'brouillon' | 'publie',
    meta: {
      codeEcole: string;
      classe: NiveauClasse;
      groupe: TargetGroupe;
      titre: string;
      contenu?: string;
      fichier_URL?: string;
      fichier_nom?: string;
      fichier_type?: 'pdf' | 'image' | 'url' | '';
    }
  ) => Promise<void>;
  existingExercice?: Exercise;
  existingEvaluation?: Exercise;
  onSwitchSubTab: (tab: 'resume' | 'exercice' | 'evaluation') => void;
}

interface UploadedPhoto {
  id: string;
  name: string;
  dataUrl: string;
  mimeType: string;
}

export function LessonResumeTab({
  lesson,
  school,
  isProfMode,
  onUpdateLesson,
  onSaveExercise,
  existingExercice,
  existingEvaluation,
  onSwitchSubTab,
}: LessonResumeTabProps) {
  const { lang, t } = useLanguage();
  // États d'upload manuel
  const [urlInput, setUrlInput] = useState(
    lesson.resumePDF_URL && lesson.resumePDF_URL.startsWith('http') ? lesson.resumePDF_URL : ''
  );
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [savingManual, setSavingManual] = useState(false);

  // États IA (photos + texte + 3 cases à cocher)
  const [aiPhotos, setAiPhotos] = useState<UploadedPhoto[]>([]);
  const [aiSourceText, setAiSourceText] = useState('');
  const [optResume, setOptResume] = useState(true);
  const [optExercices, setOptExercices] = useState(false);
  const [optEvaluation, setOptEvaluation] = useState(false);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  // Brouillon local éditable du résumé
  const [draftText, setDraftText] = useState(
    lesson.resumeBrouillon || lesson.resume || ''
  );
  const [draftExercices, setDraftExercices] = useState<ExerciseQuestion[] | null>(null);
  const [draftEvaluation, setDraftEvaluation] = useState<ExerciseQuestion[] | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [confirmDeleteResume, setConfirmDeleteResume] = useState(false);
  const [deletingResume, setDeletingResume] = useState(false);
  const editorTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setDraftText(lesson.resumeBrouillon || lesson.resume || '');
    setUrlInput(
      lesson.resumePDF_URL && lesson.resumePDF_URL.startsWith('http')
        ? lesson.resumePDF_URL
        : ''
    );
    setDraftExercices(null);
    setDraftEvaluation(null);
    setAiError(null);
    setAiNotice(null);
    setPdfError(null);
    setConfirmDeleteResume(false);
  }, [lesson.id]);

  const handleManualFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploadStatus(null);
    setSavingManual(true);

    try {
      if (file.type === 'application/pdf') {
        const { dataUrl, sizeKb } = await readSmallPdfAsDataUrl(file);
        await onUpdateLesson(lesson.id, {
          resumePDF_URL: dataUrl,
          resumeFileName: file.name,
          resumeFileType: 'pdf',
          statut: 'publie',
        });
        setUploadStatus(`PDF « ${file.name} » (${sizeKb} Ko) enregistré dans Firestore et visible par les élèves !`);
      } else if (file.type.startsWith('image/')) {
        const { dataUrl, sizeKb } = await compressImageToBase64(file, 1000, 0.75);
        await onUpdateLesson(lesson.id, {
          resumePDF_URL: dataUrl,
          resumeFileName: file.name,
          resumeFileType: 'image',
          statut: 'publie',
        });
        setUploadStatus(`Image « ${file.name} » (${sizeKb} Ko) enregistrée dans Firestore et visible par les élèves !`);
      } else {
        setUploadError('Sélectionne uniquement un fichier PDF ou une image (JPG, PNG, WebP).');
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Erreur lors de l'import du fichier.");
    } finally {
      setSavingManual(false);
      e.target.value = '';
    }
  };

  const handleSaveManualUrl = async () => {
    setUploadError(null);
    setUploadStatus(null);
    const trimmed = urlInput.trim();
    if (!trimmed || !/^https?:\/\//i.test(trimmed)) {
      setUploadError('Entre une adresse URL valide commençant par https:// ou http://');
      return;
    }
    setSavingManual(true);
    try {
      const isImage = /\.(png|jpe?g|webp|gif)(\?|$)/i.test(trimmed);
      await onUpdateLesson(lesson.id, {
        resumePDF_URL: trimmed,
        resumeFileName: 'Document externe',
        resumeFileType: isImage ? 'image' : 'url',
        statut: 'publie',
      });
      setUploadStatus('Lien du document enregistré dans Firestore !');
    } catch {
      setUploadError("Impossible d'enregistrer le lien dans Firestore.");
    } finally {
      setSavingManual(false);
    }
  };

  const handleRemoveManualFile = async () => {
    setSavingManual(true);
    try {
      await onUpdateLesson(lesson.id, {
        resumePDF_URL: '',
        resumeFileName: '',
        resumeFileType: '',
      });
      setUrlInput('');
      setUploadStatus('Fichier supprimé.');
    } finally {
      setSavingManual(false);
    }
  };

  const handleAddAiPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setAiError(null);
    const nextPhotos: UploadedPhoto[] = [];
    for (const f of files.slice(0, 6 - aiPhotos.length)) {
      try {
        const { dataUrl, mimeType } = await compressImageToBase64(f, 1024, 0.78);
        nextPhotos.push({
          id: generateUid('photo'),
          name: f.name,
          dataUrl,
          mimeType,
        });
      } catch {
        setAiError(`Impossible de lire l'image ${f.name}.`);
      }
    }
    setAiPhotos((prev) => [...prev, ...nextPhotos]);
    e.target.value = '';
  };

  const handleGenerateWithAi = async () => {
    setAiError(null);
    setAiNotice(null);

    if (!optResume && !optExercices && !optEvaluation) {
      setAiError('Coche au moins une option : Résumé de leçon, Exercices corrigés ou Évaluation.');
      return;
    }

    setGeneratingAi(true);
    try {
      const parts: GeminiPart[] = [];
      for (const img of aiPhotos.slice(0, 6)) {
        if (img.dataUrl && img.mimeType) {
          const cleanBase64 = img.dataUrl.includes(',')
            ? img.dataUrl.split(',')[1]
            : img.dataUrl;
          parts.push({
            inlineData: {
              mimeType: img.mimeType,
              data: cleanBase64,
            },
          });
        }
      }

      const requested: string[] = [];
      if (optResume) {
        requested.push(
          `"resumeText": résumé simple en français de 5 à 6 lignes pour niveau ${lesson.classe || lesson.niveau} avec emojis et exemple pratique`
        );
      }
      if (optExercices) {
        requested.push(
          `"exercicesQuestions": tableau de 5 QCM au format {"question":"...","options":["A","B","C","D"],"bonneReponse":0,"explication":"..."}`
        );
      }
      if (optEvaluation) {
        requested.push(
          `"evaluationQuestions": tableau de 5 questions d'évaluation au format {"question":"...","options":["A","B","C","D"],"bonneReponse":0,"explication":"..."}`
        );
      }

      parts.push({
        text: `Tu es un prof d'informatique au Maroc. Réponds UNIQUEMENT en JSON valide, sans \`\`\`, sans texte avant. Format : {"resumeText": "", "exercicesQuestions": [], "evaluationQuestions": []}. Leçon : ${lesson.titre}, Niveau : ${lesson.classe || lesson.niveau}. Contenu source : ${aiSourceText.trim() || '(utilise le titre de la leçon et les images éventuelles)'}. Génère uniquement : ${requested.join(' ; ')}.`,
      });

      const parsedResult = await callGoogleGemini(parts);
      if (!parsedResult.ok) {
        setAiError(parsedResult.error);
        return;
      }

      const data = (!Array.isArray(parsedResult.data)
        ? parsedResult.data
        : {}) as {
        resumeText?: string;
        exercicesQuestions?: unknown[];
        evaluationQuestions?: unknown[];
      };

      const generatedParts: string[] = [];

      if (optResume && typeof data.resumeText === 'string' && data.resumeText.trim()) {
        setDraftText(data.resumeText);
        await onUpdateLesson(lesson.id, { resumeBrouillon: data.resumeText });
        generatedParts.push('Résumé (brouillon)');
      }

      if (optExercices && Array.isArray(data.exercicesQuestions) && data.exercicesQuestions.length > 0) {
        const formatted = mapGeminiQuestionsToExerciseQuestions(data.exercicesQuestions);
        if (formatted.length > 0) {
          setDraftExercices(formatted);
          await onSaveExercise(lesson.id, 'exercice', formatted, 'brouillon', {
            codeEcole: lesson.codeEcole || school?.codeEcole || '',
            classe: lesson.classe || lesson.niveau,
            groupe: lesson.groupe || 'Tous',
            titre: lesson.titre,
            fichier_URL: existingExercice?.fichier_URL ?? '',
            fichier_nom: existingExercice?.fichier_nom ?? '',
            fichier_type: existingExercice?.fichier_type ?? '',
          });
          generatedParts.push(`${formatted.length} QCM (brouillon)`);
        }
      }

      if (optEvaluation && Array.isArray(data.evaluationQuestions) && data.evaluationQuestions.length > 0) {
        const formatted = mapGeminiQuestionsToExerciseQuestions(data.evaluationQuestions);
        if (formatted.length > 0) {
          setDraftEvaluation(formatted);
          await onSaveExercise(lesson.id, 'evaluation', formatted, 'brouillon', {
            codeEcole: lesson.codeEcole || school?.codeEcole || '',
            classe: lesson.classe || lesson.niveau,
            groupe: lesson.groupe || 'Tous',
            titre: lesson.titre,
            fichier_URL: existingEvaluation?.fichier_URL ?? '',
            fichier_nom: existingEvaluation?.fichier_nom ?? '',
            fichier_type: existingEvaluation?.fichier_type ?? '',
          });
          generatedParts.push(`${formatted.length} questions d'Évaluation (brouillon)`);
        }
      }

      if (generatedParts.length === 0) {
        setAiError('Erreur Google - Code : 200 - Aucun contenu exploitable renvoyé par Gemini.');
        return;
      }

      setAiNotice(
        `Brouillon généré avec succès ! (${generatedParts.join(', ')}). Relis et modifie avant de publier.`
      );
    } catch (err) {
      setAiError(
        err instanceof Error
          ? `Erreur Google - Code : 0 - ${err.message}`
          : 'Erreur Google - Code : 0 - Erreur inattendue avec Gemini.'
      );
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleSaveDraftResume = async () => {
    setPublishing(true);
    try {
      await onUpdateLesson(lesson.id, { resumeBrouillon: draftText });
      setAiNotice('Brouillon du résumé sauvegardé dans Firestore.');
    } finally {
      setPublishing(false);
    }
  };

  const handlePublishResume = async () => {
    if (!draftText.trim() && !lesson.resumePDF_URL) {
      setAiError('Écris ou génère un résumé (ou importe un document) avant de publier.');
      return;
    }
    setPublishing(true);
    setAiError(null);
    try {
      await onUpdateLesson(lesson.id, {
        resume: draftText.trim(),
        contenu: draftText.trim(),
        resumeBrouillon: draftText.trim(),
        statut: 'publie',
      });
      setAiNotice(
        hasPublishedSummary
          ? '✅ Résumé mis à jour ! Tous les élèves de cette classe voient la nouvelle version.'
          : '🎉 Résumé publié ! Tous les élèves de cette classe le voient immédiatement.'
      );
    } finally {
      setPublishing(false);
    }
  };

  const handleDeleteResumePermanently = async () => {
    setDeletingResume(true);
    setAiError(null);
    setUploadError(null);
    try {
      await onUpdateLesson(lesson.id, {
        resume: '',
        contenu: '',
        resumeBrouillon: '',
        resumePDF_URL: '',
        resumeFileName: '',
        resumeFileType: '',
      });
      setDraftText('');
      setUrlInput('');
      setConfirmDeleteResume(false);
      setAiNotice('🗑️ Le résumé de cette leçon a été supprimé définitivement.');
    } catch {
      setAiError('Impossible de supprimer le résumé dans Firestore.');
    } finally {
      setDeletingResume(false);
    }
  };

  const handleFocusResumeEditor = () => {
    if (!draftText.trim() && lesson.resume.trim()) {
      setDraftText(lesson.resume);
    }
    editorTextareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => {
      editorTextareaRef.current?.focus();
    }, 250);
  };

  const handlePublishGeneratedQuiz = async (
    type: 'exercice' | 'evaluation',
    questions: ExerciseQuestion[]
  ) => {
    setPublishing(true);
    try {
      const targetExisting = type === 'exercice' ? existingExercice : existingEvaluation;
      await onSaveExercise(lesson.id, type, questions, 'publie', {
        codeEcole: lesson.codeEcole || school?.codeEcole || '',
        classe: lesson.classe || lesson.niveau,
        groupe: lesson.groupe || 'Tous',
        titre: lesson.titre,
        fichier_URL: targetExisting?.fichier_URL ?? '',
        fichier_nom: targetExisting?.fichier_nom ?? '',
        fichier_type: targetExisting?.fichier_type ?? '',
      });
      if (type === 'exercice') setDraftExercices(null);
      if (type === 'evaluation') setDraftEvaluation(null);
      setAiNotice(
        type === 'exercice'
          ? "🎉 L'Exercice a été publié pour les élèves ciblés !"
          : "🎉 L'Évaluation a été publiée pour les élèves ciblés !"
      );
    } finally {
      setPublishing(false);
    }
  };

  const hasPublishedSummary =
    lesson.statut === 'publie' && (Boolean(lesson.resume.trim()) || Boolean(lesson.resumePDF_URL));
  const translatedLessonTitle = getTranslatedLessonTitle(lesson, lang);
  const translatedResumeText = getTranslatedLessonResume(lesson, lang);
  const resumeParagraphs = splitResumeParagraphs(translatedResumeText);

  const handleDownloadResumePdf = async () => {
    setPdfError(null);
    setDownloadingPdf(true);
    try {
      const images = extractResumeImagesForPdf(lesson);
      const pdfLang =
        lang === 'en'
          ? 'en'
          : hasArabicChars(translatedResumeText) || hasArabicChars(translatedLessonTitle)
            ? 'ar'
            : 'fr';
      await downloadResumePdf({
        schoolName: school?.nomEcole ?? 'École Primaire ROBOTIX',
        lessonTitle: translatedLessonTitle,
        niveau: lesson.niveau,
        resumeText: translatedResumeText,
        images,
        lang: pdfLang,
      });
    } catch (err) {
      setPdfError(err instanceof Error && err.message ? err.message : PHOTO_LOAD_ERROR_MESSAGE);
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div className="space-y-8 w-full min-w-0">
      {/* VUE PUBLIÉE (visible pour l'élève et en aperçu pour le Prof) */}
      <section
        data-testid="resume-display-card"
        className="w-full max-w-[800px] mx-auto bg-white rounded-[16px] border border-slate-200/90 shadow-sm p-5 overflow-x-hidden box-border font-resume"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5 min-w-0">
          <div className="min-w-0 text-start">
            <h3 className="font-resume text-[22px] sm:text-[26px] font-extrabold text-[#1E3A8A] leading-snug text-start break-words">
              {t.resumeTitle}
            </h3>
            <p className="font-resume text-[13px] font-semibold text-[#6B7280] mt-1 text-start">
              {t.resumeSubtitle(lesson.niveau, lesson.statut === 'publie')}
            </p>
          </div>

          {hasPublishedSummary && (
            <button
              type="button"
              disabled={downloadingPdf}
              aria-label={t.resumeDownloadBtn}
              onClick={handleDownloadResumePdf}
              className="self-start sm:self-auto inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-[14px] font-bold px-4 py-[10px] leading-none transition-colors whitespace-nowrap shrink-0 max-w-full shadow-xs"
            >
              {downloadingPdf ? (
                <RefreshCw className="w-4 h-4 shrink-0 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{downloadingPdf ? t.resumeDownloadingBtn : t.resumeDownloadBtn}</span>
            </button>
          )}
        </div>

        {pdfError && (
          <div
            role="alert"
            className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-bold text-rose-700"
          >
            ⚠️ {pdfError}
          </div>
        )}

        {isProfMode && (
          <div className="flex flex-wrap items-center gap-2 mb-4 pb-3 border-b border-slate-100">
            <button
              type="button"
              onClick={handleFocusResumeEditor}
              className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap"
            >
              ✏️ {hasPublishedSummary ? t.resumeEditBtn : t.resumeWriteBtn}
            </button>
            {(Boolean(lesson.resume.trim()) ||
              Boolean(lesson.resumeBrouillon?.trim()) ||
              Boolean(lesson.resumePDF_URL)) && (
              <button
                type="button"
                onClick={() => setConfirmDeleteResume(true)}
                className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap"
              >
                🗑️ {t.resumeDeleteBtn}
              </button>
            )}
          </div>
        )}

        {!hasPublishedSummary ? (
          <div className="rounded-[16px] bg-[#FFFBEB] border border-[#FDE68A] p-6 text-center">
            <div className="text-5xl mb-3">📝🤖</div>
            <p className="font-resume text-lg font-extrabold text-[#1E3A8A]">
              {t.resumeEmptyTitle}
            </p>
            <p className="font-resume text-sm text-[#6B7280] mt-1">
              {isProfMode ? t.resumeEmptySubProf : t.resumeEmptySubStudent}
            </p>
          </div>
        ) : (
          <div className="space-y-5 min-w-0">
            {resumeParagraphs.length > 0 && (
              <div
                data-testid="resume-content-box"
                dir={hasArabicChars(translatedResumeText) ? 'rtl' : 'ltr'}
                className="w-full max-w-full rounded-[16px] bg-[#FFFBEB] border border-[#FDE68A] p-5 text-start overflow-x-hidden space-y-[12px]"
              >
                {resumeParagraphs.map((paragraph, idx) => (
                  <p
                    key={idx}
                    className="font-resume text-[18px] sm:text-[19px] text-[#1F2937] leading-[1.7] text-start break-words [overflow-wrap:anywhere] whitespace-pre-line m-0"
                  >
                    {paragraph}
                  </p>
                ))}
              </div>
            )}

            {sanitizeSafeUrl(lesson.resumePDF_URL, { allowSafeDataUrl: true }) && (
              <div className="rounded-[16px] border border-slate-200 p-4 sm:p-5 bg-white space-y-4 overflow-x-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-sm font-bold text-slate-900 min-w-0">
                    {lesson.resumeFileType === 'image' ? (
                      <ImageIcon className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
                    ) : (
                      <FileText className="w-5 h-5 text-rose-600 shrink-0" aria-hidden="true" />
                    )}
                    <span className="break-words">{lesson.resumeFileName || 'Document'}</span>
                  </div>
                  <a
                    href={sanitizeSafeUrl(lesson.resumePDF_URL, { allowSafeDataUrl: true })}
                    download={lesson.resumeFileName || 'resume_robotix'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{t.resumeOpenFileBtn}</span>
                  </a>
                </div>

                {lesson.resumeFileType === 'image' ||
                lesson.resumePDF_URL.startsWith('data:image/') ? (
                  <img
                    src={sanitizeSafeUrl(lesson.resumePDF_URL, { allowSafeDataUrl: true })}
                    alt={translatedLessonTitle}
                    referrerPolicy="no-referrer"
                    className="w-full max-h-[520px] object-contain rounded-xl border border-slate-100 bg-slate-50"
                  />
                ) : lesson.resumePDF_URL.startsWith('data:application/pdf') ? (
                  <iframe
                    src={sanitizeSafeUrl(lesson.resumePDF_URL, { allowSafeDataUrl: true })}
                    title={`PDF ${lesson.titre}`}
                    className="w-full h-[460px] rounded-xl border border-slate-200"
                  />
                ) : null}
              </div>
            )}
          </div>
        )}
      </section>

      {/* OUTILS PROF : UPLOAD MANUEL + GÉNÉRATION IA + MODE BROUILLON */}
      {isProfMode && (
        <div className="space-y-6">
          {/* 1. Upload Manuel PDF ou Image (Firestore base64 ou URL, sans Firebase Storage) */}
          <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-5">
            <div>
              <h3 className="font-display text-lg font-extrabold text-slate-900">
                📎 Ajouter manuellement une image ou un PDF du résumé
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                Stockage 100 % gratuit dans Firestore (image compressée automatiquement ou PDF ≤ 650 Ko, ou lien URL).
              </p>
            </div>

            {uploadError && (
              <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm text-rose-700 font-medium">
                ⚠️ {uploadError}
              </div>
            )}
            {uploadStatus && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-800 font-medium">
                ✅ {uploadStatus}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="flex flex-col items-center justify-center p-5 rounded-2xl border-2 border-dashed border-slate-300 hover:border-blue-400 hover:bg-blue-50/40 cursor-pointer transition-colors text-center">
                <FileUp className="w-7 h-7 text-blue-600 mb-2" aria-hidden="true" />
                <span className="text-sm font-bold text-slate-800">
                  {savingManual ? 'Enregistrement…' : 'Choisir une image ou un PDF'}
                </span>
                <span className="text-xs text-slate-500 mt-1">
                  JPG, PNG, WebP ou PDF (≤ 650 Ko)
                </span>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  disabled={savingManual}
                  onChange={handleManualFileChange}
                  className="sr-only"
                />
              </label>

              <div className="rounded-2xl border border-slate-200 p-4 flex flex-col justify-between gap-3 bg-slate-50/60">
                <label htmlFor="manual-doc-url" className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <LinkIcon className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                  <span>Ou coller le lien URL d&apos;une image / d&apos;un PDF</span>
                </label>
                <div className="flex gap-2">
                  <input
                    id="manual-doc-url"
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://..."
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    disabled={savingManual}
                    onClick={handleSaveManualUrl}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold whitespace-nowrap transition-colors"
                  >
                    Enregistrer
                  </button>
                </div>
                {lesson.resumePDF_URL && (
                  <button
                    type="button"
                    onClick={handleRemoveManualFile}
                    className="self-start text-xs font-semibold text-rose-600 hover:text-rose-700 inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Supprimer le fichier joint actuel</span>
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* 2. Section Générateur Local (Résumé, QCM & Évaluation en Mode Brouillon) */}
          <section className="bg-white rounded-3xl border border-blue-200 p-6 sm:p-8 space-y-6">
            <div>
              <h3 className="font-display text-xl font-extrabold text-slate-900 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-blue-600" aria-hidden="true" />
                <span>Générateur de Résumé, QCM &amp; Évaluation</span>
              </h3>
              <p className="text-sm text-slate-600 mt-1">
                Fabrique instantanément un résumé, 5 QCM et 5 questions d&apos;évaluation à partir du titre
                et du niveau de la leçon (avec ou sans texte ajouté). Tout est créé en{' '}
                <strong>Mode Brouillon</strong> pour que tu puisses modifier avant de publier.
              </p>
            </div>

            {aiError && (
              <div role="alert" className="rounded-xl bg-rose-50 border border-rose-300 p-4 space-y-2.5 text-sm font-semibold text-rose-800">
                <p className="break-words">⚠️ {aiError}</p>
                <button
                  type="button"
                  disabled={generatingAi}
                  onClick={handleGenerateWithAi}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${generatingAi ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>Réessayer</span>
                </button>
              </div>
            )}
            {aiNotice && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-sm font-medium text-emerald-800">
                ✅ {aiNotice}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* 1) Upload 1 ou plusieurs photos */}
              <div className="space-y-3">
                <span className="block text-sm font-bold text-slate-800">
                  1) Photos du cours (1 à 6 photos)
                </span>
                <label className="flex items-center justify-center gap-2.5 p-4 rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50/40 hover:bg-blue-50 cursor-pointer transition-colors text-sm font-bold text-blue-700">
                  <FileUp className="w-4 h-4" aria-hidden="true" />
                  <span>Ajouter une ou plusieurs photos</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleAddAiPhotos}
                    className="sr-only"
                  />
                </label>

                {aiPhotos.length > 0 && (
                  <div className="grid grid-cols-3 gap-2.5">
                    {aiPhotos.map((photo) => (
                      <div
                        key={photo.id}
                        className="relative rounded-xl overflow-hidden border border-slate-200 aspect-square bg-slate-100"
                      >
                        <img
                          src={photo.dataUrl}
                          alt={photo.name}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          aria-label={`Retirer la photo ${photo.name}`}
                          onClick={() =>
                            setAiPhotos((prev) => prev.filter((p) => p.id !== photo.id))
                          }
                          className="absolute top-1.5 right-1.5 w-7 h-7 rounded-lg bg-slate-900/80 hover:bg-rose-600 text-white flex items-center justify-center transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 2) Texte libre */}
              <div className="space-y-2">
                <label htmlFor="ai-source-text" className="block text-sm font-bold text-slate-800">
                  2) Ou colle un texte libre / notes de cours
                </label>
                <textarea
                  id="ai-source-text"
                  rows={5}
                  value={aiSourceText}
                  onChange={(e) => setAiSourceText(e.target.value)}
                  placeholder="Ex : Aujourd'hui nous découvrons le lutin Scratch, le drapeau vert, le bloc Avancer de 10 pas et la boucle Répéter..."
                  className="w-full px-4 py-3 rounded-2xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none text-sm text-slate-900"
                />
              </div>
            </div>

            {/* 3 Options à cocher */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
              <p className="text-sm font-bold text-slate-800 mb-3">
                Que souhaites-tu générer avec l&apos;IA ?
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-white border border-slate-200 cursor-pointer hover:border-blue-300">
                  <input
                    type="checkbox"
                    checked={optResume}
                    onChange={(e) => setOptResume(e.target.checked)}
                    className="w-4 h-4 accent-blue-600 rounded"
                  />
                  <span className="text-sm font-semibold text-slate-800">
                    📝 Résumé de leçon
                  </span>
                </label>
                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-white border border-slate-200 cursor-pointer hover:border-blue-300">
                  <input
                    type="checkbox"
                    checked={optExercices}
                    onChange={(e) => setOptExercices(e.target.checked)}
                    className="w-4 h-4 accent-blue-600 rounded"
                  />
                  <span className="text-sm font-semibold text-slate-800">
                    🧩 Exercices corrigés (5)
                  </span>
                </label>
                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-white border border-slate-200 cursor-pointer hover:border-blue-300">
                  <input
                    type="checkbox"
                    checked={optEvaluation}
                    onChange={(e) => setOptEvaluation(e.target.checked)}
                    className="w-4 h-4 accent-blue-600 rounded"
                  />
                  <span className="text-sm font-semibold text-slate-800">
                    🎯 Évaluation (/20)
                  </span>
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={generatingAi}
                onClick={handleGenerateWithAi}
                className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-sm transition-colors flex items-center gap-2 shadow-sm"
              >
                {generatingAi ? (
                  <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                )}
                <span>
                  {generatingAi ? 'Génération en cours...' : 'Générer en Mode Brouillon'}
                </span>
              </button>
            </div>

            {/* ÉDITEUR MODE BROUILLON DU RÉSUMÉ */}
            <div className="pt-5 border-t border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="font-display text-base font-extrabold text-slate-900">
                    ✏️ Mode Brouillon — Éditeur du Résumé
                  </h4>
                  <p className="text-xs text-slate-500">
                    Modifie librement le texte, supprime une partie si besoin, puis clique sur « Publier le Résumé ».
                  </p>
                </div>
                {draftText && (
                  <button
                    type="button"
                    onClick={() => setDraftText('')}
                    className="text-xs font-semibold text-rose-600 hover:text-rose-700 inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Vider le brouillon</span>
                  </button>
                )}
              </div>

              <textarea
                ref={editorTextareaRef}
                aria-label="Texte du brouillon du résumé"
                rows={10}
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                placeholder="Écris directement le résumé ici ou clique sur « Générer en Mode Brouillon » ci-dessus…"
                className="w-full px-4 py-3.5 rounded-2xl border border-slate-300 bg-amber-50/30 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none text-sm leading-relaxed text-slate-900"
              />

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={publishing}
                  onClick={handlePublishResume}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-bold transition-colors flex items-center gap-2 shadow-sm"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {hasPublishedSummary ? 'Mettre à jour le Résumé' : 'Publier le Résumé'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={publishing}
                  onClick={handleSaveDraftResume}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold transition-colors"
                >
                  Sauvegarder en brouillon
                </button>
                {(Boolean(lesson.resume.trim()) ||
                  Boolean(lesson.resumeBrouillon?.trim()) ||
                  Boolean(lesson.resumePDF_URL)) && (
                  <button
                    type="button"
                    disabled={deletingResume}
                    onClick={() => setConfirmDeleteResume(true)}
                    className="px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-sm font-bold transition-colors"
                  >
                    🗑️ Supprimer le résumé
                  </button>
                )}
              </div>
            </div>

            {/* Aperçu rapide Brouillon Exercices / Évaluation générés depuis cet onglet */}
            {draftExercices && draftExercices.length > 0 && (
              <div className="rounded-2xl bg-amber-50/60 border border-amber-200 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="font-bold text-slate-900">
                    🧩 Exercices corrigés générés en Brouillon ({draftExercices.length} questions · /20)
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSwitchSubTab('exercice')}
                      className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-800"
                    >
                      Modifier dans l&apos;onglet Exercice
                    </button>
                    <button
                      type="button"
                      disabled={publishing}
                      onClick={() => handlePublishGeneratedQuiz('exercice', draftExercices)}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Publier l&apos;Exercice</span>
                    </button>
                  </div>
                </div>
                <ul className="space-y-1.5 text-sm text-slate-700">
                  {draftExercices.map((q, i) => (
                    <li key={q.id}>
                      <strong>Q{i + 1} ({q.points} pts) :</strong> {q.question} —{' '}
                      <span className="text-emerald-700 font-semibold">Réponse : {q.bonneReponse}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {draftEvaluation && draftEvaluation.length > 0 && (
              <div className="rounded-2xl bg-blue-50/60 border border-blue-200 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="font-bold text-slate-900">
                    🎯 Évaluation générée en Brouillon ({draftEvaluation.length} questions · /20)
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSwitchSubTab('evaluation')}
                      className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-800"
                    >
                      Modifier dans l&apos;onglet Évaluation
                    </button>
                    <button
                      type="button"
                      disabled={publishing}
                      onClick={() => handlePublishGeneratedQuiz('evaluation', draftEvaluation)}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Publier l&apos;Évaluation</span>
                    </button>
                  </div>
                </div>
                <ul className="space-y-1.5 text-sm text-slate-700">
                  {draftEvaluation.map((q, i) => (
                    <li key={q.id}>
                      <strong>Q{i + 1} ({q.points} pts) :</strong> {q.question} —{' '}
                      <span className="text-emerald-700 font-semibold">Réponse : {q.bonneReponse}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      )}

      {isProfMode && confirmDeleteResume && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-resume-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4">
            <h3
              id="confirm-delete-resume-title"
              className="font-display text-lg font-extrabold text-slate-900"
            >
              🗑️ Supprimer le résumé définitivement ?
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Le texte et le document du résumé de la leçon <strong>{lesson.titre}</strong> seront
              supprimés définitivement. La leçon, ses exercices et sa recherche resteront intacts.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deletingResume}
                onClick={() => setConfirmDeleteResume(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold transition-colors"
              >
                Non
              </button>
              <button
                type="button"
                disabled={deletingResume}
                onClick={handleDeleteResumePermanently}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-bold transition-colors"
              >
                {deletingResume ? 'Suppression…' : 'Oui, supprimer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
