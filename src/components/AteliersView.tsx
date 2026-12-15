import { useState } from 'react';
import {
  Plus,
  Heart,
  Star,
  Trash2,
  Camera,
  Link as LinkIcon,
  X,
  CheckCircle2,
  FileUp,
  FileText,
  Download,
} from 'lucide-react';
import type { Atelier, NiveauClasse, Student } from '../types';
import { CLASSES, formatShortDate } from '../utils/robotixLogic';
import { compressImageToBase64, readProjectFileAsDataUrl } from '../utils/mediaAndPdf';
import {
  ATELIER_FILE_ACCEPT_ATTR,
  clampString,
  sanitizeSafeUrl,
} from '../utils/security';

interface AteliersViewProps {
  ateliers: Atelier[];
  student: Student | null;
  isProfMode: boolean;
  onCreateAtelier: (payload: {
    photo_URL: string;
    fichier_URL?: string;
    fichier_nom?: string;
    fichier_taille_ko?: number;
    titre: string;
    description: string;
    student: Student;
  }) => Promise<void>;
  onToggleLike: (atelier: Atelier, actorId: string) => Promise<void>;
  onToggleProjetSemaine: (atelier: Atelier) => Promise<void>;
  onDeleteAtelier: (atelierId: string) => Promise<void>;
}

export function AteliersView({
  ateliers,
  student,
  isProfMode,
  onCreateAtelier,
  onToggleLike,
  onToggleProjetSemaine,
  onDeleteAtelier,
}: AteliersViewProps) {
  const [bannerErr, setBannerErr] = useState(false);
  const [filterClasse, setFilterClasse] = useState<'Toutes' | NiveauClasse>('Toutes');
  const [showAddModal, setShowAddModal] = useState(false);

  // Formulaire ajout projet
  const [titre, setTitre] = useState('');
  const [description, setDescription] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const [photoSizeKb, setPhotoSizeKb] = useState<number | null>(null);
  const [fileDataUrl, setFileDataUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileSizeKb, setFileSizeKb] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  const publishedAteliers = ateliers.filter((a) => a.statut === 'publie');
  const filteredAteliers =
    filterClasse === 'Toutes'
      ? publishedAteliers
      : publishedAteliers.filter((a) => a.classe === filterClasse);

  const actorId = student?.id ?? (isProfMode ? 'prof_mode' : 'visiteur');

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    try {
      const { dataUrl, sizeKb } = await compressImageToBase64(file, 900, 0.72);
      setPhotoDataUrl(dataUrl);
      setPhotoUrlInput('');
      setPhotoSizeKb(sizeKb);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Impossible de lire l'image.");
    } finally {
      e.target.value = '';
    }
  };

  const handleProjectFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    try {
      const { dataUrl, fileName: loadedName, sizeKb } = await readProjectFileAsDataUrl(
        file,
        Boolean(photoDataUrl)
      );
      setFileDataUrl(dataUrl);
      setFileName(loadedName);
      setFileSizeKb(sizeKb);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Impossible de lire le fichier.');
    } finally {
      e.target.value = '';
    }
  };

  const effectiveAuthor: Student | null =
    student ??
    (isProfMode
      ? {
          id: 'prof_mode',
          nom: 'ROBOTIX',
          prenom: 'Professeur',
          classe: 'CE2',
          groupe: 'Groupe A',
          avatar: 'garcon',
          points: 0,
          badges: [],
          derniereActivite: new Date().toISOString(),
        }
      : null);

  const handleSubmitProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!effectiveAuthor) {
      setFormError('Identifie-toi en tant qu’élève pour envoyer un projet.');
      return;
    }
    const trimmedPhotoUrl = photoUrlInput.trim();
    if (trimmedPhotoUrl && !sanitizeSafeUrl(trimmedPhotoUrl, { allowRelativePath: false })) {
      setFormError('Le lien photo doit être une adresse HTTPS valide (https://...).');
      return;
    }
    const finalPhoto = photoDataUrl || (trimmedPhotoUrl ? sanitizeSafeUrl(trimmedPhotoUrl, { allowRelativePath: false }) : '');
    if (!finalPhoto && !fileDataUrl) {
      setFormError(
        'Ajoute une photo ou un fichier de projet (Scratch .sb3, PDF, Word…) pour continuer.'
      );
      return;
    }
    if (!titre.trim() || !description.trim()) {
      setFormError('Écris un titre et une petite description de ton projet !');
      return;
    }

    setSubmitting(true);
    try {
      await onCreateAtelier({
        photo_URL: finalPhoto,
        fichier_URL: fileDataUrl || undefined,
        fichier_nom: fileName ? clampString(fileName, 180) : undefined,
        fichier_taille_ko: fileSizeKb ?? undefined,
        titre: clampString(titre, 140),
        description: clampString(description, 2000),
        student: effectiveAuthor,
      });
      setTitre('');
      setDescription('');
      setPhotoDataUrl('');
      setPhotoUrlInput('');
      setPhotoSizeKb(null);
      setFileDataUrl('');
      setFileName('');
      setFileSizeKb(null);
      setShowAddModal(false);
      setSubmittedNotice(
        '🎉 Projet envoyé ! Il apparaîtra dans la galerie dès validation dans « Ateliers à valider ».'
      );
    } catch {
      setFormError("Erreur lors de l'envoi dans Firestore. Réessaie.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Bannière Ateliers */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch bg-white rounded-3xl border border-slate-200 overflow-hidden">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <p className="text-sm font-semibold text-blue-600 mb-2">
              🔧 Galerie des jeunes inventeurs
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 leading-tight mb-3">
              Les Ateliers ROBOTIX 🌟
            </h1>
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed mb-6">
              Découvre les robots, circuits et jeux Scratch construits par tes camarades ! Like
              tes créations préférées ❤️ et propose ton propre projet.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {effectiveAuthor && (
              <button
                type="button"
                onClick={() => {
                  setSubmittedNotice(null);
                  setShowAddModal(true);
                }}
                className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition-colors flex items-center gap-2 whitespace-nowrap shadow-sm"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Ajouter mon projet</span>
              </button>
            )}
            <span className="text-xs font-medium text-slate-500 tabular-nums">
              {publishedAteliers.length} {publishedAteliers.length > 1 ? 'projets publiés' : 'projet publié'}
            </span>
          </div>
        </div>

        <div className="lg:col-span-5 bg-slate-100 min-h-[210px]">
          {!bannerErr ? (
            <img
              src="/src/assets/images/banner_ateliers_lab_1796152922423.jpg"
              alt="Table d'atelier de robotique pour enfants"
              referrerPolicy="no-referrer"
              onError={() => setBannerErr(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center p-8 text-5xl">
              🔧🤖⚡
            </div>
          )}
        </div>
      </section>

      {submittedNotice && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-sm font-semibold text-emerald-800 flex items-center gap-2.5">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" aria-hidden="true" />
          <span>{submittedNotice}</span>
        </div>
      )}

      {/* Filtre par classe */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white border border-slate-200 rounded-2xl w-fit">
        {(['Toutes', ...CLASSES] as const).map((cls) => {
          const active = filterClasse === cls;
          return (
            <button
              key={cls}
              type="button"
              onClick={() => setFilterClasse(cls)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {cls}
            </button>
          );
        })}
      </div>

      {/* Galerie publique des projets validés */}
      {filteredAteliers.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center">
          <div className="text-5xl mb-3">🚀🔧</div>
          <h2 className="font-display text-xl font-extrabold text-slate-900">
            Aucun atelier publié dans cette catégorie
          </h2>
          <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
            {student
              ? 'Clique sur « Ajouter mon projet » pour partager ta création avec toute l’école !'
              : 'Les projets validés par le Professeur apparaîtront ici en temps réel.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredAteliers.map((item) => {
            const hasLiked = Array.isArray(item.likedBy) && item.likedBy.includes(actorId);
            return (
              <article
                key={item.id}
                className={`bg-white rounded-3xl border overflow-hidden flex flex-col justify-between ${
                  item.projetSemaine
                    ? 'border-amber-400 ring-2 ring-amber-200/70'
                    : 'border-slate-200'
                }`}
              >
                <div>
                  <div className="relative aspect-[16/10] bg-slate-100 overflow-hidden">
                    {sanitizeSafeUrl(item.photo_URL, { allowSafeDataUrl: true }) ? (
                      <img
                        src={sanitizeSafeUrl(item.photo_URL, { allowSafeDataUrl: true })}
                        alt={item.titre}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-blue-50 to-indigo-100 flex flex-col items-center justify-center p-6 text-center">
                        <FileText className="w-12 h-12 text-blue-600 mb-2" aria-hidden="true" />
                        <p className="text-sm font-bold text-slate-800 truncate max-w-full">
                          {item.fichier_nom || 'Fichier du projet'}
                        </p>
                      </div>
                    )}
                    {item.projetSemaine && (
                      <div className="absolute top-3 left-3 px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold shadow-sm flex items-center gap-1.5">
                        <Star className="w-3.5 h-3.5 fill-slate-950" aria-hidden="true" />
                        <span>Projet de la semaine ⭐</span>
                      </div>
                    )}
                  </div>

                  <div className="p-6">
                    <p className="text-xs font-medium text-slate-500 mb-1.5">
                      {item.prenom} {item.nom} · {item.classe} · {item.groupe}
                      {item.createdAt ? ` · ${formatShortDate(item.createdAt)}` : ''}
                    </p>
                    <h2 className="font-display text-xl font-extrabold text-slate-900 mb-2">
                      {item.titre}
                    </h2>
                    <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                      {item.description}
                    </p>

                    {sanitizeSafeUrl(item.fichier_URL, {
                      allowSafeDataUrl: true,
                      allowBinaryDownloadDataUrl: true,
                    }) && (
                      <a
                        href={sanitizeSafeUrl(item.fichier_URL, {
                          allowSafeDataUrl: true,
                          allowBinaryDownloadDataUrl: true,
                        })}
                        download={item.fichier_nom || 'projet_robotix'}
                        rel="noopener noreferrer"
                        className="mt-4 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-xs font-bold transition-colors max-w-full"
                      >
                        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          Télécharger : {item.fichier_nom || 'Fichier du projet'}
                        </span>
                        {item.fichier_taille_ko ? (
                          <span className="font-mono text-[11px] text-blue-600/80 shrink-0">
                            ({item.fichier_taille_ko} Ko)
                          </span>
                        ) : null}
                      </a>
                    )}
                  </div>
                </div>

                <div className="px-6 py-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleLike(item, actorId)}
                    aria-label={`Aimer le projet ${item.titre}`}
                    className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors flex items-center gap-2 whitespace-nowrap ${
                      hasLiked
                        ? 'bg-rose-50 text-rose-600 border border-rose-200'
                        : 'bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-600'
                    }`}
                  >
                    <Heart
                      className={`w-4 h-4 ${hasLiked ? 'fill-rose-500 text-rose-500' : ''}`}
                      aria-hidden="true"
                    />
                    <span className="tabular-nums">{item.likes} J&apos;aime</span>
                  </button>

                  {isProfMode && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleProjetSemaine(item)}
                        className={`px-3 py-2 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                          item.projetSemaine
                            ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                            : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200'
                        }`}
                      >
                        <Star className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {item.projetSemaine
                            ? 'Retirer Projet semaine'
                            : 'Projet de la semaine ⭐'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteAtelier(item.id)}
                        className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Supprimer ce projet</span>
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal Ajout d'un projet élève */}
      {showAddModal && effectiveAuthor && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-atelier-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-lg w-full p-6 sm:p-7 space-y-5 my-8 shadow-xl">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2
                  id="add-atelier-title"
                  className="font-display text-2xl font-extrabold text-slate-900"
                >
                  🚀 Ajouter mon projet
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Auteur automatique : {effectiveAuthor.prenom} {effectiveAuthor.nom} · {effectiveAuthor.classe} ·{' '}
                  {effectiveAuthor.groupe}
                </p>
              </div>
              <button
                type="button"
                aria-label="Fermer la fenêtre"
                onClick={() => setShowAddModal(false)}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {formError && (
              <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm font-semibold text-rose-700">
                ⚠️ {formError}
              </div>
            )}

            <form onSubmit={handleSubmitProject} className="space-y-4">
              {/* Upload photo (compressée en base64 dans Firestore) OU URL */}
              <div className="space-y-2.5">
                <span className="block text-sm font-bold text-slate-700">
                  📸 Photo de ton projet
                </span>
                <label className="flex flex-col items-center justify-center p-5 rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50/40 hover:bg-blue-50 cursor-pointer transition-colors text-center">
                  <Camera className="w-6 h-6 text-blue-600 mb-1.5" aria-hidden="true" />
                  <span className="text-sm font-bold text-blue-700">
                    Choisir une photo depuis mon appareil
                  </span>
                  <span className="text-xs text-slate-500 mt-0.5">
                    Compressée automatiquement pour Firestore (gratuit)
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="sr-only"
                  />
                </label>

                <div className="flex items-center gap-2">
                  <LinkIcon className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                  <input
                    type="url"
                    value={photoUrlInput}
                    onChange={(e) => {
                      setPhotoUrlInput(e.target.value);
                      if (e.target.value.trim()) setPhotoDataUrl('');
                    }}
                    placeholder="Ou colle le lien URL d'une image (https://...)"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>

                {sanitizeSafeUrl(photoDataUrl || photoUrlInput.trim(), {
                  allowSafeDataUrl: true,
                  allowRelativePath: false,
                }) && (
                  <div className="rounded-2xl overflow-hidden border border-slate-200 aspect-[16/9] bg-slate-100 relative">
                    <img
                      src={sanitizeSafeUrl(photoDataUrl || photoUrlInput.trim(), {
                        allowSafeDataUrl: true,
                        allowRelativePath: false,
                      })}
                      alt="Aperçu du projet"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    {photoSizeKb !== null && (
                      <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-lg bg-slate-900/75 text-white text-[11px] font-mono">
                        {photoSizeKb} Ko
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Upload fichier de projet (Scratch .sb3, PDF, Word, PowerPoint, ZIP…) */}
              <div className="space-y-2">
                <span className="block text-sm font-bold text-slate-700">
                  📎 Fichier du projet (Scratch .sb3, PDF, Word, PowerPoint…)
                </span>
                <label className="flex flex-col items-center justify-center p-4 rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50 cursor-pointer transition-colors text-center">
                  <FileUp className="w-5 h-5 text-emerald-600 mb-1" aria-hidden="true" />
                  <span className="text-sm font-bold text-emerald-700">
                    Uploader un fichier depuis mon appareil
                  </span>
                  <span className="text-xs text-slate-500 mt-0.5">
                    Scratch (.sb3), PDF, Word (.docx), PowerPoint, ZIP… (≤ {photoDataUrl ? '480' : '650'} Ko)
                  </span>
                  <input
                    id="atelier-project-file"
                    type="file"
                    accept={ATELIER_FILE_ACCEPT_ATTR}
                    onChange={handleProjectFileUpload}
                    className="sr-only"
                  />
                </label>

                {fileDataUrl && (
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                      <span className="font-bold text-slate-800 truncate">{fileName}</span>
                      {fileSizeKb !== null && (
                        <span className="font-mono text-slate-500 shrink-0">({fileSizeKb} Ko)</span>
                      )}
                    </div>
                    <button
                      type="button"
                      aria-label="Retirer le fichier joint"
                      onClick={() => {
                        setFileDataUrl('');
                        setFileName('');
                        setFileSizeKb(null);
                      }}
                      className="p-1 rounded-lg hover:bg-emerald-100 text-slate-600 shrink-0"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="atelier-titre" className="block text-sm font-bold text-slate-700 mb-1">
                  🏷️ Titre du projet
                </label>
                <input
                  id="atelier-titre"
                  type="text"
                  required
                  value={titre}
                  onChange={(e) => setTitre(e.target.value)}
                  placeholder="Ex : Mon robot suiveur de ligne"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label htmlFor="atelier-desc" className="block text-sm font-bold text-slate-700 mb-1">
                  ✍️ Description
                </label>
                <textarea
                  id="atelier-desc"
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Explique comment tu l'as fabriqué ou programmé dans Scratch !"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold"
                >
                  {submitting ? 'Envoi en cours…' : 'Envoyer au Prof pour validation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
