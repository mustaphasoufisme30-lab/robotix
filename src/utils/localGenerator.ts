import type { ExerciseQuestion, NiveauClasse } from '../types';
import { generateUid, normalizeQuestionPointsTo20 } from './robotixLogic';

export interface LocalQuestionTemplate {
  question: string;
  choix: [string, string, string, string];
  bonneIndex: 0 | 1 | 2 | 3;
  explication: string;
}

export interface LocalGeneratorOptions {
  titre: string;
  niveau: NiveauClasse | string;
  matiere?: string;
  nombre?: number;
  difficulte?: 'Facile' | 'Moyen' | 'Difficile';
}

type TopicKey =
  | 'clavier'
  | 'souris'
  | 'scratch'
  | 'robot'
  | 'ordinateur'
  | 'internet'
  | 'algorithme'
  | 'general';

function normalizeTopicText(text: string): string {
  return (text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function detectLessonTopic(titre: string, matiere = ''): TopicKey {
  const haystack = normalizeTopicText(`${titre} ${matiere}`);
  if (/(clavier|touche|azerty|majuscule|entree|espace)/.test(haystack)) return 'clavier';
  if (/(souris|clic|curseur|pointeur|molette)/.test(haystack)) return 'souris';
  if (/(scratch|lutin|bloc|scene|drapeau|boucle|costume)/.test(haystack)) return 'scratch';
  if (/(robot|capteur|moteur|arduino|microbit|servo|led)/.test(haystack)) return 'robot';
  if (/(ordinateur|ecran|unite centrale|materiel|peripherique|imprimante)/.test(haystack)) {
    return 'ordinateur';
  }
  if (/(internet|web|navigateur|securite|mot de passe|reseau)/.test(haystack)) return 'internet';
  if (/(algorithme|programme|programmation|code|variable|condition)/.test(haystack)) {
    return 'algorithme';
  }
  return 'general';
}

export function inferLessonSubject(titre: string, matiere?: string): string {
  if (matiere && matiere.trim()) return matiere.trim();
  const topic = detectLessonTopic(titre);
  if (topic === 'robot') return 'Robotique';
  if (topic === 'scratch' || topic === 'algorithme') return 'Programmation & Scratch';
  return 'Informatique';
}

function getTopicQuestionPool(
  topic: TopicKey,
  cleanTitre: string,
  cleanNiveau: string,
  cleanMatiere: string
): LocalQuestionTemplate[] {
  switch (topic) {
    case 'clavier':
      return [
        {
          question: `Quelle touche du clavier permet d'aller à la ligne ou de valider une action ?`,
          choix: ['La touche Entrée', 'La touche Échap', 'La touche Alt', 'La touche F1'],
          bonneIndex: 0,
          explication: 'La touche Entrée permet de valider ou de passer à la ligne suivante.',
        },
        {
          question: `Quelle touche utilise-t-on pour mettre un espace entre deux mots ?`,
          choix: [
            'La barre Espace',
            'La touche Verr Maj',
            'La touche Suppr',
            'La touche Tabulation',
          ],
          bonneIndex: 0,
          explication: 'La grande barre en bas du clavier est la barre Espace.',
        },
        {
          question: `Que fait la touche Retour arrière (Backspace) quand on écrit un texte ?`,
          choix: [
            'Elle efface la lettre placée juste avant le curseur',
            'Elle éteint immédiatement l’ordinateur',
            'Elle imprime la page',
            'Elle agrandit la taille de l’écran',
          ],
          bonneIndex: 0,
          explication: 'Retour arrière sert à effacer facilement une erreur de frappe.',
        },
        {
          question: `Quel est le rôle de la touche Majuscule (Shift) ou Verr Maj ?`,
          choix: [
            'Écrire des lettres en majuscules',
            'Augmenter le volume du son',
            'Déplacer la souris toute seule',
            'Fermer le clavier',
          ],
          bonneIndex: 0,
          explication: 'Les touches Majuscule et Verr Maj permettent d’écrire en MAJUSCULES.',
        },
        {
          question: `À quoi servent les touches fléchées (haut, bas, gauche, droite) sur le clavier ?`,
          choix: [
            'À déplacer le curseur ou un personnage dans une direction',
            'À changer la couleur de l’ordinateur',
            'À nettoyer le clavier',
            'À allumer l’imprimante',
          ],
          bonneIndex: 0,
          explication: 'Les 4 flèches directionnelles servent à se déplacer facilement.',
        },
        {
          question: `Quel est le rôle du pavé numérique sur un clavier d'ordinateur ?`,
          choix: [
            'Taper rapidement des chiffres et des calculs',
            'Dessiner avec un pinceau',
            'Écouter de la musique',
            'Prendre une photo',
          ],
          bonneIndex: 0,
          explication: 'Le pavé numérique regroupe les chiffres de 0 à 9 et les signes de calcul.',
        },
        {
          question: `Que fait la touche Échap (Esc) située en haut à gauche du clavier ?`,
          choix: [
            'Elle annule une action ou ferme un menu / plein écran',
            'Elle sauvegarde automatiquement tous les fichiers',
            'Elle ajoute un espace double',
            'Elle lance une impression',
          ],
          bonneIndex: 0,
          explication: 'La touche Échap (Esc) permet de quitter rapidement un menu ou un mode.',
        },
        {
          question: `Comment s'appelle le type de clavier utilisé en français au Maroc ?`,
          choix: ['Clavier AZERTY', 'Clavier NUMERO', 'Clavier SCRATCH', 'Clavier ROBOT'],
          bonneIndex: 0,
          explication: 'Le clavier francophone s’appelle AZERTY d’après ses six premières lettres.',
        },
        {
          question: `Dans la leçon « ${cleanTitre} » (${cleanNiveau}), quelle bonne habitude faut-il prendre pour taper au clavier ?`,
          choix: [
            'Appuyer doucement sur les touches avec les deux mains',
            'Taper très fort sur les touches',
            'Poser un verre d’eau sur le clavier',
            'Appuyer sur toutes les touches en même temps',
          ],
          bonneIndex: 0,
          explication: 'On prend soin du clavier en appuyant doucement et proprement sur les touches.',
        },
        {
          question: `Quel est le rôle principal du clavier en ${cleanMatiere} ?`,
          choix: [
            'Saisir du texte, des chiffres et des commandes vers l’ordinateur',
            'Afficher les images comme un écran',
            'Produire du son comme des haut-parleurs',
            'Imprimer sur du papier',
          ],
          bonneIndex: 0,
          explication: 'Le clavier est un périphérique d’entrée qui envoie nos informations à l’ordinateur.',
        },
      ];

    case 'souris':
      return [
        {
          question: `Que fait un clic gauche avec la souris sur une icône ?`,
          choix: [
            'Il sélectionne l’élément',
            'Il éteint l’écran',
            'Il efface le clavier',
            'Il imprime le bureau',
          ],
          bonneIndex: 0,
          explication: 'Le clic gauche permet de sélectionner ou d’activer un bouton.',
        },
        {
          question: `Quel est le rôle du double-clic gauche sur un dossier ou un programme ?`,
          choix: [
            'Ouvrir le dossier ou lancer le programme',
            'Fermer l’ordinateur',
            'Changer la langue du clavier',
            'Couper le son',
          ],
          bonneIndex: 0,
          explication: 'Deux clics rapides sur le bouton gauche ouvrent un fichier ou un dossier.',
        },
        {
          question: `À quoi sert la molette placée au milieu de la souris ?`,
          choix: [
            'À faire défiler une page vers le haut ou vers le bas',
            'À écrire des lettres',
            'À allumer la lumière de la salle',
            'À charger la batterie',
          ],
          bonneIndex: 0,
          explication: 'La molette permet de descendre et monter facilement dans une page.',
        },
        {
          question: `Que fait le clic droit de la souris ?`,
          choix: [
            'Il ouvre un menu d’options (copier, coller, renommer…)',
            'Il redémarre l’ordinateur',
            'Il efface tout le disque dur',
            'Il augmente la luminosité',
          ],
          bonneIndex: 0,
          explication: 'Le clic droit affiche un menu contextuel très pratique.',
        },
        {
          question: `Comment s'appelle la petite flèche qui bouge à l'écran quand on déplace la souris ?`,
          choix: ['Le curseur (ou pointeur)', 'Le clavier', 'Le haut-parleur', 'Le câble'],
          bonneIndex: 0,
          explication: 'Le pointeur suit les mouvements de la souris sur l’écran.',
        },
        {
          question: `Que signifie « glisser-déposer » avec la souris ?`,
          choix: [
            'Maintenir le clic gauche, déplacer un élément puis relâcher',
            'Soulever la souris en l’air',
            'Cliquer uniquement avec la molette',
            'Débrancher la souris',
          ],
          bonneIndex: 0,
          explication: 'Le glisser-déposer sert à déplacer des fichiers ou des blocs dans Scratch.',
        },
      ];

    case 'scratch':
      return [
        {
          question: `Quel bloc utilise-t-on pour démarrer un programme dans Scratch ?`,
          choix: [
            'Quand le drapeau vert est cliqué',
            'Arrêter tout',
            'Cacher le lutin',
            'Mettre le volume à 0',
          ],
          bonneIndex: 0,
          explication: 'Le bloc événement « Quand le drapeau vert est cliqué » lance le script.',
        },
        {
          question: `Que fait le bloc bleu « Avancer de 10 pas » dans Scratch ?`,
          choix: [
            'Il fait déplacer le lutin vers l’avant',
            'Il fait jouer une musique',
            'Il change le nom du projet',
            'Il supprime l’arrière-plan',
          ],
          bonneIndex: 0,
          explication: 'Les blocs bleus de la catégorie Mouvement déplacent le lutin.',
        },
        {
          question: `Quel est le rôle d'une boucle « Répéter 10 fois » dans Scratch ?`,
          choix: [
            'Exécuter plusieurs fois les mêmes blocs automatiquement',
            'Arrêter l’ordinateur après 10 secondes',
            'Effacer les costumes du lutin',
            'Changer de navigateur',
          ],
          bonneIndex: 0,
          explication: 'Une boucle évite de recopier plusieurs fois les mêmes instructions.',
        },
        {
          question: `Comment appelle-t-on le personnage que l'on programme dans Scratch ?`,
          choix: ['Un lutin (Sprite)', 'Une imprimante', 'Une fenêtre', 'Un câble'],
          bonneIndex: 0,
          explication: 'Dans Scratch, le personnage ou objet animé s’appelle un lutin.',
        },
        {
          question: `Dans quelle zone de Scratch voit-on le résultat de son animation ?`,
          choix: ['La scène', 'La corbeille', 'Le clavier', 'Le menu Fichier'],
          bonneIndex: 0,
          explication: 'La scène affiche le lutin, le décor et tout ce que le programme exécute.',
        },
        {
          question: `À quoi servent les blocs violets « Apparence » dans Scratch ?`,
          choix: [
            'Faire parler le lutin, changer sa taille ou son costume',
            'Brancher une clé USB',
            'Éteindre l’écran',
            'Installer un antivirus',
          ],
          bonneIndex: 0,
          explication: 'La catégorie Apparence modifie ce que dit ou montre le lutin.',
        },
        {
          question: `Que fait le bouton rouge « Stop » à côté du drapeau vert ?`,
          choix: [
            'Il arrête immédiatement l’exécution du programme',
            'Il enregistre une vidéo',
            'Il ajoute un nouveau lutin',
            'Il accélère le jeu',
          ],
          bonneIndex: 0,
          explication: 'Le bouton octogonal rouge interrompt tous les scripts en cours.',
        },
      ];

    case 'robot':
      return [
        {
          question: `Quel est le rôle d'un capteur sur un robot ?`,
          choix: [
            'Détecter ce qui se passe autour du robot (obstacle, lumière, son)',
            'Remplacer la batterie du robot',
            'Servir uniquement de décoration',
            'Imprimer des feuilles de papier',
          ],
          bonneIndex: 0,
          explication: 'Les capteurs sont les « sens » du robot pour observer son environnement.',
        },
        {
          question: `Que fait un moteur (actionneur) dans un robot ?`,
          choix: [
            'Il fait tourner les roues ou bouger un bras mécanique',
            'Il mesure la température de la pièce',
            'Il stocke uniquement des photos',
            'Il affiche du texte sur un cahier',
          ],
          bonneIndex: 0,
          explication: 'Les moteurs transforment l’énergie électrique en mouvement.',
        },
        {
          question: `Quel composant joue le rôle de « cerveau » dans un robot programmable ?`,
          choix: [
            'La carte microcontrôleur',
            'Une roue en plastique',
            'Une vis en métal',
            'Un autocollant',
          ],
          bonneIndex: 0,
          explication: 'Le microcontrôleur exécute le programme et pilote les moteurs et capteurs.',
        },
        {
          question: `Que fait un robot équipé d'un capteur ultrason lorsqu'il détecte un mur devant lui ?`,
          choix: [
            'Il peut s’arrêter ou tourner pour éviter l’obstacle',
            'Il devient invisible',
            'Il change la météo',
            'Il écrit un roman',
          ],
          bonneIndex: 0,
          explication: 'Le capteur ultrason mesure la distance devant le robot pour éviter les collisions.',
        },
        {
          question: `De quoi un robot a-t-il besoin pour fonctionner et exécuter son programme ?`,
          choix: [
            'D’une source d’énergie (batterie/piles) et d’un programme',
            'Seulement d’un crayon et d’une gomme',
            'D’eau froide',
            'D’aucun composant électronique',
          ],
          bonneIndex: 0,
          explication: 'Sans énergie électrique ni instructions, le robot ne peut pas agir.',
        },
      ];

    case 'ordinateur':
      return [
        {
          question: `Quel est le rôle de l'écran (moniteur) d'un ordinateur ?`,
          choix: [
            'Afficher les images, les textes et les vidéos',
            'Taper des lettres',
            'Imprimer sur du papier',
            'Déplacer le pointeur',
          ],
          bonneIndex: 0,
          explication: 'L’écran est un périphérique de sortie qui montre ce que fait l’ordinateur.',
        },
        {
          question: `Quel élément est considéré comme le « cerveau » de l'ordinateur ?`,
          choix: [
            'Le processeur dans l’unité centrale',
            'Le tapis de souris',
            'Le câble d’alimentation',
            'Le support d’écran',
          ],
          bonneIndex: 0,
          explication: 'Le processeur exécute les calculs et les instructions des programmes.',
        },
        {
          question: `Que fait une imprimante branchée à l'ordinateur ?`,
          choix: [
            'Elle reproduit sur papier un texte ou un dessin',
            'Elle refroidit la salle de classe',
            'Elle remplace le clavier',
            'Elle enregistre la voix',
          ],
          bonneIndex: 0,
          explication: 'L’imprimante permet d’obtenir une copie papier d’un document numérique.',
        },
        {
          question: `Lequel de ces appareils est un périphérique d'entrée ?`,
          choix: ['Le clavier', 'L’écran', 'L’imprimante', 'Les haut-parleurs'],
          bonneIndex: 0,
          explication: 'Le clavier envoie des informations vers l’ordinateur : c’est un périphérique d’entrée.',
        },
        {
          question: `Comment faut-il éteindre proprement un ordinateur après la séance ?`,
          choix: [
            'Cliquer sur le menu Démarrer puis choisir Arrêter',
            'Arracher la prise électrique brusquement',
            'Fermer seulement l’écran sans sauvegarder',
            'Taper sur le bouton Espace',
          ],
          bonneIndex: 0,
          explication: 'Arrêter l’ordinateur par le menu protège les fichiers et le matériel.',
        },
      ];

    case 'internet':
      return [
        {
          question: `Quel logiciel utilise-t-on pour visiter des sites web sur Internet ?`,
          choix: ['Un navigateur web', 'Une calculatrice', 'Un bloc-notes', 'Une imprimante'],
          bonneIndex: 0,
          explication: 'Un navigateur web (Chrome, Firefox, Edge…) permet d’ouvrir des pages web.',
        },
        {
          question: `Quelle règle de sécurité doit-on toujours respecter avec son mot de passe ?`,
          choix: [
            'Le garder secret et ne jamais le partager à des inconnus',
            'L’écrire sur le tableau de la classe',
            'Le donner à tout le monde sur Internet',
            'Choisir toujours « 1234 »',
          ],
          bonneIndex: 0,
          explication: 'Un mot de passe protège ton compte : il doit rester confidentiel.',
        },
        {
          question: `Que dois-tu faire si un message étrange apparaît sur un site inconnu ?`,
          choix: [
            'Prévenir immédiatement un parent ou ton professeur',
            'Cliquer partout très vite',
            'Donner ton adresse et ton numéro de téléphone',
            'Télécharger tous les fichiers proposés',
          ],
          bonneIndex: 0,
          explication: 'En cas de doute sur Internet, on demande toujours conseil à un adulte.',
        },
        {
          question: `Quel est le rôle d'un moteur de recherche ?`,
          choix: [
            'Trouver des informations et des sites web à partir de mots-clés',
            'Réparer les touches du clavier',
            'Imprimer automatiquement un livre',
            'Éteindre le Wi-Fi',
          ],
          bonneIndex: 0,
          explication: 'Un moteur de recherche aide à trouver rapidement des ressources utiles.',
        },
        {
          question: `À quoi sert le petit cadenas affiché à côté de l'adresse d'un site (https://) ?`,
          choix: [
            'Indiquer que la connexion avec le site est sécurisée',
            'Bloquer le clavier',
            'Empêcher l’écran de s’allumer',
            'Couper le son de la vidéo',
          ],
          bonneIndex: 0,
          explication: 'Le protocole HTTPS chiffre les échanges pour mieux protéger ta navigation.',
        },
      ];

    case 'algorithme':
      return [
        {
          question: `Qu'est-ce qu'un algorithme en ${cleanMatiere} ?`,
          choix: [
            'Une suite précise et ordonnée d’étapes pour résoudre un problème',
            'Un morceau de plastique sous la souris',
            'Un type d’écran géant',
            'Un dessin colorié au hasard',
          ],
          bonneIndex: 0,
          explication: 'Un algorithme décrit pas à pas comment accomplir une tâche.',
        },
        {
          question: `Pourquoi l'ordre des instructions est-il important dans un programme ?`,
          choix: [
            'Parce que l’ordinateur exécute les instructions une par une dans l’ordre',
            'Parce que l’ordre ne change jamais le résultat',
            'Uniquement pour changer la couleur du texte',
            'Pour éteindre l’ordinateur plus vite',
          ],
          bonneIndex: 0,
          explication: 'Si on inverse deux étapes, le programme peut donner un résultat différent.',
        },
        {
          question: `Que fait une condition « Si ... alors ... » dans un programme ?`,
          choix: [
            'Elle exécute une action seulement si la condition est vraie',
            'Elle supprime tout le code',
            'Elle redémarre le navigateur',
            'Elle imprime l’écran',
          ],
          bonneIndex: 0,
          explication: 'La structure « Si ... alors ... » permet au programme de prendre une décision.',
        },
        {
          question: `Que signifie « déboguer » un programme lors de la leçon « ${cleanTitre} » ?`,
          choix: [
            'Chercher et corriger une erreur dans le programme',
            'Fermer son cahier sans vérifier',
            'Effacer l’ordinateur entier',
            'Changer de chaise',
          ],
          bonneIndex: 0,
          explication: 'Déboguer consiste à repérer un bug puis le corriger méthodiquement.',
        },
        {
          question: `Quel est le rôle d'une boucle dans un algorithme ?`,
          choix: [
            'Répéter une ou plusieurs instructions sans les réécrire',
            'Arrêter définitivement le programme',
            'Bloquer la souris',
            'Changer le nom de l’école',
          ],
          bonneIndex: 0,
          explication: 'Une boucle rend l’algorithme plus court et plus facile à lire.',
        },
      ];

    case 'general':
    default:
      return [];
  }
}

function getUniversalQuestionPool(
  cleanTitre: string,
  cleanNiveau: string,
  cleanMatiere: string
): LocalQuestionTemplate[] {
  return [
    {
      question: `Quel est l'objectif principal de la leçon « ${cleanTitre} » en ${cleanNiveau} ?`,
      choix: [
        `Comprendre et appliquer les notions essentielles de « ${cleanTitre} »`,
        'Utiliser l’ordinateur sans lire aucune consigne',
        'Éteindre la salle informatique dès le début du cours',
        'Oublier les règles vues en classe',
      ],
      bonneIndex: 0,
      explication: `Cette leçon de ${cleanMatiere} permet de maîtriser pas à pas « ${cleanTitre} ».`,
    },
    {
      question: `Quelle est la meilleure méthode pour réussir un exercice sur « ${cleanTitre} » ?`,
      choix: [
        'Lire attentivement la consigne puis procéder étape par étape',
        'Cliquer au hasard sans réfléchir',
        'Abandonner dès la première difficulté',
        'Ne jamais vérifier son travail',
      ],
      bonneIndex: 0,
      explication: 'Lire la consigne et avancer étape par étape garantit de bons résultats.',
    },
    {
      question: `Que fait-on lorsqu'on remarque une erreur pendant une activité sur « ${cleanTitre} » ?`,
      choix: [
        'On observe ce qui ne fonctionne pas et on corrige calmement',
        'On ferme tout sans enregistrer',
        'On débranche le matériel',
        'On laisse l’erreur sans rien faire',
      ],
      bonneIndex: 0,
      explication: 'Vérifier et corriger ses erreurs aide à progresser rapidement !',
    },
    {
      question: `Quel est le rôle de la pratique guidée dans la leçon « ${cleanTitre} » (${cleanMatiere}) ?`,
      choix: [
        'S’entraîner concrètement pour mieux retenir les bons gestes',
        'Remplacer totalement le cours du professeur',
        'Rendre le travail plus compliqué inutilement',
        'Empêcher les élèves de poser des questions',
      ],
      bonneIndex: 0,
      explication: 'La pratique permet de transformer la théorie en savoir-faire durable.',
    },
    {
      question: `À la fin de la séance « ${cleanTitre} » (${cleanNiveau}), comment sait-on qu'on a bien compris ?`,
      choix: [
        'On est capable de refaire l’exercice seul et d’expliquer la méthode',
        'On a seulement regardé l’écran sans essayer',
        'On a fermé la page avant la fin',
        'On a copié sans comprendre',
      ],
      bonneIndex: 0,
      explication: 'Savoir refaire et expliquer la démarche prouve que la notion est acquise.',
    },
    {
      question: `Comment faut-il utiliser le matériel informatique pendant la leçon « ${cleanTitre} » ?`,
      choix: [
        'Avec soin, calme et en respectant les consignes du professeur',
        'En appuyant très fort sur le clavier et la souris',
        'En débranchant les câbles pendant le cours',
        'En mangeant au-dessus de l’ordinateur',
      ],
      bonneIndex: 0,
      explication: 'Respecter le matériel permet à toute la classe de travailler dans de bonnes conditions.',
    },
  ];
}

function toExerciseQuestions(
  templates: LocalQuestionTemplate[],
  count: number
): ExerciseQuestion[] {
  const selected = templates.slice(0, Math.max(1, count));
  const raw: ExerciseQuestion[] = selected.map((tpl) => ({
    id: generateUid('q'),
    question: tpl.question,
    type: 'QCM',
    choix: [...tpl.choix],
    bonneReponse: tpl.choix[tpl.bonneIndex],
    explication: tpl.explication,
    points: 4,
  }));
  return normalizeQuestionPointsTo20(raw);
}

/**
 * 1. QCM LOCAL (100% hors-ligne) : fabrique 5 (ou N) QCM variés à partir du titre, niveau et matière.
 */
export function generateLocalQcmQuestions(
  options: LocalGeneratorOptions
): ExerciseQuestion[] {
  const cleanTitre = (options.titre ?? '').trim() || 'Découverte informatique';
  const cleanNiveau = String(options.niveau ?? 'CE1').trim() || 'CE1';
  const cleanMatiere = inferLessonSubject(cleanTitre, options.matiere);
  const count = options.nombre === 10 ? 10 : Math.max(1, options.nombre ?? 5);
  const topic = detectLessonTopic(cleanTitre, cleanMatiere);

  const pool = [
    ...getTopicQuestionPool(topic, cleanTitre, cleanNiveau, cleanMatiere),
    ...getUniversalQuestionPool(cleanTitre, cleanNiveau, cleanMatiere),
  ];

  return toExerciseQuestions(pool, count);
}

/**
 * 2. RÉSUMÉ LOCAL (100% hors-ligne) : fabrique un petit résumé simple de 5-6 lignes
 * avec les phrases types demandées, adapté au titre, niveau et matière.
 */
export function generateLocalLessonResume(params: {
  titre: string;
  niveau: NiveauClasse | string;
  matiere?: string;
  sourceText?: string;
}): string {
  const cleanTitre = (params.titre ?? '').trim() || 'Leçon d’informatique';
  const cleanNiveau = String(params.niveau ?? 'CE1').trim() || 'CE1';
  const cleanMatiere = inferLessonSubject(cleanTitre, params.matiere);
  const topic = detectLessonTopic(cleanTitre, cleanMatiere);

  const topicDetails: Record<TopicKey, { discover: string; learn: string; outcome: string }> = {
    clavier: {
      discover: 'les différentes touches du clavier (lettres, chiffres, barre Espace, Entrée et Retour arrière)',
      learn: 'taper des mots proprement, écrire des majuscules et corriger une faute de frappe',
      outcome: 'utiliser les touches essentielles du clavier avec précision et soin',
    },
    souris: {
      discover: 'les boutons de la souris (clic gauche, clic droit, molette) et le déplacement du curseur',
      learn: 'sélectionner, ouvrir un dossier par double-clic et faire un glisser-déposer',
      outcome: 'piloter facilement le pointeur de la souris dans ses activités',
    },
    scratch: {
      discover: 'les blocs de programmation Scratch, le lutin et la scène d’animation',
      learn: 'assembler des blocs (drapeau vert, mouvement, apparence, boucles) pour créer un petit script',
      outcome: 'concevoir et tester un programme simple sur Scratch',
    },
    robot: {
      discover: 'les composants essentiels d’un robot : capteurs, moteurs et carte programmable',
      learn: 'commander un robot étape par étape et lui faire réagir à son environnement',
      outcome: 'expliquer comment un robot perçoit, réfléchit et agit grâce à un programme',
    },
    ordinateur: {
      discover: 'les principaux éléments de l’ordinateur (écran, unité centrale, clavier, souris et imprimante)',
      learn: 'distinguer les périphériques d’entrée et de sortie et allumer/éteindre le poste proprement',
      outcome: 'nommer chaque partie de l’ordinateur et l’utiliser en toute autonomie',
    },
    internet: {
      discover: 'le fonctionnement d’un navigateur web, d’un moteur de recherche et les règles de prudence en ligne',
      learn: 'rechercher une information utile et protéger ses informations personnelles',
      outcome: 'naviguer de façon responsable et sécurisée sur Internet',
    },
    algorithme: {
      discover: 'comment découper un problème en une suite ordonnée d’étapes claires (un algorithme)',
      learn: 'écrire des instructions dans le bon ordre, utiliser des répétitions et corriger un bug',
      outcome: 'imaginer et vérifier un algorithme simple pour résoudre un défi',
    },
    general: {
      discover: `les notions de base de « ${cleanTitre} » en ${cleanMatiere}`,
      learn: `observer des exemples concrets et appliquer la méthode étape par étape sur « ${cleanTitre} »`,
      outcome: `réussir un exercice pratique sur « ${cleanTitre} » et expliquer ce qu’il a fait`,
    },
  };

  const info = topicDetails[topic];
  const extraLine = params.sourceText?.trim()
    ? `📌 Point clé du cours : ${params.sourceText.trim().slice(0, 180)}`
    : `💡 Astuce : prends toujours le temps de relire la consigne et de tester ton travail étape par étape.`;

  return [
    `📘 ${cleanTitre} — Niveau ${cleanNiveau} (${cleanMatiere})`,
    `Dans cette leçon, on découvre ${info.discover}.`,
    `On apprend à ${info.learn}.`,
    `En classe, on s'entraîne avec des exemples simples et ludiques adaptés au niveau ${cleanNiveau}.`,
    `À la fin, l'élève sait ${info.outcome}.`,
    extraLine,
  ].join('\n');
}

/**
 * 3. ÉVALUATION LOCALE (100% hors-ligne) : fabrique 5 questions d'évaluation simples
 * à partir du titre de la leçon, niveau et matière.
 */
export function generateLocalEvaluationQuestions(
  options: LocalGeneratorOptions
): ExerciseQuestion[] {
  const cleanTitre = (options.titre ?? '').trim() || 'Évaluation informatique';
  const cleanNiveau = String(options.niveau ?? 'CE1').trim() || 'CE1';
  const cleanMatiere = inferLessonSubject(cleanTitre, options.matiere);
  const count = options.nombre === 10 ? 10 : Math.max(1, options.nombre ?? 5);
  const topic = detectLessonTopic(cleanTitre, cleanMatiere);

  const topicPool = getTopicQuestionPool(topic, cleanTitre, cleanNiveau, cleanMatiere);
  // Pour l'évaluation, on décale/varie l'ordre et on complète avec des questions de bilan
  const evalBilanPool: LocalQuestionTemplate[] = [
    {
      question: `[Évaluation] Quelle affirmation est vraie à propos de « ${cleanTitre} » (${cleanNiveau}) ?`,
      choix: [
        'On applique les étapes dans l’ordre en vérifiant son résultat',
        'Il n’est jamais utile de lire la consigne',
        'On ne peut jamais corriger une erreur',
        'Cette notion ne sert jamais en pratique',
      ],
      bonneIndex: 0,
      explication: 'Une démarche ordonnée et vérifiée permet de réussir son évaluation.',
    },
    {
      question: `[Évaluation] Avant de valider ta réponse sur « ${cleanTitre} », que dois-tu faire ?`,
      choix: [
        'Relire attentivement la question et vérifier ton choix',
        'Répondre au hasard le plus vite possible',
        'Fermer la fenêtre sans sauvegarder',
        'Laisser toutes les réponses vides',
      ],
      bonneIndex: 0,
      explication: 'La relecture permet d’éviter les erreurs d’inattention.',
    },
    ...getUniversalQuestionPool(cleanTitre, cleanNiveau, cleanMatiere),
  ];

  // Combine d'abord des questions thématiques variées (en commençant par les plus adaptées au bilan) puis le pool bilan
  const rotatedTopic =
    topicPool.length > 2 ? [...topicPool.slice(1), topicPool[0]] : [...topicPool];
  const combined = [...rotatedTopic, ...evalBilanPool];

  return toExerciseQuestions(combined, count);
}

/**
 * Remplace localement une question par une autre question différente (100% hors-ligne).
 */
export function regenerateLocalSingleQuestion(params: {
  titre: string;
  niveau: NiveauClasse | string;
  currentQuestion: string;
  existingQuestions: ExerciseQuestion[];
  points: number;
  matiere?: string;
}): ExerciseQuestion {
  const cleanTitre = (params.titre ?? '').trim() || 'Informatique';
  const cleanNiveau = String(params.niveau ?? 'CE1').trim() || 'CE1';
  const cleanMatiere = inferLessonSubject(cleanTitre, params.matiere);
  const topic = detectLessonTopic(cleanTitre, cleanMatiere);

  const pool = [
    ...getTopicQuestionPool(topic, cleanTitre, cleanNiveau, cleanMatiere),
    ...getUniversalQuestionPool(cleanTitre, cleanNiveau, cleanMatiere),
  ];

  const existingTexts = new Set(
    params.existingQuestions.map((q) => q.question.trim().toLowerCase())
  );
  const candidate =
    pool.find(
      (tpl) =>
        tpl.question.trim().toLowerCase() !== params.currentQuestion.trim().toLowerCase() &&
        !existingTexts.has(tpl.question.trim().toLowerCase())
    ) ??
    pool.find(
      (tpl) => tpl.question.trim().toLowerCase() !== params.currentQuestion.trim().toLowerCase()
    ) ??
    pool[0];

  return {
    id: generateUid('q'),
    question: candidate.question,
    type: 'QCM',
    choix: [...candidate.choix],
    bonneReponse: candidate.choix[candidate.bonneIndex],
    explication: candidate.explication,
    points: params.points > 0 ? params.points : 4,
  };
}
