import {
  bool,
  cap,
  cBlock,
  cElse,
  clr,
  drop,
  flag,
  hat,
  num,
  rep,
  stack,
  str,
  txt,
  type ScratchBlockNode,
} from '../utils/scratchBlocks';

export interface ScratchModuleTopic {
  title: string;
  explanation: string;
}

export type ScratchIllustrationId =
  | 'interface'
  | 'coordinates'
  | 'costumes'
  | 'events'
  | 'loops'
  | 'conditions'
  | 'variables'
  | 'sensors'
  | 'lists_messages'
  | 'projects';

export interface ScratchCourseModule {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  durationLabel: string;
  accentHex: string;
  illustrationId: ScratchIllustrationId;
  objectives: string[];
  topics: ScratchModuleTopic[];
  exampleTitle: string;
  exampleCaption: string;
  exampleScripts: ScratchBlockNode[][];
  steps: string[];
  applicationExercise: {
    title: string;
    prompt: string;
  };
  correction: {
    explanationSteps: string[];
    scripts: ScratchBlockNode[][];
  };
}

export type ScratchExerciseLevel = 'debutant' | 'intermediaire' | 'avance';

export interface ScratchCorrectedExercise {
  id: string;
  number: number;
  title: string;
  level: ScratchExerciseLevel;
  levelLabel: string;
  objective: string;
  statement: string;
  instructions: string[];
  correctionScripts: ScratchBlockNode[][];
  pedagogicalExplanation: string[];
  expectedResult: string;
}

export const SCRATCH_LEVEL_META: Record<
  ScratchExerciseLevel,
  { id: ScratchExerciseLevel; title: string; subtitle: string; badgeClass: string; colorRgb: [number, number, number] }
> = {
  debutant: {
    id: 'debutant',
    title: 'Niveau 1 : Débutant',
    subtitle: 'Premiers déplacements, rotations, dialogues et animations',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    colorRgb: [16, 185, 129],
  },
  intermediaire: {
    id: 'intermediaire',
    title: 'Niveau 2 : Intermédiaire',
    subtitle: 'Contrôle clavier, variables de score et détection de collisions',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    colorRgb: [217, 119, 6],
  },
  avance: {
    id: 'avance',
    title: 'Niveau 3 : Avancé',
    subtitle: 'Jeux complets : labyrinthe, collecte de points et gestion des vies',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
    colorRgb: [124, 58, 237],
  },
};

export const SCRATCH_COURSE_MODULES: ScratchCourseModule[] = [
  {
    id: 'module-1',
    number: 1,
    title: 'Découvrir Scratch',
    subtitle: 'Interface, scène, lutins et premiers blocs colorés',
    durationLabel: '15 min',
    accentHex: '#FFBF00',
    illustrationId: 'interface',
    objectives: [
      'Comprendre ce qu’est la programmation visuelle par blocs avec Scratch.',
      'Repérer les 4 zones principales de l’interface Scratch.',
      'Savoir créer un projet et ajouter un lutin sur la scène.',
      'Assembler un premier petit programme fonctionnel avec le drapeau vert.',
    ],
    topics: [
      {
        title: 'Qu’est-ce que Scratch ?',
        explanation:
          'Scratch est un langage de programmation créé pour les jeunes codeurs. Au lieu d’écrire des lignes compliquées au clavier, tu assembles des blocs colorés comme des pièces de puzzle pour créer des histoires, des animations et des jeux vidéo.',
      },
      {
        title: 'Présentation de l’interface',
        explanation:
          'L’écran de Scratch est divisé en zones claires : à gauche se trouve la palette des blocs classés par couleurs ; au centre, la zone de scripts où tu assembles tes blocs ; à droite en haut, la Scène où ton programme s’anime ; et en bas à droite, la liste des lutins et des arrière-plans.',
      },
      {
        title: 'Créer un compte et ouvrir un projet',
        explanation:
          'Sur scratch.mit.edu ou dans TurboWarp (notre Studio Scratch Robotix), clique sur « Créer » pour ouvrir un nouveau projet vierge. Pense à donner un titre clair à ton projet en haut de l’écran et à l’enregistrer régulièrement.',
      },
      {
        title: 'Découvrir la scène et les lutins (Sprites)',
        explanation:
          'La Scène est le théâtre de ton projet (480 pas de large sur 360 pas de haut). Les personnages et objets qui bougent s’appellent des lutins (Sprites). Par défaut, le célèbre chat Scratch est déjà présent au centre.',
      },
      {
        title: 'Comprendre les blocs de programmation',
        explanation:
          'Chaque couleur correspond à une famille : Bleu pour le Mouvement, Violet pour l’Apparence, Rose pour le Son, Jaune pour les Événements, Orange pour le Contrôle, Bleu clair pour les Capteurs, Vert pour les Opérateurs et Orange foncé pour les Variables.',
      },
    ],
    exampleTitle: 'Ton premier script de bienvenue',
    exampleCaption:
      'Quand on clique sur le drapeau vert, le chat salue la classe puis avance doucement.',
    exampleScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('looks', txt('dire'), str('Bonjour Robotix !'), txt('pendant'), num(2), txt('secondes')),
        stack('motion', txt('avancer de'), num(50), txt('pas')),
      ],
    ],
    steps: [
      'Ouvre Scratch ou le Studio Scratch et observe le chat sur la scène à droite.',
      'Clique sur la catégorie jaune « Événements » et glisse le bloc « quand drapeau vert est cliqué » dans la zone de script.',
      'Clique sur la catégorie violette « Apparence », puis attache « dire Bonjour pendant 2 secondes » juste en dessous.',
      'Ajoute enfin un bloc bleu « avancer de 50 pas » et clique sur le drapeau vert pour tester.',
    ],
    applicationExercise: {
      title: 'Mini-défi du premier jour',
      prompt:
        'Crée un script où le chat dit « Je m’appelle Scratch ! » pendant 2 secondes, avance de 80 pas, puis dit « À bientôt ! » pendant 1 seconde.',
    },
    correction: {
      explanationSteps: [
        'On commence toujours par le chapeau jaune « quand drapeau vert est cliqué » pour lancer le script.',
        'On place la première bulle de dialogue (2 secondes) pour laisser le temps de lire.',
        'On insère ensuite le bloc bleu « avancer de 80 pas ».',
        'On termine par la deuxième bulle « À bientôt ! » pendant 1 seconde.',
      ],
      scripts: [
        [
          hat('events', txt('quand'), flag(), txt('est cliqué')),
          stack('looks', txt('dire'), str('Je m’appelle Scratch !'), txt('pendant'), num(2), txt('secondes')),
          stack('motion', txt('avancer de'), num(80), txt('pas')),
          stack('looks', txt('dire'), str('À bientôt !'), txt('pendant'), num(1), txt('secondes')),
        ],
      ],
    },
  },
  {
    id: 'module-2',
    number: 2,
    title: 'Les mouvements',
    subtitle: 'Avancer, tourner, repère X/Y et boucles de déplacement',
    durationLabel: '20 min',
    accentHex: '#4C97FF',
    illustrationId: 'coordinates',
    objectives: [
      'Déplacer un lutin vers l’avant ou vers l’arrière en pas.',
      'Faire pivoter un lutin à droite ou à gauche avec des degrés.',
      'Comprendre les coordonnées X (horizontal) et Y (vertical) de la scène.',
      'Utiliser une boucle pour tracer une figure géométrique ou marcher.',
    ],
    topics: [
      {
        title: 'Déplacer un personnage',
        explanation:
          'Les blocs bleus de la famille Mouvement contrôlent la position et l’orientation du lutin. Chaque mouvement est instantané, sauf le bloc « glisser » qui montre le trajet fluide.',
      },
      {
        title: 'Avancer et reculer',
        explanation:
          'Le bloc « avancer de 10 pas » fait marcher le personnage dans la direction où il regarde. Pour reculer, il suffit d’écrire un nombre négatif comme « avancer de -10 pas » !',
      },
      {
        title: 'Tourner à droite et à gauche',
        explanation:
          'Les blocs « tourner ↻ de 15 degrés » et « tourner ↺ de 15 degrés » font pivoter le lutin. Un tour complet vaut 360 degrés, et un angle droit (pour un carré) vaut 90 degrés.',
      },
      {
        title: 'Modifier les coordonnées X et Y',
        explanation:
          'Sur la scène Scratch, le centre exact est x: 0, y: 0. X va de -240 (gauche) à +240 (droite). Y va de -180 (bas) à +180 (haut). « aller à x: 0 y: 0 » replace toujours ton héros au centre.',
      },
      {
        title: 'Utiliser les boucles de déplacement',
        explanation:
          'Pour faire un carré ou marcher longtemps sans empiler 20 fois les mêmes blocs, combine « avancer » et « tourner » dans une boucle « répéter 4 fois ».',
      },
    ],
    exampleTitle: 'Déplacement précis en forme de carré',
    exampleCaption:
      'Le lutin se place au centre (0, 0), s’oriente à droite (90°), puis effectue 4 côtés identiques.',
    exampleScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('motion', txt('aller à x:'), num(0), txt('y:'), num(0)),
        stack('motion', txt('s’orienter à'), num(90)),
        cBlock(
          'control',
          [txt('répéter'), num(4), txt('fois')],
          [
            stack('motion', txt('avancer de'), num(80), txt('pas')),
            stack('motion', txt('tourner ↻ de'), num(90), txt('degrés')),
            stack('control', txt('attendre'), num(0.4), txt('secondes')),
          ]
        ),
      ],
    ],
    steps: [
      'Place le lutin au centre avec « aller à x: 0 y: 0 » et « s’orienter à 90 » au début du script.',
      'Glisse une boucle orange « répéter 4 fois ».',
      'Place à l’intérieur « avancer de 80 pas », « tourner ↻ de 90 degrés » et « attendre 0.4 secondes ».',
      'Lance le drapeau vert et observe le parcours en carré.',
    ],
    applicationExercise: {
      title: 'Aller-retour sur la scène',
      prompt:
        'Place ton lutin à gauche en x: -150, y: 0. Fais-le glisser en 1 seconde vers x: 150, y: 0, puis reculer de 150 pas.',
    },
    correction: {
      explanationSteps: [
        'On fixe la position de départ à gauche : x = -150, y = 0.',
        'On utilise « glisser en 1 secondes à x: 150 y: 0 » pour traverser toute la scène en douceur.',
        'On utilise un nombre négatif (-150 pas) pour reculer vers le centre.',
      ],
      scripts: [
        [
          hat('events', txt('quand'), flag(), txt('est cliqué')),
          stack('motion', txt('aller à x:'), num(-150), txt('y:'), num(0)),
          stack('motion', txt('glisser en'), num(1), txt('secondes à x:'), num(150), txt('y:'), num(0)),
          stack('motion', txt('avancer de'), num(-150), txt('pas')),
        ],
      ],
    },
  },
  {
    id: 'module-3',
    number: 3,
    title: 'Apparence et costumes',
    subtitle: 'Costumes, arrière-plans, personnages et bulles de dialogue',
    durationLabel: '20 min',
    accentHex: '#9966FF',
    illustrationId: 'costumes',
    objectives: [
      'Changer le costume d’un lutin pour simuler une action (marche, vol, joie).',
      'Modifier l’arrière-plan de la scène selon l’histoire.',
      'Ajouter de nouveaux personnages depuis la bibliothèque Scratch.',
      'Afficher des bulles de dialogue ou de pensée et animer un personnage.',
    ],
    topics: [
      {
        title: 'Modifier les costumes',
        explanation:
          'Un même lutin possède souvent plusieurs dessins appelés « costumes » (onglet Costumes en haut à gauche). Le bloc violet « costume suivant » passe d’un dessin à l’autre pour créer le mouvement des jambes ou des ailes.',
      },
      {
        title: 'Changer l’arrière-plan',
        explanation:
          'L’arrière-plan est le décor de la scène (école, espace, forêt, stade). Avec « basculer sur l’arrière-plan [ ] », tu peux changer de lieu quand ton héros change de niveau !',
      },
      {
        title: 'Ajouter des personnages',
        explanation:
          'En bas à droite, clique sur l’icône bleue du petit chat « Choisir un sprite » pour ajouter des amis, des animaux, des étoiles ou des obstacles.',
      },
      {
        title: 'Utiliser les bulles de dialogue',
        explanation:
          'Les blocs « dire [ ] pendant ( ) secondes » affichent une bulle de parole, tandis que « penser à [ ] pendant ( ) secondes » affiche une bulle de réflexion avec de petits nuages.',
      },
      {
        title: 'Créer des animations simples',
        explanation:
          'En alternant « costume suivant », un petit déplacement et une courte pause (« attendre 0.15 secondes »), ton personnage prend vie de manière très fluide.',
      },
    ],
    exampleTitle: 'Scène animée avec changement de décor',
    exampleCaption:
      'Le personnage choisit le décor « École », parle à l’élève puis marche en changeant de costume.',
    exampleScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('looks', txt('basculer sur l’arrière-plan'), drop('École')),
        stack('looks', txt('dire'), str('En route pour la classe !'), txt('pendant'), num(2), txt('secondes')),
        cBlock(
          'control',
          [txt('répéter'), num(8), txt('fois')],
          [
            stack('looks', txt('costume suivant')),
            stack('motion', txt('avancer de'), num(15), txt('pas')),
            stack('control', txt('attendre'), num(0.15), txt('secondes')),
          ]
        ),
      ],
    ],
    steps: [
      'Ajoute un arrière-plan « École » ou « Parc » depuis le bouton en bas à droite.',
      'Place le bloc « basculer sur l’arrière-plan » au démarrage.',
      'Ajoute une bulle « dire » puis une boucle « répéter 8 fois ».',
      'Mets « costume suivant », « avancer de 15 pas » et « attendre 0.15 secondes » dans la boucle.',
    ],
    applicationExercise: {
      title: 'Histoire du robot penseur',
      prompt:
        'Fais apparaître ton lutin, fais-le penser à « Où est mon livre ? » pendant 2 secondes, change son costume et fais-le dire « Le voilà ! ».',
    },
    correction: {
      explanationSteps: [
        'On s’assure que le lutin est visible avec « montrer ».',
        'On utilise le bloc « penser à ... pendant 2 secondes » pour sa réflexion.',
        'On change son expression avec « costume suivant » puis on affiche « Le voilà ! ».',
      ],
      scripts: [
        [
          hat('events', txt('quand'), flag(), txt('est cliqué')),
          stack('looks', txt('montrer')),
          stack('looks', txt('penser à'), str('Où est mon livre ?'), txt('pendant'), num(2), txt('secondes')),
          stack('looks', txt('costume suivant')),
          stack('looks', txt('dire'), str('Le voilà !'), txt('pendant'), num(2), txt('secondes')),
        ],
      ],
    },
  },
  {
    id: 'module-4',
    number: 4,
    title: 'Sons et événements',
    subtitle: 'Drapeau vert, clavier, clics et synchronisation audio',
    durationLabel: '20 min',
    accentHex: '#CF63CF',
    illustrationId: 'events',
    objectives: [
      'Ajouter et jouer des sons depuis la bibliothèque Scratch.',
      'Déclencher des scripts avec le drapeau vert, le clavier ou la souris.',
      'Comprendre la différence entre « jouer le son » et « jouer le son jusqu’au bout ».',
      'Synchroniser un son avec une animation visuelle.',
    ],
    topics: [
      {
        title: 'Ajouter des sons',
        explanation:
          'Dans l’onglet « Sons », choisis un bruitage ou une musique (Miaou, Pop, Applaudissements, Laser). Les blocs roses « jouer le son [ ] » déclenchent le son choisi.',
      },
      {
        title: 'Démarrer un programme avec le drapeau vert',
        explanation:
          'Le bloc « quand drapeau vert est cliqué » initialise tout le jeu : position de départ, costume initial et musique de fond.',
      },
      {
        title: 'Utiliser les événements clavier',
        explanation:
          'Le bloc « quand la touche [espace] est pressée » lance une action instantanée dès que le joueur appuie sur une touche (Espace, flèches, lettres).',
      },
      {
        title: 'Détecter les clics',
        explanation:
          'Avec « quand ce lutin est cliqué », un personnage réagit directement quand l’élève clique ou touche l’écran dessus !',
      },
      {
        title: 'Synchroniser les sons et les animations',
        explanation:
          'Astuce importante : utilise « jouer le son [Miaou] » (sans attendre la fin) si tu veux que le lutin saute EN MÊME TEMPS que le son. Utilise « jusqu’au bout » si le programme doit attendre la fin de la phrase audio.',
      },
    ],
    exampleTitle: 'Lutin interactif au clic et au clavier',
    exampleCaption:
      'Deux déclencheurs travaillent ensemble : au clic, le chat miaule et saute ; avec Espace, il tourne.',
    exampleScripts: [
      [
        hat('events', txt('quand ce lutin est cliqué')),
        stack('sound', txt('jouer le son'), drop('Miaou')),
        stack('looks', txt('dire'), str('Miaou !'), txt('pendant'), num(1), txt('secondes')),
      ],
      [
        hat('events', txt('quand la touche'), drop('espace'), txt('est pressée')),
        stack('sound', txt('jouer le son'), drop('Pop')),
        stack('motion', txt('ajouter'), num(40), txt('à y')),
        stack('control', txt('attendre'), num(0.25), txt('secondes')),
        stack('motion', txt('ajouter'), num(-40), txt('à y')),
      ],
    ],
    steps: [
      'Ouvre l’onglet Sons pour vérifier que les sons « Miaou » et « Pop » sont présents.',
      'Crée un premier bloc chapeau « quand ce lutin est cliqué » et ajoute le son « Miaou ».',
      'Crée un second script avec « quand la touche espace est pressée » pour faire sauter le lutin (y +40 puis y -40) en jouant « Pop ».',
      'Teste en cliquant sur le chat puis en appuyant sur la barre Espace !',
    ],
    applicationExercise: {
      title: 'Instrument de musique clavier',
      prompt:
        'Programme le lutin pour qu’il change de couleur et joue le son « Pop » quand on appuie sur la touche [a], et revienne à son apparence normale avec le drapeau vert.',
    },
    correction: {
      explanationSteps: [
        'Le drapeau vert réinitialise les effets graphiques (« annuler les effets graphiques »).',
        'La touche [a] joue le son « Pop » puis applique « ajouter 25 à l’effet couleur ».',
      ],
      scripts: [
        [
          hat('events', txt('quand'), flag(), txt('est cliqué')),
          stack('looks', txt('annuler les effets graphiques')),
        ],
        [
          hat('events', txt('quand la touche'), drop('a'), txt('est pressée')),
          stack('sound', txt('jouer le son'), drop('Pop')),
          stack('looks', txt('ajouter'), num(25), txt('à l’effet'), drop('couleur')),
        ],
      ],
    },
  },
  {
    id: 'module-5',
    number: 5,
    title: 'Les boucles',
    subtitle: 'Répéter N fois, répéter indéfiniment et animations fluides',
    durationLabel: '20 min',
    accentHex: '#FFAB19',
    illustrationId: 'loops',
    objectives: [
      'Différencier une boucle finie (« répéter 10 fois ») d’une boucle infinie (« répéter indéfiniment »).',
      'Éviter la duplication inutile de blocs dans un script.',
      'Créer une patrouille automatique avec rebond sur les bords.',
    ],
    topics: [
      {
        title: 'Répéter un bloc',
        explanation:
          'La boucle orange « répéter (10) fois » exécute les blocs situés à l’intérieur un nombre exact de fois. Une fois le compte terminé, le programme passe au bloc suivant.',
      },
      {
        title: 'Répéter indéfiniment',
        explanation:
          'La boucle « répéter indéfiniment » tourne sans jamais s’arrêter tant que le jeu fonctionne (jusqu’au bouton Stop rouge). Elle est indispensable pour les animations continues et les jeux vidéo.',
      },
      {
        title: 'Utiliser les boucles pour créer des animations',
        explanation:
          'Associer « avancer », « costume suivant » et « rebondir si le bord est atteint » à l’intérieur de « répéter indéfiniment » permet à un personnage de se promener tout seul d’un bout à l’autre de l’écran.',
      },
      {
        title: 'Exercices pratiques',
        explanation:
          'Astuce pro : pense toujours à ajouter « fixer le sens de rotation [gauche-droite] » pour éviter que ton personnage ne marche la tête en bas lorsqu’il rebondit sur un bord !',
      },
    ],
    exampleTitle: 'Marche automatique avec rebond',
    exampleCaption:
      'Le lutin patrouille sans cesse de gauche à droite en restant bien droit.',
    exampleScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('motion', txt('fixer le sens de rotation'), drop('gauche-droite')),
        cBlock(
          'control',
          [txt('répéter indéfiniment')],
          [
            stack('motion', txt('avancer de'), num(8), txt('pas')),
            stack('looks', txt('costume suivant')),
            stack('motion', txt('rebondir si le bord est atteint')),
            stack('control', txt('attendre'), num(0.1), txt('secondes')),
          ]
        ),
      ],
    ],
    steps: [
      'Ajoute « fixer le sens de rotation gauche-droite » sous le drapeau vert.',
      'Place une boucle « répéter indéfiniment ».',
      'Mets dedans : « avancer de 8 pas », « costume suivant », « rebondir si le bord est atteint » et « attendre 0.1 secondes ».',
      'Clique sur le drapeau vert et observe l’animation continue !',
    ],
    applicationExercise: {
      title: 'Clignotement de fête',
      prompt:
        'Fais grandir et rétrécir une étoile 5 fois de suite (+20 puis -20 sur la taille) au démarrage, puis affiche « Prêt ! ».',
    },
    correction: {
      explanationSteps: [
        'On met la taille à 100 % au départ.',
        'Dans « répéter 5 fois », on augmente la taille de 20, on attend 0.2 s, on diminue de -20, et on attend 0.2 s.',
        'Après la boucle (en dessous), on place « dire Prêt ! pendant 2 secondes ».',
      ],
      scripts: [
        [
          hat('events', txt('quand'), flag(), txt('est cliqué')),
          stack('looks', txt('mettre la taille à'), num(100), txt('% de la taille initiale')),
          cBlock(
            'control',
            [txt('répéter'), num(5), txt('fois')],
            [
              stack('looks', txt('ajouter'), num(20), txt('à la taille')),
              stack('control', txt('attendre'), num(0.2), txt('secondes')),
              stack('looks', txt('ajouter'), num(-20), txt('à la taille')),
              stack('control', txt('attendre'), num(0.2), txt('secondes')),
            ]
          ),
          stack('looks', txt('dire'), str('Prêt !'), txt('pendant'), num(2), txt('secondes')),
        ],
      ],
    },
  },
  {
    id: 'module-6',
    number: 6,
    title: 'Conditions et opérateurs',
    subtitle: 'Si... alors, Si... alors... sinon, comparaisons et logique',
    durationLabel: '25 min',
    accentHex: '#59C059',
    illustrationId: 'conditions',
    objectives: [
      'Prendre des décisions dans un programme grâce aux blocs « si... alors » et « si... alors... sinon ».',
      'Utiliser les losanges verts de comparaison (>, <, =) et logiques (et, ou, non).',
      'Tester une condition en continu pour détecter une victoire ou une collision.',
    ],
    topics: [
      {
        title: 'Si... alors',
        explanation:
          'Le bloc « si <condition> alors » exécute les blocs à l’intérieur uniquement lorsque la condition dans le losange est VRAIE. Sinon, il ne fait rien et continue.',
      },
      {
        title: 'Si... alors... sinon',
        explanation:
          'Ce bloc possède deux étages : si la condition est vraie, il exécute le haut ; si elle est fausse, il exécute le bas (« sinon »). C’est parfait pour afficher deux messages différents selon le score !',
      },
      {
        title: 'Les opérateurs de comparaison',
        explanation:
          'Les blocs verts « ( ) > ( ) », « ( ) < ( ) » et « ( ) = ( ) » comparent deux valeurs (par exemple : Score > 10 ou Vies = 0). Leur forme pointue s’emboîte exactement dans le bloc « si ».',
      },
      {
        title: 'Les conditions logiques',
        explanation:
          'Avec « < > et < > », il faut que les DEUX conditions soient vraies. Avec « < > ou < > », il suffit qu’UNE SEULE soit vraie. « non < > » inverse la réponse.',
      },
      {
        title: 'Détection des collisions',
        explanation:
          'En plaçant un capteur losange « touche le [Piège] ? » dans un « si ... alors » à l’intérieur d’une boucle infinie, le jeu réagit immédiatement à chaque contact.',
      },
    ],
    exampleTitle: 'Test automatique de réussite',
    exampleCaption:
      'Si le score dépasse 10, le jeu félicite le joueur et s’arrête ; sinon il l’encourage.',
    exampleScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        cBlock(
          'control',
          [txt('répéter indéfiniment')],
          [
            cElse(
              'control',
              [
                txt('si'),
                bool('operators', rep('variables', txt('score')), txt('>'), num(10)),
                txt('alors'),
              ],
              [
                stack('looks', txt('dire'), str('Bravo ! Niveau réussi !'), txt('pendant'), num(2), txt('secondes')),
                cap('control', txt('stopper'), drop('tout')),
              ],
              [stack('looks', txt('dire'), str('Continue !'))]
            ),
          ]
        ),
      ],
    ],
    steps: [
      'Place une boucle « répéter indéfiniment » pour vérifier la condition en permanence.',
      'Insère un bloc « si ... alors ... sinon » à l’intérieur.',
      'Glisse l’opérateur vert « > » dans le losange avec la variable « score » à gauche et « 10 » à droite.',
      'Remplis les deux branches (réussite en haut, encouragement en bas).',
    ],
    applicationExercise: {
      title: 'Vérifier une collision dangereuse',
      prompt:
        'Écris un script qui teste en continu : si le lutin touche « Fantôme » OU touche le bord, il dit « Attention ! » pendant 1 seconde.',
    },
    correction: {
      explanationSteps: [
        'On utilise l’opérateur logique vert « ou ».',
        'À gauche on met « touche le Fantôme ? », à droite « touche le bord ? ».',
        'On place le bloc « dire Attention ! pendant 1 seconde » dans le « si ... alors ».',
      ],
      scripts: [
        [
          hat('events', txt('quand'), flag(), txt('est cliqué')),
          cBlock(
            'control',
            [txt('répéter indéfiniment')],
            [
              cBlock(
                'control',
                [
                  txt('si'),
                  bool(
                    'operators',
                    bool('sensing', txt('touche le'), drop('Fantôme'), txt('?')),
                    txt('ou'),
                    bool('sensing', txt('touche le'), drop('bord'), txt('?'))
                  ),
                  txt('alors'),
                ],
                [stack('looks', txt('dire'), str('Attention !'), txt('pendant'), num(1), txt('secondes'))]
              ),
            ]
          ),
        ],
      ],
    },
  },
  {
    id: 'module-7',
    number: 7,
    title: 'Variables',
    subtitle: 'Score, vies du personnage et compteur de temps',
    durationLabel: '25 min',
    accentHex: '#FF8C1A',
    illustrationId: 'variables',
    objectives: [
      'Créer une variable et l’afficher sur la scène.',
      'Initialiser et modifier une variable (mettre à 0, ajouter +1 ou -1).',
      'Gérer simultanément un score et un nombre de vies.',
      'Construire un compteur ou chronomètre simple.',
    ],
    topics: [
      {
        title: 'Créer une variable',
        explanation:
          'Une variable est une petite boîte mémoire qui garde un nombre. Dans la catégorie orange foncé « Variables », clique sur « Créer une variable » et nomme-la par exemple « score » ou « vies ».',
      },
      {
        title: 'Modifier une variable',
        explanation:
          'Attention à ne pas confondre ! « mettre [score] à (0) » remplace la valeur (parfait en début de partie), alors que « ajouter (1) à [score] » augmente ou diminue la valeur actuelle.',
      },
      {
        title: 'Afficher un score',
        explanation:
          'Coche la petite case à gauche de ta variable dans la palette pour faire apparaître son joli compteur orange directement en haut de la scène.',
      },
      {
        title: 'Gérer les vies d’un personnage',
        explanation:
          'Initialise « mettre [vies] à (3) » au clic sur le drapeau vert. Chaque fois que le joueur touche un piège, exécute « ajouter (-1) à [vies] ». Quand « vies = 0 », c’est Game Over !',
      },
      {
        title: 'Créer un compteur',
        explanation:
          'Pour un chronomètre de 30 secondes : mets « chrono » à 30, puis répète 30 fois : « attendre 1 secondes » et « ajouter (-1) à [chrono] ».',
      },
    ],
    exampleTitle: 'Gestion du score et des vies',
    exampleCaption:
      'Au départ, Score = 0 et Vies = 3. Quand on touche la pièce, le score augmente de 1.',
    exampleScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('variables', txt('mettre'), drop('score'), txt('à'), num(0)),
        stack('variables', txt('mettre'), drop('vies'), txt('à'), num(3)),
        cBlock(
          'control',
          [txt('répéter indéfiniment')],
          [
            cBlock(
              'control',
              [
                txt('si'),
                bool('sensing', txt('touche le'), drop('Pièce'), txt('?')),
                txt('alors'),
              ],
              [
                stack('variables', txt('ajouter'), num(1), txt('à'), drop('score')),
                stack('sound', txt('jouer le son'), drop('Collect')),
                stack('control', txt('attendre'), num(0.3), txt('secondes')),
              ]
            ),
          ]
        ),
      ],
    ],
    steps: [
      'Crée deux variables : « score » et « vies ».',
      'En haut du script, mets « score » à 0 et « vies » à 3.',
      'Dans la boucle, détecte le contact avec « Pièce » pour ajouter 1 au score.',
      'Ajoute une petite pause de 0.3 seconde pour ne pas compter plusieurs points sur un seul contact.',
    ],
    applicationExercise: {
      title: 'Compte à rebours de 10 secondes',
      prompt:
        'Crée une variable « temps ». Au démarrage, mets-la à 10, puis fais-la descendre de 1 chaque seconde jusqu’à 0 et affiche « Temps écoulé ! ».',
    },
    correction: {
      explanationSteps: [
        'On initialise « mettre temps à 10 ».',
        'On utilise une boucle « répéter 10 fois » contenant « attendre 1 secondes » et « ajouter -1 à temps ».',
        'Juste après la boucle, le lutin dit « Temps écoulé ! ».',
      ],
      scripts: [
        [
          hat('events', txt('quand'), flag(), txt('est cliqué')),
          stack('variables', txt('mettre'), drop('temps'), txt('à'), num(10)),
          cBlock(
            'control',
            [txt('répéter'), num(10), txt('fois')],
            [
              stack('control', txt('attendre'), num(1), txt('secondes')),
              stack('variables', txt('ajouter'), num(-1), txt('à'), drop('temps')),
            ]
          ),
          stack('looks', txt('dire'), str('Temps écoulé !'), txt('pendant'), num(2), txt('secondes')),
        ],
      ],
    },
  },
  {
    id: 'module-8',
    number: 8,
    title: 'Capteurs',
    subtitle: 'Contact, couleur, touches clavier et position de la souris',
    durationLabel: '25 min',
    accentHex: '#5CB1D6',
    illustrationId: 'sensors',
    objectives: [
      'Détecter les collisions entre lutins avec « touche le ... ? ».',
      'Repérer une couleur précise sur la scène (murs de labyrinthe, lave).',
      'Lire l’état des touches du clavier dans une boucle fluide.',
      'Faire suivre le curseur de la souris à un lutin.',
    ],
    topics: [
      {
        title: 'Détection de contact',
        explanation:
          'Le capteur bleu clair « touche le [Lutin] ? » renvoie VRAI dès qu’un pixel de ton personnage touche un autre lutin ou le pointeur de la souris.',
      },
      {
        title: 'Détection de couleur',
        explanation:
          'Avec « couleur [ ] touchée ? », tu peux dessiner les murs d’un labyrinthe en bleu ou une rivière en rouge : si le héros touche cette couleur, il s’arrête ou recule !',
      },
      {
        title: 'Touches du clavier',
        explanation:
          'Utiliser « si <touche [flèche droite] pressée ?> alors » dans une boucle « répéter indéfiniment » offre un déplacement beaucoup plus fluide et rapide que le bloc événement jaune.',
      },
      {
        title: 'Position de la souris',
        explanation:
          'Les blocs ronds « souris x » et « souris y » donnent en direct l’endroit où se trouve le curseur. Idéal pour diriger une raquette de ping-pong ou un vaisseau spatial !',
      },
      {
        title: 'Applications pratiques',
        explanation:
          'On combine souvent clavier + couleur : le joueur avance avec les flèches, mais s’il touche la couleur noire d’un mur, on annule son dernier pas pour qu’il ne traverse jamais le mur.',
      },
    ],
    exampleTitle: 'Déplacement fluide et capteur de couleur',
    exampleCaption:
      'Le joueur bouge à droite avec la flèche ; s’il touche un mur rouge, il retourne au départ.',
    exampleScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        cBlock(
          'control',
          [txt('répéter indéfiniment')],
          [
            cBlock(
              'control',
              [txt('si'), bool('sensing', txt('touche'), drop('flèche droite'), txt('pressée ?')), txt('alors')],
              [stack('motion', txt('ajouter'), num(6), txt('à x'))]
            ),
            cBlock(
              'control',
              [txt('si'), bool('sensing', txt('touche'), drop('flèche gauche'), txt('pressée ?')), txt('alors')],
              [stack('motion', txt('ajouter'), num(-6), txt('à x'))]
            ),
            cBlock(
              'control',
              [txt('si'), bool('sensing', txt('couleur'), clr('#EF4444'), txt('touchée ?')), txt('alors')],
              [stack('motion', txt('aller à x:'), num(-180), txt('y:'), num(0))]
            ),
          ]
        ),
      ],
    ],
    steps: [
      'Ajoute une boucle « répéter indéfiniment ».',
      'Ajoute un « si <touche flèche droite pressée ?> » qui fait « ajouter 6 à x ».',
      'Ajoute un second « si <touche flèche gauche pressée ?> » qui fait « ajouter -6 à x ».',
      'Ajoute un capteur « couleur rouge touchée ? » qui ramène le lutin à x:-180 y:0.',
    ],
    applicationExercise: {
      title: 'Raquette qui suit la souris',
      prompt:
        'Programme une raquette placée en bas de l’écran (y: -140) pour qu’elle suive horizontalement la position X de la souris en permanence.',
    },
    correction: {
      explanationSteps: [
        'On fixe la hauteur y à -140 avec « mettre y à -140 ».',
        'Dans « répéter indéfiniment », on utilise « donner la valeur (souris x) à x ».',
      ],
      scripts: [
        [
          hat('events', txt('quand'), flag(), txt('est cliqué')),
          stack('motion', txt('donner la valeur'), num(-140), txt('à y')),
          cBlock(
            'control',
            [txt('répéter indéfiniment')],
            [stack('motion', txt('donner la valeur'), rep('sensing', txt('souris x')), txt('à x'))]
          ),
        ],
      ],
    },
  },
  {
    id: 'module-9',
    number: 9,
    title: 'Listes et messages',
    subtitle: 'Tableaux d’éléments et communication entre personnages',
    durationLabel: '25 min',
    accentHex: '#FF661A',
    illustrationId: 'lists_messages',
    objectives: [
      'Créer et manipuler une liste (ajouter, supprimer, vider).',
      'Envoyer un message d’un lutin à un autre avec « envoyer à tous ».',
      'Synchroniser une scène de dialogue ou un changement de niveau entre lutins.',
    ],
    topics: [
      {
        title: 'Créer une liste',
        explanation:
          'Alors qu’une variable ne contient qu’une seule information, une liste est un grand classeur qui garde plusieurs éléments dans l’ordre (ex : inventaire, questions de quiz, meilleurs scores).',
      },
      {
        title: 'Ajouter et supprimer des éléments',
        explanation:
          'Utilise « supprimer tout de [sac] » pour vider l’inventaire au début du jeu, puis « ajouter [Clé] à [sac] » quand le joueur ramasse un objet, ou « supprimer l’élément (1) de [sac] » quand il l’utilise.',
      },
      {
        title: 'Utiliser les messages',
        explanation:
          'Les messages permettent à un lutin de prévenir tous les autres d’un événement : par exemple « envoyer à tous [niveau_2] » dès que la porte s’ouvre.',
      },
      {
        title: 'Communiquer entre plusieurs personnages',
        explanation:
          'Le Lutin A exécute « envoyer à tous [à_toi] », et le Lutin B possède le bloc chapeau « quand je reçois [à_toi] ». Ainsi les personnages se répondent sans jamais se couper la parole !',
      },
    ],
    exampleTitle: 'Inventaire et passage de relais par message',
    exampleCaption:
      'Le héros ajoute une étoile à son sac puis envoie un message au deuxième personnage.',
    exampleScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('list', txt('supprimer tout de'), drop('sac')),
        stack('list', txt('ajouter'), str('Étoile d’or'), txt('à'), drop('sac')),
        stack('events', txt('envoyer à tous'), drop('niveau_suivant')),
      ],
      [
        hat('events', txt('quand je reçois'), drop('niveau_suivant')),
        stack('looks', txt('montrer')),
        stack('looks', txt('dire'), str('Bienvenue au niveau 2 !'), txt('pendant'), num(2), txt('secondes')),
      ],
    ],
    steps: [
      'Dans Variables, clique sur « Créer une liste » et nomme-la « sac ».',
      'Sur le premier lutin, vide la liste au départ, ajoute « Étoile d’or » et envoie le message « niveau_suivant ».',
      'Sur le second lutin, démarre avec « quand je reçois niveau_suivant » pour le faire apparaître et parler.',
    ],
    applicationExercise: {
      title: 'Dialogue synchronisé entre deux amis',
      prompt:
        'Lutin 1 dit « Bonjour ! » pendant 2 secondes puis envoie le message « reponse ». Lutin 2 reçoit « reponse » et dit « Salut, on code ensemble ? ».',
    },
    correction: {
      explanationSteps: [
        'Lutin 1 attend la fin de sa bulle de 2 secondes puis envoie le message « reponse ».',
        'Lutin 2 réagit uniquement quand il reçoit « reponse ».',
      ],
      scripts: [
        [
          hat('events', txt('quand'), flag(), txt('est cliqué')),
          stack('looks', txt('dire'), str('Bonjour !'), txt('pendant'), num(2), txt('secondes')),
          stack('events', txt('envoyer à tous'), drop('reponse')),
        ],
        [
          hat('events', txt('quand je reçois'), drop('reponse')),
          stack('looks', txt('dire'), str('Salut, on code ensemble ?'), txt('pendant'), num(2), txt('secondes')),
        ],
      ],
    },
  },
  {
    id: 'module-10',
    number: 10,
    title: 'Projets pratiques',
    subtitle: 'Animation interactive, histoire, labyrinthe, collecte et quiz',
    durationLabel: '30 min',
    accentHex: '#1665E8',
    illustrationId: 'projects',
    objectives: [
      'Combiner mouvements, apparences, boucles, conditions, variables et capteurs dans un vrai projet.',
      'Structurer un jeu complet avec état initial, boucle de jeu et condition de victoire.',
      'Savoir concevoir 5 types de projets classiques sous Scratch.',
    ],
    topics: [
      {
        title: 'Créer une animation interactive',
        explanation:
          'Combine des décors animés et des boutons cliquables (« quand ce lutin est cliqué ») pour déclencher effets visuels, musiques et mouvements à la demande.',
      },
      {
        title: 'Créer une histoire animée',
        explanation:
          'Utilise « basculer sur l’arrière-plan » et les messages (« envoyer à tous [scène_2] ») pour enchaîner plusieurs chapitres avec des dialogues synchronisés entre personnages.',
      },
      {
        title: 'Créer un jeu de labyrinthe',
        explanation:
          'Le joueur se dirige avec les 4 flèches. S’il touche la couleur des murs, il recule ; s’il touche le drapeau d’arrivée, il gagne la partie !',
      },
      {
        title: 'Créer un jeu de collecte de points',
        explanation:
          'Des étoiles ou pommes apparaissent à des positions aléatoires (« aller à position aléatoire »). Chaque capture ajoute +1 au score jusqu’à atteindre l’objectif final.',
      },
      {
        title: 'Créer un jeu de questions-réponses',
        explanation:
          'Le bloc capteur « demander [Quelle est la capitale du Maroc ?] et attendre » stocke la réponse du joueur dans « réponse ». On vérifie avec « si <réponse = Rabat> alors » pour donner un point !',
      },
    ],
    exampleTitle: 'Squelette d’un mini-jeu de questions-réponses & collecte',
    exampleCaption:
      'Exemple combinant question interactive, condition Si/Sinon et score.',
    exampleScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('variables', txt('mettre'), drop('score'), txt('à'), num(0)),
        stack('sensing', txt('demander'), str('Combien fait 5 + 3 ?'), txt('et attendre')),
        cElse(
          'control',
          [
            txt('si'),
            bool('operators', rep('sensing', txt('réponse')), txt('='), num(8)),
            txt('alors'),
          ],
          [
            stack('variables', txt('ajouter'), num(1), txt('à'), drop('score')),
            stack('sound', txt('jouer le son'), drop('Win')),
            stack('looks', txt('dire'), str('Bravo ! Bonne réponse !'), txt('pendant'), num(2), txt('secondes')),
          ],
          [
            stack('looks', txt('dire'), str('Dommage, la réponse était 8.'), txt('pendant'), num(2), txt('secondes')),
          ]
        ),
      ],
    ],
    steps: [
      'Initialise toujours le score et la position de tes lutins au drapeau vert.',
      'Ajoute ta boucle principale (clavier, capteur ou série de questions).',
      'Vérifie le résultat avec « si ... alors ... sinon ».',
      'Affiche un écran ou un message de victoire clair pour féliciter le joueur !',
    ],
    applicationExercise: {
      title: 'Ton premier mini-quiz Scratch',
      prompt:
        'Ajoute une 2e question après la première (« En Scratch, de quelle couleur est le bloc Avancer ? » -> réponse « bleu ») et affiche le score final sur 2.',
    },
    correction: {
      explanationSteps: [
        'On garde l’initialisation « score = 0 » et la première question.',
        'On enchaîne avec « demander ... et attendre » pour la 2e question.',
        'Si « réponse = bleu », on ajoute 1 au score, puis on affiche « Score final : » suivi du score.',
      ],
      scripts: [
        [
          hat('events', txt('quand'), flag(), txt('est cliqué')),
          stack('variables', txt('mettre'), drop('score'), txt('à'), num(0)),
          stack('sensing', txt('demander'), str('Couleur des blocs de mouvement ?'), txt('et attendre')),
          cBlock(
            'control',
            [txt('si'), bool('operators', rep('sensing', txt('réponse')), txt('='), str('bleu')), txt('alors')],
            [stack('variables', txt('ajouter'), num(1), txt('à'), drop('score'))]
          ),
          stack('looks', txt('dire'), rep('variables', txt('score')), txt('pendant'), num(2), txt('secondes')),
        ],
      ],
    },
  },
];

export const SCRATCH_CORRECTED_EXERCISES: ScratchCorrectedExercise[] = [
  {
    id: 'ex-1',
    number: 1,
    title: 'Faire avancer un personnage',
    level: 'debutant',
    levelLabel: 'Niveau 1 : Débutant',
    objective: 'Apprendre à placer un lutin à sa position de départ puis à le faire avancer en pas.',
    statement:
      'Tu veux que le chat Scratch commence tout à gauche de la scène, se tourne vers la droite, puis marche vers le centre en faisant une petite pause entre deux pas.',
    instructions: [
      'Démarre le script avec le bloc « quand drapeau vert est cliqué ».',
      'Replace le personnage à gauche avec « aller à x: -160 y: 0 ».',
      'Utilise une boucle « répéter 10 fois » contenant « avancer de 15 pas » et « attendre 0.1 secondes ».',
      'Termine en faisant dire au chat « Je suis arrivé ! » pendant 2 secondes.',
    ],
    correctionScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('motion', txt('aller à x:'), num(-160), txt('y:'), num(0)),
        stack('motion', txt('s’orienter à'), num(90)),
        cBlock(
          'control',
          [txt('répéter'), num(10), txt('fois')],
          [
            stack('motion', txt('avancer de'), num(15), txt('pas')),
            stack('control', txt('attendre'), num(0.1), txt('secondes')),
          ]
        ),
        stack('looks', txt('dire'), str('Je suis arrivé !'), txt('pendant'), num(2), txt('secondes')),
      ],
    ],
    pedagogicalExplanation: [
      'Le bloc « aller à x: -160 y: 0 » garantit que le chat repart toujours du même point à chaque essai.',
      '« s’orienter à 90 » assure que le personnage regarde bien vers la droite.',
      'La boucle « répéter 10 fois » fait avancer de 10 × 15 = 150 pas de façon fluide grâce à la pause de 0.1 seconde.',
    ],
    expectedResult:
      'Le chat apparaît à gauche, traverse doucement jusqu’au milieu de l’écran (-10, 0) puis affiche la bulle « Je suis arrivé ! ».',
  },
  {
    id: 'ex-2',
    number: 2,
    title: 'Faire tourner un personnage',
    level: 'debutant',
    levelLabel: 'Niveau 1 : Débutant',
    objective: 'Maîtriser la rotation en degrés (tourner à droite et à gauche) avec une boucle.',
    statement:
      'Programme un lutin pour qu’il effectue une pirouette complète sur lui-même puis dessine un virage de 90° à gauche.',
    instructions: [
      'Place le lutin au centre de la scène (x: 0, y: 0) avec une orientation normale de 90°.',
      'Fais-le tourner 12 fois de 30 degrés vers la droite avec une courte pause de 0.08 seconde.',
      'Fais-le ensuite attendre 0.5 seconde puis tourner à gauche de 90 degrés.',
    ],
    correctionScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('motion', txt('aller à x:'), num(0), txt('y:'), num(0)),
        stack('motion', txt('s’orienter à'), num(90)),
        cBlock(
          'control',
          [txt('répéter'), num(12), txt('fois')],
          [
            stack('motion', txt('tourner ↻ de'), num(30), txt('degrés')),
            stack('control', txt('attendre'), num(0.08), txt('secondes')),
          ]
        ),
        stack('control', txt('attendre'), num(0.5), txt('secondes')),
        stack('motion', txt('tourner ↺ de'), num(90), txt('degrés')),
      ],
    ],
    pedagogicalExplanation: [
      'Un tour complet mesure 360 degrés : 12 répétitions × 30 degrés = 360° exacts !',
      'La pause de 0.08 seconde permet à l’œil de bien voir le personnage pivoter progressivement.',
      'Le bloc « tourner ↺ de 90 degrés » le fait ensuite pointer vers le haut (0°).',
    ],
    expectedResult:
      'Le lutin effectue un tour complet fluide sur place au centre de la scène, marque une pause, puis s’oriente vers le haut.',
  },
  {
    id: 'ex-3',
    number: 3,
    title: 'Faire parler un personnage',
    level: 'debutant',
    levelLabel: 'Niveau 1 : Débutant',
    objective: 'Utiliser les bulles de parole, de pensée et les effets sonores pour créer une présentation.',
    statement:
      'Crée une petite présentation où ton personnage accueille les visiteurs, réfléchit un instant puis donne son prénom avec un son joyeux.',
    instructions: [
      'Démarre au clic sur le drapeau vert.',
      'Affiche une bulle « Bonjour les amis ! » pendant 2 secondes.',
      'Affiche une bulle de pensée « Que allons-nous coder aujourd’hui ? » pendant 2 secondes.',
      'Joue le son « Pop » et affiche « Allons-y avec Scratch ! » pendant 2 secondes.',
    ],
    correctionScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('looks', txt('dire'), str('Bonjour les amis !'), txt('pendant'), num(2), txt('secondes')),
        stack('looks', txt('penser à'), str('Qu’allons-nous coder ?'), txt('pendant'), num(2), txt('secondes')),
        stack('sound', txt('jouer le son'), drop('Pop')),
        stack('looks', txt('dire'), str('Allons-y avec Scratch !'), txt('pendant'), num(2), txt('secondes')),
      ],
    ],
    pedagogicalExplanation: [
      'Le bloc « dire ... pendant 2 secondes » met le script en pause pendant la lecture puis efface la bulle automatiquement.',
      'Le bloc « penser à ... » affiche de petits cercles sous la bulle pour montrer une pensée.',
      'Le son « Pop » se joue sans bloquer l’affichage immédiat de la dernière phrase.',
    ],
    expectedResult:
      'Les trois bulles s’enchaînent proprement avec 2 secondes chacune et un son Pop accompagne la réplique finale.',
  },
  {
    id: 'ex-4',
    number: 4,
    title: 'Créer une animation',
    level: 'debutant',
    levelLabel: 'Niveau 1 : Débutant',
    objective: 'Combiner changement de costume, décor et boucle infinie pour animer un personnage.',
    statement:
      'Anime le chat Scratch sur un décor de parc pour qu’il marche en boucle d’un bord à l’autre de l’écran sans jamais se retourner la tête en bas.',
    instructions: [
      'Choisis l’arrière-plan « Parc » au début du script.',
      'Active le mode de rotation « gauche-droite ».',
      'Dans une boucle « répéter indéfiniment », fais avancer de 10 pas, passe au costume suivant, rebondis sur les bords et attends 0.12 seconde.',
    ],
    correctionScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('looks', txt('basculer sur l’arrière-plan'), drop('Parc')),
        stack('motion', txt('fixer le sens de rotation'), drop('gauche-droite')),
        cBlock(
          'control',
          [txt('répéter indéfiniment')],
          [
            stack('motion', txt('avancer de'), num(10), txt('pas')),
            stack('looks', txt('costume suivant')),
            stack('motion', txt('rebondir si le bord est atteint')),
            stack('control', txt('attendre'), num(0.12), txt('secondes')),
          ]
        ),
      ],
    ],
    pedagogicalExplanation: [
      '« fixer le sens de rotation gauche-droite » empêche le lutin de se retrouver la tête à l’envers au demi-tour.',
      '« costume suivant » alterne les deux positions des pattes à chaque pas.',
      '« rebondir si le bord est atteint » fait demi-tour automatiquement contre les murs gauche et droit.',
    ],
    expectedResult:
      'Le chat marche avec un mouvement naturel des pattes dans le décor du parc et fait demi-tour dès qu’il touche un bord.',
  },
  {
    id: 'ex-5',
    number: 5,
    title: 'Contrôler un personnage avec le clavier',
    level: 'intermediaire',
    levelLabel: 'Niveau 2 : Intermédiaire',
    objective: 'Déplacer un lutin dans les 4 directions (haut, bas, gauche, droite) à l’aide des touches fléchées.',
    statement:
      'Tu dois programmer un personnage de jeu vidéo pour que le joueur puisse le déplacer librement partout sur la scène avec les 4 flèches du clavier.',
    instructions: [
      'Place le lutin au centre (x: 0, y: 0) au lancement avec le drapeau vert.',
      'Utilise une boucle « répéter indéfiniment » avec 4 blocs « si <touche ... pressée ?> alors ».',
      'Modifie X (+6 pour droite, -6 pour gauche) et Y (+6 pour haut, -6 pour bas).',
    ],
    correctionScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('motion', txt('aller à x:'), num(0), txt('y:'), num(0)),
        stack('motion', txt('fixer le sens de rotation'), drop('gauche-droite')),
        cBlock(
          'control',
          [txt('répéter indéfiniment')],
          [
            cBlock(
              'control',
              [txt('si'), bool('sensing', txt('touche'), drop('flèche droite'), txt('pressée ?')), txt('alors')],
              [
                stack('motion', txt('s’orienter à'), num(90)),
                stack('motion', txt('ajouter'), num(6), txt('à x')),
              ]
            ),
            cBlock(
              'control',
              [txt('si'), bool('sensing', txt('touche'), drop('flèche gauche'), txt('pressée ?')), txt('alors')],
              [
                stack('motion', txt('s’orienter à'), num(-90)),
                stack('motion', txt('ajouter'), num(-6), txt('à x')),
              ]
            ),
            cBlock(
              'control',
              [txt('si'), bool('sensing', txt('touche'), drop('flèche haut'), txt('pressée ?')), txt('alors')],
              [stack('motion', txt('ajouter'), num(6), txt('à y'))]
            ),
            cBlock(
              'control',
              [txt('si'), bool('sensing', txt('touche'), drop('flèche bas'), txt('pressée ?')), txt('alors')],
              [stack('motion', txt('ajouter'), num(-6), txt('à y'))]
            ),
          ]
        ),
      ],
    ],
    pedagogicalExplanation: [
      'Tester les 4 touches dans une boucle « répéter indéfiniment » rend les mouvements très fluides et autorise même les déplacements en diagonale.',
      'Changer l’orientation à 90° (droite) ou -90° (gauche) permet au personnage de regarder vers la direction où il marche.',
    ],
    expectedResult:
      'Le personnage répond immédiatement aux 4 flèches du clavier et se déplace avec fluidité sur toute la scène.',
  },
  {
    id: 'ex-6',
    number: 6,
    title: 'Créer un compteur de points',
    level: 'intermediaire',
    levelLabel: 'Niveau 2 : Intermédiaire',
    objective: 'Créer, initialiser et incrémenter une variable « score » lors d’une interaction.',
    statement:
      'Crée un mini-jeu de clic rapide : à chaque fois que l’élève clique sur une étoile, il gagne 1 point, l’étoile joue un son et se déplace à un nouvel endroit aléatoire.',
    instructions: [
      'Crée une variable nommée « score » et affiche-la sur la scène.',
      'Au clic sur le drapeau vert, remets « score » à 0.',
      'Quand l’étoile est cliquée, ajoute 1 à « score », joue « Collect » puis va à une position aléatoire.',
    ],
    correctionScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('variables', txt('mettre'), drop('score'), txt('à'), num(0)),
        stack('motion', txt('aller à'), drop('position aléatoire')),
      ],
      [
        hat('events', txt('quand ce lutin est cliqué')),
        stack('variables', txt('ajouter'), num(1), txt('à'), drop('score')),
        stack('sound', txt('jouer le son'), drop('Collect')),
        stack('motion', txt('aller à'), drop('position aléatoire')),
      ],
    ],
    pedagogicalExplanation: [
      'Le premier script prépare la partie en remettant toujours le score à zéro.',
      'Le second script réagit à chaque clic sur le lutin grâce au chapeau « quand ce lutin est cliqué ».',
      '« aller à position aléatoire » déplace aussitôt la cible pour relancer le défi.',
    ],
    expectedResult:
      'Le score démarre à 0. À chaque clic sur l’étoile, le compteur augmente de 1, un son retentit et l’étoile saute ailleurs.',
  },
  {
    id: 'ex-7',
    number: 7,
    title: 'Détecter une collision',
    level: 'intermediaire',
    levelLabel: 'Niveau 2 : Intermédiaire',
    objective: 'Détecter le contact entre un joueur et un obstacle grâce aux capteurs.',
    statement:
      'Un robot avance automatiquement vers la droite. S’il touche un mur ou le lutin « Obstacle », il doit pousser un bip d’alerte, dire « Collision ! » et reculer de 40 pas.',
    instructions: [
      'Place le robot à gauche (x: -160, y: 0) au démarrage.',
      'Dans une boucle « répéter indéfiniment », fais-le avancer de 4 pas.',
      'Ajoute une condition « si <touche le Obstacle ?> alors » pour jouer un son, dire « Collision ! » et reculer de -40 pas.',
    ],
    correctionScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('motion', txt('aller à x:'), num(-160), txt('y:'), num(0)),
        cBlock(
          'control',
          [txt('répéter indéfiniment')],
          [
            stack('motion', txt('avancer de'), num(4), txt('pas')),
            cBlock(
              'control',
              [txt('si'), bool('sensing', txt('touche le'), drop('Obstacle'), txt('?')), txt('alors')],
              [
                stack('sound', txt('jouer le son'), drop('Alert')),
                stack('looks', txt('dire'), str('Collision !'), txt('pendant'), num(1), txt('secondes')),
                stack('motion', txt('avancer de'), num(-40), txt('pas')),
              ]
            ),
          ]
        ),
      ],
    ],
    pedagogicalExplanation: [
      'La boucle teste à chaque image si le lutin touche l’Obstacle.',
      'Quand la collision survient, le recul négatif (-40 pas) dégage le robot pour éviter qu’il reste bloqué contre l’obstacle.',
    ],
    expectedResult:
      'Le robot avance jusqu’à l’obstacle, affiche « Collision ! » avec un signal sonore au contact, puis recule proprement.',
  },
  {
    id: 'ex-8',
    number: 8,
    title: 'Créer un jeu de labyrinthe',
    level: 'avance',
    levelLabel: 'Niveau 3 : Avancé',
    objective: 'Combiner contrôle clavier, détection de couleur pour les murs et arrivée gagnante.',
    statement:
      'Dans un labyrinthe aux murs bleus (#1D4ED8), le joueur démarre en (-190, -130). Il se déplace avec les flèches. S’il touche un mur bleu, il revient au départ. S’il atteint le drapeau « Sortie », il gagne !',
    instructions: [
      'Initialise la position du héros au point de départ (-190, -130).',
      'Programme les 4 flèches dans une boucle « répéter indéfiniment ».',
      'Ajoute une condition sur « couleur #1D4ED8 touchée ? » qui renvoie au départ et joue un son d’erreur.',
      'Ajoute une condition sur « touche le Sortie ? » qui affiche « Bravo, labyrinthe réussi ! » et stoppe le jeu.',
    ],
    correctionScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('motion', txt('aller à x:'), num(-190), txt('y:'), num(-130)),
        cBlock(
          'control',
          [txt('répéter indéfiniment')],
          [
            cBlock(
              'control',
              [txt('si'), bool('sensing', txt('touche'), drop('flèche droite'), txt('pressée ?')), txt('alors')],
              [stack('motion', txt('ajouter'), num(5), txt('à x'))]
            ),
            cBlock(
              'control',
              [txt('si'), bool('sensing', txt('touche'), drop('flèche gauche'), txt('pressée ?')), txt('alors')],
              [stack('motion', txt('ajouter'), num(-5), txt('à x'))]
            ),
            cBlock(
              'control',
              [txt('si'), bool('sensing', txt('touche'), drop('flèche haut'), txt('pressée ?')), txt('alors')],
              [stack('motion', txt('ajouter'), num(5), txt('à y'))]
            ),
            cBlock(
              'control',
              [txt('si'), bool('sensing', txt('touche'), drop('flèche bas'), txt('pressée ?')), txt('alors')],
              [stack('motion', txt('ajouter'), num(-5), txt('à y'))]
            ),
            cBlock(
              'control',
              [txt('si'), bool('sensing', txt('couleur'), clr('#1D4ED8'), txt('touchée ?')), txt('alors')],
              [
                stack('sound', txt('jouer le son'), drop('Boing')),
                stack('motion', txt('aller à x:'), num(-190), txt('y:'), num(-130)),
              ]
            ),
            cBlock(
              'control',
              [txt('si'), bool('sensing', txt('touche le'), drop('Sortie'), txt('?')), txt('alors')],
              [
                stack('sound', txt('jouer le son'), drop('Win')),
                stack('looks', txt('dire'), str('Bravo, labyrinthe réussi !'), txt('pendant'), num(3), txt('secondes')),
                cap('control', txt('stopper'), drop('tout')),
              ]
            ),
          ]
        ),
      ],
    ],
    pedagogicalExplanation: [
      'Le capteur de couleur détecte instantanément le contact avec les murs tracés sur l’arrière-plan.',
      'Le bloc « stopper tout » clôture proprement la partie une fois l’objectif « Sortie » atteint.',
    ],
    expectedResult:
      'Le joueur traverse le labyrinthe au clavier, repart au début s’il touche un mur bleu, et remporte la victoire en touchant la sortie.',
  },
  {
    id: 'ex-9',
    number: 9,
    title: 'Créer un jeu de collecte',
    level: 'avance',
    levelLabel: 'Niveau 3 : Avancé',
    objective: 'Gérer une cible qui apparaît aléatoirement, un score et une condition de victoire à 10 points.',
    statement:
      'Un joueur contrôle son lutin pour attraper des pommes. La pomme vérifie si elle touche le Joueur : si oui, elle ajoute 1 au score, joue un son et réapparaît ailleurs. À 10 points, le joueur gagne !',
    instructions: [
      'Sur le lutin Pomme, mets « score » à 0 au démarrage et place la pomme à un endroit aléatoire.',
      'Dans « répéter indéfiniment », vérifie si elle touche « Joueur ».',
      'Ajoute +1 à « score », joue « Collect » et déplace la pomme à une position aléatoire.',
      'Si « score = 10 », affiche « Victoire ! 10 pommes collectées ! » et stoppe tout.',
    ],
    correctionScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('variables', txt('mettre'), drop('score'), txt('à'), num(0)),
        stack('motion', txt('aller à'), drop('position aléatoire')),
        cBlock(
          'control',
          [txt('répéter indéfiniment')],
          [
            cBlock(
              'control',
              [txt('si'), bool('sensing', txt('touche le'), drop('Joueur'), txt('?')), txt('alors')],
              [
                stack('variables', txt('ajouter'), num(1), txt('à'), drop('score')),
                stack('sound', txt('jouer le son'), drop('Collect')),
                stack('motion', txt('aller à'), drop('position aléatoire')),
              ]
            ),
            cBlock(
              'control',
              [txt('si'), bool('operators', rep('variables', txt('score')), txt('='), num(10)), txt('alors')],
              [
                stack('looks', txt('dire'), str('Victoire ! 10 pommes collectées !'), txt('pendant'), num(3), txt('secondes')),
                cap('control', txt('stopper'), drop('tout')),
              ]
            ),
          ]
        ),
      ],
    ],
    pedagogicalExplanation: [
      'Placer la logique de détection sur l’objet à collecter rend le code propre et facile à dupliquer pour plusieurs objets.',
      'Déplacer immédiatement la pomme après le contact évite de compter plusieurs points d’un seul coup.',
    ],
    expectedResult:
      'Chaque pomme ramassée rapporte 1 point et apparaît ailleurs ; dès que le compteur atteint 10, le jeu félicite le joueur et s’arrête.',
  },
  {
    id: 'ex-10',
    number: 10,
    title: 'Créer un jeu complet avec score et vies',
    level: 'avance',
    levelLabel: 'Niveau 3 : Avancé',
    objective: 'Orchestrer un jeu complet gérant déplacement clavier, bonus (+1 score), piège (-1 vie), victoire et Game Over.',
    statement:
      'Réalise le jeu complet du Robot Explorateur : il commence avec score = 0 et vies = 3. En touchant « Cristal », il gagne 1 point ; en touchant « Laser », il perd 1 vie et retourne à sa base. À 5 points c’est gagné ; à 0 vie c’est Game Over.',
    instructions: [
      'Initialise « score » à 0, « vies » à 3 et la position du robot en (0, -120).',
      'Ajoute les déplacements droite et gauche avec les flèches dans « répéter indéfiniment ».',
      'Détecte le « Cristal » (+1 score, message « niveau_cristal »), le « Laser » (-1 vie, retour base, pause 0.4 s).',
      'Vérifie les deux fins de partie : « score >= 5 » (Victoire) ou « vies = 0 » (Game Over).',
    ],
    correctionScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('variables', txt('mettre'), drop('score'), txt('à'), num(0)),
        stack('variables', txt('mettre'), drop('vies'), txt('à'), num(3)),
        stack('motion', txt('aller à x:'), num(0), txt('y:'), num(-120)),
        cBlock(
          'control',
          [txt('répéter indéfiniment')],
          [
            cBlock(
              'control',
              [txt('si'), bool('sensing', txt('touche'), drop('flèche droite'), txt('pressée ?')), txt('alors')],
              [stack('motion', txt('ajouter'), num(7), txt('à x'))]
            ),
            cBlock(
              'control',
              [txt('si'), bool('sensing', txt('touche'), drop('flèche gauche'), txt('pressée ?')), txt('alors')],
              [stack('motion', txt('ajouter'), num(-7), txt('à x'))]
            ),
            cBlock(
              'control',
              [txt('si'), bool('sensing', txt('touche le'), drop('Cristal'), txt('?')), txt('alors')],
              [
                stack('variables', txt('ajouter'), num(1), txt('à'), drop('score')),
                stack('sound', txt('jouer le son'), drop('Coin')),
                stack('events', txt('envoyer à tous'), drop('deplacer_cristal')),
                stack('control', txt('attendre'), num(0.25), txt('secondes')),
              ]
            ),
            cBlock(
              'control',
              [txt('si'), bool('sensing', txt('touche le'), drop('Laser'), txt('?')), txt('alors')],
              [
                stack('variables', txt('ajouter'), num(-1), txt('à'), drop('vies')),
                stack('sound', txt('jouer le son'), drop('Buzz')),
                stack('motion', txt('aller à x:'), num(0), txt('y:'), num(-120)),
                stack('control', txt('attendre'), num(0.4), txt('secondes')),
              ]
            ),
            cBlock(
              'control',
              [txt('si'), bool('operators', rep('variables', txt('score')), txt('>'), num(4)), txt('alors')],
              [
                stack('looks', txt('dire'), str('Mission réussie ! Bravo !'), txt('pendant'), num(3), txt('secondes')),
                cap('control', txt('stopper'), drop('tout')),
              ]
            ),
            cBlock(
              'control',
              [txt('si'), bool('operators', rep('variables', txt('vies')), txt('='), num(0)), txt('alors')],
              [
                stack('looks', txt('dire'), str('Game Over ! Réessaie !'), txt('pendant'), num(3), txt('secondes')),
                cap('control', txt('stopper'), drop('tout')),
              ]
            ),
          ]
        ),
      ],
    ],
    pedagogicalExplanation: [
      'Le jeu sépare clairement les deux variables : « score » récompense la réussite et « vies » protège contre l’erreur.',
      'L’envoi du message « deplacer_cristal » permet au lutin Cristal de sauter à une autre position immédiatement.',
      'Les pauses de 0.25 s et 0.4 s empêchent de perdre toutes ses vies ou de compter 10 points en une fraction de seconde.',
    ],
    expectedResult:
      'Le joueur dirige le robot, accumule des points sur les cristaux, perd une vie s’il touche le laser, et obtient soit la Victoire (5 pts) soit Game Over (0 vie).',
  },
];
