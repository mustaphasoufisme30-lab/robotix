import { GameShell } from './engine/GameShell';
import type { GameSlug } from './engine/types';
import { DiscoverComputerGame } from './DiscoverComputerGame';
import { QuizInformatiqueGame } from './QuizInformatiqueGame';
import { ScratchDefisGame } from './ScratchDefisGame';
import { RoboticsDefisGame } from './RoboticsDefisGame';
import { TypingGame } from './TypingGame';
import { LogicAlgoGame } from './LogicAlgoGame';

interface PrimaireGameRouterProps {
  gameId: GameSlug;
  studentId?: string | null;
  onExitToHub: () => void;
}

interface GameThemeMeta {
  title: string;
  briefing: string;
  mascot: string;
  controlHint: string;
  headerGradient: string;
  accentButton: string;
  accentSoftBg: string;
  accentBorder: string;
  accentText: string;
}

const GAME_META: Record<GameSlug, GameThemeMeta> = {
  'decouvrir-ordinateur': {
    title: '1 - Découvrir l’ordinateur',
    briefing: 'Glisse ou touche chaque composant pour le poser au bon endroit !',
    mascot: '🖥️',
    controlHint: 'Glisse-dépose ou touche une pièce puis son emplacement.',
    headerGradient: 'from-[#1D4ED8] via-[#2563EB] to-[#3B82F6]',
    accentButton: 'bg-blue-600 hover:bg-blue-500 shadow-blue-600/30',
    accentSoftBg: 'bg-blue-50',
    accentBorder: 'border-blue-300',
    accentText: 'text-blue-900',
  },
  'quiz-informatique': {
    title: '2 - Quiz informatique',
    briefing: 'Réponds aux questions malines et allume ta série d’étoiles !',
    mascot: '💡',
    controlHint: 'Touche la bonne réponse · Indice 50/50 disponible en haut.',
    headerGradient: 'from-[#047857] via-[#059669] to-[#10B981]',
    accentButton: 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-600/30',
    accentSoftBg: 'bg-emerald-50',
    accentBorder: 'border-emerald-300',
    accentText: 'text-emerald-900',
  },
  'defis-scratch': {
    title: '3 - Défis Scratch',
    briefing: 'Assemble les blocs colorés pour guider le chat vers toutes les étoiles !',
    mascot: '🐱',
    controlHint: 'Ajoute des blocs dans le programme puis appuie sur Lancer.',
    headerGradient: 'from-[#C2410C] via-[#EA580C] to-[#F97316]',
    accentButton: 'bg-orange-500 hover:bg-orange-400 shadow-orange-500/30',
    accentSoftBg: 'bg-orange-50',
    accentBorder: 'border-orange-300',
    accentText: 'text-orange-900',
  },
  'defis-robotique': {
    title: '4 - Défis de robotique',
    briefing: 'Programme le robot pour récolter l’énergie et rejoindre la borne verte !',
    mascot: '🤖',
    controlHint: 'Utilise Avancer, Gauche, Droite, Turbo ×2 et Indice pour tracer le chemin.',
    headerGradient: 'from-[#6D28D9] via-[#7C3AED] to-[#8B5CF6]',
    accentButton: 'bg-purple-600 hover:bg-purple-500 shadow-purple-600/30',
    accentSoftBg: 'bg-purple-50',
    accentBorder: 'border-purple-300',
    accentText: 'text-purple-900',
  },
  dactylographie: {
    title: '5 - Dactylographie',
    briefing: 'Tape vite et bien les lettres pour faire éclater les ballons !',
    mascot: '🎈',
    controlHint: 'Clavier de l’ordinateur ou clavier tactile géant à l’écran.',
    headerGradient: 'from-[#0F766E] via-[#0D9488] to-[#14B8A6]',
    accentButton: 'bg-teal-600 hover:bg-teal-500 shadow-teal-600/30',
    accentSoftBg: 'bg-teal-50',
    accentBorder: 'border-teal-300',
    accentText: 'text-teal-900',
  },
  'logique-algorithmes': {
    title: '6 - Logique et algorithmes',
    briefing: 'Observe les suites, ordonne les étapes et résous les règles SI / ALORS !',
    mascot: '🧩',
    controlHint: 'Choisis ou classe les cartes calmement : zéro stress, essais illimités !',
    headerGradient: 'from-[#3730A3] via-[#4338CA] to-[#6366F1]',
    accentButton: 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-600/30',
    accentSoftBg: 'bg-indigo-50',
    accentBorder: 'border-indigo-300',
    accentText: 'text-indigo-900',
  },
};

export function PrimaireGameRouter({
  gameId,
  studentId = null,
  onExitToHub,
}: PrimaireGameRouterProps) {
  const meta = GAME_META[gameId];

  return (
    <GameShell
      gameId={gameId}
      title={meta.title}
      briefingSentence={meta.briefing}
      headerGradientClass={meta.headerGradient}
      accentButtonClass={meta.accentButton}
      accentSoftBgClass={meta.accentSoftBg}
      accentBorderClass={meta.accentBorder}
      accentTextClass={meta.accentText}
      mascotEmoji={meta.mascot}
      controlHint={meta.controlHint}
      studentId={studentId}
      onExitToHub={onExitToHub}
    >
      {(playProps) => {
        switch (gameId) {
          case 'decouvrir-ordinateur':
            return <DiscoverComputerGame {...playProps} />;
          case 'quiz-informatique':
            return <QuizInformatiqueGame {...playProps} />;
          case 'defis-scratch':
            return <ScratchDefisGame {...playProps} />;
          case 'defis-robotique':
            return <RoboticsDefisGame {...playProps} />;
          case 'dactylographie':
            return <TypingGame {...playProps} />;
          case 'logique-algorithmes':
            return <LogicAlgoGame {...playProps} />;
        }
      }}
    </GameShell>
  );
}
