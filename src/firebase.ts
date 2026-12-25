import { getApp, getApps, initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';
import {
  browserLocalPersistence,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  setPersistence,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { getFirestore, doc, getDoc, getDocFromServer } from 'firebase/firestore';
import {
  assertProfAuthForWrite,
  isMobileOrInAppBrowser,
  shouldFallbackToRedirectAuth,
  validateFirebaseConfig,
} from './utils/robotixLogic';
import { resolveAuthorizedProfOrAdmin, type RoleResolutionResult } from './utils/security';

const metaEnv = (import.meta as { env?: Record<string, string | boolean | undefined> }).env;

function resolveAuthDomain(): string {
  const defaultAuthDomain = 'robotix-68abe.firebaseapp.com';
  if (typeof window === 'undefined') return defaultAuthDomain;

  const useProxyAuthDomain =
    String(metaEnv?.VITE_FIREBASE_USE_PROXY_AUTH_DOMAIN ?? '').trim().toLowerCase() === 'true';
  if (!useProxyAuthDomain) return defaultAuthDomain;

  const host = window.location.hostname.toLowerCase();
  const isHttps = window.location.protocol === 'https:';
  const isLocal = host === 'localhost' || host === '127.0.0.1';
  if (!isHttps || isLocal) return defaultAuthDomain;

  return host;
}

// Configuration Firebase ROBOTIX (Firestore Database + Firebase Authentication Google)
export const firebaseConfig = {
  apiKey: "AIzaSyB1V9Fi2XFaMdS7JnLjF8ieR1PUydHJcGQ",
  authDomain: resolveAuthDomain(),
  projectId: "robotix-68abe",
  storageBucket: "robotix-68abe.firebasestorage.app",
  messagingSenderId: "33256517444",
  appId: "1:33256517444:web:ca2865be12bece0c77b111",
  measurementId: "G-9J9SQ8CDT2"
};

export const firebaseConfigValidation = validateFirebaseConfig(firebaseConfig);
if (!firebaseConfigValidation.ok && metaEnv?.DEV) {
  console.error('Firebase config validation warning:', firebaseConfigValidation.reason);
}

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
auth.languageCode = 'fr';

if (typeof window !== 'undefined') {
  void setPersistence(auth, browserLocalPersistence).catch(() => {
    // Certains navigateurs en navigation privée stricte refusent IndexedDB/localStorage : Firebase bascule en session/mémoire.
  });
}

// Initialisation Firebase App Check (reCAPTCHA v3) si la clé publique de site est configurée
const appCheckSiteKey = String(metaEnv?.VITE_FIREBASE_APPCHECK_SITE_KEY ?? '').trim();
if (typeof window !== 'undefined' && appCheckSiteKey) {
  try {
    initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(appCheckSiteKey),
      isTokenAutoRefreshEnabled: true,
    });
  } catch (err) {
    console.warn('App Check initialization skipped:', err instanceof Error ? err.message : String(err));
  }
}

export { getRedirectResult, onAuthStateChanged };
export type { User };

const REDIRECT_ATTEMPT_KEY = 'robotix_google_redirect_attempted';
let activeGoogleSignInPromise: Promise<User | null> | null = null;
let redirectResultPromise: Promise<{ user: User | null; error: unknown | null; fromRedirect: boolean }> | null = null;

function createGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.addScope('email');
  provider.addScope('profile');
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

function isRunningInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function readRedirectAttemptFlag(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(REDIRECT_ATTEMPT_KEY) === '1';
  } catch {
    return false;
  }
}

function writeRedirectAttemptFlag(active: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (active) {
      window.sessionStorage.setItem(REDIRECT_ATTEMPT_KEY, '1');
    } else {
      window.sessionStorage.removeItem(REDIRECT_ATTEMPT_KEY);
    }
  } catch {
    // Ignore storage errors in strict privacy mode
  }
}

export function getFirebaseAuthErrorContext(isRedirectContext = false) {
  return {
    currentHostname: typeof window !== 'undefined' ? window.location.hostname : '',
    authDomain: firebaseConfig.authDomain,
    projectId: firebaseConfig.projectId,
    isRedirectContext,
  };
}

export function consumeGoogleRedirectResult(): Promise<{
  user: User | null;
  error: unknown | null;
  fromRedirect: boolean;
}> {
  if (redirectResultPromise) {
    return redirectResultPromise;
  }

  const hadPendingRedirect = readRedirectAttemptFlag();
  redirectResultPromise = getRedirectResult(auth)
    .then((result) => {
      writeRedirectAttemptFlag(false);
      return {
        user: result?.user ?? null,
        error: null,
        fromRedirect: hadPendingRedirect || Boolean(result?.user),
      };
    })
    .catch((error) => {
      writeRedirectAttemptFlag(false);
      return {
        user: null,
        error,
        fromRedirect: true,
      };
    });

  return redirectResultPromise;
}

export async function verifyAuthorizedProfUser(user: User | null): Promise<RoleResolutionResult> {
  if (!user) {
    return { authorized: false, role: null, email: '', reason: 'Non connecté.' };
  }

  let tokenClaims: Record<string, unknown> = {};
  try {
    const tokenResult = await user.getIdTokenResult();
    tokenClaims = tokenResult.claims ?? {};
  } catch {
    tokenClaims = {};
  }

  let adminDocExists = false;
  let profDocExists = false;
  try {
    const [adminSnap, profSnap] = await Promise.all([
      getDoc(doc(db, 'admins', user.uid)),
      getDoc(doc(db, 'professors', user.uid)),
    ]);
    adminDocExists = adminSnap.exists();
    profDocExists = profSnap.exists();
  } catch {
    // Si la lecture Firestore des rôles échoue (hors-ligne ou règles), on s'appuie sur les Custom Claims / bootstrap admin
  }

  return resolveAuthorizedProfOrAdmin({
    user: {
      uid: user.uid,
      email: user.email,
      emailVerified: user.emailVerified,
    },
    tokenClaims,
    adminDocExists,
    profDocExists,
  });
}

export async function getProfIdToken(forceRefresh = false): Promise<string | null> {
  const user = auth.currentUser;
  if (!user) return null;
  try {
    return await user.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

let activeAnonAuthPromise: Promise<{ user: User | null; idToken: string | null; error?: string }> | null = null;

export async function ensureAssistantFirebaseAuth(): Promise<{
  user: User | null;
  idToken: string | null;
  error?: string;
}> {
  if (auth.currentUser) {
    try {
      const idToken = await auth.currentUser.getIdToken();
      return { user: auth.currentUser, idToken };
    } catch {
      return { user: auth.currentUser, idToken: null };
    }
  }

  if (activeAnonAuthPromise) {
    return activeAnonAuthPromise;
  }

  activeAnonAuthPromise = signInAnonymously(auth)
    .then(async (cred) => {
      const idToken = await cred.user.getIdToken().catch(() => null);
      return { user: cred.user, idToken };
    })
    .catch((err) => {
      const msg = err instanceof Error ? err.message : String(err);
      return { user: null, idToken: null, error: msg };
    })
    .finally(() => {
      activeAnonAuthPromise = null;
    });

  return activeAnonAuthPromise;
}

export async function getAssistantIdToken(forceRefresh = false): Promise<string | null> {
  if (auth.currentUser) {
    try {
      return await auth.currentUser.getIdToken(forceRefresh);
    } catch {
      return null;
    }
  }
  const res = await ensureAssistantFirebaseAuth();
  return res.idToken;
}

export async function signOutAnonymousIfStudent(): Promise<void> {
  if (auth.currentUser?.isAnonymous) {
    try {
      await signOut(auth);
    } catch {
      // Ignore sign-out cleanup errors
    }
  }
}

export async function signInProfWithGoogleRedirect(): Promise<void> {
  if (!firebaseConfigValidation.ok) {
    throw new Error(firebaseConfigValidation.reason);
  }
  if (activeGoogleSignInPromise) {
    return;
  }
  const provider = createGoogleProvider();
  writeRedirectAttemptFlag(true);
  const promise = signInWithRedirect(auth, provider).then(() => null);
  activeGoogleSignInPromise = promise;
  try {
    await promise;
  } catch (err) {
    writeRedirectAttemptFlag(false);
    throw err;
  } finally {
    if (activeGoogleSignInPromise === promise) {
      activeGoogleSignInPromise = null;
    }
  }
}

export function signInProfWithGoogle(): Promise<User | null> {
  if (!firebaseConfigValidation.ok) {
    return Promise.reject(new Error(firebaseConfigValidation.reason));
  }

  if (activeGoogleSignInPromise) {
    return activeGoogleSignInPromise;
  }

  const provider = createGoogleProvider();
  const inIframe = isRunningInIframe();
  const isMobile =
    typeof navigator !== 'undefined' && isMobileOrInAppBrowser(navigator.userAgent);

  // IMPORTANT (Chrome Android / Safari) : appeler signInWithPopup immédiatement sur le tick du clic utilisateur
  // avant tout `await` async pour ne pas perdre le jeton d'activation utilisateur (user gesture).
  const runSignIn = async (): Promise<User | null> => {
    try {
      const credential = await signInWithPopup(auth, provider);
      writeRedirectAttemptFlag(false);
      return credential.user;
    } catch (error) {
      const shouldRedirect = shouldFallbackToRedirectAuth(error, {
        inIframe,
        isMobile,
        redirectAlreadyAttempted: readRedirectAttemptFlag(),
      });

      if (shouldRedirect) {
        writeRedirectAttemptFlag(true);
        await signInWithRedirect(auth, provider);
        return null;
      }
      throw error;
    }
  };

  const promise = runSignIn().finally(() => {
    if (activeGoogleSignInPromise === promise) {
      activeGoogleSignInPromise = null;
    }
  });
  activeGoogleSignInPromise = promise;
  return promise;
}

export async function signInProfWithEmailPassword(
  email: string,
  password: string
): Promise<User> {
  if (!firebaseConfigValidation.ok) {
    throw new Error(firebaseConfigValidation.reason);
  }
  const cleanEmail = String(email ?? '').trim().toLowerCase();
  if (!cleanEmail) {
    throw new Error('Veuillez saisir votre adresse e-mail.');
  }
  if (!password) {
    throw new Error('Veuillez saisir votre mot de passe.');
  }
  writeRedirectAttemptFlag(false);
  const credential = await signInWithEmailAndPassword(auth, cleanEmail, password);
  return credential.user;
}

export async function signOutProf(): Promise<void> {
  writeRedirectAttemptFlag(false);
  await signOut(auth);
}

export function requireProfUserForWrite(operation?: string): { uid: string; email: string } {
  return assertProfAuthForWrite(auth.currentUser, operation);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
  };
  if (metaEnv?.DEV) {
    console.error('Firestore Error:', JSON.stringify(errInfo));
  }
  return errInfo;
}

export async function testFirestoreConnection(): Promise<{ ok: boolean; message?: string }> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { ok: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('the client is offline')) {
      return { ok: false, message: 'Connexion Firestore hors ligne. Vérifie la configuration Firebase.' };
    }
    if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
      return {
        ok: false,
        message: 'Permissions Firestore refusées. Vérifie les règles Firestore de robotix-68abe dans la console Firebase.',
      };
    }
    return { ok: true };
  }
}

// Mémorisation légère de la session élève et parent via cookie sécurisé
const STUDENT_COOKIE = 'robotix_student_id';
const REQUEST_COOKIE = 'robotix_request_id';
const PARENT_COOKIE = 'robotix_parent_id';

function cookieSecuritySuffix(): string {
  if (typeof window === 'undefined') return 'SameSite=Lax';
  const isHttps = window.location.protocol === 'https:';
  return isHttps ? 'SameSite=Lax; Secure' : 'SameSite=Lax';
}

function setCookie(name: string, value: string, days = 180): void {
  if (typeof document === 'undefined') return;
  const maxAge = days * 24 * 60 * 60;
  document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; ${cookieSecuritySuffix()}`;
}

function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const prefix = `${encodeURIComponent(name)}=`;
  const parts = document.cookie.split(';');
  for (const raw of parts) {
    const item = raw.trim();
    if (item.startsWith(prefix)) {
      return decodeURIComponent(item.slice(prefix.length));
    }
  }
  return null;
}

function clearCookie(name: string): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${encodeURIComponent(name)}=; path=/; max-age=0; ${cookieSecuritySuffix()}`;
}

export function getSavedStudentId(): string | null {
  return getCookie(STUDENT_COOKIE);
}

export function saveStudentId(studentId: string): void {
  setCookie(STUDENT_COOKIE, studentId);
  clearCookie(REQUEST_COOKIE);
  clearCookie(PARENT_COOKIE);
}

export function clearStudentSession(): void {
  clearCookie(STUDENT_COOKIE);
  clearCookie(REQUEST_COOKIE);
}

export function getPendingRequestId(): string | null {
  return getCookie(REQUEST_COOKIE);
}

export function savePendingRequestId(requestId: string): void {
  setCookie(REQUEST_COOKIE, requestId, 30);
}

export function getSavedParentId(): string | null {
  return getCookie(PARENT_COOKIE);
}

export function saveParentId(parentId: string): void {
  setCookie(PARENT_COOKIE, parentId);
  clearCookie(STUDENT_COOKIE);
  clearCookie(REQUEST_COOKIE);
}

export function clearParentSession(): void {
  clearCookie(PARENT_COOKIE);
}
