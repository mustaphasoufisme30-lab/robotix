import { useState } from 'react';
import { ArrowRight, BookOpen, Wrench, Trophy, Heart, Star, FileText } from 'lucide-react';
import type { ActiveTab, Atelier, Lesson, School, Student } from '../types';
import {
  filterLessonsForStudent,
  formatTargetGroupLabel,
  getAvatarEmoji,
  getRobotixLevel,
} from '../utils/robotixLogic';

interface HomeViewProps {
  student: Student | null;
  school: School | null;
  lessons: Lesson[];
  ateliers: Atelier[];
  isProfMode: boolean;
  onNavigate: (tab: ActiveTab) => void;
  onOpenLessonFromHome: (lesson: Lesson) => void;
}

export function HomeView({
  student,
  school,
  lessons,
  ateliers,
  isProfMode,
  onNavigate,
  onOpenLessonFromHome,
}: HomeViewProps) {
  const [heroErr, setHeroErr] = useState(false);

  const publishedAteliers = ateliers.filter((a) => a.statut === 'publie');
  const featuredAtelier =
    publishedAteliers.find((a) => a.projetSemaine) ?? publishedAteliers[0] ?? null;

  const studentLessons =
    student && !isProfMode
      ? filterLessonsForStudent(lessons, student, school?.codeEcole).filter(
          (l) => l.statut === 'publie'
        )
      : student
        ? filterLessonsForStudent(lessons, student, school?.codeEcole)
        : lessons.slice(0, 4);

  const levelInfo = getRobotixLevel(student?.points ?? 0);

  return (
    <div className="space-y-8">
      {/* Hero section 2-column balanced split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <p className="text-sm font-semibold text-blue-600 mb-2">
              {school ? `🏫 ${school.nomEcole}` : '🇲🇦 École Primaire ROBOTIX'}
              {student ? ` · ${student.classe} · ${student.groupe}` : ''}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 leading-tight mb-4">
              {student
                ? `Bonjour ${student.prenom} ${getAvatarEmoji(student.avatar)} ! Prêt pour une nouvelle mission ?`
                : 'Bienvenue dans ton laboratoire ROBOTIX ! 🤖'}
            </h1>
            <p className="text-slate-600 text-base leading-relaxed max-w-xl mb-6">
              Découvre les secrets de la robotique et de Scratch, réussis tes défis pour gagner
              des médailles 🥇 et partage tes inventions dans la galerie des Ateliers !
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('lecons')}
              className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm transition-colors flex items-center gap-2 whitespace-nowrap shadow-sm"
            >
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              <span>Explorer mes Leçons</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('scratch')}
              className="px-5 py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm transition-colors flex items-center gap-2 whitespace-nowrap shadow-sm"
            >
              <span aria-hidden="true">🐱</span>
              <span>Studio Scratch</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('ateliers')}
              className="px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <Wrench className="w-4 h-4" aria-hidden="true" />
              <span>Voir les Ateliers</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 overflow-hidden flex items-center justify-center min-h-[240px]">
          {!heroErr ? (
            <img
              src="/src/assets/images/hero_robotix_classroom_1796152914851.jpg"
              alt="Classe de robotique et programmation Scratch ROBOTIX"
              referrerPolicy="no-referrer"
              onError={() => setHeroErr(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="p-8 text-center">
              <div className="text-6xl mb-2">🤖🧩</div>
              <p className="font-display font-bold text-blue-700">ROBOTIX Maroc</p>
            </div>
          )}
        </div>
      </section>

      {/* Bandeau Progression Élève (si élève actif) */}
      {student && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-3xl shrink-0">
              {levelInfo.emoji}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-slate-500">Mon niveau actuel</p>
              <p className="font-display text-lg font-extrabold text-slate-900 truncate">
                {levelInfo.nom}
              </p>
              <div className="mt-2 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600 rounded-full transition-all duration-300"
                  style={{ width: `${levelInfo.progressPercent}%` }}
                />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Points Robotix</p>
              <p className="font-display text-3xl font-extrabold text-blue-600 tabular-nums mt-0.5">
                {student.points} <span className="text-base font-semibold text-slate-500">pts</span>
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {levelInfo.nextThreshold
                  ? `Encore ${levelInfo.pointsToNext} pts pour monter !`
                  : 'Niveau maximum atteint 👑'}
              </p>
            </div>
            <span className="text-4xl" aria-hidden="true">
              ⚡
            </span>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('profil')}
            className="bg-white hover:bg-slate-50 rounded-2xl border border-slate-200 p-5 flex items-center justify-between text-left transition-colors"
          >
            <div>
              <p className="text-xs font-medium text-slate-500">Mes Badges gagnés</p>
              <p className="font-display text-3xl font-extrabold text-amber-600 tabular-nums mt-0.5">
                {student.badges.length}
              </p>
              <p className="text-xs text-blue-600 font-semibold mt-1 inline-flex items-center gap-1">
                <span>Voir ma collection</span>
                <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
              </p>
            </div>
            <span className="text-4xl" aria-hidden="true">
              🏅
            </span>
          </button>
        </section>
      )}

      {/* Section double : Leçons de ma classe + Projet de la semaine */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6">
          <div className="flex items-center justify-between gap-4 mb-5">
            <h2 className="font-display text-xl font-extrabold text-slate-900">
              {student
                ? `📚 Leçons de ${student.classe} - ${student.groupe}`
                : '📚 Dernières Leçons'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('lecons')}
              className="text-sm font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap"
            >
              Tout voir →
            </button>
          </div>

          {studentLessons.length === 0 ? (
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 text-center">
              <div className="text-4xl mb-2">📖</div>
              <p className="font-semibold text-slate-800">
                Aucune leçon publiée pour le moment
              </p>
              <p className="text-sm text-slate-500 mt-1">
                Ton Professeur prépare tes prochaines aventures Scratch et robotique !
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {studentLessons.slice(0, 4).map((lesson) => (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => onOpenLessonFromHome(lesson)}
                  className="w-full text-left p-4 rounded-2xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 transition-colors flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 truncate">{lesson.titre}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {lesson.classe} · {formatTargetGroupLabel(lesson.groupe)} · Résumé, Exercice &amp; Évaluation
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="font-display text-xl font-extrabold text-slate-900 flex items-center gap-2">
                <Star className="w-5 h-5 text-amber-500 fill-amber-400" aria-hidden="true" />
                <span>Projet de la semaine</span>
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('ateliers')}
                className="text-sm font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap"
              >
                Galerie →
              </button>
            </div>

            {featuredAtelier ? (
              <div>
                <div className="rounded-2xl overflow-hidden bg-slate-100 aspect-[16/10] mb-4 border border-slate-200">
                  {featuredAtelier.photo_URL ? (
                    <img
                      src={featuredAtelier.photo_URL}
                      alt={featuredAtelier.titre}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-blue-50 to-indigo-100 flex flex-col items-center justify-center p-4 text-center">
                      <FileText className="w-10 h-10 text-blue-600 mb-1.5" aria-hidden="true" />
                      <p className="text-xs font-bold text-slate-700 truncate max-w-full">
                        {featuredAtelier.fichier_nom || 'Fichier du projet'}
                      </p>
                    </div>
                  )}
                </div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  {featuredAtelier.titre}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Par {featuredAtelier.prenom} {featuredAtelier.nom} · {featuredAtelier.classe} ·{' '}
                  {featuredAtelier.groupe}
                </p>
                <p className="text-sm text-slate-600 mt-2 line-clamp-2">
                  {featuredAtelier.description}
                </p>
                <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-rose-600">
                  <Heart className="w-4 h-4 fill-rose-500" aria-hidden="true" />
                  <span className="tabular-nums">{featuredAtelier.likes} J&apos;aime</span>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 text-center">
                <div className="text-4xl mb-2">🔧✨</div>
                <p className="font-semibold text-slate-800">
                  Sois le premier à publier ton projet !
                </p>
                <p className="text-sm text-slate-500 mt-1 mb-4">
                  Prends en photo ton robot ou ton jeu Scratch et partage-le dans les Ateliers.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('ateliers')}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors"
                >
                  Aller aux Ateliers
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
