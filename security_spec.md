# ROBOTIX — Spécification de Sécurité Firestore & Modèle de Menaces (Phase 0)

## 1. Invariants de Sécurité des Données

1. **Refus par défaut (Default-Deny)** : Toute collection ou sous-collection non explicitement déclarée dans `firestore.rules` est refusée en lecture comme en écriture.
2. **Hiérarchie de rôles stricte (Admin > Professeur > Élève / Parent)** :
   - **Admin** : Identifié par un compte Firebase Auth vérifié (`email_verified == true`) correspondant au compte administrateur bootstrap (`mustaphasoufisme@gmail.com`), un claim personnalisé `role == 'admin'` / `admin == true`, ou un document dans `/admins/{uid}`. Seul un Admin peut attribuer ou révoquer `/admins/{uid}`, `/professors/{uid}` et `/users/{uid}`.
   - **Professeur** : Identifié par un compte Firebase Auth vérifié (`email_verified == true`) avec claim `role == 'prof'` ou document `/professors/{uid}`, ou un Admin. Un Professeur ne peut jamais s'auto-promouvoir Admin.
   - **Élève** : Identifié par `request.auth != null` lié à son `studentId` (via claim personnalisé `studentId` ou `/users/{uid}.data.studentId`). Il ne peut lire que son propre profil, ses propres résultats, ses propres projets Scratch, les leçons/exercices publiés et non masqués, et les ateliers publiés.
   - **Parent** : Identifié par `request.auth != null` lié à son `eleveId` unique (via claim personnalisé `eleveId` ou `/users/{uid}.data.eleveId`). Accès strictement en lecture seule aux données de son enfant.
3. **Immutabilité des notes, points et badges côté Élève** :
   - Un élève ne peut ni modifier ni supprimer un document `/results/{resultId}`.
   - Un élève ne peut pas modifier `points`, `badges`, `badgeDates`, `codeEleve`, `classe`, `groupe`, `codeEcole` sur `/students/{studentId}`.
4. **Protection du contenu pédagogique** :
   - Les élèves ne peuvent ni créer, ni modifier, ni supprimer `/lessons/{id}`, `/exercises/{id}`, `/exercices_scratch/{id}` ou `/schools/{id}`.
   - Les corrections des projets Scratch (`note`, `statutEvaluation`, `commentaireProf`) et la validation/mise en avant des ateliers (`statut`, `projetSemaine`) sont réservées aux Professeurs/Admins.
5. **Anti-empoisonnement et champs fantômes** :
   - Tous les identifiants de chemin (`isValidId`) sont bornés à 128 caractères (`^[a-zA-Z0-9_-]+$`).
   - Toutes les écritures (`create` / `update`) passent par des fonctions `isValid*()` et vérifient `keys().hasAll(...)`, `keys().hasOnly(...)` et `affectedKeys().hasOnly(...)`.

## 2. Les 12 Charges Offensives (« Dirty Dozen ») à Bloquer (`PERMISSION_DENIED`)

1. **Utilisateur non connecté — Lecture des élèves/notes** : Requête `get` ou `list` sur `/students` ou `/results` sans `request.auth`.
2. **Utilisateur non connecté — Modification de leçon/exercice** : Écriture `create`/`update`/`delete` sur `/lessons` ou `/exercises` sans `request.auth`.
3. **Élève — Lecture du profil/notes d'un autre élève** : Élève A (`studentId = "sA"`) tente `get /students/sB` ou `list /results` pour `studentId == "sB"`.
4. **Élève — Modification ou suppression de sa propre note** : Élève A tente `update /results/rA` (`{ score: 20 }`) ou `delete /results/rA`.
5. **Élève — Gonflement direct de ses points ou badges** : Élève A tente `update /students/sA` (`{ points: 9999, badges: ["maitre_roboticien"] }`).
6. **Élève — Suppression ou édition d'un exercice du professeur** : Élève A tente `update` ou `delete` sur `/exercises/l1_evaluation` ou `/exercices_scratch/ex1`.
7. **Élève — Escalade de privilèges vers Professeur/Admin** : Élève A tente `create /professors/uidA`, `create /admins/uidA`, ou `update /users/uidA` (`{ role: "prof" }`).
8. **Professeur — Escalade de privilèges vers Administrateur** : Professeur B tente `create /admins/uidB` ou `update /users/uidB` (`{ role: "admin" }`).
9. **Élève — Auto-validation de son projet Scratch ou Atelier** : Élève A tente `create /projets_scratch/p1` avec `statutEvaluation: "bravo"` ou `create /ateliers/a1` avec `statut: "publie", projetSemaine: true`.
10. **Injection de champ fantôme (Shadow Update)** : Écriture sur `/ateliers/a1` ou `/results/r1` incluant un champ non autorisé (ex. `isVerified: true` ou `adminOverride: true`).
11. **Usurpation d'e-mail non vérifié (Email Spoofing)** : Jeton avec `email: "mustaphasoufisme@gmail.com"` mais `email_verified: false` tentant d'écrire dans `/lessons` ou `/admins`.
12. **Empoisonnement de taille / ID** : Création d'un document avec un ID > 128 caractères ou une chaîne `titre` dépassant la taille maximale autorisée.
