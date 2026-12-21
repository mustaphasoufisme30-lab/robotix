import {
  bool,
  cBlock,
  cElse,
  cap,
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

export type ScratchExerciseLevel = 'debutant' | 'intermediaire' | 'avance';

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

export interface ScratchTopic {
  title: string;
  explanation: string;
}

export interface ScratchCourseModule {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  durationLabel: string;
  accentHex: string;
  illustrationId: ScratchIllustrationId;
  objectives: string[];
  topics: ScratchTopic[];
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

export interface ScratchLevelMeta {
  id: ScratchExerciseLevel;
  title: string;
  badgeColor: string;
}

export const SCRATCH_LEVEL_META: Record<ScratchExerciseLevel, ScratchLevelMeta> = {
  debutant: {
    id: 'debutant',
    title: 'Débutant',
    badgeColor: '#16A34A',
  },
  intermediaire: {
    id: 'intermediaire',
    title: 'Intermédiaire',
    badgeColor: '#2563EB',
  },
  avance: {
    id: 'avance',
    title: 'Avancé',
    badgeColor: '#EA580C',
  },
};

export const SCRATCH_COURSE_MODULES: ScratchCourseModule[] = [
  {
    id: 'module-1',
    number: 1,
    title: 'Découvrir Scratch',
    subtitle: 'Comprendre l’interface de Scratch 3.0 et assembler son tout premier script visuel.',
    durationLabel: '30 min',
    accentHex: '#4C97FF',
    illustrationId: 'interface',
    objectives: [
      'Identifier les 4 zones principales de l’interface Scratch.',
      'Reconnaître les catégories de blocs par leur couleur.',
      'Assembler un premier programme déclenché par le drapeau vert.',
    ],
    topics: [
      {
        title: 'La palette des blocs',
        explanation: 'Située à gauche, elle regroupe les instructions par familles de couleurs (Mouvement, Apparence, Son, Événements, Contrôle…).',
      },
      {
        title: 'La zone des scripts',
        explanation: 'C’est l’espace central où l’on glisse et emboîte les blocs comme des pièces de puzzle pour construire le code.',
      },
      {
        title: 'La scène',
        explanation: 'À droite, la scène affiche le résultat du programme en direct. On lance l’exécution avec le drapeau vert et on l’arrête avec le bouton rouge.',
      },
      {
        title: 'Les lutins et arrière-plans',
        explanation: 'Les lutins sont les personnages ou objets programmables. Chaque lutin possède ses propres scripts, costumes et sons.',
      },
    ],
    exampleTitle: 'Premier bonjour animé',
    exampleCaption: 'Un script simple qui démarre au clic sur le drapeau vert, salue la classe puis avance.',
    exampleScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('looks', txt('dire'), str('Bonjour la classe !'), txt('pendant'), num(2), txt('secondes')),
        stack('motion', txt('avancer de'), num(50), txt('pas')),
      ],
    ],
    steps: [
      'Ouvrir Scratch 3.0 et repérer le lutin Chat sur la scène.',
      'Glisser le bloc « quand drapeau vert est cliqué » dans la zone des scripts.',
      'Accrocher un bloc violet « dire Bonjour » puis un bloc bleu « avancer de 50 pas ».',
      'Cliquer sur le drapeau vert pour tester et observer le résultat.',
    ],
    applicationExercise: {
      title: 'Présenter mon lutin',
      prompt: 'Fais dire au lutin son prénom puis « J’apprends Scratch ! » pendant 2 secondes, ensuite fais-le avancer de 80 pas.',
    },
    correction: {
      explanationSteps: [
        'On commence toujours par un chapeau Événements (drapeau vert).',
        'On enchaîne deux blocs d’Apparence pour afficher les deux phrases successivement.',
        'On termine par le bloc Mouvement qui déplace le lutin de 80 pas.',
      ],
      scripts: [
        [
          hat('events', txt('quand'), flag(), txt('est cliqué')),
          stack('looks', txt('dire'), str('Je m’appelle Sami'), txt('pendant'), num(2), txt('secondes')),
          stack('looks', txt('dire'), str('J’apprends Scratch !'), txt('pendant'), num(2), txt('secondes')),
          stack('motion', txt('avancer de'), num(80), txt('pas')),
        ],
      ],
    },
  },
  {
    id: 'module-2',
    number: 2,
    title: 'Les mouvements',
    subtitle: 'Se repérer avec les coordonnées X et Y et piloter précisément les déplacements.',
    durationLabel: '35 min',
    accentHex: '#3B82F6',
    illustrationId: 'coordinates',
    objectives: [
      'Comprendre le repère de la scène Scratch (X de -240 à 240, Y de -180 à 180).',
      'Distinguer un déplacement relatif (avancer) d’un déplacement absolu (aller à X, Y).',
      'Faire tourner un lutin et rebondir sur les bords.',
    ],
    topics: [
      {
        title: 'L’axe horizontal X',
        explanation: 'Augmenter X déplace le lutin vers la droite (+240 max), diminuer X le déplace vers la gauche (-240 min).',
      },
      {
        title: 'L’axe vertical Y',
        explanation: 'Augmenter Y fait monter le lutin (+180 max), diminuer Y le fait descendre (-180 min). Le centre est (0, 0).',
      },
      {
        title: 'Avancer et tourner',
        explanation: '« avancer de N pas » suit l’orientation actuelle du lutin. « tourner de 90° » change sa direction.',
      },
      {
        title: 'Glisser en douceur',
        explanation: 'Le bloc « glisser en 1 seconde à x: y: » anime un trajet fluide entre deux positions.',
      },
    ],
    exampleTitle: 'Aller au centre puis glisser',
    exampleCaption: 'Le lutin se replace toujours au centre (0, 0) avant d’effectuer un déplacement fluide.',
    exampleScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('motion', txt('aller à x:'), num(0), txt('y:'), num(0)),
        stack('motion', txt('s’orienter à'), num(90)),
        stack('motion', txt('glisser en'), num(1), txt('secondes à x:'), num(150), txt('y:'), num(80)),
      ],
    ],
    steps: [
      'Initialiser la position du lutin à (0, 0) pour que chaque partie démarre au même endroit.',
      'Fixer son orientation à 90° (vers la droite).',
      'Tester un bloc « glisser en 1 secondes à x: 150 y: 80 ».',
      'Modifier les signes de X et Y pour explorer les quatre quadrants.',
    ],
    applicationExercise: {
      title: 'Trajet aux quatre coins',
      prompt: 'Place le lutin au centre (0, 0), puis fais-le glisser en 1 seconde vers le coin en haut à droite (180, 120), puis revenir en bas à gauche (-180, -120).',
    },
    correction: {
      explanationSteps: [
        'On commence au point d’origine (0, 0) avec « aller à x: 0 y: 0 ».',
        'On utilise un premier bloc « glisser » vers (180, 120) en haut à droite.',
        'On ajoute un second bloc « glisser » vers (-180, -120) en bas à gauche.',
      ],
      scripts: [
        [
          hat('events', txt('quand'), flag(), txt('est cliqué')),
          stack('motion', txt('aller à x:'), num(0), txt('y:'), num(0)),
          stack('motion', txt('glisser en'), num(1), txt('secondes à x:'), num(180), txt('y:'), num(120)),
          stack('motion', txt('glisser en'), num(1), txt('secondes à x:'), num(-180), txt('y:'), num(-120)),
        ],
      ],
    },
  },
  {
    id: 'module-3',
    number: 3,
    title: 'Apparence et costumes',
    subtitle: 'Animer un personnage grâce aux costumes, aux décors, à la taille et aux effets visuels.',
    durationLabel: '30 min',
    accentHex: '#9966FF',
    illustrationId: 'costumes',
    objectives: [
      'Basculer d’un costume à l’autre pour créer une animation de marche.',
      'Changer d’arrière-plan pour raconter une histoire.',
      'Afficher, cacher et redimensionner un lutin.',
    ],
    topics: [
      {
        title: 'Les costumes',
        explanation: 'Un même lutin peut avoir plusieurs dessins appelés costumes. En alternant rapidement, on donne l’illusion du mouvement.',
      },
      {
        title: 'Les arrière-plans',
        explanation: 'La scène peut changer de décor grâce à « basculer sur l’arrière-plan » pour passer d’un niveau à l’autre.',
      },
      {
        title: 'Montrer et cacher',
        explanation: 'Ces blocs permettent de faire apparaître un bonus ou disparaître un obstacle selon le scénario.',
      },
      {
        title: 'Taille et effets graphiques',
        explanation: 'On peut agrandir, rétrécir ou changer la couleur du lutin avec « ajouter 25 à l’effet couleur ».',
      },
    ],
    exampleTitle: 'Animation de marche',
    exampleCaption: 'Alterner le costume toutes les 0,2 secondes donne un effet de marche naturel.',
    exampleScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('looks', txt('montrer')),
        stack('looks', txt('mettre la taille à'), num(100), txt('% de la taille initiale')),
        cBlock(
          'control',
          [txt('répéter'), num(6), txt('fois')],
          [
            stack('looks', txt('costume suivant')),
            stack('motion', txt('avancer de'), num(20), txt('pas')),
            stack('control', txt('attendre'), num(0.2), txt('secondes')),
          ]
        ),
      ],
    ],
    steps: [
      'Vérifier dans l’onglet Costumes que le lutin possède au moins deux poses.',
      'Utiliser « montrer » et fixer la taille à 100% au début du script.',
      'Combiner « costume suivant », « avancer de 20 pas » et « attendre 0.2 secondes ».',
      'Ajouter une pause courte pour que l’œil voie bien chaque étape.',
    ],
    applicationExercise: {
      title: 'Héros qui grandit et change de couleur',
      prompt: 'Au clic sur le drapeau vert, montre le lutin, change son effet couleur 5 fois tout en augmentant sa taille de 10 à chaque étape.',
    },
    correction: {
      explanationSteps: [
        'On réinitialise la taille à 100% et les effets graphiques pour éviter un lutin trop grand au relancement.',
        'Une boucle « répéter 5 fois » applique l’effet couleur, agrandit le lutin et attend 0,3 seconde.',
      ],
      scripts: [
        [
          hat('events', txt('quand'), flag(), txt('est cliqué')),
          stack('looks', txt('annuler les effets graphiques')),
          stack('looks', txt('mettre la taille à'), num(100), txt('% de la taille initiale')),
          cBlock(
            'control',
            [txt('répéter'), num(5), txt('fois')],
            [
              stack('looks', txt('ajouter'), num(25), txt('à l’effet'), drop('couleur')),
              stack('looks', txt('ajouter'), num(10), txt('à la taille')),
              stack('control', txt('attendre'), num(0.3), txt('secondes')),
            ]
          ),
        ],
      ],
    },
  },
  {
    id: 'module-4',
    number: 4,
    title: 'Sons et événements',
    subtitle: 'Rendre un projet interactif avec le clavier, la souris et des effets sonores.',
    durationLabel: '30 min',
    accentHex: '#FFBF00',
    illustrationId: 'events',
    objectives: [
      'Utiliser plusieurs déclencheurs (drapeau vert, touche, clic sur le lutin).',
      'Jouer un son au bon moment sans bloquer le reste de l’animation.',
      'Associer une action visuelle à un retour sonore.',
    ],
    topics: [
      {
        title: 'Les blocs chapeaux',
        explanation: 'Les blocs Événements ont un dessus arrondi : ils démarrent un script dès qu’une action se produit.',
      },
      {
        title: 'Contrôle au clavier',
        explanation: '« quand la touche [espace] est pressée » permet de faire sauter ou réagir un personnage instantanément.',
      },
      {
        title: 'Interagir au clic',
        explanation: '« quand ce lutin est cliqué » déclenche une réaction lorsqu’on appuie directement sur le personnage.',
      },
      {
        title: 'Jouer un son',
        explanation: '« jouer le son » lance le bruitage tout en continuant le script, alors que « jusqu’au bout » attend la fin du son.',
      },
    ],
    exampleTitle: 'Saut sonore avec la barre espace',
    exampleCaption: 'Un petit bruitage accompagne le bond du personnage dès qu’on appuie sur Espace.',
    exampleScripts: [
      [
        hat('events', txt('quand la touche'), drop('espace'), txt('est pressée')),
        stack('sound', txt('jouer le son'), drop('Pop')),
        stack('motion', txt('ajouter'), num(40), txt('à y')),
        stack('control', txt('attendre'), num(0.25), txt('secondes')),
        stack('motion', txt('ajouter'), num(-40), txt('à y')),
      ],
    ],
    steps: [
      'Choisir l’événement « quand la touche espace est pressée ».',
      'Ajouter le bloc violet-rose « jouer le son Pop ».',
      'Faire monter le lutin de +40 en Y, attendre 0,25 seconde puis redescendre de -40.',
      'Tester plusieurs pressions rapides pour observer la réactivité.',
    ],
    applicationExercise: {
      title: 'Instrument interactif',
      prompt: 'Quand on clique sur le lutin, joue un son joyeux, dis « Bravo ! » pendant 1 seconde et fais-le tourner de 360 degrés en 4 quarts de tour.',
    },
    correction: {
      explanationSteps: [
        'On démarre avec le chapeau « quand ce lutin est cliqué ».',
        'On lance immédiatement le son et la bulle de texte.',
        'La boucle de 4 répétitions tourne de 90° à chaque étape (4 × 90° = 360°).',
      ],
      scripts: [
        [
          hat('events', txt('quand ce lutin est cliqué')),
          stack('sound', txt('jouer le son'), drop('Miaou')),
          stack('looks', txt('dire'), str('Bravo !'), txt('pendant'), num(1), txt('secondes')),
          cBlock(
            'control',
            [txt('répéter'), num(4), txt('fois')],
            [
              stack('motion', txt('tourner de'), num(90), txt('degrés')),
              stack('control', txt('attendre'), num(0.1), txt('secondes')),
            ]
          ),
        ],
      ],
    },
  },
  {
    id: 'module-5',
    number: 5,
    title: 'Les boucles',
    subtitle: 'Éviter de répéter les mêmes blocs grâce aux boucles finies et infinies.',
    durationLabel: '35 min',
    accentHex: '#FFAB19',
    illustrationId: 'loops',
    objectives: [
      'Comprendre l’intérêt de répéter un motif sans dupliquer les blocs.',
      'Choisir entre « répéter N fois » et « répéter indéfiniment ».',
      'Calculer un angle de rotation pour tracer une figure régulière.',
    ],
    topics: [
      {
        title: 'La boucle finie',
        explanation: '« répéter 4 fois » exécute son contenu exactement 4 fois puis passe à la suite du programme.',
      },
      {
        title: 'La boucle infinie',
        explanation: '« répéter indéfiniment » continue tant que le bouton rouge d’arrêt n’est pas cliqué : idéal pour la boucle d’un jeu.',
      },
      {
        title: 'La boucle conditionnelle',
        explanation: '« répéter jusqu’à ce que » poursuit l’action tant qu’une condition reste fausse.',
      },
      {
        title: 'Angles et géométrie',
        explanation: 'Pour fermer un polygone régulier de N côtés, on tourne de 360 / N degrés à chaque côté (ex. carré : 90°).',
      },
    ],
    exampleTitle: 'Parcourir un carré parfait',
    exampleCaption: 'Au lieu d’écrire 8 blocs identiques, une boucle de 4 répétitions rend le code court et lisible.',
    exampleScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        cBlock(
          'control',
          [txt('répéter'), num(4), txt('fois')],
          [
            stack('motion', txt('avancer de'), num(100), txt('pas')),
            stack('motion', txt('tourner de'), num(90), txt('degrés')),
            stack('control', txt('attendre'), num(0.3), txt('secondes')),
          ]
        ),
      ],
    ],
    steps: [
      'Repérer les deux actions qui se répètent : avancer puis tourner de 90°.',
      'Les placer dans un bloc « répéter 4 fois ».',
      'Ajouter une courte pause pour bien observer chaque côté.',
      'Essayer avec 3 répétitions et 120° pour obtenir un triangle équilatéral.',
    ],
    applicationExercise: {
      title: 'Hexagone régulier',
      prompt: 'Modifie la boucle pour faire parcourir un hexagone (6 côtés identiques de 60 pas) au lutin.',
    },
    correction: {
      explanationSteps: [
        'Un hexagone a 6 côtés : on règle la boucle sur 6 répétitions.',
        'L’angle extérieur vaut 360° ÷ 6 = 60°.',
      ],
      scripts: [
        [
          hat('events', txt('quand'), flag(), txt('est cliqué')),
          cBlock(
            'control',
            [txt('répéter'), num(6), txt('fois')],
            [
              stack('motion', txt('avancer de'), num(60), txt('pas')),
              stack('motion', txt('tourner de'), num(60), txt('degrés')),
              stack('control', txt('attendre'), num(0.25), txt('secondes')),
            ]
          ),
        ],
      ],
    },
  },
  {
    id: 'module-6',
    number: 6,
    title: 'Conditions et opérateurs',
    subtitle: 'Prendre des décisions intelligentes grâce aux tests « si / alors / sinon ».',
    durationLabel: '40 min',
    accentHex: '#59C059',
    illustrationId: 'conditions',
    objectives: [
      'Écrire un test logique avec « si… alors… sinon… ».',
      'Utiliser les opérateurs de comparaison (<, =, >).',
      'Combiner deux conditions avec « et », « ou », « non ».',
    ],
    topics: [
      {
        title: 'Si… alors…',
        explanation: 'Exécute une action uniquement quand la condition hexagonale est vraie.',
      },
      {
        title: 'Si… alors… sinon…',
        explanation: 'Propose deux chemins possibles : un si le test est vrai, un autre s’il est faux.',
      },
      {
        title: 'Opérateurs de comparaison',
        explanation: 'Les blocs verts permettent de comparer deux nombres (ex. score > 10) ou deux textes.',
      },
      {
        title: 'Opérateurs logiques et aléatoire',
        explanation: '« nombre aléatoire entre 1 et 10 » crée de la surprise dans les jeux et quiz.',
      },
    ],
    exampleTitle: 'Vérifier un mot de passe',
    exampleCaption: 'Le lutin pose une question et réagit différemment selon la réponse saisie.',
    exampleScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('sensing', txt('demander'), str('Combien font 6 + 4 ?'), txt('et attendre')),
        cElse(
          'control',
          [txt('si'), bool('operators', rep('sensing', txt('réponse')), txt('='), num(10)), txt('alors')],
          [stack('looks', txt('dire'), str('Bravo, bonne réponse !'), txt('pendant'), num(2), txt('secondes'))],
          [stack('looks', txt('dire'), str('Essaie encore !'), txt('pendant'), num(2), txt('secondes'))]
        ),
      ],
    ],
    steps: [
      'Glisser le bloc Capteurs « demander … et attendre ».',
      'Placer un bloc Contrôle « si … alors … sinon … » juste en dessous.',
      'Insérer l’opérateur vert « = » avec le bloc bleu « réponse » et le nombre 10.',
      'Écrire un message d’encouragement dans chaque branche.',
    ],
    applicationExercise: {
      title: 'Test de la moyenne',
      prompt: 'Demande une note sur 20 à l’utilisateur. Si elle est supérieure à 10, affiche « Admis ! », sinon affiche « Continue tes efforts ! ».',
    },
    correction: {
      explanationSteps: [
        'On récupère la valeur saisie grâce au bloc « réponse ».',
        'L’opérateur « > » teste si la note dépasse 10.',
        'Chaque branche affiche le message adapté pendant 2 secondes.',
      ],
      scripts: [
        [
          hat('events', txt('quand'), flag(), txt('est cliqué')),
          stack('sensing', txt('demander'), str('Quelle est ta note sur 20 ?'), txt('et attendre')),
          cElse(
            'control',
            [txt('si'), bool('operators', rep('sensing', txt('réponse')), txt('>'), num(10)), txt('alors')],
            [stack('looks', txt('dire'), str('Admis !'), txt('pendant'), num(2), txt('secondes'))],
            [stack('looks', txt('dire'), str('Continue tes efforts !'), txt('pendant'), num(2), txt('secondes'))]
          ),
        ],
      ],
    },
  },
  {
    id: 'module-7',
    number: 7,
    title: 'Variables',
    subtitle: 'Stocker et faire évoluer des données comme le score, les vies ou un chronomètre.',
    durationLabel: '35 min',
    accentHex: '#FF8C1A',
    illustrationId: 'variables',
    objectives: [
      'Créer et nommer clairement une variable (score, vies, temps).',
      'Initialiser une variable à sa valeur de départ en début de partie.',
      'Modifier dynamiquement une variable pendant l’exécution.',
    ],
    topics: [
      {
        title: 'Une boîte en mémoire',
        explanation: 'Une variable est comme une boîte étiquetée qui retient un nombre ou un mot pendant que le programme tourne.',
      },
      {
        title: 'Initialiser avec « mettre à »',
        explanation: 'Au clic sur le drapeau vert, on remet toujours « score » à 0 et « vies » à 3.',
      },
      {
        title: 'Incrémenter avec « ajouter à »',
        explanation: 'Chaque point gagné ajoute +1 au score ; chaque erreur retire 1 vie (-1).',
      },
      {
        title: 'Afficher sur la scène',
        explanation: 'En cochant la case de la variable, le joueur voit son compteur évoluer en direct.',
      },
    ],
    exampleTitle: 'Compteur de points au clic',
    exampleCaption: 'Chaque clic sur le lutin augmente le score de 1 et joue un petit son.',
    exampleScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('variables', txt('mettre'), drop('score'), txt('à'), num(0)),
      ],
      [
        hat('events', txt('quand ce lutin est cliqué')),
        stack('variables', txt('ajouter'), num(1), txt('à'), drop('score')),
        stack('sound', txt('jouer le son'), drop('Pop')),
      ],
    ],
    steps: [
      'Aller dans la catégorie orange Variables et cliquer sur « Créer une variable ».',
      'La nommer « score » et la laisser affichée sur la scène.',
      'Remettre score à 0 quand le drapeau vert est cliqué.',
      'Ajouter 1 à score à chaque clic sur le lutin.',
    ],
    applicationExercise: {
      title: 'Mini-jeu des 3 vies',
      prompt: 'Crée les variables score et vies. Initialise score à 0 et vies à 3. Chaque fois qu’on appuie sur la touche « e », retire 1 vie et affiche « Perdu ! » si vies = 0.',
    },
    correction: {
      explanationSteps: [
        'On initialise les deux variables au démarrage.',
        'La touche « e » simule une erreur : on retire 1 à la variable vies.',
        'On teste immédiatement si vies = 0 pour annoncer la fin de partie.',
      ],
      scripts: [
        [
          hat('events', txt('quand'), flag(), txt('est cliqué')),
          stack('variables', txt('mettre'), drop('score'), txt('à'), num(0)),
          stack('variables', txt('mettre'), drop('vies'), txt('à'), num(3)),
        ],
        [
          hat('events', txt('quand la touche'), drop('e'), txt('est pressée')),
          stack('variables', txt('ajouter'), num(-1), txt('à'), drop('vies')),
          cBlock(
            'control',
            [txt('si'), bool('operators', rep('variables', txt('vies')), txt('='), num(0)), txt('alors')],
            [
              stack('looks', txt('dire'), str('Perdu !'), txt('pendant'), num(2), txt('secondes')),
              cap('control', txt('stop'), drop('tout')),
            ]
          ),
        ],
      ],
    },
  },
  {
    id: 'module-8',
    number: 8,
    title: 'Capteurs',
    subtitle: 'Détecter les collisions, les couleurs, la souris et les touches pour un jeu fluide.',
    durationLabel: '35 min',
    accentHex: '#5CB1D6',
    illustrationId: 'sensors',
    objectives: [
      'Détecter le contact avec un autre lutin ou une couleur précise.',
      'Utiliser les capteurs clavier dans une boucle infinie pour des déplacements fluides.',
      'Faire réagir un personnage au curseur de la souris.',
    ],
    topics: [
      {
        title: 'Touche un lutin / le bord',
        explanation: 'Permet de déclencher un gain de point quand le joueur attrape une étoile ou rebondit sur un mur.',
      },
      {
        title: 'Couleur touchée',
        explanation: 'Idéal dans un labyrinthe pour empêcher le héros de traverser les murs d’une couleur donnée.',
      },
      {
        title: 'Touche pressée ?',
        explanation: 'Vérifiée en permanence dans une boucle, elle rend les déplacements aux flèches beaucoup plus fluides.',
      },
      {
        title: 'Position de la souris',
        explanation: 'Permet à un lutin de suivre le pointeur ou de s’orienter vers lui.',
      },
    ],
    exampleTitle: 'Déplacement fluide aux flèches',
    exampleCaption: 'La boucle infinie teste en continu les flèches droite et gauche.',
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
          ]
        ),
      ],
    ],
    steps: [
      'Placer une boucle « répéter indéfiniment » sous le drapeau vert.',
      'Insérer un « si… alors… » pour chaque direction voulue.',
      'Glisser le capteur bleu « touche flèche droite pressée ? » dans la condition.',
      'Ajouter une collision couleur rouge pour revenir au départ.',
    ],
    applicationExercise: {
      title: 'Attention au mur rouge',
      prompt: 'À l’intérieur d’une boucle infinie, si le lutin touche la couleur rouge, fais-le revenir immédiatement à (-180, 0) et jouer un son d’alerte.',
    },
    correction: {
      explanationSteps: [
        'On surveille la collision en continu grâce à « répéter indéfiniment ».',
        'Le bloc Capteurs « couleur touchée ? » déclenche le son et le retour au départ.',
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
                [txt('si'), bool('sensing', txt('couleur'), clr('#EF4444'), txt('touchée ?')), txt('alors')],
                [
                  stack('sound', txt('jouer le son'), drop('Pop')),
                  stack('motion', txt('aller à x:'), num(-180), txt('y:'), num(0)),
                ]
              ),
            ]
          ),
        ],
      ],
    },
  },
  {
    id: 'module-9',
    number: 9,
    title: 'Listes et messages',
    subtitle: 'Organiser plusieurs éléments et synchroniser plusieurs lutins sans erreur.',
    durationLabel: '40 min',
    accentHex: '#FF661A',
    illustrationId: 'lists_messages',
    objectives: [
      'Créer une liste pour stocker plusieurs mots ou objets.',
      'Ajouter et supprimer des éléments dynamiquement.',
      'Faire communiquer deux lutins avec « envoyer à tous » et « quand je reçois ».',
    ],
    topics: [
      {
        title: 'Qu’est-ce qu’une liste ?',
        explanation: 'Une liste est un tableau ordonné (1, 2, 3…) qui mémorise un inventaire, des prénoms ou des questions de quiz.',
      },
      {
        title: 'Manipuler une liste',
        explanation: 'On utilise « tout supprimer de », « ajouter [élément] à » et « longueur de ».',
      },
      {
        title: 'Envoyer un message',
        explanation: '« envoyer à tous [niveau2] » prévient tous les lutins et la scène qu’un événement important arrive.',
      },
      {
        title: 'Recevoir un message',
        explanation: 'Chaque lutin réagit avec « quand je reçois [niveau2] » pour se cacher, changer de décor ou démarrer.',
      },
    ],
    exampleTitle: 'Inventaire et signal de victoire',
    exampleCaption: 'Lorsque la liste contient 3 trésors, le lutin envoie le message « victoire ».',
    exampleScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('list', txt('supprimer tout de la liste'), drop('sac')),
        stack('list', txt('ajouter'), str('Étoile'), txt('à'), drop('sac')),
        stack('list', txt('ajouter'), str('Clé'), txt('à'), drop('sac')),
        stack('list', txt('ajouter'), str('Bouclier'), txt('à'), drop('sac')),
        cBlock(
          'control',
          [txt('si'), bool('operators', rep('list', txt('longueur de'), drop('sac')), txt('='), num(3)), txt('alors')],
          [stack('events', txt('envoyer à tous'), drop('victoire'))]
        ),
      ],
      [
        hat('events', txt('quand je reçois'), drop('victoire')),
        stack('looks', txt('dire'), str('Mission réussie !'), txt('pendant'), num(2), txt('secondes')),
      ],
    ],
    steps: [
      'Créer une liste nommée « sac » dans la section Listes.',
      'Vider la liste au démarrage pour repartir proprement.',
      'Ajouter les objets collectés et vérifier la longueur.',
      'Envoyer un message « victoire » pour déclencher la fête chez les autres lutins.',
    ],
    applicationExercise: {
      title: 'Passage au niveau 2',
      prompt: 'Envoie le message « niveau2 » quand on appuie sur la touche « n ». À la réception, change d’arrière-plan et fais dire « Niveau 2 ! » au lutin.',
    },
    correction: {
      explanationSteps: [
        'Le premier script émet le signal « niveau2 » à l’appui sur la touche n.',
        'Le second script réagit à la réception en changeant de décor et en affichant un message.',
      ],
      scripts: [
        [
          hat('events', txt('quand la touche'), drop('n'), txt('est pressée')),
          stack('events', txt('envoyer à tous'), drop('niveau2')),
        ],
        [
          hat('events', txt('quand je reçois'), drop('niveau2')),
          stack('looks', txt('basculer sur l’arrière-plan'), drop('Espace')),
          stack('looks', txt('dire'), str('Niveau 2 !'), txt('pendant'), num(2), txt('secondes')),
        ],
      ],
    },
  },
  {
    id: 'module-10',
    number: 10,
    title: 'Projets pratiques',
    subtitle: 'Assembler toutes les compétences pour concevoir un jeu complet et structuré.',
    durationLabel: '45 min',
    accentHex: '#1665E8',
    illustrationId: 'projects',
    objectives: [
      'Structurer un jeu en 3 phases : initialisation, boucle de jeu et fin de partie.',
      'Associer déplacements, collisions, score, son et conditions de victoire.',
      'Tester, corriger les bugs et présenter sa création.',
    ],
    topics: [
      {
        title: 'Phase 1 : Initialisation',
        explanation: 'On place les lutins, on remet score = 0, vies = 3 et on choisit le décor de départ.',
      },
      {
        title: 'Phase 2 : Boucle de jeu',
        explanation: 'On écoute le clavier, on anime les personnages et on teste les collisions en continu.',
      },
      {
        title: 'Phase 3 : Victoire et Game Over',
        explanation: 'On affiche un écran de réussite ou de défaite puis on arrête proprement les scripts.',
      },
      {
        title: 'Déboguer méthodiquement',
        explanation: 'Tester une fonctionnalité à la fois permet de repérer rapidement un bloc mal placé.',
      },
    ],
    exampleTitle: 'Mini-jeu attrape-étoiles',
    exampleCaption: 'Un squelette complet prêt à être enrichi avec des bonus et un chronomètre.',
    exampleScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('variables', txt('mettre'), drop('score'), txt('à'), num(0)),
        stack('motion', txt('aller à x:'), num(0), txt('y:'), num(-120)),
        cBlock(
          'control',
          [txt('répéter indéfiniment')],
          [
            cBlock(
              'control',
              [txt('si'), bool('sensing', txt('touche'), drop('Étoile'), txt('?')), txt('alors')],
              [
                stack('variables', txt('ajouter'), num(1), txt('à'), drop('score')),
                stack('sound', txt('jouer le son'), drop('Pop')),
              ]
            ),
            cBlock(
              'control',
              [txt('si'), bool('operators', rep('variables', txt('score')), txt('>='), num(10)), txt('alors')],
              [
                stack('looks', txt('dire'), str('Victoire !'), txt('pendant'), num(2), txt('secondes')),
                cap('control', txt('stop'), drop('tout')),
              ]
            ),
          ]
        ),
      ],
    ],
    steps: [
      'Définir les règles du jeu sur papier (but, contrôles, score, fin de partie).',
      'Créer d’abord l’initialisation propre de toutes les variables et positions.',
      'Programmer la boucle principale avec les capteurs et les sons.',
      'Ajouter une condition de victoire et tester le jeu avec un camarade.',
    ],
    applicationExercise: {
      title: 'Défi final ROBOTIX',
      prompt: 'Ajoute au mini-jeu une variable « niveau ». Lorsque score atteint 5, envoie le message « niveau2 » et augmente « niveau » de 1.',
    },
    correction: {
      explanationSteps: [
        'On ajoute l’initialisation de « niveau » à 1 au début du projet.',
        'On vérifie dans la boucle si score = 5 pour incrémenter niveau et prévenir les autres lutins.',
      ],
      scripts: [
        [
          hat('events', txt('quand'), flag(), txt('est cliqué')),
          stack('variables', txt('mettre'), drop('score'), txt('à'), num(0)),
          stack('variables', txt('mettre'), drop('niveau'), txt('à'), num(1)),
          cBlock(
            'control',
            [txt('répéter indéfiniment')],
            [
              cBlock(
                'control',
                [txt('si'), bool('operators', rep('variables', txt('score')), txt('='), num(5)), txt('alors')],
                [
                  stack('variables', txt('mettre'), drop('niveau'), txt('à'), num(2)),
                  stack('events', txt('envoyer à tous'), drop('niveau2')),
                ]
              ),
            ]
          ),
        ],
      ],
    },
  },
];

export const SCRATCH_CORRECTED_EXERCISES: ScratchCorrectedExercise[] = [
  {
    id: 'ex-1',
    number: 1,
    title: 'Faire parler le chat',
    level: 'debutant',
    levelLabel: 'Niveau Débutant',
    objective: 'Lancer un premier script avec le drapeau vert et afficher deux messages.',
    statement: 'Programme le lutin pour qu’il se présente à la classe puis souhaite la bienvenue à tous.',
    instructions: [
      'Ajoute le bloc déclencheur drapeau vert.',
      'Fais dire « Bonjour, je suis Robotix ! » pendant 2 secondes.',
      'Ajoute une seconde bulle « Bienvenue en cours d’informatique ! » pendant 2 secondes.',
    ],
    correctionScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('looks', txt('dire'), str('Bonjour, je suis Robotix !'), txt('pendant'), num(2), txt('secondes')),
        stack('looks', txt('dire'), str('Bienvenue en cours d’informatique !'), txt('pendant'), num(2), txt('secondes')),
      ],
    ],
    pedagogicalExplanation: [
      'Le bloc Événements lance la lecture du script de haut en bas.',
      'Utiliser « dire … pendant 2 secondes » laisse le temps aux élèves de lire la première phrase avant la deuxième.',
    ],
    expectedResult: 'Au clic sur le drapeau vert, le chat affiche les deux phrases l’une après l’autre.',
  },
  {
    id: 'ex-2',
    number: 2,
    title: 'Avancer et rebondir',
    level: 'debutant',
    levelLabel: 'Niveau Débutant',
    objective: 'Combiner une boucle infinie avec le rebond sur les bords de la scène.',
    statement: 'Fais marcher le lutin en continu d’un bout à l’autre de l’écran sans jamais qu’il sorte de la scène.',
    instructions: [
      'Fixe le sens de rotation « gauche-droite » pour éviter que le lutin ne se retrouve la tête en bas.',
      'Dans une boucle infinie, fais-le avancer de 10 pas.',
      'Ajoute le bloc « rebondir si le bord est atteint ».',
    ],
    correctionScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('motion', txt('fixer le sens de rotation'), drop('gauche-droite')),
        cBlock(
          'control',
          [txt('répéter indéfiniment')],
          [
            stack('motion', txt('avancer de'), num(10), txt('pas')),
            stack('motion', txt('rebondir si le bord est atteint')),
          ]
        ),
      ],
    ],
    pedagogicalExplanation: [
      'Le bloc « fixer le sens de rotation gauche-droite » empêche le personnage de se retourner à l’envers.',
      'La boucle infinie répète le déplacement et la vérification des bords en permanence.',
    ],
    expectedResult: 'Le lutin traverse la scène horizontalement et repart automatiquement dans l’autre sens.',
  },
  {
    id: 'ex-3',
    number: 3,
    title: 'Changer de costume et jouer un son',
    level: 'debutant',
    levelLabel: 'Niveau Débutant',
    objective: 'Synchroniser une animation visuelle et un effet sonore au clic.',
    statement: 'Quand l’utilisateur clique sur le personnage, il change de costume et émet un son joyeux.',
    instructions: [
      'Démarre le script avec « quand ce lutin est cliqué ».',
      'Ajoute « costume suivant » pour varier l’apparence.',
      'Joue le son « Pop » et avance de 15 pas.',
    ],
    correctionScripts: [
      [
        hat('events', txt('quand ce lutin est cliqué')),
        stack('looks', txt('costume suivant')),
        stack('sound', txt('jouer le son'), drop('Pop')),
        stack('motion', txt('avancer de'), num(15), txt('pas')),
      ],
    ],
    pedagogicalExplanation: [
      'Ce script ne démarre pas au drapeau vert mais uniquement lors d’un clic sur le lutin.',
      'Associer un son renforce le retour interactif pour l’utilisateur.',
    ],
    expectedResult: 'À chaque clic, le lutin change instantanément de pose, avance et fait « Pop ».',
  },
  {
    id: 'ex-4',
    number: 4,
    title: 'Dessiner un carré avec une boucle',
    level: 'debutant',
    levelLabel: 'Niveau Débutant',
    objective: 'Utiliser une boucle finie de 4 répétitions pour tracer un carré géométrique.',
    statement: 'Remplace une longue suite de blocs par une boucle « répéter 4 fois » afin de parcourir un carré.',
    instructions: [
      'Replace le lutin au centre (0, 0).',
      'Insère un bloc « répéter 4 fois ».',
      'À l’intérieur, avance de 100 pas puis tourne de 90 degrés.',
    ],
    correctionScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('motion', txt('aller à x:'), num(0), txt('y:'), num(0)),
        cBlock(
          'control',
          [txt('répéter'), num(4), txt('fois')],
          [
            stack('motion', txt('avancer de'), num(100), txt('pas')),
            stack('motion', txt('tourner de'), num(90), txt('degrés')),
            stack('control', txt('attendre'), num(0.3), txt('secondes')),
          ]
        ),
      ],
    ],
    pedagogicalExplanation: [
      'Un carré possède 4 côtés égaux et 4 angles droits de 90°.',
      'La pause de 0,3 seconde rend chaque virage bien visible pour les élèves.',
    ],
    expectedResult: 'Le lutin parcourt un carré complet et revient exactement à son point de départ.',
  },
  {
    id: 'ex-5',
    number: 5,
    title: 'Contrôler le lutin avec les 4 flèches',
    level: 'intermediaire',
    levelLabel: 'Niveau Intermédiaire',
    objective: 'Gérer les déplacements clavier sur les axes X et Y en continu.',
    statement: 'Crée un contrôle complet permettant de déplacer le personnage dans les 4 directions.',
    instructions: [
      'Ajoute une boucle « répéter indéfiniment » sous le drapeau vert.',
      'Teste les flèches droite (+5 en X) et gauche (-5 en X).',
      'Teste les flèches haut (+5 en Y) et bas (-5 en Y).',
    ],
    correctionScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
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
          ]
        ),
      ],
    ],
    pedagogicalExplanation: [
      'Quatre tests indépendants permettent même de se déplacer en diagonale en maintenant deux flèches.',
      'Les déplacements utilisent X (gauche/droite) et Y (haut/bas) directement.',
    ],
    expectedResult: 'Le lutin se déplace de façon fluide et précise partout sur la scène.',
  },
  {
    id: 'ex-6',
    number: 6,
    title: 'Quiz mathématique corrigé',
    level: 'intermediaire',
    levelLabel: 'Niveau Intermédiaire',
    objective: 'Utiliser une condition « si… alors… sinon… » avec le capteur réponse et un score.',
    statement: 'Le lutin pose un calcul simple, vérifie la réponse saisie et attribue 1 point si elle est juste.',
    instructions: [
      'Remets la variable « score » à 0 au départ.',
      'Demande « Combien font 7 × 8 ? » et attends la réponse.',
      'Si réponse = 56, ajoute 1 au score et félicite l’élève ; sinon indique la bonne réponse.',
    ],
    correctionScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('variables', txt('mettre'), drop('score'), txt('à'), num(0)),
        stack('sensing', txt('demander'), str('Combien font 7 × 8 ?'), txt('et attendre')),
        cElse(
          'control',
          [txt('si'), bool('operators', rep('sensing', txt('réponse')), txt('='), num(56)), txt('alors')],
          [
            stack('variables', txt('ajouter'), num(1), txt('à'), drop('score')),
            stack('looks', txt('dire'), str('Bravo ! +1 point'), txt('pendant'), num(2), txt('secondes')),
          ],
          [
            stack('looks', txt('dire'), str('Raté ! La réponse est 56.'), txt('pendant'), num(2), txt('secondes')),
          ]
        ),
      ],
    ],
    pedagogicalExplanation: [
      'Le bloc « demander » stocke automatiquement le texte tapé dans « réponse ».',
      'Le « sinon » garantit un retour pédagogique même en cas d’erreur.',
    ],
    expectedResult: 'Si l’élève tape 56, le score passe à 1 et un message de bravo s’affiche.',
  },
  {
    id: 'ex-7',
    number: 7,
    title: 'Détecteur de mur rouge (labyrinthe)',
    level: 'intermediaire',
    levelLabel: 'Niveau Intermédiaire',
    objective: 'Protéger un parcours grâce à la détection de couleur.',
    statement: 'Dans un jeu de labyrinthe, si le joueur touche un mur rouge, il est renvoyé immédiatement au départ.',
    instructions: [
      'Place le joueur à la position de départ (-200, 0).',
      'Dans une boucle infinie, teste si la couleur rouge est touchée.',
      'Si oui, joue un son, retire 1 vie et renvoie le joueur à (-200, 0).',
    ],
    correctionScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('variables', txt('mettre'), drop('vies'), txt('à'), num(3)),
        stack('motion', txt('aller à x:'), num(-200), txt('y:'), num(0)),
        cBlock(
          'control',
          [txt('répéter indéfiniment')],
          [
            cBlock(
              'control',
              [txt('si'), bool('sensing', txt('couleur'), clr('#DC2626'), txt('touchée ?')), txt('alors')],
              [
                stack('sound', txt('jouer le son'), drop('Pop')),
                stack('variables', txt('ajouter'), num(-1), txt('à'), drop('vies')),
                stack('motion', txt('aller à x:'), num(-200), txt('y:'), num(0)),
              ]
            ),
          ]
        ),
      ],
    ],
    pedagogicalExplanation: [
      'Le test de couleur fonctionne pour n’importe quel décor dessiné en rouge.',
      'Le repositionnement immédiat évite de perdre plusieurs vies sur le même contact.',
    ],
    expectedResult: 'Dès que le joueur effleure un mur rouge, il perd 1 vie et retourne à la case départ.',
  },
  {
    id: 'ex-8',
    number: 8,
    title: 'Compteur à rebours avec alerte finale',
    level: 'avance',
    levelLabel: 'Niveau Avancé',
    objective: 'Programmer un chronomètre décroissant avec boucle conditionnelle et arrêt global.',
    statement: 'Crée un minuteur qui démarre à 10 secondes, diminue chaque seconde et annonce la fin à 0.',
    instructions: [
      'Initialise la variable « temps » à 10.',
      'Utilise « répéter jusqu’à ce que temps = 0 ».',
      'Attends 1 seconde, retire 1 à « temps », puis annonce « Temps écoulé ! » et stoppe tout.',
    ],
    correctionScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('variables', txt('mettre'), drop('temps'), txt('à'), num(10)),
        cBlock(
          'control',
          [txt('répéter jusqu’à ce que'), bool('operators', rep('variables', txt('temps')), txt('='), num(0))],
          [
            stack('control', txt('attendre'), num(1), txt('secondes')),
            stack('variables', txt('ajouter'), num(-1), txt('à'), drop('temps')),
          ]
        ),
        stack('sound', txt('jouer le son'), drop('Pop')),
        stack('looks', txt('dire'), str('Temps écoulé !'), txt('pendant'), num(2), txt('secondes')),
        cap('control', txt('stop'), drop('tout')),
      ],
    ],
    pedagogicalExplanation: [
      'Contrairement à « répéter indéfiniment », la boucle « jusqu’à ce que » s’arrête proprement quand temps atteint 0.',
      'Le bloc « stop tout » fige l’ensemble du jeu à la fin du compte à rebours.',
    ],
    expectedResult: 'Le compteur défile de 10 à 0 puis le lutin sonne et affiche « Temps écoulé ! ».',
  },
  {
    id: 'ex-9',
    number: 9,
    title: 'Collecte d’objets dans une liste',
    level: 'avance',
    levelLabel: 'Niveau Avancé',
    objective: 'Gérer un inventaire dynamique et envoyer un message de victoire.',
    statement: 'Enregistre les objets trouvés dans une liste « inventaire » et déclenche la victoire à 3 éléments.',
    instructions: [
      'Vide la liste « inventaire » au lancement.',
      'Ajoute « Clé » puis vérifie dans une boucle si le joueur touche un trésor.',
      'Quand la liste contient 3 éléments, envoie le message « victoire ».',
    ],
    correctionScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('list', txt('supprimer tout de la liste'), drop('inventaire')),
        cBlock(
          'control',
          [txt('répéter jusqu’à ce que'), bool('operators', rep('list', txt('longueur de'), drop('inventaire')), txt('>='), num(3))],
          [
            cBlock(
              'control',
              [txt('si'), bool('sensing', txt('touche'), drop('Trésor'), txt('?')), txt('alors')],
              [
                stack('list', txt('ajouter'), str('Trésor'), txt('à'), drop('inventaire')),
                stack('sound', txt('jouer le son'), drop('Pop')),
                stack('control', txt('attendre'), num(0.5), txt('secondes')),
              ]
            ),
          ]
        ),
        stack('events', txt('envoyer à tous'), drop('victoire')),
        stack('looks', txt('dire'), str('Inventaire complet !'), txt('pendant'), num(2), txt('secondes')),
      ],
    ],
    pedagogicalExplanation: [
      'La condition « longueur de inventaire >= 3 » vérifie dynamiquement le nombre d’objets ramassés.',
      'La pause de 0,5 seconde évite d’ajouter le même trésor plusieurs fois d’un seul coup.',
    ],
    expectedResult: 'À chaque trésor touché la liste grandit ; au 3e, le message « victoire » est envoyé.',
  },
  {
    id: 'ex-10',
    number: 10,
    title: 'Mini-jeu complet avec score, vies et victoire',
    level: 'avance',
    levelLabel: 'Niveau Avancé',
    objective: 'Orchestrer un vrai jeu Scratch combinant variables, conditions, capteurs et arrêt propre.',
    statement: 'Programme le héros qui gagne des points en touchant l’étoile, perd des vies sur l’obstacle et termine la partie.',
    instructions: [
      'Initialise score à 0, vies à 3 et la position du héros à (0, -100).',
      'Dans une boucle infinie, augmente score sur « Étoile » et diminue vies sur « Obstacle ».',
      'Déclenche la victoire si score >= 10 et Game Over si vies <= 0.',
    ],
    correctionScripts: [
      [
        hat('events', txt('quand'), flag(), txt('est cliqué')),
        stack('variables', txt('mettre'), drop('score'), txt('à'), num(0)),
        stack('variables', txt('mettre'), drop('vies'), txt('à'), num(3)),
        stack('motion', txt('aller à x:'), num(0), txt('y:'), num(-100)),
        cBlock(
          'control',
          [txt('répéter indéfiniment')],
          [
            cBlock(
              'control',
              [txt('si'), bool('sensing', txt('touche'), drop('Étoile'), txt('?')), txt('alors')],
              [
                stack('variables', txt('ajouter'), num(1), txt('à'), drop('score')),
                stack('sound', txt('jouer le son'), drop('Pop')),
              ]
            ),
            cBlock(
              'control',
              [txt('si'), bool('sensing', txt('touche'), drop('Obstacle'), txt('?')), txt('alors')],
              [
                stack('variables', txt('ajouter'), num(-1), txt('à'), drop('vies')),
                stack('motion', txt('aller à x:'), num(0), txt('y:'), num(-100)),
              ]
            ),
            cBlock(
              'control',
              [txt('si'), bool('operators', rep('variables', txt('score')), txt('>='), num(10)), txt('alors')],
              [
                stack('looks', txt('dire'), str('Victoire !'), txt('pendant'), num(2), txt('secondes')),
                cap('control', txt('stop'), drop('tout')),
              ]
            ),
            cBlock(
              'control',
              [txt('si'), bool('operators', rep('variables', txt('vies')), txt('<='), num(0)), txt('alors')],
              [
                stack('looks', txt('dire'), str('Game Over !'), txt('pendant'), num(2), txt('secondes')),
                cap('control', txt('stop'), drop('tout')),
              ]
            ),
          ]
        ),
      ],
    ],
    pedagogicalExplanation: [
      'Toutes les mécaniques essentielles du cours sont réunies : initialisation, boucle principale, capteurs et fins de partie.',
      'Le retour au point de départ après un obstacle évite de perdre toutes ses vies en une fraction de seconde.',
    ],
    expectedResult: 'Le joueur peut gagner en atteignant 10 points ou perdre si ses 3 vies tombent à 0.',
  },
];
