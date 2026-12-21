export type RoboticsDifficulty = 'debutant' | 'intermediaire' | 'avance';

export type ThymioDiagramKind =
  | 'hardware_overview'
  | 'aseba_ide'
  | 'events_loop'
  | 'leds_rgb'
  | 'buttons_5'
  | 'prox_sensors'
  | 'motors_wheels'
  | 'stop_front'
  | 'obstacle_avoidance'
  | 'behaviors'
  | 'if_else_flow'
  | 'line_follower';

export interface AsebaWatchVar {
  name: string;
  value: string;
  note: string;
}

export interface AsebaProgramSpec {
  fileName: string;
  title: string;
  caption: string;
  code: string;
  thymioLedColor?: string;
  watchVars: AsebaWatchVar[];
  events: string[];
  conditions: string[];
  actions: string[];
}

export interface RoboticsKeyNotion {
  title: string;
  explanation: string;
}

export interface RoboticsCourseModule {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  level: RoboticsDifficulty;
  levelLabel: string;
  durationLabel: string;
  diagramId: ThymioDiagramKind;
  objectives: string[];
  keyNotions: RoboticsKeyNotion[];
  stepByStep: string[];
  asebaProgram: AsebaProgramSpec;
  summary: string;
}

export interface RoboticsLineExplanation {
  lineRange: string;
  instruction: string;
  meaning: string;
}

export interface RoboticsCorrectedExercise {
  id: string;
  number: number;
  title: string;
  level: RoboticsDifficulty;
  levelLabel: string;
  objective: string;
  statement: string;
  instructions: string[];
  asebaProgram: AsebaProgramSpec;
  lineExplanations: RoboticsLineExplanation[];
  expectedResult: string;
}

export interface RoboticsLevelMeta {
  id: RoboticsDifficulty;
  title: string;
  badgeColor: string;
}

export const ROBOTICS_LEVEL_META: Record<RoboticsDifficulty, RoboticsLevelMeta> = {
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

export const ROBOTICS_COURSE_MODULES: RoboticsCourseModule[] = [
  {
    id: 'rob-mod-1',
    number: 1,
    title: 'Découvrir le robot Thymio II',
    subtitle: 'Identifier les capteurs, les boutons, les LEDs et les roues motrices du robot éducatif.',
    level: 'debutant',
    levelLabel: 'Débutant',
    durationLabel: '30 min',
    diagramId: 'hardware_overview',
    objectives: [
      'Localiser les 7 capteurs horizontaux et les 2 capteurs de sol.',
      'Reconnaître les 5 boutons capacitifs et les LEDs RGB.',
      'Comprendre le rôle des deux roues motrices indépendantes.',
    ],
    keyNotions: [
      {
        title: 'Les capteurs',
        explanation: 'Ils jouent le rôle des « yeux » du Thymio : 5 à l’avant, 2 à l’arrière et 2 sous le robot pour lire le sol.',
      },
      {
        title: 'Les actionneurs',
        explanation: 'Les deux moteurs (gauche et droit), les LEDs colorées et le haut-parleur permettent au robot d’agir.',
      },
    ],
    stepByStep: [
      'Observer la face avant du robot et compter les 5 capteurs infrarouges noirs.',
      'Repérer la flèche centrale et les 4 boutons directionnels autour.',
      'Allumer Thymio en appuyant 2 secondes sur le bouton central.',
    ],
    asebaProgram: {
      fileName: 'decouverte_thymio.aesl',
      title: 'Signal de bienvenue Thymio',
      caption: 'Allume la LED supérieure en vert et joue un petit son de démarrage.',
      thymioLedColor: '#22C55E',
      code: [
        '# Programme de bienvenue Thymio II',
        'call leds.top(0, 32, 8)',
        'call sound.system(1)',
      ].join('\n'),
      watchVars: [
        { name: 'leds.top', value: '[0, 32, 8]', note: 'Couleur verte RGB (0..32)' },
        { name: 'motor.left.target', value: '0', note: 'Roue gauche à l’arrêt' },
        { name: 'motor.right.target', value: '0', note: 'Roue droite à l’arrêt' },
      ],
      events: ['Démarrage du programme'],
      conditions: ['Aucune condition'],
      actions: ['Allumer le dessus en vert', 'Jouer le son système 1'],
    },
    summary: 'Thymio II est un robot complet équipé de capteurs pour percevoir son environnement, d’un microprocesseur pour réfléchir et de moteurs/LEDs pour agir.',
  },
  {
    id: 'rob-mod-2',
    number: 2,
    title: 'Prendre en main Aseba Studio',
    subtitle: 'Comprendre la fenêtre d’édition, les boutons Charger/Exécuter et l’inspecteur de variables.',
    level: 'debutant',
    levelLabel: 'Débutant',
    durationLabel: '30 min',
    diagramId: 'aseba_ide',
    objectives: [
      'Écrire, charger et exécuter un programme dans Aseba Studio.',
      'Surveiller les valeurs des capteurs en temps réel.',
      'Commenter son code avec le symbole #.',
    ],
    keyNotions: [
      {
        title: 'Charger puis Exécuter',
        explanation: '« Charger » envoie le code dans la mémoire de Thymio ; « Exécuter » lance immédiatement son fonctionnement.',
      },
      {
        title: 'Commentaires (#)',
        explanation: 'Tout ce qui suit # sur une ligne sert à expliquer le programme pour les humains.',
      },
    ],
    stepByStep: [
      'Brancher Thymio en USB et vérifier que le nœud thymio-II est sélectionné.',
      'Saisir deux instructions simples puis cliquer sur Charger.',
      'Cliquer sur Exécuter et observer les variables à droite.',
    ],
    asebaProgram: {
      fileName: 'premier_aseba.aesl',
      title: 'Test de liaison USB',
      caption: 'Affiche une lumière bleue cyan lorsque le programme est chargé et lancé.',
      thymioLedColor: '#0EA5E9',
      code: [
        '# Test de connexion dans Aseba Studio',
        'call leds.top(0, 20, 32)',
        'motor.left.target = 0',
        'motor.right.target = 0',
      ].join('\n'),
      watchVars: [
        { name: 'temperature', value: '220', note: 'Température interne (en dixièmes de °C)' },
        { name: 'prox.horizontal[2]', value: '0', note: 'Capteur central libre' },
      ],
      events: ['Exécution directe'],
      conditions: ['Aucune'],
      actions: ['Allumer la LED en bleu cyan', 'Maintenir les moteurs à 0'],
    },
    summary: 'Aseba Studio est l’environnement officiel pour écrire, vérifier, transférer et déboguer les programmes Aseba sur le robot Thymio II.',
  },
  {
    id: 'rob-mod-3',
    number: 3,
    title: 'La logique événementielle Aseba',
    subtitle: 'Découvrir comment onevent réagit automatiquement aux capteurs et aux boutons.',
    level: 'debutant',
    levelLabel: 'Débutant',
    durationLabel: '35 min',
    diagramId: 'events_loop',
    objectives: [
      'Comprendre le mot-clé onevent.',
      'Différencier un événement d’une condition if.',
      'Structurer proprement un programme événementiel.',
    ],
    keyNotions: [
      {
        title: 'onevent',
        explanation: 'Un bloc onevent s’exécute automatiquement dès que le capteur ou le bouton concerné est mis à jour.',
      },
      {
        title: 'Réactivité permanente',
        explanation: 'Pas besoin d’écrire une boucle infinie : Thymio appelle vos onevent plusieurs fois par seconde.',
      },
    ],
    stepByStep: [
      'Identifier l’événement déclencheur (ex. onevent button.center).',
      'Écrire la condition éventuelle avec if ... then ... end.',
      'Ajouter l’action sur les LEDs ou les moteurs.',
    ],
    asebaProgram: {
      fileName: 'evenement_base.aesl',
      title: 'Réaction au bouton central',
      caption: 'Quand le bouton central est appuyé, la coque devient violette.',
      thymioLedColor: '#8B5CF6',
      code: [
        '# Événement simple sur le bouton central',
        'onevent button.center',
        '  if button.center == 1 then',
        '    call leds.top(24, 0, 32)',
        '  end',
      ].join('\n'),
      watchVars: [
        { name: 'button.center', value: '1', note: '1 = appuyé, 0 = relâché' },
      ],
      events: ['onevent button.center'],
      conditions: ['if button.center == 1'],
      actions: ['Allumer la coque en violet'],
    },
    summary: 'Un programme Aseba suit le modèle Événement → Condition → Action grâce au mot-clé onevent.',
  },
  {
    id: 'rob-mod-4',
    number: 4,
    title: 'Contrôler les LEDs RGB',
    subtitle: 'Mélanger le Rouge, le Vert et le Bleu avec une intensité réelle comprise entre 0 et 32.',
    level: 'debutant',
    levelLabel: 'Débutant',
    durationLabel: '30 min',
    diagramId: 'leds_rgb',
    objectives: [
      'Maîtriser la fonction call leds.top(R, G, B).',
      'Respecter la plage officielle 0 à 32 sur chaque canal.',
      'Éteindre les LEDs avec (0, 0, 0).',
    ],
    keyNotions: [
      {
        title: 'Plage 0 à 32',
        explanation: 'Contrairement à 0..255 sur le web, chaque canal LED de Thymio II varie strictement de 0 (éteint) à 32 (maximum).',
      },
      {
        title: 'Mélange additif',
        explanation: 'Rouge + Vert donne du jaune/orange ; Rouge + Bleu donne du violet ; les trois à 32 donnent du blanc.',
      },
    ],
    stepByStep: [
      'Tester les trois couleurs primaires : (32,0,0), (0,32,0), (0,0,32).',
      'Combiner deux canaux pour créer de l’orange (32,16,0).',
      'Associer un bouton pour éteindre la lumière.',
    ],
    asebaProgram: {
      fileName: 'leds_couleurs.aesl',
      title: 'Palette lumineuse RGB',
      caption: 'Allume le robot en orange chaud au démarrage puis en vert au clic central.',
      thymioLedColor: '#F97316',
      code: [
        '# Mélange de couleurs RGB (0 à 32)',
        'call leds.top(32, 16, 0)',
        '',
        'onevent button.center',
        '  call leds.top(0, 32, 0)',
      ].join('\n'),
      watchVars: [
        { name: 'leds.top', value: '[32, 16, 0]', note: 'Orange vif' },
      ],
      events: ['onevent button.center'],
      conditions: ['Aucune'],
      actions: ['Passer la LED de orange à vert'],
    },
    summary: 'La commande call leds.top(R, G, B) accepte trois entiers de 0 à 32 pour produire toutes les couleurs sur Thymio.',
  },
  {
    id: 'rob-mod-5',
    number: 5,
    title: 'Utiliser les 5 boutons capacitifs',
    subtitle: 'Télécommander les couleurs et les déplacements avec la croix directionnelle.',
    level: 'debutant',
    levelLabel: 'Débutant',
    durationLabel: '35 min',
    diagramId: 'buttons_5',
    objectives: [
      'Lire les événements button.forward, backward, left, right et center.',
      'Vérifier la pression avec == 1.',
      'Arrêter proprement le robot via le bouton central.',
    ],
    keyNotions: [
      {
        title: 'Boutons tactiles',
        explanation: 'Un simple effleurement du doigt fait passer la variable du bouton de 0 à 1.',
      },
      {
        title: 'Sécurité moteur',
        explanation: 'Toujours prévoir un bouton d’arrêt mettant left et right à 0.',
      },
    ],
    stepByStep: [
      'Créer un événement onevent button.forward pour avancer.',
      'Créer onevent button.center pour tout stopper.',
      'Tester en posant le robot sur une table dégagée.',
    ],
    asebaProgram: {
      fileName: 'boutons_commande.aesl',
      title: 'Commandes tactiles avant et stop',
      caption: 'La flèche avant démarre Thymio ; le bouton central l’arrête instantanément.',
      thymioLedColor: '#2563EB',
      code: [
        '# Avancer avec la flèche avant, stopper au centre',
        'onevent button.forward',
        '  if button.forward == 1 then',
        '    motor.left.target = 250',
        '    motor.right.target = 250',
        '    call leds.top(0, 32, 0)',
        '  end',
        '',
        'onevent button.center',
        '  if button.center == 1 then',
        '    motor.left.target = 0',
        '    motor.right.target = 0',
        '    call leds.top(32, 0, 0)',
        '  end',
      ].join('\n'),
      watchVars: [
        { name: 'button.forward', value: '0', note: 'Bouton avant' },
        { name: 'button.center', value: '1', note: 'Bouton stop' },
      ],
      events: ['onevent button.forward', 'onevent button.center'],
      conditions: ['if button.forward == 1', 'if button.center == 1'],
      actions: ['Avancer droit à 250', 'Stopper les deux moteurs'],
    },
    summary: 'Les 5 boutons de Thymio permettent de construire une interface de pilotage immédiate et intuitive.',
  },
  {
    id: 'rob-mod-6',
    number: 6,
    title: 'Les capteurs de proximité horizontaux',
    subtitle: 'Mesurer la distance d’un obstacle grâce au tableau prox.horizontal[0..6].',
    level: 'intermediaire',
    levelLabel: 'Intermédiaire',
    durationLabel: '40 min',
    diagramId: 'prox_sensors',
    objectives: [
      'Connaître l’indexation de 0 (avant-gauche) à 6 (arrière-droite).',
      'Interpréter les valeurs numériques (0 = loin, > 1500 = proche).',
      'Déclencher une réaction grâce à onevent prox.',
    ],
    keyNotions: [
      {
        title: 'Tableau prox.horizontal',
        explanation: 'Les index 0 à 4 sont situés à l’avant (2 est pile au milieu). Les index 5 et 6 regardent vers l’arrière.',
      },
      {
        title: 'Seuil de détection',
        explanation: 'Plus un objet est proche, plus la valeur grimpe (environ 1500 à 4000).',
      },
    ],
    stepByStep: [
      'Ouvrir l’inspecteur Aseba Studio et approcher la main du capteur central [2].',
      'Noter la valeur affichée à environ 5 cm puis choisir un seuil (1500).',
      'Allumer la LED en rouge quand le seuil est dépassé.',
    ],
    asebaProgram: {
      fileName: 'capteur_prox.aesl',
      title: 'Détecteur frontal simple',
      caption: 'Passe en rouge dès qu’une main s’approche devant le capteur central [2].',
      thymioLedColor: '#EF4444',
      code: [
        '# Alerte lumineuse si un obstacle est devant [2]',
        'onevent prox',
        '  if prox.horizontal[2] > 1500 then',
        '    call leds.top(32, 0, 0)',
        '  else',
        '    call leds.top(0, 32, 0)',
        '  end',
      ].join('\n'),
      watchVars: [
        { name: 'prox.horizontal[2]', value: '2140', note: 'Obstacle proche détecté' },
      ],
      events: ['onevent prox'],
      conditions: ['if prox.horizontal[2] > 1500'],
      actions: ['LED rouge si obstacle', 'LED verte si voie libre'],
    },
    summary: 'prox.horizontal[0..6] mesure la réflexion infrarouge pour détecter les obstacles devant et derrière le robot.',
  },
  {
    id: 'rob-mod-7',
    number: 7,
    title: 'Piloter les moteurs et les virages',
    subtitle: 'Maîtriser la vitesse différentielle des roues gauche et droite.',
    level: 'intermediaire',
    levelLabel: 'Intermédiaire',
    durationLabel: '35 min',
    diagramId: 'motors_wheels',
    objectives: [
      'Commander indépendamment motor.left.target et motor.right.target.',
      'Avancer droit, reculer et pivoter sur place.',
      'Utiliser timer.period[0] pour limiter la durée d’un mouvement.',
    ],
    keyNotions: [
      {
        title: 'Plage de vitesse',
        explanation: 'Les vitesses vont de -500 (marche arrière rapide) à +500 (marche avant rapide). 0 arrête la roue.',
      },
      {
        title: 'Pivoter sur place',
        explanation: 'Mettre une roue en avant (+200) et l’autre en arrière (-200) fait tourner le robot sur lui-même.',
      },
    ],
    stepByStep: [
      'Fixer left = 250 et right = 250 pour avancer droit.',
      'Régler left = 200 et right = -200 pour pivoter à droite.',
      'Utiliser timer0 pour stopper automatiquement après 1 seconde.',
    ],
    asebaProgram: {
      fileName: 'moteurs_pivot.aesl',
      title: 'Pivot temporisé à droite',
      caption: 'Pivote sur place pendant 1 seconde puis s’arrête proprement.',
      thymioLedColor: '#EA580C',
      code: [
        '# Pivoter à droite pendant 1000 ms puis arrêter',
        'onevent button.right',
        '  if button.right == 1 then',
        '    motor.left.target = 200',
        '    motor.right.target = -200',
        '    timer.period[0] = 1000',
        '  end',
        '',
        'onevent timer0',
        '  motor.left.target = 0',
        '  motor.right.target = 0',
        '  timer.period[0] = 0',
      ].join('\n'),
      watchVars: [
        { name: 'motor.left.target', value: '200', note: 'Roue gauche en avant' },
        { name: 'motor.right.target', value: '-200', note: 'Roue droite en arrière' },
      ],
      events: ['onevent button.right', 'onevent timer0'],
      conditions: ['if button.right == 1'],
      actions: ['Pivoter 1 s', 'Arrêter les moteurs'],
    },
    summary: 'La différence de vitesse entre les deux roues contrôle toutes les trajectoires du Thymio II.',
  },
  {
    id: 'rob-mod-8',
    number: 8,
    title: 'Freinage d’urgence devant un mur',
    subtitle: 'Arrêter automatiquement le robot dès qu’un obstacle apparaît.',
    level: 'intermediaire',
    levelLabel: 'Intermédiaire',
    durationLabel: '35 min',
    diagramId: 'stop_front',
    objectives: [
      'Combiner les capteurs [1], [2] et [3] avec l’opérateur or.',
      'Arrêter les moteurs sans choc contre l’obstacle.',
      'Signaliser l’arrêt par une couleur rouge.',
    ],
    keyNotions: [
      {
        title: 'Opérateur or',
        explanation: 'Un seul des trois capteurs avant qui voit un mur suffit à déclencher le freinage.',
      },
      {
        title: 'Boucle capteur continue',
        explanation: 'onevent prox vérifie l’obstacle 10 fois par seconde pour réagir instantanément.',
      },
    ],
    stepByStep: [
      'Vérifier prox.horizontal[1], [2] et [3] > 1800.',
      'Si vrai, stopper les deux moteurs et passer en rouge.',
      'Sinon, avancer doucement à 200 en vert.',
    ],
    asebaProgram: {
      fileName: 'frein_urgence.aesl',
      title: 'Arrêt automatique anti-collision',
      caption: 'Avance en vert et freine en rouge dès qu’un mur est détecté devant.',
      thymioLedColor: '#DC2626',
      code: [
        '# Freinage automatique si un obstacle est devant',
        'onevent prox',
        '  if prox.horizontal[1] > 1800 or prox.horizontal[2] > 1800 or prox.horizontal[3] > 1800 then',
        '    motor.left.target = 0',
        '    motor.right.target = 0',
        '    call leds.top(32, 0, 0)',
        '  else',
        '    motor.left.target = 200',
        '    motor.right.target = 200',
        '    call leds.top(0, 32, 0)',
        '  end',
      ].join('\n'),
      watchVars: [
        { name: 'prox.horizontal[2]', value: '1950', note: 'Seuil franchi -> STOP' },
      ],
      events: ['onevent prox'],
      conditions: ['prox[1], [2] ou [3] > 1800'],
      actions: ['Stopper en rouge', 'Avancer en vert'],
    },
    summary: 'Combiner plusieurs capteurs frontaux avec « or » garantit un freinage fiable même sur un obstacle décalé.',
  },
  {
    id: 'rob-mod-9',
    number: 9,
    title: 'Structures conditionnelles if / elseif / else',
    subtitle: 'Prendre plusieurs décisions ordonnées selon la direction de l’obstacle.',
    level: 'intermediaire',
    levelLabel: 'Intermédiaire',
    durationLabel: '40 min',
    diagramId: 'if_else_flow',
    objectives: [
      'Écrire un embranchement multiple avec if, elseif, else et end.',
      'Distinguer un obstacle à gauche d’un obstacle à droite.',
      'Vérifier la fermeture obligatoire par end.',
    ],
    keyNotions: [
      {
        title: 'elseif',
        explanation: 'Permet de tester une deuxième condition si la première est fausse, sans empiler trop de if.',
      },
      {
        title: 'Un seul end par if',
        explanation: 'Un bloc if/elseif/else se termine toujours par un unique mot-clé end.',
      },
    ],
    stepByStep: [
      'Tester d’abord si le capteur avant-gauche [0] voit un objet.',
      'Tester ensuite le capteur avant-droit [4] avec elseif.',
      'Allumer la LED en bleu sinon (voie libre).',
    ],
    asebaProgram: {
      fileName: 'decision_multi.aesl',
      title: 'Détection gauche / droite',
      caption: 'Affiche jaune si l’obstacle est à gauche, violet à droite, bleu si libre.',
      thymioLedColor: '#3B82F6',
      code: [
        '# Décision à 3 branches avec if / elseif / else',
        'onevent prox',
        '  if prox.horizontal[0] > 1500 then',
        '    call leds.top(32, 24, 0)',
        '  elseif prox.horizontal[4] > 1500 then',
        '    call leds.top(24, 0, 32)',
        '  else',
        '    call leds.top(0, 12, 32)',
        '  end',
      ].join('\n'),
      watchVars: [
        { name: 'prox.horizontal[0]', value: '0', note: 'Avant gauche' },
        { name: 'prox.horizontal[4]', value: '0', note: 'Avant droite' },
      ],
      events: ['onevent prox'],
      conditions: ['prox[0] > 1500', 'elseif prox[4] > 1500'],
      actions: ['LED jaune / violette / bleue'],
    },
    summary: 'elseif rend les décisions multi-cas lisibles et garantit qu’une seule branche est exécutée à la fois.',
  },
  {
    id: 'rob-mod-10',
    number: 10,
    title: 'Évitement autonome d’obstacles',
    subtitle: 'Permettre au robot d’esquiver intelligemment les murs sans intervention humaine.',
    level: 'avance',
    levelLabel: 'Avancé',
    durationLabel: '45 min',
    diagramId: 'obstacle_avoidance',
    objectives: [
      'Comparer les capteurs gauches et droits pour choisir le bon sens de rotation.',
      'Maintenir une navigation fluide sans blocage.',
      'Visualiser la manœuvre via la couleur des LEDs.',
    ],
    keyNotions: [
      {
        title: 'Esquive différentielle',
        explanation: 'Si un obstacle est à gauche, on tourne à droite ; s’il est à droite, on tourne à gauche.',
      },
      {
        title: 'Recul ou pivot',
        explanation: 'Un pivot symétrique (+200 / -200) dégage rapidement le Thymio d’un coin.',
      },
    ],
    stepByStep: [
      'Tester les capteurs gauches [0] ou [1] pour pivoter à droite.',
      'Tester les capteurs droits [3] ou [4] pour pivoter à gauche.',
      'Sinon, avancer droit à vitesse modérée (220).',
    ],
    asebaProgram: {
      fileName: 'evitement_autonome.aesl',
      title: 'Explorateur anti-obstacle',
      caption: 'Le robot esquive tout seul les obstacles rencontrés sur sa route.',
      thymioLedColor: '#16A34A',
      code: [
        '# Évitement autonome gauche / droite',
        'onevent prox',
        '  if prox.horizontal[0] > 1500 or prox.horizontal[1] > 1500 then',
        '    motor.left.target = 220',
        '    motor.right.target = -220',
        '    call leds.top(32, 16, 0)',
        '  elseif prox.horizontal[3] > 1500 or prox.horizontal[4] > 1500 then',
        '    motor.left.target = -220',
        '    motor.right.target = 220',
        '    call leds.top(32, 16, 0)',
        '  else',
        '    motor.left.target = 220',
        '    motor.right.target = 220',
        '    call leds.top(0, 32, 0)',
        '  end',
      ].join('\n'),
      watchVars: [
        { name: 'prox.horizontal[1]', value: '420', note: 'Avant gauche' },
        { name: 'prox.horizontal[3]', value: '1890', note: 'Obstacle à droite -> esquive gauche' },
      ],
      events: ['onevent prox'],
      conditions: ['Obstacle gauche', 'Obstacle droite', 'Voie libre'],
      actions: ['Pivoter droite', 'Pivoter gauche', 'Avancer droit'],
    },
    summary: 'L’évitement autonome combine lecture multi-capteurs et décision conditionnelle pour explorer une pièce librement.',
  },
  {
    id: 'rob-mod-11',
    number: 11,
    title: 'Variables d’état et comportements',
    subtitle: 'Activer ou mettre en pause un mode autonome grâce à une variable d’état.',
    level: 'avance',
    levelLabel: 'Avancé',
    durationLabel: '40 min',
    diagramId: 'behaviors',
    objectives: [
      'Déclarer une variable avec le mot-clé var.',
      'Créer un mode MARCHE (actif = 1) et un mode PAUSE (actif = 0).',
      'Combiner deux événements qui partagent la même variable.',
    ],
    keyNotions: [
      {
        title: 'var',
        explanation: 'En Aseba, toutes les variables doivent être déclarées en haut du programme avec var.',
      },
      {
        title: 'Machine à états',
        explanation: 'Une variable d’état permet de changer le comportement global du robot d’un simple clic.',
      },
    ],
    stepByStep: [
      'Déclarer var actif = 0 en première ligne.',
      'Utiliser button.forward pour mettre actif = 1 et button.center pour actif = 0.',
      'Exécuter les moteurs uniquement quand actif == 1.',
    ],
    asebaProgram: {
      fileName: 'mode_actif.aesl',
      title: 'Interrupteur Marche / Pause',
      caption: 'Démarre l’exploration avec la flèche avant et met en pause avec le centre.',
      thymioLedColor: '#0EA5E9',
      code: [
        '# Variable d’état Marche / Pause',
        'var actif = 0',
        '',
        'onevent button.forward',
        '  if button.forward == 1 then',
        '    actif = 1',
        '  end',
        '',
        'onevent button.center',
        '  if button.center == 1 then',
        '    actif = 0',
        '  end',
        '',
        'onevent prox',
        '  if actif == 1 then',
        '    motor.left.target = 200',
        '    motor.right.target = 200',
        '    call leds.top(0, 32, 0)',
        '  else',
        '    motor.left.target = 0',
        '    motor.right.target = 0',
        '    call leds.top(0, 0, 32)',
        '  end',
      ].join('\n'),
      watchVars: [
        { name: 'actif', value: '1', note: '1 = en marche, 0 = en pause' },
      ],
      events: ['onevent button.forward', 'onevent button.center', 'onevent prox'],
      conditions: ['if actif == 1'],
      actions: ['Avancer en vert', 'Pause en bleu'],
    },
    summary: 'Les variables d’état (var) rendent les robots beaucoup plus propres, sûrs et faciles à piloter.',
  },
  {
    id: 'rob-mod-12',
    number: 12,
    title: 'Suiveur de ligne noire (capteurs de sol)',
    subtitle: 'Utiliser prox.ground.delta[0] et [1] pour suivre automatiquement un circuit tracé au sol.',
    level: 'avance',
    levelLabel: 'Avancé',
    durationLabel: '50 min',
    diagramId: 'line_follower',
    objectives: [
      'Comprendre la lecture de luminosité réfléchie des capteurs de sol.',
      'Corriger la trajectoire dès qu’un capteur quitte le ruban noir.',
      'Réussir un tour complet de circuit.',
    ],
    keyNotions: [
      {
        title: 'prox.ground.delta',
        explanation: 'Sur du blanc (forte réflexion) la valeur est élevée (~800). Sur du noir (peu de réflexion) elle est basse (< 350).',
      },
      {
        title: 'Correction douce',
        explanation: 'Ralentir ou inverser une roue ramène immédiatement le robot sur l’axe de la piste.',
      },
    ],
    stepByStep: [
      'Tester les valeurs de prox.ground.delta[0] (gauche) et [1] (droite) sur blanc puis sur noir.',
      'Si gauche est sur noir, tourner à gauche.',
      'Si droite est sur noir, tourner à droite ; sinon avancer tout droit.',
    ],
    asebaProgram: {
      fileName: 'suiveur_ligne.aesl',
      title: 'Suiveur de piste noire',
      caption: 'Reste centré sur un ruban noir grâce aux deux capteurs infrarouges sous Thymio.',
      thymioLedColor: '#10B981',
      code: [
        '# Suiveur de ligne noire avec prox.ground.delta',
        'onevent prox',
        '  if prox.ground.delta[0] < 350 and prox.ground.delta[1] > 350 then',
        '    motor.left.target = 50',
        '    motor.right.target = 250',
        '    call leds.top(32, 20, 0)',
        '  elseif prox.ground.delta[1] < 350 and prox.ground.delta[0] > 350 then',
        '    motor.left.target = 250',
        '    motor.right.target = 50',
        '    call leds.top(0, 20, 32)',
        '  else',
        '    motor.left.target = 200',
        '    motor.right.target = 200',
        '    call leds.top(0, 32, 0)',
        '  end',
      ].join('\n'),
      watchVars: [
        { name: 'prox.ground.delta[0]', value: '180', note: 'Capteur sol gauche (noir)' },
        { name: 'prox.ground.delta[1]', value: '790', note: 'Capteur sol droite (blanc)' },
      ],
      events: ['onevent prox'],
      conditions: ['Gauche sur noir', 'Droite sur noir'],
      actions: ['Corriger à gauche', 'Corriger à droite', 'Avancer droit'],
    },
    summary: 'Le suiveur de ligne illustre le principe fondamental de la robotique : une boucle capteur → calcul → correction motrice.',
  },
];

export const ROBOTICS_CORRECTED_EXERCISES: RoboticsCorrectedExercise[] = [
  {
    id: 'rob-ex-1',
    number: 1,
    title: 'Lampe tricolore au bouton',
    level: 'debutant',
    levelLabel: 'Débutant',
    objective: 'Commander trois couleurs RGB officielles (0..32) à l’aide des boutons tactiles.',
    statement: 'Programme Thymio pour afficher rouge avec la flèche avant, vert avec la flèche droite et bleu avec la flèche gauche.',
    instructions: [
      'Utilise un onevent pour chaque flèche.',
      'Respecte la plage 0 à 32 sur call leds.top.',
      'Éteins la lumière avec le bouton central.',
    ],
    asebaProgram: {
      fileName: 'ex1_tricolore.aesl',
      title: 'LEDs tricolores',
      caption: 'Chaque bouton tactile allume une couleur primaire différente.',
      thymioLedColor: '#EF4444',
      code: [
        'onevent button.forward',
        '  if button.forward == 1 then',
        '    call leds.top(32, 0, 0)',
        '  end',
        '',
        'onevent button.right',
        '  if button.right == 1 then',
        '    call leds.top(0, 32, 0)',
        '  end',
        '',
        'onevent button.left',
        '  if button.left == 1 then',
        '    call leds.top(0, 0, 32)',
        '  end',
      ].join('\n'),
      watchVars: [{ name: 'leds.top', value: '[32, 0, 0]', note: 'Rouge vif' }],
      events: ['onevent button.forward', 'onevent button.right', 'onevent button.left'],
      conditions: ['if button == 1'],
      actions: ['Allumer rouge', 'Allumer vert', 'Allumer bleu'],
    },
    lineExplanations: [
      { lineRange: 'L1-L4', instruction: 'onevent button.forward ...', meaning: 'Allume la LED en rouge dès l’appui sur avant.' },
      { lineRange: 'L6-L9', instruction: 'onevent button.right ...', meaning: 'Allume la LED en vert dès l’appui sur droite.' },
      { lineRange: 'L11-L14', instruction: 'onevent button.left ...', meaning: 'Allume la LED en bleu dès l’appui sur gauche.' },
    ],
    expectedResult: 'Thymio change immédiatement de couleur primaire selon le bouton touché.',
  },
  {
    id: 'rob-ex-2',
    number: 2,
    title: 'Avancer 2 secondes puis stopper',
    level: 'debutant',
    levelLabel: 'Débutant',
    objective: 'Combiner moteurs et minuteur matériel timer0.',
    statement: 'Lorsque tu appuies sur le bouton avant, le robot avance pendant exactement 2 secondes puis s’arrête tout seul.',
    instructions: [
      'Règle les deux moteurs à 250 au clic sur button.forward.',
      'Lance timer.period[0] = 2000.',
      'Arrête les moteurs et le minuteur dans onevent timer0.',
    ],
    asebaProgram: {
      fileName: 'ex2_avance_timer.aesl',
      title: 'Trajet minuté 2 secondes',
      caption: 'Avance à vitesse constante puis coupe le moteur à la fin des 2000 ms.',
      thymioLedColor: '#2563EB',
      code: [
        'onevent button.forward',
        '  if button.forward == 1 then',
        '    motor.left.target = 250',
        '    motor.right.target = 250',
        '    timer.period[0] = 2000',
        '    call leds.top(0, 32, 0)',
        '  end',
        '',
        'onevent timer0',
        '  motor.left.target = 0',
        '  motor.right.target = 0',
        '  timer.period[0] = 0',
        '  call leds.top(32, 0, 0)',
      ].join('\n'),
      watchVars: [{ name: 'timer.period[0]', value: '2000', note: 'Durée en millisecondes' }],
      events: ['onevent button.forward', 'onevent timer0'],
      conditions: ['if button.forward == 1'],
      actions: ['Avancer 2 s en vert', 'Arrêter en rouge'],
    },
    lineExplanations: [
      { lineRange: 'L3-L5', instruction: 'timer.period[0] = 2000', meaning: 'Démarre les moteurs et programme l’événement timer0 après 2 secondes.' },
      { lineRange: 'L9-L13', instruction: 'onevent timer0 ...', meaning: 'Stoppe les moteurs, désactive le timer et passe la LED en rouge.' },
    ],
    expectedResult: 'Thymio parcourt une ligne droite pendant 2 secondes précises puis s’immobilise.',
  },
  {
    id: 'rob-ex-3',
    number: 3,
    title: 'Alarme anti-tapotement',
    level: 'debutant',
    levelLabel: 'Débutant',
    objective: 'Exploiter l’accéléromètre via l’événement onevent tap.',
    statement: 'Fais réagir Thymio par une lumière orange et un son dès qu’on tapote doucement sur sa coque.',
    instructions: [
      'Déclare le bloc onevent tap.',
      'Allume la LED en orange (32, 16, 0).',
      'Joue un son système avec call sound.system(4).',
    ],
    asebaProgram: {
      fileName: 'ex3_tap_alarme.aesl',
      title: 'Détection de choc',
      caption: 'Émet une alerte sonore et orange lorsqu’on tapote le robot.',
      thymioLedColor: '#F97316',
      code: [
        'onevent tap',
        '  call leds.top(32, 16, 0)',
        '  call sound.system(4)',
      ].join('\n'),
      watchVars: [{ name: 'acc[2]', value: '23', note: 'Accélération verticale détectée' }],
      events: ['onevent tap'],
      conditions: ['Choc détecté par l’accéléromètre'],
      actions: ['Allumer en orange', 'Jouer l’alerte sonore'],
    },
    lineExplanations: [
      { lineRange: 'L1', instruction: 'onevent tap', meaning: 'Déclenché automatiquement lorsqu’un choc léger est ressenti.' },
      { lineRange: 'L2-L3', instruction: 'call leds.top / call sound.system', meaning: 'Produit une réponse visuelle et sonore immédiate.' },
    ],
    expectedResult: 'Une petite tape sur le robot déclenche immédiatement le bip et la couleur orange.',
  },
  {
    id: 'rob-ex-4',
    number: 4,
    title: 'Robot timide (recul devant la main)',
    level: 'intermediaire',
    levelLabel: 'Intermédiaire',
    objective: 'Utiliser un capteur frontal pour faire reculer le robot par réflexe.',
    statement: 'Si un objet s’approche trop près du capteur central [2], Thymio recule ; sinon il reste calme en vert.',
    instructions: [
      'Vérifie prox.horizontal[2] > 2000 dans onevent prox.',
      'Si vrai, règle les deux moteurs à -200 et allume en rouge.',
      'Sinon, stoppe les moteurs et allume en vert.',
    ],
    asebaProgram: {
      fileName: 'ex4_robot_timide.aesl',
      title: 'Comportement timide',
      caption: 'Recule automatiquement tant que ta main reste trop près.',
      thymioLedColor: '#EF4444',
      code: [
        'onevent prox',
        '  if prox.horizontal[2] > 2000 then',
        '    motor.left.target = -200',
        '    motor.right.target = -200',
        '    call leds.top(32, 0, 0)',
        '  else',
        '    motor.left.target = 0',
        '    motor.right.target = 0',
        '    call leds.top(0, 32, 0)',
        '  end',
      ].join('\n'),
      watchVars: [{ name: 'prox.horizontal[2]', value: '2450', note: 'Main détectée -> recul' }],
      events: ['onevent prox'],
      conditions: ['prox.horizontal[2] > 2000'],
      actions: ['Reculer à -200 en rouge', 'S’arrêter en vert'],
    },
    lineExplanations: [
      { lineRange: 'L2', instruction: 'if prox.horizontal[2] > 2000 then', meaning: 'Détecte une main à quelques centimètres devant.' },
      { lineRange: 'L3-L4', instruction: 'motor.*.target = -200', meaning: 'Une vitesse négative fait tourner les roues en marche arrière.' },
    ],
    expectedResult: 'Thymio recule tant qu’on approche la main et s’immobilise dès qu’on la retire.',
  },
  {
    id: 'rob-ex-5',
    number: 5,
    title: 'Robot suiveur de main',
    level: 'intermediaire',
    levelLabel: 'Intermédiaire',
    objective: 'Exploiter une plage de distance (entre deux seuils) pour avancer vers la main.',
    statement: 'Fais avancer Thymio vers ta main lorsqu’elle est à moyenne distance, et arrête-le quand elle est très proche.',
    instructions: [
      'Si prox[2] > 2800, arrête les moteurs (trop près).',
      'Sinon si prox[2] > 1000, avance à 220 (bonne distance).',
      'Sinon reste immobile en bleu.',
    ],
    asebaProgram: {
      fileName: 'ex5_suiveur_main.aesl',
      title: 'Suivre une main sans la toucher',
      caption: 'Reste à une distance de sécurité de la main présentée devant lui.',
      thymioLedColor: '#0EA5E9',
      code: [
        'onevent prox',
        '  if prox.horizontal[2] > 2800 then',
        '    motor.left.target = 0',
        '    motor.right.target = 0',
        '    call leds.top(32, 0, 0)',
        '  elseif prox.horizontal[2] > 1000 then',
        '    motor.left.target = 220',
        '    motor.right.target = 220',
        '    call leds.top(0, 32, 0)',
        '  else',
        '    motor.left.target = 0',
        '    motor.right.target = 0',
        '    call leds.top(0, 0, 32)',
        '  end',
      ].join('\n'),
      watchVars: [{ name: 'prox.horizontal[2]', value: '1650', note: 'Zone de suivi active' }],
      events: ['onevent prox'],
      conditions: ['> 2800 (stop)', '> 1000 (avance)'],
      actions: ['Stopper rouge', 'Suivre vert', 'Attente bleue'],
    },
    lineExplanations: [
      { lineRange: 'L2-L5', instruction: 'if prox.horizontal[2] > 2800', meaning: 'Priorité à l’arrêt de sécurité lorsque l’objet est très proche.' },
      { lineRange: 'L6-L9', instruction: 'elseif prox.horizontal[2] > 1000', meaning: 'Avance tant que la main reste dans la zone intermédiaire.' },
    ],
    expectedResult: 'Thymio suit doucement ta main quand tu recules et s’arrête avant de la toucher.',
  },
  {
    id: 'rob-ex-6',
    number: 6,
    title: 'Détecteur de bord de table',
    level: 'intermediaire',
    levelLabel: 'Intermédiaire',
    objective: 'Sécuriser un robot mobile à l’aide des capteurs infrarouges de sol.',
    statement: 'Empêche Thymio de tomber d’une table en arrêtant immédiatement ses moteurs dès que le vide est détecté.',
    instructions: [
      'Surveille prox.ground.delta[0] et prox.ground.delta[1].',
      'Si l’un des deux passe sous 200 (vide), coupe les moteurs et sonne.',
      'Sinon avance lentement à 150.',
    ],
    asebaProgram: {
      fileName: 'ex6_anti_chute.aesl',
      title: 'Protection anti-chute',
      caption: 'Stoppe d’urgence avant de dépasser le bord de la table.',
      thymioLedColor: '#DC2626',
      code: [
        'onevent prox',
        '  if prox.ground.delta[0] < 200 or prox.ground.delta[1] < 200 then',
        '    motor.left.target = 0',
        '    motor.right.target = 0',
        '    call leds.top(32, 0, 0)',
        '  else',
        '    motor.left.target = 150',
        '    motor.right.target = 150',
        '    call leds.top(0, 32, 0)',
        '  end',
      ].join('\n'),
      watchVars: [
        { name: 'prox.ground.delta[0]', value: '820', note: 'Table détectée' },
        { name: 'prox.ground.delta[1]', value: '110', note: 'Vide détecté -> STOP' },
      ],
      events: ['onevent prox'],
      conditions: ['delta[0] < 200 or delta[1] < 200'],
      actions: ['Arrêt d’urgence rouge', 'Avancer lentement'],
    },
    lineExplanations: [
      { lineRange: 'L2', instruction: 'prox.ground.delta[0] < 200 or ...', meaning: 'Dès qu’un capteur ne voit plus le sol, la valeur s’effondre.' },
      { lineRange: 'L3-L5', instruction: 'motor.*.target = 0', meaning: 'Freinage instantané pour éviter la chute.' },
    ],
    expectedResult: 'Thymio s’arrête au ras du bord de la table et s’illumine en rouge.',
  },
  {
    id: 'rob-ex-7',
    number: 7,
    title: 'Évitement d’obstacles complet',
    level: 'avance',
    levelLabel: 'Avancé',
    objective: 'Combiner esquive à droite, esquive à gauche et marche avant dans un seul comportement.',
    statement: 'Programme un robot explorateur capable de contourner des cartons posés à gauche, au centre ou à droite.',
    instructions: [
      'Si l’obstacle est à gauche ou devant, pivote à droite.',
      'Si l’obstacle est à droite, pivote à gauche.',
      'Sinon avance droit en vert.',
    ],
    asebaProgram: {
      fileName: 'ex7_esquive_complete.aesl',
      title: 'Explorateur autonome complet',
      caption: 'Contourne les obstacles sur tous les capteurs avant [0..4].',
      thymioLedColor: '#16A34A',
      code: [
        'onevent prox',
        '  if prox.horizontal[0] > 1500 or prox.horizontal[1] > 1500 or prox.horizontal[2] > 1500 then',
        '    motor.left.target = 250',
        '    motor.right.target = -250',
        '    call leds.top(32, 16, 0)',
        '  elseif prox.horizontal[3] > 1500 or prox.horizontal[4] > 1500 then',
        '    motor.left.target = -250',
        '    motor.right.target = 250',
        '    call leds.top(32, 16, 0)',
        '  else',
        '    motor.left.target = 250',
        '    motor.right.target = 250',
        '    call leds.top(0, 32, 0)',
        '  end',
      ].join('\n'),
      watchVars: [{ name: 'prox.horizontal[2]', value: '0', note: 'Voie libre' }],
      events: ['onevent prox'],
      conditions: ['Capteurs 0,1,2 > 1500', 'Capteurs 3,4 > 1500'],
      actions: ['Pivoter droite', 'Pivoter gauche', 'Avancer'],
    },
    lineExplanations: [
      { lineRange: 'L2-L5', instruction: 'if prox[0] or prox[1] or prox[2] > 1500', meaning: 'Dégage le côté gauche ou frontal en pivotant à droite.' },
      { lineRange: 'L6-L9', instruction: 'elseif prox[3] or prox[4] > 1500', meaning: 'Dégage le côté droit en pivotant à gauche.' },
    ],
    expectedResult: 'Thymio parcourt la salle sans jamais rester bloqué contre un mur.',
  },
  {
    id: 'rob-ex-8',
    number: 8,
    title: 'Explorateur avec interrupteur Marche / Arrêt',
    level: 'avance',
    levelLabel: 'Avancé',
    objective: 'Piloter un robot autonome grâce à une variable d’état var actif.',
    statement: 'Ajoute un interrupteur tactile (flèche avant = Marche, bouton central = Arrêt) au robot éviteur d’obstacles.',
    instructions: [
      'Déclare var actif = 0.',
      'Active le mode avec button.forward et désactive-le avec button.center.',
      'N’exécute la navigation que si actif == 1.',
    ],
    asebaProgram: {
      fileName: 'ex8_explorateur_etat.aesl',
      title: 'Explorateur contrôlé par état',
      caption: 'Démarre et arrête proprement la mission grâce à la variable actif.',
      thymioLedColor: '#0EA5E9',
      code: [
        'var actif = 0',
        '',
        'onevent button.forward',
        '  if button.forward == 1 then',
        '    actif = 1',
        '  end',
        '',
        'onevent button.center',
        '  if button.center == 1 then',
        '    actif = 0',
        '  end',
        '',
        'onevent prox',
        '  if actif == 1 then',
        '    if prox.horizontal[2] > 1500 then',
        '      motor.left.target = 220',
        '      motor.right.target = -220',
        '    else',
        '      motor.left.target = 220',
        '      motor.right.target = 220',
        '    end',
        '    call leds.top(0, 32, 0)',
        '  else',
        '    motor.left.target = 0',
        '    motor.right.target = 0',
        '    call leds.top(0, 0, 32)',
        '  end',
      ].join('\n'),
      watchVars: [{ name: 'actif', value: '1', note: 'Mission en cours' }],
      events: ['onevent button.forward', 'onevent button.center', 'onevent prox'],
      conditions: ['if actif == 1', 'if prox.horizontal[2] > 1500'],
      actions: ['Navigation autonome', 'Arrêt en bleu'],
    },
    lineExplanations: [
      { lineRange: 'L1', instruction: 'var actif = 0', meaning: 'Au démarrage, le robot attend tranquillement en pause.' },
      { lineRange: 'L14-L22', instruction: 'if actif == 1 then ...', meaning: 'Exécute l’évitement uniquement lorsque la mission est lancée.' },
    ],
    expectedResult: 'Thymio attend en bleu, part en vert dès qu’on appuie sur Avant et s’arrête dès qu’on touche le centre.',
  },
  {
    id: 'rob-ex-9',
    number: 9,
    title: 'Suiveur de ligne avec arrêt obstacle',
    level: 'avance',
    levelLabel: 'Avancé',
    objective: 'Combiner capteurs de sol et capteur frontal dans une mission complète.',
    statement: 'Fais suivre une ligne noire au robot, mais arrête-le immédiatement si un obstacle se place devant lui.',
    instructions: [
      'Teste en priorité absolue prox.horizontal[2] > 1500 (arrêt rouge).',
      'Sinon, corrige la trajectoire selon les capteurs de sol [0] et [1].',
      'Avance droit quand les deux capteurs sont d’accord.',
    ],
    asebaProgram: {
      fileName: 'ex9_suiveur_securise.aesl',
      title: 'Suiveur de ligne sécurisé',
      caption: 'Suit la piste noire et s’arrête proprement devant tout obstacle.',
      thymioLedColor: '#10B981',
      code: [
        'onevent prox',
        '  if prox.horizontal[2] > 1500 then',
        '    motor.left.target = 0',
        '    motor.right.target = 0',
        '    call leds.top(32, 0, 0)',
        '  elseif prox.ground.delta[0] < 350 and prox.ground.delta[1] > 350 then',
        '    motor.left.target = 40',
        '    motor.right.target = 240',
        '    call leds.top(32, 20, 0)',
        '  elseif prox.ground.delta[1] < 350 and prox.ground.delta[0] > 350 then',
        '    motor.left.target = 240',
        '    motor.right.target = 40',
        '    call leds.top(0, 20, 32)',
        '  else',
        '    motor.left.target = 200',
        '    motor.right.target = 200',
        '    call leds.top(0, 32, 0)',
        '  end',
      ].join('\n'),
      watchVars: [
        { name: 'prox.horizontal[2]', value: '0', note: 'Voie libre devant' },
        { name: 'prox.ground.delta[0]', value: '210', note: 'Bord gauche noir' },
      ],
      events: ['onevent prox'],
      conditions: ['Obstacle devant', 'Gauche noir', 'Droite noir'],
      actions: ['Arrêt sécurité rouge', 'Corriger trajectoire', 'Avancer sur ligne'],
    },
    lineExplanations: [
      { lineRange: 'L2-L5', instruction: 'if prox.horizontal[2] > 1500', meaning: 'La sécurité anti-collision passe toujours avant le suivi de ligne.' },
      { lineRange: 'L6-L13', instruction: 'elseif prox.ground.delta ...', meaning: 'Adapte la vitesse différentielle pour rester sur la bande noire.' },
    ],
    expectedResult: 'Thymio parcourt le circuit noir et marque l’arrêt en rouge dès qu’un obstacle bloque le chemin.',
  },
];
