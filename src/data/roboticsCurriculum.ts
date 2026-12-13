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

export interface AsebaProgramSpec {
  title: string;
  fileName: string;
  caption: string;
  code: string;
  events: string[];
  conditions: string[];
  actions: string[];
  watchVars: { name: string; value: string; note: string }[];
  thymioLedColor?: string;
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
  keyNotions: { title: string; explanation: string }[];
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

export const ROBOTICS_LEVEL_META: Record<
  RoboticsDifficulty,
  { title: string; description: string }
> = {
  debutant: {
    title: 'Niveau 1 : Débutant',
    description: 'Découverte du robot Thymio, LED RGB, sons et boutons capacitifs.',
  },
  intermediaire: {
    title: 'Niveau 2 : Intermédiaire',
    description: 'Déplacements des moteurs, capteurs de proximité et évitement d’obstacles.',
  },
  avance: {
    title: 'Niveau 3 : Avancé',
    description: 'Conditions IF / ELSE, états de comportement et mini-projets autonomes.',
  },
};

export const ROBOTICS_COURSE_MODULES: RoboticsCourseModule[] = [
  {
    id: 'rob-mod-1',
    number: 1,
    title: 'Découverte du robot Thymio et de ses composants',
    subtitle: 'Explorer le robot éducatif Thymio II : capteurs, LED, boutons et moteurs.',
    level: 'debutant',
    levelLabel: 'Débutant',
    durationLabel: '15 min',
    diagramId: 'hardware_overview',
    objectives: [
      'Identifier les principales parties matérielles du robot Thymio II.',
      'Distinguer les capteurs (entrées) des actionneurs (sorties : moteurs, LED, haut-parleur).',
      'Repérer les 5 boutons tactiles sur la face supérieure du robot.',
    ],
    keyNotions: [
      {
        title: 'Les 2 moteurs et roues motrices',
        explanation:
          'Thymio possède un moteur indépendant à gauche et un à droite. En changeant leur vitesse, il avance, recule ou tourne sur place.',
      },
      {
        title: 'Les 7 capteurs infrarouges horizontaux',
        explanation:
          '5 capteurs sont placés à l’avant et 2 à l’arrière pour mesurer la distance d’un obstacle sans le toucher.',
      },
      {
        title: 'Les 2 capteurs de sol',
        explanation:
          'Situés sous l’avant du robot, ils distinguent une surface claire d’une ligne noire ou du vide (bord d’une table).',
      },
      {
        title: 'Les LED multicolores et le haut-parleur',
        explanation:
          'Thymio communique par des lumières RGB sur le dessus, le dessous et autour des boutons, ainsi que par des sons.',
      },
    ],
    stepByStep: [
      'Observe les 5 flèches tactiles sur le dessus du Thymio : Avant, Arrière, Gauche, Droite et Centre.',
      'Repère la bande noire à l’avant : elle cache les 5 capteurs infrarouges numérotés de 0 à 4.',
      'Retourne doucement le robot pour voir les deux roues et les deux capteurs sous le nez.',
      'Allume Thymio en appuyant 2 secondes sur le bouton central jusqu’à entendre la mélodie de démarrage.',
    ],
    asebaProgram: {
      title: 'Premier salut lumineux et sonore',
      fileName: '01_decouverte_thymio.aesl',
      caption: 'Programme de test minimal pour vérifier que Thymio répond bien aux ordres.',
      code: `# Module 1 : Premier contact avec Thymio
# Allume la coque en bleu ciel et joue un son d'accueil
call leds.top(0, 18, 32)
call sound.system(0)`,
      events: ['Exécution immédiate au chargement du script'],
      conditions: ['Aucune condition : test direct des sorties'],
      actions: ['Allume les LED supérieures en bleu (0, 18, 32)', 'Joue le son système n°0'],
      watchVars: [
        { name: 'leds.top', value: '[0, 18, 32]', note: 'R=0, V=18, B=32 (sur 32)' },
        { name: 'temperature', value: '240', note: '24,0 °C environ' },
      ],
      thymioLedColor: '#0EA5E9',
    },
    summary:
      'Thymio II réunit dans un seul boîtier des capteurs (boutons, proximité avant/arrière/sol, microphone, accéléromètre) et des actionneurs (deux moteurs, LED RGB et haut-parleur).',
  },
  {
    id: 'rob-mod-2',
    number: 2,
    title: 'Présentation du logiciel Aseba Studio',
    subtitle: 'Comprendre le rôle d’Aseba Studio pour connecter, écrire et exécuter du code sur Thymio.',
    level: 'debutant',
    levelLabel: 'Débutant',
    durationLabel: '15 min',
    diagramId: 'aseba_ide',
    objectives: [
      'Connecter le robot Thymio à l’ordinateur par câble USB ou clé sans fil.',
      'Identifier les trois zones principales de la fenêtre Aseba Studio.',
      'Charger un script dans la mémoire du robot et lancer son exécution.',
    ],
    keyNotions: [
      {
        title: 'La barre d’outils supérieure',
        explanation:
          'Elle contient les boutons essentiels : Charger, Exécuter, Arrêter, Réinitialiser et Enregistrer le fichier .aesl.',
      },
      {
        title: 'L’éditeur de texte central',
        explanation:
          'C’est l’endroit où l’on tape les instructions en langage Aseba avec coloration des mots-clés et numéros de lignes.',
      },
      {
        title: 'L’inspecteur de variables à droite',
        explanation:
          'Il affiche en direct les valeurs de tous les capteurs et moteurs du Thymio branché, très utile pour vérifier un test.',
      },
    ],
    stepByStep: [
      'Branche le câble USB du robot Thymio à l’ordinateur puis ouvre Aseba Studio.',
      'Sélectionne le nœud « thymio-II » dans la fenêtre de connexion.',
      'Clique dans la zone centrale pour écrire les lignes de programme.',
      'Appuie sur « Charger » puis « Exécuter » pour envoyer le programme dans le robot.',
    ],
    asebaProgram: {
      title: 'Vérification de connexion dans Aseba Studio',
      fileName: '02_test_aseba_studio.aesl',
      caption: 'Script simple permettant de voir les LED changer dès le clic sur Exécuter.',
      code: `# Module 2 : Vérifier le bouton Charger & Exécuter
call leds.top(0, 32, 12)
call leds.circle(32, 0, 32, 0, 32, 0, 32, 0)`,
      events: ['Exécution au lancement dans Aseba Studio'],
      conditions: ['Aucune condition'],
      actions: ['Allume le dessus en vert émeraude', 'Allume 4 LED sur 8 du cercle central'],
      watchVars: [
        { name: 'leds.top', value: '[0, 32, 12]', note: 'Vert lumineux' },
        { name: 'leds.circle', value: '[32, 0, 32, ...]', note: 'Étoile sur le cercle' },
      ],
      thymioLedColor: '#10B981',
    },
    summary:
      'Aseba Studio est l’atelier de programmation officiel du robot Thymio : il permet d’écrire du code Aseba, de l’envoyer dans le robot via « Charger » et « Exécuter », et d’observer les capteurs en temps réel.',
  },
  {
    id: 'rob-mod-3',
    number: 3,
    title: 'Découverte de l’environnement de programmation',
    subtitle: 'Comprendre la structure événementielle d’un script Aseba (var, onevent, commentaires).',
    level: 'debutant',
    levelLabel: 'Débutant',
    durationLabel: '20 min',
    diagramId: 'events_loop',
    objectives: [
      'Lire un programme Aseba structuré avec commentaires (#), variables (var) et événements (onevent).',
      'Comprendre pourquoi Thymio réagit à des événements plutôt que de bloquer dans une boucle infinie.',
      'Repérer la règle de fermeture des blocs avec le mot-clé end.',
    ],
    keyNotions: [
      {
        title: 'Les commentaires avec #',
        explanation:
          'Tout texte placé après le symbole # est ignoré par le robot : il sert uniquement à expliquer le code aux humains.',
      },
      {
        title: 'La déclaration var tout en haut',
        explanation:
          'En Aseba, toutes les variables personnelles (var compteur = 0) doivent obligatoirement être déclarées au début du fichier.',
      },
      {
        title: 'Les blocs onevent',
        explanation:
          'Chaque bloc onevent indique au robot quoi faire lorsqu’un événement précis se produit (bouton touché, capteur activé, minuterie).',
      },
    ],
    stepByStep: [
      'Commence toujours ton fichier par un commentaire décrivant le but du programme.',
      'Déclare tes variables avec var avant le premier onevent.',
      'Écris un bloc onevent (par exemple onevent button.center) pour réagir à une action.',
      'Vérifie en bas de l’éditeur Aseba Studio que le message indique « Compilation réussie ».',
    ],
    asebaProgram: {
      title: 'Structure type d’un script Aseba',
      fileName: '03_structure_aseba.aesl',
      caption: 'Déclaration d’une variable en haut et réaction à un événement.',
      code: `# Module 3 : Structure d'un programme Aseba
var compteur = 0

onevent button.center
  if button.center == 1 then
    compteur = compteur + 1
    call leds.top(0, 0, 32)
  end`,
      events: ['onevent button.center'],
      conditions: ['if button.center == 1 then'],
      actions: ['Incrémente la variable compteur', 'Allume la coque en bleu'],
      watchVars: [
        { name: 'compteur', value: '1', note: 'Augmente à chaque appui central' },
        { name: 'button.center', value: '1', note: '1 = doigt posé, 0 = relâché' },
      ],
      thymioLedColor: '#2563EB',
    },
    summary:
      'Un script Aseba s’organise en trois zones claires : les commentaires (#), les variables (var) tout en haut, puis les réactions aux événements (onevent) avec des blocs fermés par end.',
  },
  {
    id: 'rob-mod-4',
    number: 4,
    title: 'Allumer les LED du robot',
    subtitle: 'Maîtriser le mélange Rouge-Vert-Bleu (0 à 32) et les différents groupes de LED.',
    level: 'debutant',
    levelLabel: 'Débutant',
    durationLabel: '20 min',
    diagramId: 'leds_rgb',
    objectives: [
      'Utiliser l’instruction call leds.top(r, g, b) avec des valeurs réelles comprises entre 0 et 32.',
      'Différencier leds.top, leds.bottom.left, leds.bottom.right et leds.circle.',
      'Créer des couleurs simples : rouge, vert, bleu, jaune, violet et blanc.',
    ],
    keyNotions: [
      {
        title: 'L’échelle 0 à 32 sur Thymio',
        explanation:
          'Contrairement aux écrans (0 à 255), l’intensité lumineuse des LED de Thymio varie de 0 (éteint) à 32 (maximum).',
      },
      {
        title: 'Mélanger Rouge, Vert et Bleu',
        explanation:
          '(32, 0, 0) donne du rouge pur ; (0, 32, 0) du vert ; (32, 32, 0) mélange rouge et vert pour donner du jaune.',
      },
      {
        title: 'Allumer le dessous et le cercle',
        explanation:
          'leds.bottom.left et leds.bottom.right éclairent le sol sous les côtés du robot ; leds.circle pilote les 8 LED jaunes en anneau.',
      },
    ],
    stepByStep: [
      'Écris call leds.top(32, 0, 0) pour éclairer le dessus du Thymio en rouge.',
      'Ajoute call leds.bottom.left(0, 32, 0) et call leds.bottom.right(0, 0, 32).',
      'Teste une couleur mélangée comme le violet : call leds.top(24, 0, 32).',
      'Pour tout éteindre, appelle call leds.top(0, 0, 0).',
    ],
    asebaProgram: {
      title: 'Spectacle lumineux bicolore',
      fileName: '04_couleurs_leds.aesl',
      caption: 'Change la couleur de la coque et du dessous du robot avec les intensités 0..32.',
      code: `# Module 4 : Mélange de couleurs sur Thymio (0 à 32)
call leds.top(32, 16, 0)        # Orange lumineux sur le dessus
call leds.bottom.left(0, 0, 32)  # Bleu sous le côté gauche
call leds.bottom.right(0, 32, 0) # Vert sous le côté droit
call leds.circle(32, 32, 32, 32, 32, 32, 32, 32)`,
      events: ['Exécution immédiate'],
      conditions: ['Aucune condition'],
      actions: [
        'Coque supérieure en orange (32, 16, 0)',
        'Dessous gauche bleu et dessous droit vert',
        'Anneau supérieur allumé à 100%',
      ],
      watchVars: [
        { name: 'leds.top', value: '[32, 16, 0]', note: 'Orange (R=32, V=16, B=0)' },
        { name: 'leds.bottom.left', value: '[0, 0, 32]', note: 'Bleu intense' },
      ],
      thymioLedColor: '#F97316',
    },
    summary:
      'Sur Thymio, la fonction call leds.top(r, g, b) combine trois valeurs de 0 à 32 pour produire n’importe quelle couleur, complétée par leds.bottom.left/right et leds.circle.',
  },
  {
    id: 'rob-mod-5',
    number: 5,
    title: 'Programmer les boutons du robot',
    subtitle: 'Réagir aux 5 touches tactiles capacitives avec les événements onevent button.*',
    level: 'debutant',
    levelLabel: 'Débutant',
    durationLabel: '20 min',
    diagramId: 'buttons_5',
    objectives: [
      'Connaître les 5 noms exacts des boutons : button.forward, backward, left, right, center.',
      'Vérifier la valeur 1 (appui) pour éviter d’exécuter l’action deux fois au relâchement.',
      'Associer chaque bouton à une couleur ou à un son distinct.',
    ],
    keyNotions: [
      {
        title: 'Appui (1) vs Relâchement (0)',
        explanation:
          'L’événement onevent button.forward se déclenche quand le doigt touche (= 1) ET quand il repart (= 0). Tester if button.forward == 1 then filtre l’appui.',
      },
      {
        title: 'Les 5 flèches disponibles',
        explanation:
          'Avant (forward), Arrière (backward), Gauche (left), Droite (right) et le rond central (center).',
      },
    ],
    stepByStep: [
      'Écris un bloc onevent button.forward suivi de if button.forward == 1 then.',
      'À l’intérieur, allume Thymio en vert : call leds.top(0, 32, 0).',
      'Ajoute onevent button.backward pour passer en rouge quand on touche la flèche arrière.',
      'Utilise onevent button.center pour éteindre les LED : call leds.top(0, 0, 0).',
    ],
    asebaProgram: {
      title: 'Palette interactive avec les 5 boutons',
      fileName: '05_boutons_couleurs.aesl',
      caption: 'Chaque bouton déclenche une couleur différente et un petit son de validation.',
      code: `# Module 5 : Réagir aux boutons tactiles
onevent button.forward
  if button.forward == 1 then
    call leds.top(0, 32, 0) # Vert
  end

onevent button.backward
  if button.backward == 1 then
    call leds.top(32, 0, 0) # Rouge
  end

onevent button.center
  if button.center == 1 then
    call leds.top(0, 0, 0) # Éteint
    call sound.system(3)
  end`,
      events: ['onevent button.forward', 'onevent button.backward', 'onevent button.center'],
      conditions: ['if button.forward == 1 then', 'if button.backward == 1 then', 'if button.center == 1 then'],
      actions: ['Vert sur Avant', 'Rouge sur Arrière', 'Extinction + bip au Centre'],
      watchVars: [
        { name: 'button.forward', value: '0 ou 1', note: 'Flèche avant' },
        { name: 'button.center', value: '0 ou 1', note: 'Bouton rond central' },
      ],
      thymioLedColor: '#16A34A',
    },
    summary:
      'Les 5 boutons de Thymio déclenchent chacun un événement onevent button.* ; en testant == 1, le programme agit précisément au moment où l’élève touche la flèche.',
  },
  {
    id: 'rob-mod-6',
    number: 6,
    title: 'Utiliser les capteurs de proximité',
    subtitle: 'Mesurer la présence d’un objet avec prox.horizontal[0..6] et prox.ground.delta[0..1].',
    level: 'intermediaire',
    levelLabel: 'Intermédiaire',
    durationLabel: '25 min',
    diagramId: 'prox_sensors',
    objectives: [
      'Lire les valeurs des 7 capteurs horizontaux dans le tableau prox.horizontal[0..6].',
      'Comprendre l’événement périodique onevent prox (10 fois par seconde).',
      'Choisir un seuil de détection fiable (par exemple > 1500).',
    ],
    keyNotions: [
      {
        title: 'Les indices du tableau prox.horizontal',
        explanation:
          '0 = avant-gauche, 1 = avant-mi-gauche, 2 = avant-centre, 3 = avant-mi-droit, 4 = avant-droit, 5 = arrière-gauche, 6 = arrière-droit.',
      },
      {
        title: 'Interpréter les valeurs',
        explanation:
          '0 signifie voie libre ; plus la main ou le mur est proche, plus la valeur monte (jusqu’à ~4500 au contact).',
      },
      {
        title: 'Les 2 capteurs du sol',
        explanation:
          'prox.ground.delta[0] (gauche) et [1] (droit) renvoient une grande valeur (> 500) sur table blanche et une faible valeur (< 300) sur trait noir.',
      },
    ],
    stepByStep: [
      'Ouvre l’inspecteur de variables à droite d’Aseba Studio et déplie prox.horizontal.',
      'Approche ta main devant le capteur central [2] et observe le nombre augmenter.',
      'Écris onevent prox pour tester si prox.horizontal[2] dépasse 1500.',
      'Affiche une lumière rouge si un objet est proche, sinon reste en vert.',
    ],
    asebaProgram: {
      title: 'Détecteur de main devant le robot',
      fileName: '06_capteurs_proximite.aesl',
      caption: 'Le capteur frontal central [2] passe la LED en rouge dès qu’un objet est proche.',
      code: `# Module 6 : Lire le capteur frontal central
onevent prox
  if prox.horizontal[2] > 1500 then
    call leds.top(32, 0, 0) # Objet détecté : Rouge
  else
    call leds.top(0, 32, 0) # Voie libre : Vert
  end`,
      events: ['onevent prox (10 fois par seconde)'],
      conditions: ['if prox.horizontal[2] > 1500 then'],
      actions: ['LED rouge si proche', 'LED vert si voie libre'],
      watchVars: [
        { name: 'prox.horizontal[2]', value: '2450', note: 'Capteur central avant' },
        { name: 'prox.ground.delta[0]', value: '820', note: 'Capteur sol gauche' },
      ],
      thymioLedColor: '#EF4444',
    },
    summary:
      'Dans un bloc onevent prox, le tableau prox.horizontal[0..6] renseigne sur la distance des obstacles autour du robot (0 = loin, ~4000 = très proche).',
  },
  {
    id: 'rob-mod-7',
    number: 7,
    title: 'Programmer le déplacement du robot',
    subtitle: 'Piloter les moteurs motor.left.target et motor.right.target pour avancer, reculer et tourner.',
    level: 'intermediaire',
    levelLabel: 'Intermédiaire',
    durationLabel: '25 min',
    diagramId: 'motors_wheels',
    objectives: [
      'Fixer la vitesse cible de chaque roue entre -500 et +500.',
      'Comprendre comment les deux vitesses produisent avance, recul, pivot ou virage.',
      'Prévoir toujours une commande d’arrêt sécurisée (0, 0).',
    ],
    keyNotions: [
      {
        title: 'Avancer ou reculer tout droit',
        explanation:
          'Donner la même vitesse positive aux deux roues (ex. 250 et 250) fait avancer Thymio droit devant. Les valeurs négatives (-250) le font reculer.',
      },
      {
        title: 'Tourner sur place ou en courbe',
        explanation:
          'Vitesses opposées (left = 200, right = -200) : Thymio pivote sur lui-même vers la droite. Une roue plus rapide que l’autre dessine une courbe.',
      },
    ],
    stepByStep: [
      'Pose Thymio sur une grande table libre ou au sol avant de tester les moteurs.',
      'Dans onevent button.forward, règle motor.left.target = 250 et motor.right.target = 250.',
      'Dans onevent button.right, règle left = 200 et right = -200 pour pivoter à droite.',
      'Dans onevent button.center, remets les deux moteurs à 0 pour l’arrêter.',
    ],
    asebaProgram: {
      title: 'Pilotage directionnel complet',
      fileName: '07_moteurs_direction.aesl',
      caption: 'Contrôle précis des 4 directions et de l’arrêt via les 5 boutons.',
      code: `# Module 7 : Piloter les moteurs gauche et droit
onevent button.forward
  if button.forward == 1 then
    motor.left.target = 250
    motor.right.target = 250
  end

onevent button.right
  if button.right == 1 then
    motor.left.target = 200
    motor.right.target = -200
  end

onevent button.left
  if button.left == 1 then
    motor.left.target = -200
    motor.right.target = 200
  end

onevent button.center
  if button.center == 1 then
    motor.left.target = 0
    motor.right.target = 0
  end`,
      events: ['onevent button.forward', 'onevent button.right', 'onevent button.left', 'onevent button.center'],
      conditions: ['Test == 1 sur chaque flèche'],
      actions: ['Avancer (250, 250)', 'Pivoter droite (200, -200)', 'Pivoter gauche (-200, 200)', 'Stop (0, 0)'],
      watchVars: [
        { name: 'motor.left.target', value: '250', note: 'Consigne roue gauche (-500..500)' },
        { name: 'motor.right.target', value: '250', note: 'Consigne roue droite (-500..500)' },
      ],
      thymioLedColor: '#0284C7',
    },
    summary:
      'Les variables motor.left.target et motor.right.target acceptent des vitesses de -500 à 500 : identiques pour aller droit, opposées pour pivoter sur place, et à 0 pour stopper.',
  },
  {
    id: 'rob-mod-8',
    number: 8,
    title: 'Faire avancer et arrêter le robot',
    subtitle: 'Démarrer en sécurité et programmer un arrêt automatique par bouton ou minuterie.',
    level: 'intermediaire',
    levelLabel: 'Intermédiaire',
    durationLabel: '25 min',
    diagramId: 'stop_front',
    objectives: [
      'Utiliser une variable d’état (marche = 0 ou 1) pour contrôler le robot proprement.',
      'Combiner démarrage par bouton et arrêt automatique avec timer.period[0].',
      'Indiquer l’état du robot (en marche = vert, arrêté = bleu) par les LED.',
    ],
    keyNotions: [
      {
        title: 'La variable d’état marche',
        explanation:
          'Mémoriser marche = 1 quand le robot doit rouler et marche = 0 quand il doit s’arrêter évite les conflits entre événements.',
      },
      {
        title: 'La minuterie timer.period[0]',
        explanation:
          'Fixer timer.period[0] = 2000 déclenche onevent timer0 toutes les 2000 millisecondes (2 secondes). Mettre 0 l’arrête.',
      },
    ],
    stepByStep: [
      'Initialise var marche = 0 et timer.period[0] = 0.',
      'Quand on appuie sur button.forward, mets les moteurs à 250, marche = 1 et timer.period[0] = 2000.',
      'Dans onevent timer0, remets les moteurs à 0 et coupe la minuterie (timer.period[0] = 0).',
      'Ajoute aussi un arrêt d’urgence sur button.center ou devant un mur !',
    ],
    asebaProgram: {
      title: 'Avancer pendant 2 secondes puis s’arrêter',
      fileName: '08_avancer_et_arreter.aesl',
      caption: 'Démarrage contrôlé avec arrêt automatique via timer0 ou arrêt manuel au centre.',
      code: `# Module 8 : Avancer 2 secondes puis stopper
var marche = 0
timer.period[0] = 0

onevent button.forward
  if button.forward == 1 then
    marche = 1
    motor.left.target = 250
    motor.right.target = 250
    call leds.top(0, 32, 0)
    timer.period[0] = 2000 # Arrêt dans 2 secondes
  end

onevent timer0
  marche = 0
  motor.left.target = 0
  motor.right.target = 0
  timer.period[0] = 0
  call leds.top(0, 0, 32)

onevent button.center
  if button.center == 1 then
    marche = 0
    motor.left.target = 0
    motor.right.target = 0
    timer.period[0] = 0
    call leds.top(32, 0, 0)
  end`,
      events: ['onevent button.forward', 'onevent timer0', 'onevent button.center'],
      conditions: ['Appui sur Avant ou fin de la minuterie (2000 ms)'],
      actions: ['Démarre les moteurs à 250', 'Stoppe après 2 s et passe au bleu'],
      watchVars: [
        { name: 'marche', value: '1 -> 0', note: 'État du déplacement' },
        { name: 'timer.period[0]', value: '2000', note: 'Durée en ms (2 secondes)' },
      ],
      thymioLedColor: '#059669',
    },
    summary:
      'Grâce à timer.period[0] (en millisecondes) et onevent timer0, Thymio peut avancer pendant une durée exacte avant de s’arrêter automatiquement, tout en gardant le bouton central comme arrêt d’urgence.',
  },
  {
    id: 'rob-mod-9',
    number: 9,
    title: 'Détecter un obstacle et l’éviter',
    subtitle: 'Transformer Thymio en robot autonome capable de contourner un mur sans le toucher.',
    level: 'intermediaire',
    levelLabel: 'Intermédiaire',
    durationLabel: '30 min',
    diagramId: 'obstacle_avoidance',
    objectives: [
      'Surveiller les capteurs avant gauche [0..1], centre [2] et droit [3..4].',
      'Faire tourner Thymio du côté opposé à l’obstacle détecté.',
      'Revenir automatiquement en ligne droite une fois la voie libre.',
    ],
    keyNotions: [
      {
        title: 'Choisir le bon sens de virage',
        explanation:
          'Si l’obstacle est à gauche (prox.horizontal[0] ou [1] élevé), le robot doit tourner à droite (left = 200, right = -200).',
      },
      {
        title: 'Condition composée avec or',
        explanation:
          'L’opérateur logique or permet de vérifier plusieurs capteurs en une seule ligne, par exemple prox.horizontal[0] > 1500 or prox.horizontal[1] > 1500.',
      },
    ],
    stepByStep: [
      'Ajoute une variable actif = 0 pour pouvoir démarrer/arrêter avec les boutons.',
      'Dans onevent prox, vérifie d’abord si actif == 1.',
      'Teste si un capteur gauche ou central voit un obstacle : pivote à droite.',
      'Sinon teste les capteurs droits : pivote à gauche. Sinon avance tout droit !',
    ],
    asebaProgram: {
      title: 'Évitement d’obstacles autonome',
      fileName: '09_evitement_obstacle.aesl',
      caption: 'Bouton Avant pour lancer l’explorateur, Bouton Centre pour le stopper.',
      code: `# Module 9 : Détecter et éviter un obstacle
var actif = 0

onevent button.forward
  if button.forward == 1 then
    actif = 1
  end

onevent button.center
  if button.center == 1 then
    actif = 0
    motor.left.target = 0
    motor.right.target = 0
    call leds.top(0, 0, 0)
  end

onevent prox
  if actif == 1 then
    if prox.horizontal[0] > 1500 or prox.horizontal[1] > 1500 or prox.horizontal[2] > 1500 then
      motor.left.target = 200
      motor.right.target = -200
      call leds.top(32, 12, 0) # Orange : esquive à droite
    elseif prox.horizontal[3] > 1500 or prox.horizontal[4] > 1500 then
      motor.left.target = -200
      motor.right.target = 200
      call leds.top(32, 12, 0) # Orange : esquive à gauche
    else
      motor.left.target = 220
      motor.right.target = 220
      call leds.top(0, 32, 0) # Vert : voie libre
    end
  end`,
      events: ['onevent button.forward', 'onevent button.center', 'onevent prox'],
      conditions: ['actif == 1', 'prox.horizontal[0..2] > 1500', 'prox.horizontal[3..4] > 1500'],
      actions: ['Esquive droite ou gauche (LED orange)', 'Avance droit (LED verte)'],
      watchVars: [
        { name: 'actif', value: '1', note: '1 = exploration active' },
        { name: 'prox.horizontal[2]', value: '0..4500', note: 'Obstacle frontal' },
      ],
      thymioLedColor: '#F59E0B',
    },
    summary:
      'En lisant les capteurs gauche [0,1], centre [2] et droite [3,4] dans onevent prox, Thymio choisit instantanément de pivoter du côté libre et repart en vert dès que l’obstacle est contourné.',
  },
  {
    id: 'rob-mod-10',
    number: 10,
    title: 'Programmer les comportements du robot',
    subtitle: 'Recréer et personnaliser les modes classiques de Thymio : Amical (vert) et Peureux (rouge).',
    level: 'avance',
    levelLabel: 'Avancé',
    durationLabel: '30 min',
    diagramId: 'behaviors',
    objectives: [
      'Utiliser une variable mode pour basculer entre plusieurs comportements dans un même programme.',
      'Coder le comportement « Amical » : Thymio suit la main posée devant lui.',
      'Coder le comportement « Peureux » : Thymio recule vite et bippe quand on approche.',
    ],
    keyNotions: [
      {
        title: 'L’architecture par modes (machine à états)',
        explanation:
          'Une variable mode (1 = Amical, 2 = Peureux, 0 = Pause) permet de changer toute la personnalité du robot sans recharger de programme.',
      },
      {
        title: 'Suivre une cible avec prox.horizontal[2]',
        explanation:
          'En mode Amical, si l’objet est moyennement proche (entre 800 et 2500), Thymio avance doucement vers lui ; s’il est trop près (> 2800), il s’arrête.',
      },
    ],
    stepByStep: [
      'Déclare var mode = 0 au début du script.',
      'Associe button.left au mode 1 (Amical - vert) et button.right au mode 2 (Peureux - rouge).',
      'Dans onevent prox, sépare les instructions selon la valeur de mode.',
      'Teste d’abord le mode Amical avec ta main à 10 cm, puis passe en mode Peureux.',
    ],
    asebaProgram: {
      title: 'Double personnalité : Amical ou Peureux',
      fileName: '10_comportements_thymio.aesl',
      caption: 'Bouton Gauche = Amical (suit la main), Bouton Droite = Peureux (fuit).',
      code: `# Module 10 : Programmer deux comportements
var mode = 0

onevent button.left
  if button.left == 1 then
    mode = 1
    call leds.top(0, 32, 0) # Amical = Vert
  end

onevent button.right
  if button.right == 1 then
    mode = 2
    call leds.top(32, 0, 0) # Peureux = Rouge
  end

onevent button.center
  if button.center == 1 then
    mode = 0
    motor.left.target = 0
    motor.right.target = 0
    call leds.top(0, 0, 0)
  end

onevent prox
  if mode == 1 then
    if prox.horizontal[2] > 800 and prox.horizontal[2] < 2600 then
      motor.left.target = 180
      motor.right.target = 180
    else
      motor.left.target = 0
      motor.right.target = 0
    end
  elseif mode == 2 then
    if prox.horizontal[2] > 1500 then
      motor.left.target = -300
      motor.right.target = -300
      call sound.system(4)
    else
      motor.left.target = 0
      motor.right.target = 0
    end
  end`,
      events: ['onevent button.left', 'onevent button.right', 'onevent button.center', 'onevent prox'],
      conditions: ['mode == 1 (Amical)', 'mode == 2 (Peureux)'],
      actions: ['Suit la main doucement en Vert', 'Recule vite + son en Rouge'],
      watchVars: [
        { name: 'mode', value: '1 ou 2', note: '1 = Amical, 2 = Peureux' },
        { name: 'prox.horizontal[2]', value: '1400', note: 'Distance de la main' },
      ],
      thymioLedColor: '#DC2626',
    },
    summary:
      'En stockant le comportement choisi dans une variable mode, le robot Thymio peut changer instantanément de personnalité (Amical ou Peureux) grâce aux conditions imbriquées.',
  },
  {
    id: 'rob-mod-11',
    number: 11,
    title: 'Utiliser les conditions IF / ELSE',
    subtitle: 'Prendre des décisions précises avec if, elseif, else, end et les opérateurs logiques.',
    level: 'avance',
    levelLabel: 'Avancé',
    durationLabel: '25 min',
    diagramId: 'if_else_flow',
    objectives: [
      'Écrire sans erreur la syntaxe Aseba : if <condition> then ... elseif ... else ... end.',
      'Combiner plusieurs conditions avec and (et), or (ou) et not (non).',
      'Éviter les erreurs fréquentes : oubli de then, oubli de end, confusion entre = et ==.',
    ],
    keyNotions: [
      {
        title: '= pour affecter, == pour comparer',
        explanation:
          'motor.left.target = 200 donne une valeur (un seul =). if prox.horizontal[2] == 0 then pose une question (deux ==).',
      },
      {
        title: 'Chaîner plusieurs choix avec elseif',
        explanation:
          'elseif permet de tester un deuxième puis un troisième cas dans le même bloc, avec un seul end tout à la fin.',
      },
    ],
    stepByStep: [
      'Rédige une condition simple : if prox.horizontal[2] > 2500 then.',
      'Ajoute une deuxième tranche : elseif prox.horizontal[2] > 1000 then.',
      'Termine par else pour le cas où l’objet est loin, puis ferme avec end.',
      'Observe Thymio passer du vert (loin) à l’orange (moyen) puis au rouge (proche).',
    ],
    asebaProgram: {
      title: 'Indicateur de distance à 3 zones (IF / ELSEIF / ELSE)',
      fileName: '11_conditions_if_else.aesl',
      caption: 'Exemple modèle de condition à 3 branches en syntaxe Aseba authentique.',
      code: `# Module 11 : Maîtriser if / elseif / else / end
onevent prox
  if prox.horizontal[2] > 2800 then
    # Zone 1 : Danger très proche -> Rouge + arrêt
    call leds.top(32, 0, 0)
    motor.left.target = 0
    motor.right.target = 0
  elseif prox.horizontal[2] > 1200 then
    # Zone 2 : Approche prudente -> Orange + lent
    call leds.top(32, 16, 0)
    motor.left.target = 120
    motor.right.target = 120
  else
    # Zone 3 : Voie dégagée -> Vert + vitesse normale
    call leds.top(0, 32, 0)
    motor.left.target = 260
    motor.right.target = 260
  end`,
      events: ['onevent prox'],
      conditions: ['> 2800 (Rouge)', '> 1200 (Orange)', 'else (Vert)'],
      actions: ['Stop à 0', 'Ralentit à 120', 'Roule à 260'],
      watchVars: [
        { name: 'prox.horizontal[2]', value: '1850', note: 'Déclenche ici la zone Orange' },
        { name: 'motor.left.target', value: '120', note: 'Vitesse adaptée à la zone' },
      ],
      thymioLedColor: '#D97706',
    },
    summary:
      'En Aseba, toute décision utilise if <condition> then, éventuellement elseif <condition> then et else, et se termine obligatoirement par end (avec == pour tester l’égalité).',
  },
  {
    id: 'rob-mod-12',
    number: 12,
    title: 'Réaliser des mini-projets pratiques',
    subtitle: 'Construire un robot suiveur de ligne noire et un robot anti-chute sur table.',
    level: 'avance',
    levelLabel: 'Avancé',
    durationLabel: '35 min',
    diagramId: 'line_follower',
    objectives: [
      'Exploiter les capteurs de sol prox.ground.delta[0] (gauche) et [1] (droit).',
      'Programmer un vrai robot suiveur de piste noire sur feuille blanche.',
      'Combiner les capteurs de sol, les moteurs et les LED de statut dans un projet complet.',
    ],
    keyNotions: [
      {
        title: 'Comment fonctionne le suivi de ligne',
        explanation:
          'Sur la piste noire, prox.ground.delta vaut moins de 300. Si le capteur gauche voit noir et le droit voit blanc, Thymio corrige vers la gauche !',
      },
      {
        title: 'Bouton de sécurité intégré',
        explanation:
          'Dans tout mini-projet réel, prévois bouton Avant = Démarrer et bouton Centre = Arrêt d’urgence.',
      },
    ],
    stepByStep: [
      'Trace une large bande noire (2 à 3 cm) sur du papier blanc.',
      'Place Thymio à cheval sur la bande puis lance le programme.',
      'Appuie sur la flèche Avant pour activer le suivi automatique.',
      'Observe comment chaque roue accélère ou freine pour garder le robot sur la piste.',
    ],
    asebaProgram: {
      title: 'Mini-projet : Suiveur de ligne noire',
      fileName: '12_suiveur_ligne.aesl',
      caption: 'Utilise prox.ground.delta[0] et [1] pour suivre une piste noire au sol.',
      code: `# Module 12 : Mini-projet Suiveur de ligne
var en_cours = 0

onevent button.forward
  if button.forward == 1 then
    en_cours = 1
  end

onevent button.center
  if button.center == 1 then
    en_cours = 0
    motor.left.target = 0
    motor.right.target = 0
    call leds.top(0, 0, 0)
  end

onevent prox
  if en_cours == 1 then
    if prox.ground.delta[0] < 350 and prox.ground.delta[1] < 350 then
      motor.left.target = 200
      motor.right.target = 200
      call leds.top(0, 32, 0)
    elseif prox.ground.delta[0] < 350 then
      motor.left.target = 50
      motor.right.target = 220
      call leds.top(0, 16, 32)
    elseif prox.ground.delta[1] < 350 then
      motor.left.target = 220
      motor.right.target = 50
      call leds.top(0, 16, 32)
    else
      motor.left.target = 120
      motor.right.target = 120
      call leds.top(32, 16, 0)
    end
  end`,
      events: ['onevent button.forward', 'onevent button.center', 'onevent prox'],
      conditions: ['prox.ground.delta[0] < 350 (noir gauche)', 'prox.ground.delta[1] < 350 (noir droite)'],
      actions: ['Tout droit sur la ligne', 'Corrige à gauche ou à droite', 'Cherche la piste en orange'],
      watchVars: [
        { name: 'prox.ground.delta[0]', value: '210', note: 'Noir détecté à gauche' },
        { name: 'prox.ground.delta[1]', value: '790', note: 'Blanc détecté à droite' },
      ],
      thymioLedColor: '#0EA5E9',
    },
    summary:
      'Les mini-projets réunissent tout le programme : une variable de contrôle, des boutons de démarrage/arrêt et la boucle onevent prox pilotant les moteurs selon les capteurs.',
  },
];

export const ROBOTICS_CORRECTED_EXERCISES: RoboticsCorrectedExercise[] = [
  {
    id: 'rob-ex-1',
    number: 1,
    title: 'Feux tricolores sur la coque du Thymio',
    level: 'debutant',
    levelLabel: 'Niveau 1 : Débutant',
    objective: 'Maîtriser l’allumage des LED RGB supérieures (0..32) à l’aide des boutons.',
    statement:
      'Transforme le robot Thymio en feu tricolore interactif : la flèche Avant allume en vert, la flèche Droite passe à l’orange et la flèche Arrière allume en rouge.',
    instructions: [
      'Utilise les trois événements onevent button.forward, onevent button.right et onevent button.backward.',
      'Vérifie à chaque fois que le bouton vaut 1 (if button.* == 1 then).',
      'Appelle call leds.top(r, g, b) avec des valeurs entre 0 et 32.',
    ],
    asebaProgram: {
      title: 'Exercice 1 : Feu tricolore interactif',
      fileName: 'ex01_feux_tricolores.aesl',
      caption: 'Capture du script Aseba Studio pour contrôler les 3 couleurs du feu.',
      code: `# Exercice 1 : Feux tricolores avec les boutons
onevent button.forward
  if button.forward == 1 then
    call leds.top(0, 32, 0)   # Feu vert
  end

onevent button.right
  if button.right == 1 then
    call leds.top(32, 16, 0)  # Feu orange
  end

onevent button.backward
  if button.backward == 1 then
    call leds.top(32, 0, 0)   # Feu rouge
  end`,
      events: ['onevent button.forward', 'onevent button.right', 'onevent button.backward'],
      conditions: ['button.forward == 1', 'button.right == 1', 'button.backward == 1'],
      actions: ['LED Vert (0,32,0)', 'LED Orange (32,16,0)', 'LED Rouge (32,0,0)'],
      watchVars: [
        { name: 'button.forward', value: '1', note: 'Actif -> Vert' },
        { name: 'leds.top', value: '[0, 32, 0]', note: 'Couleur actuelle' },
      ],
      thymioLedColor: '#22C55E',
    },
    lineExplanations: [
      {
        lineRange: 'Lignes 2-5',
        instruction: 'onevent button.forward ... call leds.top(0, 32, 0)',
        meaning: 'Quand on touche la flèche avant, le canal vert monte à 32 et les autres restent à 0.',
      },
      {
        lineRange: 'Lignes 7-10',
        instruction: 'onevent button.right ... call leds.top(32, 16, 0)',
        meaning: 'Mélanger le rouge au maximum (32) avec un demi-vert (16) produit une belle couleur orange.',
      },
      {
        lineRange: 'Lignes 12-15',
        instruction: 'onevent button.backward ... call leds.top(32, 0, 0)',
        meaning: 'La flèche arrière passe uniquement le canal rouge à 32 pour signaler l’arrêt.',
      },
    ],
    expectedResult:
      'En touchant successivement Avant, Droite puis Arrière, la coque du Thymio s’illumine instantanément en vert, orange puis rouge.',
  },
  {
    id: 'rob-ex-2',
    number: 2,
    title: 'Télécommande manuelle à 5 boutons',
    level: 'debutant',
    levelLabel: 'Niveau 1 : Débutant',
    objective: 'Piloter les deux roues du robot avec les 5 boutons capacitifs et afficher une LED témoin.',
    statement:
      'Programme Thymio pour qu’il avance sur la flèche Avant, recule sur la flèche Arrière, tourne sur Gauche/Droite et s’arrête au Centre.',
    instructions: [
      'Associe chaque flèche à une consigne motor.left.target et motor.right.target.',
      'Utilise la vitesse 250 pour avancer/reculer et 200/-200 pour pivoter.',
      'Ajoute une couleur bleue quand il bouge et éteins les LED à l’arrêt.',
    ],
    asebaProgram: {
      title: 'Exercice 2 : Télécommande 5 touches',
      fileName: 'ex02_telecommande_boutons.aesl',
      caption: 'Script complet de pilotage manuel des moteurs par les boutons du Thymio.',
      code: `# Exercice 2 : Télécommande sur les 5 boutons
onevent button.forward
  if button.forward == 1 then
    motor.left.target = 250
    motor.right.target = 250
    call leds.top(0, 20, 32)
  end

onevent button.backward
  if button.backward == 1 then
    motor.left.target = -250
    motor.right.target = -250
    call leds.top(32, 10, 0)
  end

onevent button.left
  if button.left == 1 then
    motor.left.target = -200
    motor.right.target = 200
  end

onevent button.right
  if button.right == 1 then
    motor.left.target = 200
    motor.right.target = -200
  end

onevent button.center
  if button.center == 1 then
    motor.left.target = 0
    motor.right.target = 0
    call leds.top(0, 0, 0)
  end`,
      events: ['onevent button.forward', 'onevent button.backward', 'onevent button.left', 'onevent button.right', 'onevent button.center'],
      conditions: ['Test == 1 sur chaque bouton'],
      actions: ['Avancer / Reculer', 'Pivoter à gauche / à droite', 'Arrêter les moteurs à 0'],
      watchVars: [
        { name: 'motor.left.target', value: '250', note: 'Vitesse roue gauche' },
        { name: 'motor.right.target', value: '250', note: 'Vitesse roue droite' },
      ],
      thymioLedColor: '#0284C7',
    },
    lineExplanations: [
      {
        lineRange: 'Lignes 2-7',
        instruction: 'motor.left.target = 250 et motor.right.target = 250',
        meaning: 'Les deux roues tournent vers l’avant à la même vitesse : Thymio avance en ligne droite.',
      },
      {
        lineRange: 'Lignes 9-14',
        instruction: 'motor.left.target = -250 et motor.right.target = -250',
        meaning: 'Les valeurs négatives inversent le sens de rotation : le robot recule.',
      },
      {
        lineRange: 'Lignes 16-26',
        instruction: 'Vitesses opposées (-200 / +200)',
        meaning: 'Une roue avance pendant que l’autre recule : Thymio pivote sur place vers la flèche choisie.',
      },
      {
        lineRange: 'Lignes 28-33',
        instruction: 'button.center -> target = 0',
        meaning: 'Le bouton central coupe les deux moteurs et éteint les LED.',
      },
    ],
    expectedResult:
      'Le robot obéit immédiatement aux 5 flèches tactiles sur la table et s’immobilise dès qu’on touche le centre.',
  },
  {
    id: 'rob-ex-3',
    number: 3,
    title: 'Alarme lumineuse et sonore de proximité',
    level: 'debutant',
    levelLabel: 'Niveau 1 : Débutant',
    objective: 'Déclencher une alerte visuelle et sonore lorsque le capteur frontal détecte une main.',
    statement:
      'Programme Thymio comme un détecteur d’intrusion immobile : si un objet passe devant le capteur central à moins de quelques centimètres, il devient rouge et émet un bip. Sinon, il reste bleu et silencieux.',
    instructions: [
      'Utilise l’événement onevent prox.',
      'Teste si prox.horizontal[2] > 2000.',
      'Utilise call leds.top(32, 0, 0) et call sound.freq(880, 10) en alerte.',
    ],
    asebaProgram: {
      title: 'Exercice 3 : Alarme de proximité',
      fileName: 'ex03_alarme_proximite.aesl',
      caption: 'Alerte visuelle et sonore à 880 Hz dès qu’un objet s’approche du capteur central.',
      code: `# Exercice 3 : Alarme lumineuse et sonore
onevent prox
  if prox.horizontal[2] > 2000 then
    call leds.top(32, 0, 0)
    call sound.freq(880, 10) # Bip aigu (880 Hz)
  else
    call leds.top(0, 12, 32)
    call sound.freq(0, 0)    # Silence
  end`,
      events: ['onevent prox'],
      conditions: ['if prox.horizontal[2] > 2000 then'],
      actions: ['LED rouge + bip 880 Hz', 'LED bleue + silence'],
      watchVars: [
        { name: 'prox.horizontal[2]', value: '2680', note: 'Dépasse le seuil 2000' },
        { name: 'sound.freq', value: '880 Hz', note: 'Durée 10/60 s' },
      ],
      thymioLedColor: '#EF4444',
    },
    lineExplanations: [
      {
        lineRange: 'Ligne 2',
        instruction: 'onevent prox',
        meaning: 'Ce bloc est exécuté automatiquement 10 fois par seconde pour lire les capteurs infrarouges.',
      },
      {
        lineRange: 'Lignes 3-5',
        instruction: 'if prox.horizontal[2] > 2000 then ... call sound.freq(880, 10)',
        meaning: 'Si le capteur central détecte un objet proche, la coque devient rouge et joue une note de 880 Hz pendant 1/6 de seconde.',
      },
      {
        lineRange: 'Lignes 6-9',
        instruction: 'else ... call sound.freq(0, 0)',
        meaning: 'Dès que l’objet s’éloigne, Thymio redevient bleu calme et coupe le son.',
      },
    ],
    expectedResult:
      'Quand l’élève approche sa main devant le nez du robot, Thymio rougit et bippe ; dès qu’elle s’éloigne, il redevient bleu et silencieux.',
  },
  {
    id: 'rob-ex-4',
    number: 4,
    title: 'Avancer et s’arrêter devant un obstacle',
    level: 'intermediaire',
    levelLabel: 'Niveau 2 : Intermédiaire',
    objective: 'Lancer le robot avec un bouton et le freiner automatiquement avant qu’il ne touche un mur.',
    statement:
      'Quand on appuie sur la flèche Avant, Thymio avance tout droit en vert. Dès que l’un des capteurs frontaux ([1], [2] ou [3]) détecte un obstacle (> 1800), le robot s’arrête net, passe au rouge et joue le son système n°5.',
    instructions: [
      'Déclare une variable en_marche = 0 au début du script.',
      'Passe en_marche = 1 avec button.forward et réinitialise à 0 avec button.center.',
      'Dans onevent prox, si un capteur avant dépasse 1800, coupe les moteurs et passe en_marche = 0.',
    ],
    asebaProgram: {
      title: 'Exercice 4 : Freinage automatique d’urgence',
      fileName: 'ex04_arret_obstacle.aesl',
      caption: 'Démarrage au bouton avant et arrêt sécurisé avant collision.',
      code: `# Exercice 4 : Avancer et s'arrêter devant un obstacle
var en_marche = 0

onevent button.forward
  if button.forward == 1 then
    en_marche = 1
    motor.left.target = 250
    motor.right.target = 250
    call leds.top(0, 32, 0)
  end

onevent button.center
  if button.center == 1 then
    en_marche = 0
    motor.left.target = 0
    motor.right.target = 0
    call leds.top(0, 0, 0)
  end

onevent prox
  if en_marche == 1 then
    if prox.horizontal[1] > 1800 or prox.horizontal[2] > 1800 or prox.horizontal[3] > 1800 then
      en_marche = 0
      motor.left.target = 0
      motor.right.target = 0
      call leds.top(32, 0, 0)
      call sound.system(5)
    end
  end`,
      events: ['onevent button.forward', 'onevent button.center', 'onevent prox'],
      conditions: ['en_marche == 1', 'prox.horizontal[1..3] > 1800'],
      actions: ['Roule à 250 (Vert)', 'Stoppe à 0 + Rouge + son collision'],
      watchVars: [
        { name: 'en_marche', value: '1 -> 0', note: 'Passe à 0 à l’arrêt' },
        { name: 'prox.horizontal[2]', value: '1950', note: 'Obstacle devant' },
      ],
      thymioLedColor: '#16A34A',
    },
    lineExplanations: [
      {
        lineRange: 'Ligne 2',
        instruction: 'var en_marche = 0',
        meaning: 'Mémorise si le robot est en train de rouler (1) ou à l’arrêt (0).',
      },
      {
        lineRange: 'Lignes 4-10',
        instruction: 'onevent button.forward',
        meaning: 'Démarre les deux moteurs à 250 et allume Thymio en vert.',
      },
      {
        lineRange: 'Lignes 20-29',
        instruction: 'onevent prox ... prox.horizontal[1..3] > 1800',
        meaning: 'Surveille les trois capteurs frontaux ; dès qu’un obstacle apparaît, coupe les moteurs, allume en rouge et bippe.',
      },
    ],
    expectedResult:
      'Thymio avance en ligne droite jusqu’au cahier ou au mur posé devant lui, puis s’arrête proprement à quelques centimètres sans le toucher.',
  },
  {
    id: 'rob-ex-5',
    number: 5,
    title: 'Détection et évitement d’obstacle gauche / droite',
    level: 'intermediaire',
    levelLabel: 'Niveau 2 : Intermédiaire',
    objective: 'Orienter automatiquement Thymio du côté opposé à l’obstacle détecté.',
    statement:
      'Réalise un robot explorateur : s’il voit un obstacle à gauche (capteurs 0 ou 1) ou au centre (2), il pivote à droite ; s’il voit un obstacle à droite (3 ou 4), il pivote à gauche ; sinon il avance en vert.',
    instructions: [
      'Ajoute un interrupteur marche/arrêt avec button.forward et button.center.',
      'Utilise if ... elseif ... else ... end dans onevent prox.',
      'Affiche orange pendant les manœuvres de rotation et vert en ligne droite.',
    ],
    asebaProgram: {
      title: 'Exercice 5 : Évitement intelligent gauche/droite',
      fileName: 'ex05_evitement_intelligent.aesl',
      caption: 'Analyse les 5 capteurs frontaux pour choisir le meilleur côté de dégagement.',
      code: `# Exercice 5 : Éviter les obstacles à gauche et à droite
var exploration = 0

onevent button.forward
  if button.forward == 1 then
    exploration = 1
  end

onevent button.center
  if button.center == 1 then
    exploration = 0
    motor.left.target = 0
    motor.right.target = 0
    call leds.top(0, 0, 0)
  end

onevent prox
  if exploration == 1 then
    if prox.horizontal[0] > 1500 or prox.horizontal[1] > 1500 or prox.horizontal[2] > 1500 then
      motor.left.target = 220
      motor.right.target = -220
      call leds.top(32, 14, 0) # Tourne à droite
    elseif prox.horizontal[3] > 1500 or prox.horizontal[4] > 1500 then
      motor.left.target = -220
      motor.right.target = 220
      call leds.top(32, 14, 0) # Tourne à gauche
    else
      motor.left.target = 240
      motor.right.target = 240
      call leds.top(0, 32, 0)  # Avance droit
    end
  end`,
      events: ['onevent button.forward', 'onevent button.center', 'onevent prox'],
      conditions: ['capteurs gauche/centre > 1500', 'capteurs droite > 1500', 'voie libre'],
      actions: ['Pivote à droite (LED orange)', 'Pivote à gauche (LED orange)', 'Avance droit (LED verte)'],
      watchVars: [
        { name: 'exploration', value: '1', note: 'Mode actif' },
        { name: 'prox.horizontal[0]', value: '1800', note: 'Mur à gauche -> tourne droite' },
      ],
      thymioLedColor: '#F59E0B',
    },
    lineExplanations: [
      {
        lineRange: 'Lignes 4-15',
        instruction: 'button.forward / button.center',
        meaning: 'Permet à l’élève de démarrer puis de stopper le robot explorateur à tout moment.',
      },
      {
        lineRange: 'Lignes 19-22',
        instruction: 'if prox.horizontal[0..2] > 1500',
        meaning: 'Obstacle devant ou à gauche : la roue gauche avance (+220) et la droite recule (-220) pour tourner à droite.',
      },
      {
        lineRange: 'Lignes 23-26',
        instruction: 'elseif prox.horizontal[3..4] > 1500',
        meaning: 'Obstacle à droite : les vitesses s’inversent (-220 / +220) pour esquiver vers la gauche.',
      },
      {
        lineRange: 'Lignes 27-30',
        instruction: 'else',
        meaning: 'Aucun obstacle détecté : les deux roues avancent à 240 et la coque repasse au vert.',
      },
    ],
    expectedResult:
      'Thymio parcourt la salle ou l’arène en contournant tous les cartons et obstacles sans rester bloqué.',
  },
  {
    id: 'rob-ex-6',
    number: 6,
    title: 'Robot timide : reculer à l’approche de la main',
    level: 'intermediaire',
    levelLabel: 'Niveau 2 : Intermédiaire',
    objective: 'Combiner détection frontale et capteurs arrière pour éviter aussi de reculer dans un mur.',
    statement:
      'Lorsque tu approches ta main devant Thymio (> 1800), il passe au rouge et recule à -250. Mais attention : si l’un de ses capteurs arrière ([5] ou [6]) détecte un obstacle derrière lui, il doit s’arrêter aussitôt !',
    instructions: [
      'Dans onevent prox, teste d’abord s’il y a un obstacle derrière ([5] > 1500 or [6] > 1500).',
      'Sinon, s’il y a un danger devant ([2] > 1800), fais reculer le robot à -250.',
      'Si tout est calme devant et derrière, arrête les moteurs en bleu clair.',
    ],
    asebaProgram: {
      title: 'Exercice 6 : Robot peureux sécurisé à l’arrière',
      fileName: 'ex06_robot_timide.aesl',
      caption: 'Recule devant une main tout en vérifiant les capteurs arrière [5] et [6].',
      code: `# Exercice 6 : Robot timide avec protection arrière
onevent prox
  if prox.horizontal[5] > 1500 or prox.horizontal[6] > 1500 then
    # Danger derrière : arrêt de sécurité
    motor.left.target = 0
    motor.right.target = 0
    call leds.top(32, 16, 0)
  elseif prox.horizontal[1] > 1800 or prox.horizontal[2] > 1800 or prox.horizontal[3] > 1800 then
    # Quelqu'un approche devant : reculer
    motor.left.target = -250
    motor.right.target = -250
    call leds.top(32, 0, 0)
  else
    # Calme : attente paisible en bleu
    motor.left.target = 0
    motor.right.target = 0
    call leds.top(0, 18, 32)
  end`,
      events: ['onevent prox'],
      conditions: ['Arrière [5..6] > 1500', 'Avant [1..3] > 1800', 'else'],
      actions: ['Arrêt orange si bloqué derrière', 'Recule à -250 en rouge', 'Attente en bleu'],
      watchVars: [
        { name: 'prox.horizontal[2]', value: '2100', note: 'Main devant -> recul' },
        { name: 'prox.horizontal[5]', value: '120', note: 'Arrière libre' },
      ],
      thymioLedColor: '#EF4444',
    },
    lineExplanations: [
      {
        lineRange: 'Lignes 3-7',
        instruction: 'if prox.horizontal[5] > 1500 or prox.horizontal[6] > 1500',
        meaning: 'On vérifie en priorité l’arrière du robot pour empêcher une collision en marche arrière.',
      },
      {
        lineRange: 'Lignes 8-12',
        instruction: 'elseif prox.horizontal[1..3] > 1800',
        meaning: 'Si l’arrière est libre et qu’une main s’approche devant, Thymio rougit et recule.',
      },
      {
        lineRange: 'Lignes 13-17',
        instruction: 'else',
        meaning: 'En l’absence d’approche, les moteurs restent à 0 et la LED éclaire en bleu.',
      },
    ],
    expectedResult:
      'Thymio fuit doucement dès qu’on approche la main de son visage et s’immobilise si un mur ou une autre main bloque son arrière.',
  },
  {
    id: 'rob-ex-7',
    number: 7,
    title: 'Sélecteur de vitesse et de mode avec IF / ELSE',
    level: 'avance',
    levelLabel: 'Niveau 3 : Avancé',
    objective: 'Gérer un compteur de vitesse à 3 niveaux avec des conditions if / elseif / else.',
    statement:
      'Programme un sélecteur de vitesse : chaque appui sur la flèche Avant augmente une variable vitesse_mode (de 1 à 3) : niveau 1 = lent (120, vert), niveau 2 = moyen (240, bleu), niveau 3 = rapide (380, violet). Le bouton Centre remet à 0.',
    instructions: [
      'Déclare var vitesse_mode = 0.',
      'Dans button.forward, incrémente vitesse_mode jusqu’à 3 maximum.',
      'Utilise if / elseif / else pour régler les moteurs et la couleur selon vitesse_mode.',
    ],
    asebaProgram: {
      title: 'Exercice 7 : Boîte à 3 vitesses IF / ELSE',
      fileName: 'ex07_boite_vitesses.aesl',
      caption: 'Gestion d’états multiples avec sous-routine callsub appliquer_vitesse.',
      code: `# Exercice 7 : Boîte à 3 vitesses avec if / elseif / else
var vitesse_mode = 0

sub appliquer_vitesse
  if vitesse_mode == 1 then
    motor.left.target = 120
    motor.right.target = 120
    call leds.top(0, 32, 0)   # Lent = Vert
  elseif vitesse_mode == 2 then
    motor.left.target = 240
    motor.right.target = 240
    call leds.top(0, 16, 32)  # Moyen = Bleu
  elseif vitesse_mode == 3 then
    motor.left.target = 380
    motor.right.target = 380
    call leds.top(24, 0, 32)  # Rapide = Violet
  else
    motor.left.target = 0
    motor.right.target = 0
    call leds.top(0, 0, 0)
  end

onevent button.forward
  if button.forward == 1 then
    if vitesse_mode < 3 then
      vitesse_mode = vitesse_mode + 1
    end
    callsub appliquer_vitesse
  end

onevent button.center
  if button.center == 1 then
    vitesse_mode = 0
    callsub appliquer_vitesse
  end`,
      events: ['onevent button.forward', 'onevent button.center'],
      conditions: ['vitesse_mode < 3', 'vitesse_mode == 1 / 2 / 3 / else'],
      actions: ['Vitesse 120 (Vert) -> 240 (Bleu) -> 380 (Violet)', 'Stop à 0 sur Centre'],
      watchVars: [
        { name: 'vitesse_mode', value: '2', note: 'Niveau de vitesse actuel (0..3)' },
        { name: 'motor.left.target', value: '240', note: 'Vitesse correspondante' },
      ],
      thymioLedColor: '#8B5CF6',
    },
    lineExplanations: [
      {
        lineRange: 'Lignes 4-21',
        instruction: 'sub appliquer_vitesse ... end',
        meaning: 'Sous-routine regroupant le test if / elseif / else pour éviter de répéter le code.',
      },
      {
        lineRange: 'Lignes 23-29',
        instruction: 'if vitesse_mode < 3 then ... callsub appliquer_vitesse',
        meaning: 'Chaque appui Avant monte d’un cran jusqu’à 3 puis applique la nouvelle vitesse.',
      },
      {
        lineRange: 'Lignes 31-35',
        instruction: 'button.center -> vitesse_mode = 0',
        meaning: 'Remet le robot à l’arrêt et éteint les LED.',
      },
    ],
    expectedResult:
      'Appuyer 1, 2 puis 3 fois sur la flèche Avant fait accélérer Thymio par paliers du vert au bleu puis au violet ; le bouton central l’arrête.',
  },
  {
    id: 'rob-ex-8',
    number: 8,
    title: 'Robot suiveur de ligne noire au sol',
    level: 'avance',
    levelLabel: 'Niveau 3 : Avancé',
    objective: 'Utiliser les deux capteurs infrarouges inférieurs prox.ground.delta[0..1] pour suivre un tracé.',
    statement:
      'Programme Thymio pour qu’il suive automatiquement un ruban noir collé sur une feuille blanche : s’il sort à droite, il tourne à gauche ; s’il sort à gauche, il tourne à droite.',
    instructions: [
      'Rappel : capteur sol < 350 signifie noir, >= 350 signifie blanc.',
      'Si les deux capteurs voient noir (< 350), avance à 200.',
      'Si seul le gauche voit noir, freine la roue gauche (40) et accélère la droite (220), et inversement.',
    ],
    asebaProgram: {
      title: 'Exercice 8 : Suiveur de ligne avec prox.ground.delta',
      fileName: 'ex08_suiveur_de_ligne.aesl',
      caption: 'Régulation différentielle des deux roues à partir des capteurs au sol.',
      code: `# Exercice 8 : Robot suiveur de ligne noire
var suivi = 0

onevent button.forward
  if button.forward == 1 then
    suivi = 1
  end

onevent button.center
  if button.center == 1 then
    suivi = 0
    motor.left.target = 0
    motor.right.target = 0
    call leds.top(0, 0, 0)
  end

onevent prox
  if suivi == 1 then
    if prox.ground.delta[0] < 350 and prox.ground.delta[1] < 350 then
      motor.left.target = 200
      motor.right.target = 200
      call leds.top(0, 32, 0)
    elseif prox.ground.delta[0] < 350 then
      motor.left.target = 40
      motor.right.target = 220
      call leds.top(0, 20, 32)
    elseif prox.ground.delta[1] < 350 then
      motor.left.target = 220
      motor.right.target = 40
      call leds.top(0, 20, 32)
    else
      motor.left.target = 100
      motor.right.target = 100
      call leds.top(32, 16, 0)
    end
  end`,
      events: ['onevent button.forward', 'onevent button.center', 'onevent prox'],
      conditions: ['prox.ground.delta[0] < 350', 'prox.ground.delta[1] < 350'],
      actions: ['Tout droit (200/200)', 'Virage gauche (40/220)', 'Virage droite (220/40)'],
      watchVars: [
        { name: 'prox.ground.delta[0]', value: '190', note: 'Sur le ruban noir' },
        { name: 'prox.ground.delta[1]', value: '840', note: 'Sur le papier blanc' },
      ],
      thymioLedColor: '#0EA5E9',
    },
    lineExplanations: [
      {
        lineRange: 'Lignes 19-22',
        instruction: 'delta[0] < 350 and delta[1] < 350',
        meaning: 'Les deux capteurs sont centrés sur la bande noire : Thymio file tout droit en vert.',
      },
      {
        lineRange: 'Lignes 23-26',
        instruction: 'elseif prox.ground.delta[0] < 350',
        meaning: 'Le robot a dérivé vers la droite ; ralentir la roue gauche le ramène vers la gauche sur la ligne.',
      },
      {
        lineRange: 'Lignes 27-30',
        instruction: 'elseif prox.ground.delta[1] < 350',
        meaning: 'Le robot a dérivé vers la gauche ; ralentir la roue droite le ramène sur la piste.',
      },
    ],
    expectedResult:
      'Posé sur un circuit tracé au marqueur noir épais ou ruban isolant, Thymio suit fidèlement les virages.',
  },
  {
    id: 'rob-ex-9',
    number: 9,
    title: 'Mini-projet : Patrouilleur anti-chute et anti-collision',
    level: 'avance',
    levelLabel: 'Niveau 3 : Avancé',
    objective: 'Combiner capteurs de sol (vide) et capteurs horizontaux (obstacles) sur une table.',
    statement:
      'Programme Thymio pour patrouiller librement sur une table sans jamais tomber dans le vide ni heurter d’objet : si un capteur de sol détecte le vide (< 200), Thymio recule puis pivote en rouge ; s’il voit un obstacle devant (> 1500), il tourne en orange.',
    instructions: [
      'Teste en priorité absolue le vide sous les capteurs de sol prox.ground.delta[0..1] < 200.',
      'Teste ensuite les obstacles frontaux prox.horizontal[0..4] > 1500.',
      'Sinon avance à 200 en vert, avec bouton Avant = marche et Centre = arrêt.',
    ],
    asebaProgram: {
      title: 'Exercice 9 : Patrouilleur sûr sur table',
      fileName: 'ex09_patrouilleur_table.aesl',
      caption: 'Projet complet combinant capteurs au sol, capteurs frontaux et LED d’état.',
      code: `# Exercice 9 : Patrouilleur anti-chute et anti-obstacle
var patrouille = 0

onevent button.forward
  if button.forward == 1 then
    patrouille = 1
  end

onevent button.center
  if button.center == 1 then
    patrouille = 0
    motor.left.target = 0
    motor.right.target = 0
    call leds.top(0, 0, 0)
  end

onevent prox
  if patrouille == 1 then
    if prox.ground.delta[0] < 200 or prox.ground.delta[1] < 200 then
      # Bord de table détecté ! Demi-tour sécurité
      motor.left.target = -220
      motor.right.target = 220
      call leds.top(32, 0, 0)
    elseif prox.horizontal[0] > 1500 or prox.horizontal[1] > 1500 or prox.horizontal[2] > 1500 then
      # Obstacle devant/gauche -> tourne droite
      motor.left.target = 200
      motor.right.target = -200
      call leds.top(32, 16, 0)
    elseif prox.horizontal[3] > 1500 or prox.horizontal[4] > 1500 then
      # Obstacle droite -> tourne gauche
      motor.left.target = -200
      motor.right.target = 200
      call leds.top(32, 16, 0)
    else
      # Voie sûre -> patrouille en vert
      motor.left.target = 200
      motor.right.target = 200
      call leds.top(0, 32, 0)
    end
  end`,
      events: ['onevent button.forward', 'onevent button.center', 'onevent prox'],
      conditions: ['prox.ground.delta[0..1] < 200 (bord)', 'prox.horizontal[0..4] > 1500 (mur)'],
      actions: ['Demi-tour rouge au bord', 'Esquive orange devant obstacle', 'Patrouille verte'],
      watchVars: [
        { name: 'prox.ground.delta[0]', value: '85', note: 'Vide détecté (< 200)' },
        { name: 'patrouille', value: '1', note: 'Patrouille en cours' },
      ],
      thymioLedColor: '#10B981',
    },
    lineExplanations: [
      {
        lineRange: 'Lignes 19-23',
        instruction: 'if prox.ground.delta[0] < 200 or prox.ground.delta[1] < 200',
        meaning: 'Au bord d’une table, aucune lumière infrarouge n’est réfléchie : la valeur chute sous 200 et Thymio pivote immédiatement.',
      },
      {
        lineRange: 'Lignes 24-33',
        instruction: 'elseif prox.horizontal[0..4] > 1500',
        meaning: 'Si la table est encore sous ses roues mais qu’un livre barre la route, le robot esquive à droite ou à gauche.',
      },
      {
        lineRange: 'Lignes 34-38',
        instruction: 'else -> 200 / 200 en vert',
        meaning: 'Lorsque sol et horizon sont dégagés, Thymio reprend sa patrouille en ligne droite.',
      },
    ],
    expectedResult:
      'Thymio explore toute la surface d’une table en évitant à la fois les obstacles posés dessus et les bords de la table sans jamais tomber.',
  },
];
