/**
 * Script d'administration hors-ligne (CLI uniquement) pour attribuer les Custom Claims
 * Firebase Authentication (`admin`, `prof`, `student`, `parent`) sur le projet `robotix-68abe`.
 *
 * Ne jamais importer ce fichier dans le code client ni dans l'application front-end.
 *
 * Usage :
 *   export GOOGLE_APPLICATION_CREDENTIALS=/chemin/vers/service-account.json
 *   node scripts/set-custom-claims.mjs mustaphasoufisme@gmail.com admin
 *   node scripts/set-custom-claims.mjs collegue@ecole.ma prof
 */
import process from 'node:process';

const [emailArg, roleArg, linkedIdArg] = process.argv.slice(2);
const ALLOWED_ROLES = new Set(['admin', 'prof', 'student', 'parent']);

if (!emailArg || !roleArg || !ALLOWED_ROLES.has(roleArg)) {
  console.error(
    'Usage: node scripts/set-custom-claims.mjs <email> <admin|prof|student|parent> [studentId|eleveId]'
  );
  process.exit(1);
}

const { initializeApp, applicationDefault } = await import('firebase-admin/app');
const { getAuth } = await import('firebase-admin/auth');
const { getFirestore } = await import('firebase-admin/firestore');

initializeApp({
  credential: applicationDefault(),
  projectId: 'robotix-68abe',
});

const auth = getAuth();
const db = getFirestore();

const user = await auth.getUserByEmail(emailArg.trim().toLowerCase());
const claims = {
  role: roleArg,
  admin: roleArg === 'admin',
  prof: roleArg === 'admin' || roleArg === 'prof',
  ...(roleArg === 'student' && linkedIdArg ? { studentId: linkedIdArg } : {}),
  ...(roleArg === 'parent' && linkedIdArg ? { eleveId: linkedIdArg } : {}),
};

await auth.setCustomUserClaims(user.uid, claims);

if (roleArg === 'admin') {
  await db.collection('admins').doc(user.uid).set(
    {
      email: user.email,
      role: 'admin',
      displayName: user.displayName || '',
      grantedAt: new Date().toISOString(),
    },
    { merge: true }
  );
} else if (roleArg === 'prof') {
  await db.collection('professors').doc(user.uid).set(
    {
      email: user.email,
      role: 'prof',
      displayName: user.displayName || '',
      grantedAt: new Date().toISOString(),
    },
    { merge: true }
  );
}

console.log(`Custom claims mis à jour pour ${user.email} (${user.uid}) :`, claims);
