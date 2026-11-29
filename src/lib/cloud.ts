/**
 * Stockage en ligne avec Firebase (Authentication + Cloud Firestore).
 *
 * Structure :
 *   users/{uid}                         { familyId, email }
 *   families/{familyId}                 { name, joinCode, uids[], createdAt }
 *   families/{familyId}/members/{id}    un document par membre
 *   families/{familyId}/sessions/{id}   une séance (prévue ou faite)
 *   … invitations, notifications, health, templates, playlists, unlocked
 *   joinCodes/{code}                    { familyId } pour rejoindre une famille
 *
 * Firestore garde une copie sur le téléphone : l'app fonctionne au gym sans réseau
 * et se synchronise au retour de la connexion.
 */
import { useSyncExternalStore } from 'react';
import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  connectAuthEmulator, createUserWithEmailAndPassword, getAuth, onAuthStateChanged, sendPasswordResetEmail,
  signInWithEmailAndPassword, signOut, type Auth, type User,
} from 'firebase/auth';
import {
  arrayUnion, collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, initializeFirestore, onSnapshot,
  persistentLocalCache, persistentMultipleTabManager, setDoc, updateDoc, writeBatch, type Firestore, type Unsubscribe,
} from 'firebase/firestore';
import type { AppState } from './types';
import { applyRemote, clearInMemory, getState, setRemoteWriter, update } from './store';
import { ensurePlanned } from './program';

const cfg = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

export const cloudEnabled = Boolean(cfg.apiKey && cfg.projectId);

type ArrayCol = 'members' | 'sessions' | 'invitations' | 'notifications' | 'health' | 'templates' | 'playlists';
const ARRAY_COLS: ArrayCol[] = ['members', 'sessions', 'invitations', 'notifications', 'health', 'templates', 'playlists'];

export interface Family {
  id: string;
  name: string;
  joinCode: string;
  uids: string[];
}

export type CloudStatus =
  | { phase: 'off' }
  | { phase: 'demarrage' }
  | { phase: 'deconnecte' }
  | { phase: 'sans-famille'; user: User }
  | { phase: 'chargement'; user: User; family: Family }
  | { phase: 'pret'; user: User; family: Family };

let status: CloudStatus = cloudEnabled ? { phase: 'demarrage' } : { phase: 'off' };
const listeners = new Set<() => void>();
const setStatus = (s: CloudStatus) => {
  status = s;
  listeners.forEach((l) => l());
};
export function useCloud(): CloudStatus {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => status,
  );
}

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let unsubs: Unsubscribe[] = [];
let lastError = '';
export const cloudError = () => lastError;

export function startCloud() {
  if (!cloudEnabled || app) return;
  app = initializeApp(cfg);
  auth = getAuth(app);
  db = initializeFirestore(app, {
    ignoreUndefinedProperties: true,
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  if (import.meta.env.VITE_FIREBASE_EMULATOR) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
  onAuthStateChanged(auth, async (user) => {
    detach();
    if (!user) {
      clearInMemory();
      return setStatus({ phase: 'deconnecte' });
    }
    try {
      const profile = await getDoc(doc(db!, 'users', user.uid));
      const familyId = profile.data()?.familyId as string | undefined;
      if (!familyId) return setStatus({ phase: 'sans-famille', user });
      await attachFamily(user, familyId);
    } catch (e) {
      lastError = (e as Error).message;
      setStatus({ phase: 'sans-famille', user });
    }
  });
}

// ---------- Compte ----------

const FR_ERRORS: Record<string, string> = {
  'auth/invalid-email': 'Adresse courriel invalide.',
  'auth/invalid-credential': 'Courriel ou mot de passe incorrect.',
  'auth/wrong-password': 'Courriel ou mot de passe incorrect.',
  'auth/user-not-found': 'Aucun compte avec ce courriel.',
  'auth/email-already-in-use': 'Un compte existe déjà avec ce courriel. Connecte-toi plutôt.',
  'auth/weak-password': 'Le mot de passe doit contenir au moins 6 caractères.',
  'auth/network-request-failed': 'Pas de connexion Internet.',
  'auth/too-many-requests': 'Trop de tentatives. Réessaie dans quelques minutes.',
};
export const frError = (e: unknown) => {
  const code = (e as { code?: string }).code ?? '';
  return FR_ERRORS[code] ?? (e as Error).message ?? 'Erreur inconnue.';
};

export const signIn = (email: string, password: string) => signInWithEmailAndPassword(auth!, email.trim(), password);
export const signUp = (email: string, password: string) => createUserWithEmailAndPassword(auth!, email.trim(), password);
export const resetPassword = (email: string) => sendPasswordResetEmail(auth!, email.trim());
export const logOut = () => signOut(auth!);

/** Jeton à joindre aux appels du coach IA (la fonction Netlify le vérifie). */
export async function idToken(): Promise<string | null> {
  return auth?.currentUser ? auth.currentUser.getIdToken() : null;
}

// ---------- Famille ----------

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => CODE_CHARS[b % CODE_CHARS.length]).join('');

export async function createFamily(name: string, initial?: AppState) {
  const user = auth!.currentUser!;
  const ref = doc(collection(db!, 'families'));
  const joinCode = newCode();
  await setDoc(ref, { name: name.trim() || 'Ma famille', joinCode, uids: [user.uid], createdAt: new Date().toISOString() });
  await setDoc(doc(db!, 'joinCodes', joinCode), { familyId: ref.id });
  if (initial) await writeAll(ref.id, initial);
  await setDoc(doc(db!, 'users', user.uid), { familyId: ref.id, email: user.email ?? '' });
  await attachFamily(user, ref.id);
}

export async function joinFamily(code: string) {
  const user = auth!.currentUser!;
  const clean = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const snap = await getDoc(doc(db!, 'joinCodes', clean));
  if (!snap.exists()) throw new Error('Code de famille introuvable. Vérifie les 6 caractères.');
  const familyId = snap.data().familyId as string;
  await updateDoc(doc(db!, 'families', familyId), { uids: arrayUnion(user.uid) });
  await setDoc(doc(db!, 'users', user.uid), { familyId, email: user.email ?? '' });
  await attachFamily(user, familyId);
}

export async function regenerateCode() {
  if (status.phase !== 'pret') return;
  const { family } = status;
  const code = newCode();
  await setDoc(doc(db!, 'joinCodes', code), { familyId: family.id });
  await updateDoc(doc(db!, 'families', family.id), { joinCode: code });
  await deleteDoc(doc(db!, 'joinCodes', family.joinCode)).catch(() => undefined);
}

/** Copie un état complet vers la famille (première mise en ligne des données de l'appareil). */
async function writeAll(familyId: string, s: AppState) {
  const ops: [string, string, object][] = [];
  for (const col of ARRAY_COLS) for (const item of s[col] as { id: string }[]) ops.push([col, item.id, item]);
  for (const [memberId, badges] of Object.entries(s.unlocked)) ops.push(['unlocked', memberId, { badges }]);
  await commitOps(familyId, ops.map(([c, id, data]) => ({ c, id, data })));
}

async function commitOps(familyId: string, ops: { c: string; id: string; data: object | null }[]) {
  for (let i = 0; i < ops.length; i += 400) {
    const batch = writeBatch(db!);
    for (const op of ops.slice(i, i + 400)) {
      const ref = doc(db!, 'families', familyId, op.c, op.id);
      if (op.data) batch.set(ref, JSON.parse(JSON.stringify(op.data)));
      else batch.delete(ref);
    }
    await batch.commit();
  }
}

function detach() {
  unsubs.forEach((u) => u());
  unsubs = [];
  setRemoteWriter(null);
}

async function attachFamily(user: User, familyId: string) {
  detach();
  const famSnap = await getDoc(doc(db!, 'families', familyId));
  if (!famSnap.exists()) return setStatus({ phase: 'sans-famille', user });
  let family: Family = { id: familyId, ...(famSnap.data() as Omit<Family, 'id'>) };
  setStatus({ phase: 'chargement', user, family });
  clearInMemory(null);

  // Toute modification locale devient une écriture Firestore (seulement les documents changés).
  setRemoteWriter((prev, next) => {
    const ops: { c: string; id: string; data: object | null }[] = [];
    for (const col of ARRAY_COLS) {
      const before = new Map((prev[col] as { id: string }[]).map((x) => [x.id, x]));
      const now = new Set<string>();
      for (const item of next[col] as { id: string }[]) {
        now.add(item.id);
        if (before.get(item.id) !== item) ops.push({ c: col, id: item.id, data: item });
      }
      for (const id of before.keys()) if (!now.has(id)) ops.push({ c: col, id, data: null });
    }
    for (const [memberId, badges] of Object.entries(next.unlocked)) {
      if (prev.unlocked[memberId] !== badges) ops.push({ c: 'unlocked', id: memberId, data: { badges } });
    }
    for (const memberId of Object.keys(prev.unlocked)) if (!next.unlocked[memberId]) ops.push({ c: 'unlocked', id: memberId, data: null });
    if (ops.length) commitOps(familyId, ops).catch((e) => {
      lastError = (e as Error).message;
      console.error('Synchronisation Firestore', e);
    });
  });

  const pending = new Set<string>([...ARRAY_COLS, 'unlocked']);
  const sorters: Partial<Record<ArrayCol, (a: never, b: never) => number>> = {
    members: (a: { createdAt: string }, b: { createdAt: string }) => a.createdAt.localeCompare(b.createdAt),
    health: (a: { date: string }, b: { date: string }) => a.date.localeCompare(b.date),
    notifications: (a: { createdAt: string }, b: { createdAt: string }) => b.createdAt.localeCompare(a.createdAt),
    sessions: (a: { date: string }, b: { date: string }) => a.date.localeCompare(b.date),
  };
  const markLoaded = (key: string) => {
    if (!pending.delete(key) || pending.size) return;
    // Tout est arrivé : on complète la planification et on passe en mode prêt.
    update((s) => ensurePlanned(s));
    if (!getState().currentMemberId) {
      const mine = getState().members.find((m) => m.uid === user.uid);
      if (mine) update((s) => ({ ...s, currentMemberId: mine.id }));
    }
    setStatus({ phase: 'pret', user, family });
  };

  for (const col of ARRAY_COLS) {
    unsubs.push(
      onSnapshot(collection(db!, 'families', familyId, col), (snap) => {
        const items = snap.docs.map((d) => d.data());
        const sort = sorters[col];
        if (sort) items.sort(sort as (a: unknown, b: unknown) => number);
        applyRemote({ [col]: items } as Partial<AppState>);
        markLoaded(col);
      }, (e) => {
        lastError = e.message;
        markLoaded(col);
      }),
    );
  }
  unsubs.push(
    onSnapshot(collection(db!, 'families', familyId, 'unlocked'), (snap) => {
      applyRemote({ unlocked: Object.fromEntries(snap.docs.map((d) => [d.id, (d.data().badges ?? {}) as Record<string, string>])) });
      markLoaded('unlocked');
    }, () => markLoaded('unlocked')),
  );
  unsubs.push(
    onSnapshot(doc(db!, 'families', familyId), (snap) => {
      if (!snap.exists()) return;
      family = { id: familyId, ...(snap.data() as Omit<Family, 'id'>) };
      if (status.phase === 'pret' || status.phase === 'chargement') setStatus({ ...status, family });
    }),
  );
}
