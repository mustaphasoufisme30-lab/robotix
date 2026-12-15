import { useEffect, useState } from 'react';
import {
  Plus,
  Sparkles,
  Trash2,
  ArrowUp,
  ArrowDown,
  RefreshCw,
  Send,
  Save,
  Scale,
  Edit3,
  FileUp,
  Link as LinkIcon,
  Download,
  FileText,
  Image as ImageIcon,
} from 'lucide-react';
import type {
  Exercise,
  ExerciseQuestion,
  Lesson,
  NiveauClasse,
  QuestionType,
  School,
  TargetGroupe,
} from '../types';
import {
  CLASSES,
  TARGET_GROUPES,
  buildGeminiQuizPrompt,
  formatTargetGroupLabel,
  generateUid,
  mapGeminiQuestionsToExerciseQuestions,
  normalizeQuestionPointsTo20,
} from '../utils/robotixLogic';
import { callGoogleGemini } from '../utils/geminiClient';
import { sanitizeSafeUrl } from '../utils/security';
import {
  compressImageToBase64,
  downloadExercisePdf,
  readSmallPdfAsDataUrl,
} from '../utils/mediaAndPdf';

interface ExerciseProfBuilderProps {
  lesson: Lesson;
  school: School | null;
  type: 'exercice' | 'evaluation';
  existingExercise?: Exercise;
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
  onDeleteExercise?: (lessonId: string, type: 'exercice' | 'evaluation') => Promise<void>;
}

export function ExerciseProfBuilder({
  lesson,
  school,
  type,
  existingExercise,
  onSaveExercise,
  onDeleteExercise,
}: ExerciseProfBuilderProps) {
  const [mode, setMode] = useState<'choose' | 'manual' | 'ai'>(
    existingExercise && existingExercise.questions.length > 0 ? 'manual' : 'choose'
  );
  const [questions, setQuestions] = useState<ExerciseQuestion[]>(
    existingExercise?.questions ?? []
  );
  const [targetClasse, setTargetClasse] = useState<NiveauClasse>(
    existingExercise?.classe ?? lesson.classe ?? lesson.niveau
  );
  const [targetGroupe, setTargetGroupe] = useState<TargetGroupe>(
    existingExercise?.groupe ?? lesson.groupe ?? 'Tous'
  );

  // Upload Image / PDF pour l'onglet Exercice (100% Firestore, sans Firebase Storage)
  const [docUrlInput, setDocUrlInput] = useState(
    existingExercise?.fichier_URL && existingExercise.fichier_URL.startsWith('http')
      ? existingExercise.fichier_URL
      : ''
  );
  const [uploadingFile, setUploadingFile] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [fileStatus, setFileStatus] = useState<string | null>(null);

  useEffect(() => {
    setQuestions(existingExercise?.questions ?? []);
    setTargetClasse(existingExercise?.classe ?? lesson.classe ?? lesson.niveau);
    setTargetGroupe(existingExercise?.groupe ?? lesson.groupe ?? 'Tous');
    setAiTitle(lesson.titre);
    setAiNiveau(existingExercise?.classe ?? lesson.classe ?? lesson.niveau);
    setDocUrlInput(
      existingExercise?.fichier_URL && existingExercise.fichier_URL.startsWith('http')
        ? existingExercise.fichier_URL
        : ''
    );
    setFileError(null);
    setFileStatus(null);
    if (existingExercise && existingExercise.questions.length > 0) {
      setMode('manual');
    } else {
      setMode('choose');
    }
  }, [lesson.id, lesson.titre, lesson.classe, lesson.niveau, lesson.groupe, type, existingExercise?.updatedAt]);

  // Formulaire Gemini
  const [aiTitle, setAiTitle] = useState(lesson.titre);
  const [aiNiveau, setAiNiveau] = useState<NiveauClasse>(lesson.classe ?? lesson.niveau);
  const [aiMatiere, setAiMatiere] = useState('Informatique & Robotique');
  const [aiCount, setAiCount] = useState<5 | 10>(5);
  const [aiDifficulty, setAiDifficulty] = useState<'Facile' | 'Moyen' | 'Difficile'>('Moyen');
  const [generating, setGenerating] = useState(false);
  const [regenId, setRegenId] = useState<string | null>(null);
  const [lastErrorFromAi, setLastErrorFromAi] = useState(false);

  // Formulaire ajout manuel d'une question
  const [newQText, setNewQText] = useState('');
  const [newQType, setNewQType] = useState<QuestionType>('QCM');
  const [newQChoices, setNewQChoices] = useState(['', '', '']);
  const [newQAnswer, setNewQAnswer] = useState('');
  const [newQExplanation, setNewQExplanation] = useState('');
  const [newQPoints, setNewQPoints] = useState<number>(4);

  const [saving, setSaving] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingExercise, setDeletingExercise] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const labelType = type === 'evaluation' ? 'Évaluation' : 'Exercice';
  const totalPoints = Math.round(questions.reduce((acc, q) => acc + (Number(q.points) || 0), 0) * 10) / 10;
  const hasAttachedFile = Boolean(existingExercise?.fichier_URL);
  const canDeleteExercise = Boolean(
    existingExercise || questions.length > 0 || hasAttachedFile
  );

  const handleExerciseFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileError(null);
    setFileStatus(null);
    setUploadingFile(true);

    try {
      if (file.type === 'application/pdf') {
        const { dataUrl, sizeKb } = await readSmallPdfAsDataUrl(file);
        await onSaveExercise(lesson.id, type, questions, 'publie', {
          codeEcole: lesson.codeEcole || school?.codeEcole || '',
          classe: targetClasse,
          groupe: targetGroupe,
          titre: lesson.titre,
          fichier_URL: dataUrl,
          fichier_nom: file.name,
          fichier_type: 'pdf',
        });
        setFileStatus(
          `PDF « ${file.name} » (${sizeKb} Ko) enregistré dans Firestore et publié pour ${targetClasse} (${formatTargetGroupLabel(targetGroupe)}) !`
        );
      } else if (file.type.startsWith('image/')) {
        const { dataUrl, sizeKb } = await compressImageToBase64(file, 1000, 0.75);
        await onSaveExercise(lesson.id, type, questions, 'publie', {
          codeEcole: lesson.codeEcole || school?.codeEcole || '',
          classe: targetClasse,
          groupe: targetGroupe,
          titre: lesson.titre,
          fichier_URL: dataUrl,
          fichier_nom: file.name,
          fichier_type: 'image',
        });
        setFileStatus(
          `Image « ${file.name} » (${sizeKb} Ko) enregistrée dans Firestore et publiée pour ${targetClasse} (${formatTargetGroupLabel(targetGroupe)}) !`
        );
      } else {
        setFileError('Sélectionne uniquement un fichier PDF ou une image (JPG, PNG, WebP).');
      }
    } catch (err) {
      setFileError(err instanceof Error ? err.message : "Erreur lors de l'import du fichier.");
    } finally {
      setUploadingFile(false);
      e.target.value = '';
    }
  };

  const handleSaveExerciseUrl = async () => {
    setFileError(null);
    setFileStatus(null);
    const trimmed = docUrlInput.trim();
    if (!trimmed || !/^https?:\/\//i.test(trimmed)) {
      setFileError('Entre une adresse URL valide commençant par https:// ou http://');
      return;
    }
    setUploadingFile(true);
    try {
      const isImage = /\.(png|jpe?g|webp|gif)(\?|$)/i.test(trimmed);
      await onSaveExercise(lesson.id, type, questions, 'publie', {
        codeEcole: lesson.codeEcole || school?.codeEcole || '',
        classe: targetClasse,
        groupe: targetGroupe,
        titre: lesson.titre,
        fichier_URL: trimmed,
        fichier_nom: isImage ? "Image d'exercice" : "Document PDF d'exercice",
        fichier_type: isImage ? 'image' : 'url',
      });
      setFileStatus('Lien du document enregistré dans Firestore et visible par les élèves !');
    } catch {
      setFileError("Impossible d'enregistrer le lien dans Firestore.");
    } finally {
      setUploadingFile(false);
    }
  };

  const handleRemoveExerciseFile = async () => {
    setUploadingFile(true);
    setFileError(null);
    try {
      const nextStatus = questions.length > 0 ? (existingExercise?.statut ?? 'brouillon') : 'brouillon';
      await onSaveExercise(lesson.id, type, questions, nextStatus, {
        codeEcole: lesson.codeEcole || school?.codeEcole || '',
        classe: targetClasse,
        groupe: targetGroupe,
        titre: lesson.titre,
        fichier_URL: '',
        fichier_nom: '',
        fichier_type: '',
      });
      setDocUrlInput('');
      setFileStatus('Fichier joint supprimé.');
    } catch {
      setFileError('Impossible de supprimer le fichier joint.');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleAddManualQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!newQText.trim()) {
      setErrorMsg('Écris la question avant de l’ajouter.');
      return;
    }

    let finalChoices: string[] = [];
    let finalAnswer = newQAnswer.trim();

    if (newQType === 'Vrai/Faux') {
      finalChoices = ['Vrai', 'Faux'];
      if (finalAnswer !== 'Vrai' && finalAnswer !== 'Faux') {
        finalAnswer = 'Vrai';
      }
    } else if (newQType === 'QCM') {
      finalChoices = newQChoices.map((c) => c.trim()).filter(Boolean);
      if (finalChoices.length < 2) {
        setErrorMsg('Ajoute au moins 2 choix de réponse pour un QCM.');
        return;
      }
      if (!finalAnswer || !finalChoices.includes(finalAnswer)) {
        finalAnswer = finalChoices[0];
      }
    } else {
      finalChoices = [];
      if (!finalAnswer) {
        setErrorMsg('Indique la bonne réponse attendue.');
        return;
      }
    }

    const item: ExerciseQuestion = {
      id: generateUid('q'),
      question: newQText.trim(),
      type: newQType,
      choix: finalChoices,
      bonneReponse: finalAnswer,
      explication:
        newQExplanation.trim() || `La bonne réponse est « ${finalAnswer} » !`,
      points: Math.max(0.5, Number(newQPoints) || 2),
    };

    setQuestions((prev) => [...prev, item]);
    setNewQText('');
    setNewQChoices(['', '', '']);
    setNewQAnswer('');
    setNewQExplanation('');
    setSuccessMsg('Question ajoutée au brouillon ! Pense à sauvegarder ou publier.');
  };

  const runGenerateGeminiQuiz = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setLastErrorFromAi(false);
    setGenerating(true);

    try {
      const prompt = buildGeminiQuizPrompt(
        aiTitle || lesson.titre,
        aiNiveau || targetClasse,
        aiCount,
        type,
        aiMatiere,
        aiDifficulty
      );
      const parsedResult = await callGoogleGemini([{ text: prompt }]);

      if (!parsedResult.ok) {
        setLastErrorFromAi(true);
        setErrorMsg(parsedResult.error);
        return;
      }

      const payload = parsedResult.data;
      const rawList =
        !Array.isArray(payload) && Array.isArray(payload.questions)
          ? payload.questions
          : Array.isArray(payload)
            ? payload
            : [];

      const formatted = mapGeminiQuestionsToExerciseQuestions(rawList);
      if (formatted.length === 0) {
        setLastErrorFromAi(true);
        setErrorMsg('Erreur Google - Code : 200 - Aucune question valide renvoyée par Gemini.');
        return;
      }

      setLastErrorFromAi(false);
      setQuestions(formatted);
      setMode('manual');

      try {
        await onSaveExercise(lesson.id, type, formatted, 'brouillon', {
          codeEcole: lesson.codeEcole || school?.codeEcole || '',
          classe: targetClasse,
          groupe: targetGroupe,
          titre: lesson.titre,
          fichier_URL: existingExercise?.fichier_URL ?? '',
          fichier_nom: existingExercise?.fichier_nom ?? '',
          fichier_type: existingExercise?.fichier_type ?? '',
        });
        setSuccessMsg('Brouillon généré et enregistré avec succès !');
      } catch (saveErr) {
        setErrorMsg(
          saveErr instanceof Error
            ? `Questions générées par Gemini, mais échec d'enregistrement du brouillon dans Firestore : ${saveErr.message}`
            : "Questions générées par Gemini, mais impossible d'enregistrer le brouillon dans Firestore."
        );
      }
    } catch (err) {
      setLastErrorFromAi(true);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Erreur inattendue lors de la génération Gemini.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateGeminiQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    await runGenerateGeminiQuiz();
  };

  const handleRegenerateSingleQuestion = async (target: ExerciseQuestion) => {
    setRegenId(target.id);
    setErrorMsg(null);
    setLastErrorFromAi(false);
    try {
      const prompt = `Réponds UNIQUEMENT en JSON valide, sans \`\`\`, sans texte avant. Format : {"questions": [{"question": "...", "options": ["A","B","C","D"], "bonneReponse": 0, "explication": "..."}]} Crée 1 nouvelle question différente de "${target.question}". Leçon : ${aiTitle || lesson.titre}, Niveau : ${aiNiveau || targetClasse}, Matière : ${aiMatiere || 'Informatique'}, Difficulté : ${aiDifficulty}, Nombre : 1`;
      const parsedResult = await callGoogleGemini([{ text: prompt }]);
      if (!parsedResult.ok) {
        setErrorMsg(parsedResult.error);
        return;
      }
      const payload = parsedResult.data;
      const rawList =
        !Array.isArray(payload) && Array.isArray(payload.questions)
          ? payload.questions
          : Array.isArray(payload)
            ? payload
            : [payload];
      const formatted = mapGeminiQuestionsToExerciseQuestions(rawList);
      const fresh = formatted[0];
      if (!fresh) {
        setErrorMsg('Erreur Google - Code : 200 - Impossible de régénérer la question.');
        return;
      }
      setQuestions((prev) =>
        prev.map((q) => (q.id === target.id ? { ...fresh, id: q.id, points: q.points } : q))
      );
      setSuccessMsg('Question régénérée !');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Erreur Google - Code : 0 - ${err.message}`
          : 'Erreur Google - Code : 0 - Erreur lors de la régénération.'
      );
    } finally {
      setRegenId(null);
    }
  };

  const moveQuestion = (index: number, direction: -1 | 1) => {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= questions.length) return;
    setQuestions((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  const updateQuestionField = (
    id: string,
    patch: Partial<ExerciseQuestion>
  ) => {
    setQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  };

  const handleSaveStatus = async (statut: 'brouillon' | 'publie') => {
    if (questions.length === 0 && !hasAttachedFile) {
      setErrorMsg('Ajoute au moins une question ou un fichier image/PDF avant de sauvegarder ou publier.');
      return;
    }
    if (!targetClasse || !targetGroupe) {
      setErrorMsg('Choisis obligatoirement la Classe et le Groupe avant de sauvegarder.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await onSaveExercise(lesson.id, type, questions, statut, {
        codeEcole: lesson.codeEcole || school?.codeEcole || '',
        classe: targetClasse,
        groupe: targetGroupe,
        titre: lesson.titre,
        fichier_URL: existingExercise?.fichier_URL ?? '',
        fichier_nom: existingExercise?.fichier_nom ?? '',
        fichier_type: existingExercise?.fichier_type ?? '',
      });
      setSuccessMsg(
        statut === 'publie'
          ? `🎉 ${labelType} publié pour ${targetClasse} (${formatTargetGroupLabel(targetGroupe)}) !`
          : `💾 Brouillon enregistré dans Firestore (invisible pour les élèves tant qu'il n'est pas publié).`
      );
    } catch {
      setErrorMsg("Erreur lors de l'enregistrement dans Firestore.");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDeleteExercise = async () => {
    setDeletingExercise(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      if (existingExercise && onDeleteExercise) {
        await onDeleteExercise(lesson.id, type);
      }
      setQuestions([]);
      setDocUrlInput('');
      setMode('choose');
      setConfirmDeleteOpen(false);
      setSuccessMsg(
        type === 'evaluation'
          ? '🗑️ Évaluation supprimée définitivement.'
          : '🗑️ Exercice supprimé définitivement.'
      );
    } catch {
      setErrorMsg(
        type === 'evaluation'
          ? "Impossible de supprimer l'évaluation dans Firestore."
          : "Impossible de supprimer l'exercice dans Firestore."
      );
    } finally {
      setDeletingExercise(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-6">
      {/* En-tête Prof + 2 boutons principaux */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h3 className="font-display text-xl font-extrabold text-slate-900">
            🛠️ Atelier Prof — {labelType}
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Statut actuel :{' '}
            <strong className="text-slate-800">
              {existingExercise?.statut === 'publie'
                ? 'Publié ✅'
                : questions.length > 0 || hasAttachedFile
                  ? 'Brouillon ✏️'
                  : 'Vide (aucune question)'}
            </strong>{' '}
            · Total barème : <span className="font-mono font-bold">{totalPoints}/20</span>
            {hasAttachedFile && ' · 📎 Fichier joint'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {type === 'exercice' && questions.length > 0 && (
            <button
              type="button"
              onClick={() =>
                downloadExercisePdf({
                  schoolName: school?.nomEcole ?? 'École Primaire ROBOTIX',
                  lessonTitle: lesson.titre,
                  niveau: targetClasse,
                  questions,
                })
              }
              className="px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-sm font-bold transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Télécharger en PDF</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setMode('manual')}
            className={`px-4 py-2.5 rounded-xl text-sm font-bold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              mode === 'manual'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
            }`}
          >
            <Edit3 className="w-4 h-4" aria-hidden="true" />
            <span>Créer moi-même</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('ai')}
            className={`px-4 py-2.5 rounded-xl text-sm font-bold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              mode === 'ai'
                ? 'bg-blue-600 text-white'
                : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200'
            }`}
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>Générer avec l&apos;IA</span>
          </button>
          {canDeleteExercise && (
            <button
              type="button"
              data-testid={`delete-${type}-btn`}
              onClick={() => setConfirmDeleteOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-sm font-bold transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              <span>Supprimer {type === 'evaluation' ? "l'évaluation" : "l'exercice"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Ciblage obligatoire : Classe et Groupe */}
      <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor={`target-classe-${type}`}
            className="block text-xs font-bold text-slate-700 mb-1.5"
          >
            🎒 Classe ciblée (obligatoire)
          </label>
          <select
            id={`target-classe-${type}`}
            required
            value={targetClasse}
            onChange={(e) => {
              const next = e.target.value as NiveauClasse;
              setTargetClasse(next);
              setAiNiveau(next);
            }}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900"
          >
            {CLASSES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            htmlFor={`target-groupe-${type}`}
            className="block text-xs font-bold text-slate-700 mb-1.5"
          >
            👥 Groupe ciblé (obligatoire)
          </label>
          <select
            id={`target-groupe-${type}`}
            required
            value={targetGroupe}
            onChange={(e) => setTargetGroupe(e.target.value as TargetGroupe)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900"
          >
            {TARGET_GROUPES.map((g) => (
              <option key={g} value={g}>
                {g === 'Tous' ? 'Tous (Groupes A et B)' : `Groupe ${g}`}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Option Prof (onglet Exercice) : Télécharger / Importer une image ou un PDF d'exercice */}
      {type === 'exercice' && (
        <section
          aria-label="Télécharger une image ou un PDF d'exercice"
          className="rounded-2xl border border-blue-200 bg-blue-50/30 p-5 space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h4 className="font-display text-base font-extrabold text-slate-900">
                📎 Télécharger / Importer une image ou un PDF d&apos;exercice
              </h4>
              <p className="text-xs text-slate-600 mt-1">
                Ajoute directement une fiche d&apos;exercice (image compressée automatiquement ou PDF ≤ 650 Ko, ou lien URL). Stockage 100 % gratuit dans Firestore.
              </p>
            </div>
            {hasAttachedFile &&
              sanitizeSafeUrl(existingExercise?.fichier_URL, { allowSafeDataUrl: true }) && (
              <a
                href={sanitizeSafeUrl(existingExercise?.fichier_URL, { allowSafeDataUrl: true })}
                download={existingExercise?.fichier_nom || 'exercice_robotix'}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                <span>Télécharger le fichier joint</span>
              </a>
            )}
          </div>

          {fileError && (
            <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-semibold text-rose-700">
              ⚠️ {fileError}
            </div>
          )}
          {fileStatus && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-800">
              ✅ {fileStatus}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex flex-col items-center justify-center p-5 rounded-2xl border-2 border-dashed border-blue-300 bg-white hover:border-blue-500 hover:bg-blue-50/40 cursor-pointer transition-colors text-center">
              <FileUp className="w-7 h-7 text-blue-600 mb-2" aria-hidden="true" />
              <span className="text-sm font-bold text-slate-800">
                {uploadingFile ? 'Enregistrement…' : 'Choisir une image ou un PDF'}
              </span>
              <span className="text-xs text-slate-500 mt-1">
                JPG, PNG, WebP ou PDF (≤ 650 Ko)
              </span>
              <input
                type="file"
                accept="image/*,application/pdf"
                disabled={uploadingFile}
                onChange={handleExerciseFileChange}
                className="sr-only"
              />
            </label>

            <div className="rounded-2xl border border-slate-200 p-4 flex flex-col justify-between gap-3 bg-white">
              <label
                htmlFor="exercise-doc-url"
                className="text-xs font-bold text-slate-700 flex items-center gap-1.5"
              >
                <LinkIcon className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                <span>Ou coller le lien URL d&apos;une image / d&apos;un PDF</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="exercise-doc-url"
                  type="url"
                  value={docUrlInput}
                  onChange={(e) => setDocUrlInput(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-sm outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  disabled={uploadingFile}
                  onClick={handleSaveExerciseUrl}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-bold whitespace-nowrap transition-colors"
                >
                  Enregistrer
                </button>
              </div>
              {hasAttachedFile && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
                  <span className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 truncate">
                    {existingExercise?.fichier_type === 'image' ? (
                      <ImageIcon className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                    ) : (
                      <FileText className="w-3.5 h-3.5 text-rose-600 shrink-0" aria-hidden="true" />
                    )}
                    <span className="truncate">
                      {existingExercise?.fichier_nom || 'Document joint'}
                    </span>
                  </span>
                  <button
                    type="button"
                    disabled={uploadingFile}
                    onClick={handleRemoveExerciseFile}
                    className="text-xs font-semibold text-rose-600 hover:text-rose-700 inline-flex items-center gap-1 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Supprimer</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-50 border border-rose-300 p-4 space-y-3 text-sm text-rose-800"
        >
          <p className="font-semibold break-words">⚠️ {errorMsg}</p>
          {(lastErrorFromAi || mode === 'ai') && (
            <div className="pt-1">
              <button
                type="button"
                disabled={generating}
                onClick={runGenerateGeminiQuiz}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${generating ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Réessayer</span>
              </button>
            </div>
          )}
        </div>
      )}
      {successMsg && (
        <div
          role="status"
          className="rounded-xl bg-emerald-50 border border-emerald-300 p-3.5 text-sm font-bold text-emerald-800"
        >
          ✅ {successMsg}
        </div>
      )}

      {/* État initial vide */}
      {mode === 'choose' && questions.length === 0 && (
        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-8 text-center">
          <div className="text-5xl mb-3">{type === 'evaluation' ? '🎯' : '🧩'}</div>
          <p className="font-display text-lg font-bold text-slate-900">
            Cet espace {labelType} est vide pour le moment
          </p>
          <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto mb-6">
            Choisis « Créer moi-même » pour écrire tes propres questions une par une, ou « Générer
            en Mode Brouillon » avec Gemini pour obtenir automatiquement des questions adaptées au
            niveau {lesson.niveau}.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setMode('manual')}
              className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold"
            >
              ✏️ Créer moi-même
            </button>
            <button
              type="button"
              onClick={() => setMode('ai')}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold"
            >
              ✨ Générer avec Gemini
            </button>
          </div>
        </div>
      )}

      {/* Mode Générateur Gemini */}
      {mode === 'ai' && (
        <form
          onSubmit={handleGenerateGeminiQuiz}
          className="rounded-2xl bg-blue-50/50 border border-blue-200 p-5 sm:p-6 space-y-4"
        >
          <h4 className="font-display text-base font-extrabold text-slate-900">
            ✨ Générer {type === 'evaluation' ? 'une Évaluation' : 'un Exercice'} avec Gemini
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="ai-quiz-title" className="block text-xs font-bold text-slate-700 mb-1">
                Titre de la leçon
              </label>
              <input
                id="ai-quiz-title"
                type="text"
                required
                value={aiTitle}
                onChange={(e) => setAiTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
              />
            </div>
            <div>
              <label htmlFor="ai-quiz-matiere" className="block text-xs font-bold text-slate-700 mb-1">
                Matière
              </label>
              <input
                id="ai-quiz-matiere"
                type="text"
                value={aiMatiere}
                onChange={(e) => setAiMatiere(e.target.value)}
                placeholder="Informatique, Scratch, Robotique..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
              />
            </div>
            <div>
              <label htmlFor="ai-quiz-niveau" className="block text-xs font-bold text-slate-700 mb-1">
                Niveau
              </label>
              <select
                id="ai-quiz-niveau"
                value={aiNiveau}
                onChange={(e) => setAiNiveau(e.target.value as NiveauClasse)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
              >
                {CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <span className="block text-xs font-bold text-slate-700 mb-1">
                Nombre de questions
              </span>
              <div className="grid grid-cols-2 gap-2">
                {([5, 10] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setAiCount(n)}
                    className={`py-2.5 rounded-xl text-sm font-bold border transition-colors ${
                      aiCount === n
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    {n} questions
                  </button>
                ))}
              </div>
            </div>
            <div>
              <span className="block text-xs font-bold text-slate-700 mb-1">
                Difficulté
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(['Facile', 'Moyen', 'Difficile'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setAiDifficulty(d)}
                    className={`py-2.5 rounded-xl text-xs font-bold border transition-colors ${
                      aiDifficulty === d
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={generating}
            className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center gap-2"
          >
            {generating ? (
              <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            )}
            <span>
              {generating ? 'Génération en cours...' : 'Générer en Mode Brouillon'}
            </span>
          </button>
        </form>
      )}

      {/* Mode Manuel / Édition du Brouillon */}
      {mode === 'manual' && (
        <div className="space-y-6">
          {/* Liste des questions existantes (éditables, réordonnables, régénérables) */}
          {questions.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-display text-base font-extrabold text-slate-900">
                  📋 Questions en cours ({questions.length}) — Barème :{' '}
                  <span
                    className={`font-mono ${
                      totalPoints === 20 ? 'text-emerald-600' : 'text-amber-600'
                    }`}
                  >
                    {totalPoints}/20
                  </span>
                </h4>
                {totalPoints !== 20 && (
                  <button
                    type="button"
                    onClick={() => setQuestions((prev) => normalizeQuestionPointsTo20(prev))}
                    className="px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Équilibrer sur 20 pts</span>
                  </button>
                )}
              </div>

              {questions.map((q, idx) => (
                <div
                  key={q.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-600">
                      Question {idx + 1} · {q.type}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`Monter la question ${idx + 1}`}
                        disabled={idx === 0}
                        onClick={() => moveQuestion(idx, -1)}
                        className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-40"
                      >
                        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Descendre la question ${idx + 1}`}
                        disabled={idx === questions.length - 1}
                        onClick={() => moveQuestion(idx, 1)}
                        className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-40"
                      >
                        <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={regenId === q.id}
                        onClick={() => handleRegenerateSingleQuestion(q)}
                        className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold inline-flex items-center gap-1"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${regenId === q.id ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                        <span>Régénérer</span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Supprimer la question ${idx + 1}`}
                        onClick={() =>
                          setQuestions((prev) => prev.filter((item) => item.id !== q.id))
                        }
                        className="p-1.5 rounded-lg bg-white border border-rose-200 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                    <div className="md:col-span-9">
                      <input
                        type="text"
                        aria-label={`Énoncé question ${idx + 1}`}
                        value={q.question}
                        onChange={(e) =>
                          updateQuestionField(q.id, { question: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900"
                      />
                    </div>
                    <div className="md:col-span-3 flex items-center gap-2">
                      <label className="text-xs font-semibold text-slate-600 whitespace-nowrap">
                        Points :
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="0.5"
                        max="20"
                        value={q.points}
                        onChange={(e) =>
                          updateQuestionField(q.id, { points: Number(e.target.value) || 1 })
                        }
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono font-bold text-slate-900"
                      />
                    </div>
                  </div>

                  {q.type !== 'Compléter' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.choix.map((c, cIdx) => (
                        <input
                          key={cIdx}
                          type="text"
                          value={c}
                          onChange={(e) => {
                            const updated = [...q.choix];
                            const oldVal = updated[cIdx];
                            updated[cIdx] = e.target.value;
                            updateQuestionField(q.id, {
                              choix: updated,
                              bonneReponse:
                                q.bonneReponse === oldVal ? e.target.value : q.bonneReponse,
                            });
                          }}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-800"
                        />
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-emerald-700 mb-1">
                        ✅ Bonne réponse
                      </label>
                      {q.type !== 'Compléter' ? (
                        <select
                          value={q.bonneReponse}
                          onChange={(e) =>
                            updateQuestionField(q.id, { bonneReponse: e.target.value })
                          }
                          className="w-full px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50/40 text-xs font-semibold text-slate-900"
                        >
                          {q.choix.map((c, i) => (
                            <option key={i} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={q.bonneReponse}
                          onChange={(e) =>
                            updateQuestionField(q.id, { bonneReponse: e.target.value })
                          }
                          className="w-full px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50/40 text-xs font-semibold text-slate-900"
                        />
                      )}
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        💡 Explication de la correction
                      </label>
                      <input
                        type="text"
                        value={q.explication}
                        onChange={(e) =>
                          updateQuestionField(q.id, { explication: e.target.value })
                        }
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Formulaire pour ajouter une nouvelle question manuellement */}
          <form
            onSubmit={handleAddManualQuestion}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
          >
            <h4 className="font-display text-base font-extrabold text-slate-900">
              ➕ Ajouter une question manuellement
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-6">
                <label htmlFor="new-q-text" className="block text-xs font-bold text-slate-700 mb-1">
                  Question
                </label>
                <input
                  id="new-q-text"
                  type="text"
                  value={newQText}
                  onChange={(e) => setNewQText(e.target.value)}
                  placeholder="Ex : Quel bloc fait avancer le lutin dans Scratch ?"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="md:col-span-3">
                <label htmlFor="new-q-type" className="block text-xs font-bold text-slate-700 mb-1">
                  Type
                </label>
                <select
                  id="new-q-type"
                  value={newQType}
                  onChange={(e) => {
                    const next = e.target.value as QuestionType;
                    setNewQType(next);
                    if (next === 'Vrai/Faux') setNewQAnswer('Vrai');
                    else setNewQAnswer('');
                  }}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                >
                  <option value="QCM">QCM</option>
                  <option value="Vrai/Faux">Vrai/Faux</option>
                  <option value="Compléter">Compléter</option>
                </select>
              </div>
              <div className="md:col-span-3">
                <label htmlFor="new-q-pts" className="block text-xs font-bold text-slate-700 mb-1">
                  Points
                </label>
                <input
                  id="new-q-pts"
                  type="number"
                  step="0.5"
                  min="0.5"
                  max="20"
                  value={newQPoints}
                  onChange={(e) => setNewQPoints(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold"
                />
              </div>
            </div>

            {newQType === 'QCM' && (
              <div className="space-y-2">
                <span className="block text-xs font-bold text-slate-700">
                  Choix de réponses (3 à 4 choix)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {newQChoices.map((choice, idx) => (
                    <input
                      key={idx}
                      type="text"
                      value={choice}
                      onChange={(e) => {
                        const next = [...newQChoices];
                        next[idx] = e.target.value;
                        setNewQChoices(next);
                      }}
                      placeholder={`Choix ${idx + 1}`}
                      className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label htmlFor="new-q-answer" className="block text-xs font-bold text-emerald-700 mb-1">
                  ✅ Bonne réponse
                </label>
                {newQType === 'Vrai/Faux' ? (
                  <select
                    id="new-q-answer"
                    value={newQAnswer || 'Vrai'}
                    onChange={(e) => setNewQAnswer(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                  >
                    <option value="Vrai">Vrai</option>
                    <option value="Faux">Faux</option>
                  </select>
                ) : newQType === 'QCM' ? (
                  <select
                    id="new-q-answer"
                    value={newQAnswer}
                    onChange={(e) => setNewQAnswer(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                  >
                    <option value="">-- Sélectionner le bon choix --</option>
                    {newQChoices
                      .map((c) => c.trim())
                      .filter(Boolean)
                      .map((c, i) => (
                        <option key={i} value={c}>
                          {c}
                        </option>
                      ))}
                  </select>
                ) : (
                  <input
                    id="new-q-answer"
                    type="text"
                    value={newQAnswer}
                    onChange={(e) => setNewQAnswer(e.target.value)}
                    placeholder="Mot exact attendu"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                )}
              </div>

              <div>
                <label htmlFor="new-q-exp" className="block text-xs font-bold text-slate-700 mb-1">
                  💡 Explication de la correction
                </label>
                <input
                  id="new-q-exp"
                  type="text"
                  value={newQExplanation}
                  onChange={(e) => setNewQExplanation(e.target.value)}
                  placeholder="Ex : Le bloc bleu Avancer fait bouger le lutin !"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Ajouter cette question</span>
            </button>
          </form>

          {/* Barre Publier / Sauvegarder brouillon */}
          {questions.length > 0 && (
            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                Les élèves ne voient {type === 'evaluation' ? "l'évaluation" : "l'exercice"} qu&apos;après avoir cliqué sur <strong>Publier</strong>.
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveStatus('brouillon')}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold inline-flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" aria-hidden="true" />
                  <span>Enregistrer en Brouillon</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveStatus('publie')}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center gap-1.5 shadow-sm"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>Publier {type === 'evaluation' ? "l'Évaluation" : "l'Exercice"}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {confirmDeleteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={`confirm-delete-${type}-title`}
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4">
            <h3
              id={`confirm-delete-${type}-title`}
              className="font-display text-lg font-extrabold text-slate-900"
            >
              {type === 'evaluation'
                ? 'Voulez-vous vraiment supprimer cette évaluation ?'
                : 'Voulez-vous vraiment supprimer cet exercice ?'}
            </h3>
            <p className="text-sm text-slate-600">
              {type === 'evaluation'
                ? "L'évaluation de la leçon "
                : "L'exercice de la leçon "}
              <strong>{lesson.titre}</strong>{' '}
              {type === 'evaluation'
                ? 'sera supprimée définitivement.'
                : 'sera supprimé définitivement.'}
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deletingExercise}
                onClick={() => setConfirmDeleteOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold"
              >
                Non
              </button>
              <button
                type="button"
                data-testid={`confirm-delete-${type}-yes`}
                disabled={deletingExercise}
                onClick={handleConfirmDeleteExercise}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-bold"
              >
                {deletingExercise ? 'Suppression…' : 'Oui'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
