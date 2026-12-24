export type NiveauClasse = 'CP' | 'CE1' | 'CE2' | 'CM1' | 'CM2' | '6ème';
export type GroupeClasse = 'Groupe A' | 'Groupe B';
export type TargetGroupe = 'A' | 'B' | 'Tous';
export type AvatarKey = 'fille' | 'garcon';
export type QuestionType = 'QCM' | 'Vrai/Faux' | 'Compléter';
export type PublicationStatut = 'brouillon' | 'publie';
export type AtelierStatut = 'en_attente' | 'publie';
export type ActiveTab =
  | 'accueil'
  | 'lecons'
  | 'scratch'
  | 'formation_scratch'
  | 'robotique'
  | 'ateliers'
  | 'assistant'
  | 'profil'
  | 'prof';
export type ScratchDifficulty = 'Facile' | 'Moyen' | 'Difficile';
export type ScratchFeedbackStatus = '' | 'bravo' | 'a_refaire';

export interface School {
  id: string;
  nomEcole: string;
  codeEcole: string;
}

export interface StudentRequest {
  id: string;
  nom: string;
  prenom: string;
  nomArabe?: string;
  prenomArabe?: string;
  classe: NiveauClasse;
  groupe: GroupeClasse;
  avatar: AvatarKey;
  codeEcole: string;
  codeEleve?: string;
  statut?: 'en_attente' | 'accepte' | 'refuse';
  dateDemande?: unknown;
  createdAt: string;
}

export interface DeduplicatedStudentRequest extends StudentRequest {
  duplicateIds: string[];
  duplicateCount: number;
}

export interface Student {
  id: string;
  nom: string;
  prenom: string;
  nomArabe?: string;
  prenomArabe?: string;
  classe: NiveauClasse;
  groupe: GroupeClasse;
  codeEcole?: string;
  codeEleve?: string;
  parentId?: string;
  parentNom?: string;
  avatar: AvatarKey;
  points: number;
  badges: string[];
  badgeDates?: Record<string, string>;
  derniereActivite: string;
  username?: string;
  createdAt?: string;
}

export interface ParentAccount {
  id: string;
  nom: string;
  codeEcole: string;
  eleveId: string;
  codeEleve: string;
  createdAt: string;
}

export interface Lesson {
  id: string;
  codeEcole: string;
  classe: NiveauClasse;
  niveau: NiveauClasse;
  groupe: TargetGroupe;
  titre: string;
  contenu: string;
  resume: string;
  resumeBrouillon?: string;
  resumePDF_URL: string;
  resumeFileName?: string;
  resumeFileType?: 'pdf' | 'image' | 'url' | '';
  recherche_URL?: string;
  masquee?: boolean;
  statut: PublicationStatut;
  createdAt?: string;
}

export interface ExerciseQuestion {
  id: string;
  question: string;
  type: QuestionType;
  choix: string[];
  bonneReponse: string;
  explication: string;
  points: number;
}

export interface Exercise {
  id: string;
  lessonId: string;
  codeEcole?: string;
  classe?: NiveauClasse;
  groupe?: TargetGroupe;
  titre?: string;
  contenu?: string;
  type: 'exercice' | 'evaluation';
  questions: ExerciseQuestion[];
  fichier_URL?: string;
  fichier_nom?: string;
  fichier_type?: 'pdf' | 'image' | 'url' | '';
  statut: PublicationStatut;
  totalSur20: number;
  updatedAt?: string;
}

export interface Result {
  id: string;
  studentId: string;
  lessonId: string;
  titre?: string;
  codeEcole?: string;
  classe?: NiveauClasse;
  groupe?: GroupeClasse;
  type?: 'exercice' | 'evaluation';
  score: number;
  date: string;
  badgeGagne?: string;
  answers?: Record<string, string>;
}

export interface Atelier {
  id: string;
  photo_URL: string;
  fichier_URL?: string;
  fichier_nom?: string;
  fichier_taille_ko?: number;
  titre: string;
  description: string;
  nom: string;
  prenom: string;
  classe: NiveauClasse;
  groupe: GroupeClasse;
  studentId: string;
  statut: AtelierStatut;
  likes: number;
  likedBy?: string[];
  projetSemaine: boolean;
  createdAt?: string;
}

export interface ScratchExercise {
  id: string;
  titre: string;
  consigne: string;
  classe: NiveauClasse;
  groupe: TargetGroupe;
  codeEcole: string;
  lienExempleScratch: string;
  niveau: ScratchDifficulty;
  nomProf?: string;
  createdAt?: string;
}

export interface ScratchProject {
  id: string;
  eleveId: string;
  elevePrenom: string;
  eleveNom?: string;
  classe: NiveauClasse;
  groupe?: GroupeClasse;
  codeEcole: string;
  titre: string;
  fichier_nom?: string;
  fichier_data?: string;
  fichier_taille_ko?: number;
  lienProjet?: string;
  dateCreation: string;
  exerciceId?: string;
  note?: string;
  statutEvaluation?: ScratchFeedbackStatus;
  commentaireProf?: string;
}

export interface AiQuotaConfig {
  id?: string;
  defaultDailyLimit: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface StudentAiQuota {
  id: string;
  studentId: string;
  firebaseUid?: string;
  studentName?: string;
  dateKey: string;
  used: number;
  customLimit?: number | null;
  limit?: number;
  lastUsedAt?: string;
  updatedAt?: string;
}

export interface AiQuotaStatus {
  used: number;
  remaining: number;
  limit: number;
  dateKey: string;
  lastUsedAt: string | null;
  isExhausted: boolean;
  hasCustomLimit?: boolean;
}

export type InformatiqueGradeField = 'controle1' | 'controle2';

export interface InformatiqueNoteHistoryEntry {
  id: string;
  field: InformatiqueGradeField;
  oldValue: number | null;
  newValue: number | null;
  modifiedBy: string;
  modifiedAt: string;
}

export interface InformatiqueSemesterNote {
  eleveId: string;
  semestre: 1 | 2;
  controle1: number | null;
  controle2: number | null;
  moyenne: number | null;
  updatedAt: string | null;
  updatedBy: string | null;
  historique: InformatiqueNoteHistoryEntry[];
}

export interface StudentInformatiqueNoteRow {
  semestre: 1 | 2;
  controle1: number | null;
  controle2: number | null;
  moyenne: number | null;
}

export interface StudentAuthProfile {
  id: string;
  username: string;
  nom: string;
  prenom: string;
  classe: NiveauClasse;
  groupe: GroupeClasse;
  avatar: AvatarKey;
  mustChangeCodeSecret: boolean;
  mustChangeCode?: boolean;
  tempCode?: boolean;
}

export interface StudentSecuritySummary {
  eleveId: string;
  username: string;
  nom: string;
  prenom: string;
  classe: NiveauClasse;
  groupe: GroupeClasse;
  hasCodeSecret: boolean;
  mustChangeCodeSecret: boolean;
  mustChangeCode?: boolean;
  tempCode?: boolean;
  failedAttempts: number;
  isLocked: boolean;
  lockedUntil: string | null;
  lastResetBy?: string | null;
  lastResetAt?: string | null;
}

export interface ProfInformatiqueStudentRecord {
  student: StudentSecuritySummary;
  semesters: [InformatiqueSemesterNote, InformatiqueSemesterNote];
}
