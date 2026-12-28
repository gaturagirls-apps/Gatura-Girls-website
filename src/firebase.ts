import { initializeApp } from 'firebase/app';
import {
  initializeFirestore,
  persistentLocalCache,
  collection,
  getDocs,
  getDoc,
  getDocFromServer,
  getCountFromServer,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  documentId,
  writeBatch,
  onSnapshot,
  serverTimestamp,
  setLogLevel,
  QueryDocumentSnapshot,
  DocumentData,
  QueryConstraint,
} from 'firebase/firestore';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import config from '../firebase-applet-config.json';

const app = initializeApp(config);

export const db = initializeFirestore(
  app,
  {
    localCache: persistentLocalCache(),
  },
  config.firestoreDatabaseId || undefined
);

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Surface genuine errors instead of hiding them silently
setLogLevel('error');

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration. Client appears offline.');
      return false;
    }
    return true;
  }
}

export * from './services/firebaseService';

export {
  collection,
  getDocs,
  getDoc,
  getDocFromServer,
  getCountFromServer,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  documentId,
  writeBatch,
  onSnapshot,
  serverTimestamp,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
};
export type { User, QueryDocumentSnapshot, DocumentData, QueryConstraint };

