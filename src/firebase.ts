import { initializeApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import {
  assertProfAuthForWrite,
  isPopupBlockedAuthError,
} from './utils/robotixLogic';

// Configuration Firebase ROBOTIX (Firestore Database + Firebase Authentication Google - sans Firebase Storage)
export const firebaseConfig = {
  apiKey: "AIzaSyB1V9Fi2XFaMdS7JnLjF8ieR1PUydHJcGQ",
  authDomain: "robotix-68abe.firebaseapp.com",
  projectId: "robotix-68abe",
  storageBucket: "robotix-68abe.firebasestorage.app",
  messagingSenderId: "33256517444",
  appId: "1:33256517444:web:ca2865be12bece0c77b111",
  measurementId: "G-9J9SQ8CDT2"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);

export { getRedirectResult, onAuthStateChanged };
export type { User };

export async function signInProfWithGoogle(): Promise<User | null> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  try {
    const credential = await signInWithPopup(auth, provider);
    return credential.user;
  } catch (error) {
    const inIframe =
      typeof window !== 'undefined' &&
      (() => {
        try {
          return window.self !== window.top;
        } catch {
          return true;
        }
      })();
    const errCode =
      error && typeof error === 'object' && 'code' in error
        ? String((error as { code?: unknown }).code ?? '')
        : '';
    const isExplicitUserCancel =
      errCode === 'auth/popup-closed-by-user' ||
      errCode === 'auth/cancelled-popup-request';

    if (isPopupBlockedAuthError(error) || (inIframe && !isExplicitUserCancel)) {
      await signInWithRedirect(auth, provider);
      return null;
    }
    throw error;
  }
}

export async function signOutProf(): Promise<void> {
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
  console.error('Firestore Error:', JSON.stringify(errInfo));
  return errInfo;
}

export async function testFirestoreConnection(): Promise<{ ok: boolean; message?: string }> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { ok: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('the client is offline')) {
      console.error('Veuillez vérifier votre configuration Firebase.');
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

// Mémorisation légère de la session élève et parent via cookie (sans localStorage)
const STUDENT_COOKIE = 'robotix_student_id';
const REQUEST_COOKIE = 'robotix_request_id';
const PARENT_COOKIE = 'robotix_parent_id';

function setCookie(name: string, value: string, days = 180): void {
  if (typeof document === 'undefined') return;
  const maxAge = days * 24 * 60 * 60;
  document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; SameSite=Lax`;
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
  document.cookie = `${encodeURIComponent(name)}=; path=/; max-age=0; SameSite=Lax`;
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
