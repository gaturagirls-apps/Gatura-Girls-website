import {
  collection,
  getDocs,
  getCountFromServer,
  addDoc,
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
  serverTimestamp,
  QueryConstraint,
  QueryDocumentSnapshot,
  DocumentData,
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { optimizeCloudinaryUrl } from '../utils/cloudinary';
import { validateAndSanitizePayload } from '../utils/validation';
import { ContactMessage } from '../types';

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
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export type SupportedCollection =
  | 'news'
  | 'jobs'
  | 'banners'
  | 'gallery'
  | 'leadership'
  | 'heroSlides'
  | 'featured_videos'
  | 'messages';

export interface PageFilter {
  field: string;
  op: '==' | '!=' | '<' | '<=' | '>' | '>=' | 'in';
  value: unknown;
}

export interface FetchPageOptions {
  pageSize: number;
  filters?: PageFilter[];
  orderByField?: string;
  orderDirection?: 'asc' | 'desc';
  secondaryOrderByField?: string;
  secondaryDirection?: 'asc' | 'desc';
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
}

export interface PageResult<T> {
  items: (T & { id: string })[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

const FIRESTORE_BATCH_LIMIT = 500;

function optimizeMediaUrls<T>(raw: T): T {
  if (!raw || typeof raw !== 'object') return raw;
  if (Array.isArray(raw)) {
    return raw.map((item) => optimizeMediaUrls(item)) as unknown as T;
  }
  const clone: Record<string, any> = {};
  for (const [k, v] of Object.entries(raw as Record<string, any>)) {
    if (typeof v === 'string' && v.includes('res.cloudinary.com')) {
      clone[k] = optimizeCloudinaryUrl(v);
    } else if (v && typeof v === 'object' && typeof v.toDate !== 'function') {
      clone[k] = optimizeMediaUrls(v);
    } else {
      clone[k] = v;
    }
  }
  return clone as T;
}

function buildQueryConstraints(options: FetchPageOptions, includeLimit: boolean): QueryConstraint[] {
  const constraints: QueryConstraint[] = [];
  if (options.filters) {
    for (const f of options.filters) {
      constraints.push(where(f.field, f.op, f.value));
    }
  }
  const primaryDir = options.orderDirection || 'desc';
  if (options.orderByField) {
    constraints.push(orderBy(options.orderByField, primaryDir));
  }
  let tieDir: 'asc' | 'desc' = primaryDir;
  if (options.secondaryOrderByField) {
    tieDir = options.secondaryDirection || 'asc';
    constraints.push(orderBy(options.secondaryOrderByField, tieDir));
  }
  // Deterministic tie-breaker for cursor pagination
  constraints.push(orderBy(documentId(), tieDir));

  if (options.cursor) {
    constraints.push(startAfter(options.cursor));
  }
  if (includeLimit) {
    // Request pageSize + 1 so we accurately know whether another page exists
    constraints.push(limit(options.pageSize + 1));
  }
  return constraints;
}

/**
 * Paginated, deterministic Firestore query helper.
 */
export async function fetchFirebasePage<T>(
  collectionName: SupportedCollection,
  options: FetchPageOptions
): Promise<PageResult<T>> {
  try {
    const constraints = buildQueryConstraints(options, true);
    const q = query(collection(db, collectionName), ...constraints);
    const snap = await getDocs(q);
    const hasMore = snap.docs.length > options.pageSize;
    const docs = hasMore ? snap.docs.slice(0, options.pageSize) : snap.docs;
    const items = docs.map((docSnap) => ({
      id: docSnap.id,
      ...optimizeMediaUrls(docSnap.data() as T),
    }));
    const lastDoc = docs.length > 0 ? docs[docs.length - 1] : null;
    return { items, lastDoc, hasMore };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

/**
 * Server-side aggregate count query (avoids downloading entire collections just for `.length`).
 */
export async function getCollectionCount(
  collectionName: SupportedCollection,
  filters?: PageFilter[]
): Promise<number> {
  try {
    const constraints: QueryConstraint[] = [];
    if (filters) {
      for (const f of filters) {
        constraints.push(where(f.field, f.op, f.value));
      }
    }
    const q = constraints.length > 0
      ? query(collection(db, collectionName), ...constraints)
      : query(collection(db, collectionName));
    const snap = await getCountFromServer(q);
    return snap.data().count;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

/**
 * Unified Create Document function with schema sanitization and audit stamping.
 */
export async function createFirebaseDoc<T extends Record<string, any>>(
  collectionName: SupportedCollection,
  data: T
): Promise<string> {
  try {
    const sanitized = validateAndSanitizePayload(collectionName, data, false);
    const payload: Record<string, any> = {
      ...sanitized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (collectionName === 'messages') {
      if (auth.currentUser?.uid) {
        payload.senderId = auth.currentUser.uid;
      }
    } else if (auth.currentUser?.uid) {
      payload.createdBy = auth.currentUser.uid;
      payload.updatedBy = auth.currentUser.uid;
    }

    const docRef = await addDoc(collection(db, collectionName), payload);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, collectionName);
  }
}

/**
 * Atomic batched create helper chunked at Firestore's 500-operation limit.
 */
export async function batchCreateFirebaseDocs<T extends Record<string, any>>(
  collectionName: SupportedCollection,
  items: T[]
): Promise<string[]> {
  if (items.length === 0) return [];
  try {
    const createdIds: string[] = [];
    const uid = auth.currentUser?.uid;

    for (let i = 0; i < items.length; i += FIRESTORE_BATCH_LIMIT) {
      const chunk = items.slice(i, i + FIRESTORE_BATCH_LIMIT);
      const batch = writeBatch(db);
      for (const item of chunk) {
        const sanitized = validateAndSanitizePayload(collectionName, item, false);
        const docRef = doc(collection(db, collectionName));
        const payload: Record<string, any> = {
          ...sanitized,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (collectionName === 'messages') {
          if (uid) payload.senderId = uid;
        } else if (uid) {
          payload.createdBy = uid;
          payload.updatedBy = uid;
        }
        batch.set(docRef, payload);
        createdIds.push(docRef.id);
      }
      await batch.commit();
    }

    return createdIds;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, collectionName);
  }
}

/**
 * Unified Update Document function with field allowlisting and audit stamping.
 */
export async function updateFirebaseDoc<T extends Record<string, any>>(
  collectionName: SupportedCollection,
  docId: string,
  data: Partial<T>
): Promise<void> {
  const path = `${collectionName}/${docId}`;
  try {
    const sanitized = validateAndSanitizePayload(collectionName, data, true);
    const payload: Record<string, any> = {
      ...sanitized,
      updatedAt: serverTimestamp(),
    };
    if (collectionName !== 'messages' && auth.currentUser?.uid) {
      payload.updatedBy = auth.currentUser.uid;
    }
    await updateDoc(doc(db, collectionName, docId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Unified Delete Document function for all collections.
 */
export async function deleteFirebaseDoc(
  collectionName: SupportedCollection,
  docId: string
): Promise<void> {
  const path = `${collectionName}/${docId}`;
  try {
    await deleteDoc(doc(db, collectionName, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Unified Rename / Title Update function for all collections.
 */
export async function renameFirebaseDoc(
  collectionName: SupportedCollection,
  docId: string,
  newTitle: string,
  titleField: string = 'title'
): Promise<void> {
  return updateFirebaseDoc(collectionName, docId, { [titleField]: newTitle });
}

/**
 * Batched Clear function deleting up to 500 documents per atomic commit until empty.
 */
export async function clearFirebaseCollection(
  collectionName: SupportedCollection
): Promise<number> {
  try {
    let totalDeleted = 0;
    while (true) {
      const snap = await getDocs(
        query(collection(db, collectionName), limit(FIRESTORE_BATCH_LIMIT))
      );
      if (snap.empty) break;
      const batch = writeBatch(db);
      for (const d of snap.docs) {
        batch.delete(d.ref);
      }
      await batch.commit();
      totalDeleted += snap.size;
      if (snap.size < FIRESTORE_BATCH_LIMIT) break;
    }
    return totalDeleted;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, collectionName);
  }
}

/**
 * Bounded fetch helper for admin/small collections.
 */
export async function fetchFirebaseCollection<T>(
  collectionName: SupportedCollection,
  maxItems: number = 100
): Promise<(T & { id: string })[]> {
  try {
    const snap = await getDocs(query(collection(db, collectionName), limit(maxItems)));
    return snap.docs.map((docSnap) => ({
      id: docSnap.id,
      ...optimizeMediaUrls(docSnap.data() as T),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

// Collection-specific wrapper helpers for convenience and type-safety
export const newsService = {
  create: (data: any) => createFirebaseDoc('news', data),
  batchCreate: (items: any[]) => batchCreateFirebaseDocs('news', items),
  update: (id: string, data: any) => updateFirebaseDoc('news', id, data),
  delete: (id: string) => deleteFirebaseDoc('news', id),
  rename: (id: string, newTitle: string) => renameFirebaseDoc('news', id, newTitle, 'title'),
  clearAll: () => clearFirebaseCollection('news'),
  fetchPage: <T,>(opts: FetchPageOptions) => fetchFirebasePage<T>('news', opts),
  count: (filters?: PageFilter[]) => getCollectionCount('news', filters),
};

export const jobsService = {
  create: (data: any) => createFirebaseDoc('jobs', data),
  update: (id: string, data: any) => updateFirebaseDoc('jobs', id, data),
  delete: (id: string) => deleteFirebaseDoc('jobs', id),
  rename: (id: string, newTitle: string) => renameFirebaseDoc('jobs', id, newTitle, 'title'),
  clearAll: () => clearFirebaseCollection('jobs'),
  fetchPage: <T,>(opts: FetchPageOptions) => fetchFirebasePage<T>('jobs', opts),
  count: (filters?: PageFilter[]) => getCollectionCount('jobs', filters),
};

export const bannersService = {
  create: (data: any) => createFirebaseDoc('banners', data),
  update: (id: string, data: any) => updateFirebaseDoc('banners', id, data),
  delete: (id: string) => deleteFirebaseDoc('banners', id),
  rename: (id: string, newTitle: string) => renameFirebaseDoc('banners', id, newTitle, 'title'),
  clearAll: () => clearFirebaseCollection('banners'),
  fetchPage: <T,>(opts: FetchPageOptions) => fetchFirebasePage<T>('banners', opts),
};

export const galleryService = {
  create: (data: any) => createFirebaseDoc('gallery', data),
  batchCreate: (items: any[]) => batchCreateFirebaseDocs('gallery', items),
  update: (id: string, data: any) => updateFirebaseDoc('gallery', id, data),
  delete: (id: string) => deleteFirebaseDoc('gallery', id),
  rename: (id: string, newTitle: string) => renameFirebaseDoc('gallery', id, newTitle, 'title'),
  clearAll: () => clearFirebaseCollection('gallery'),
  fetchPage: <T,>(opts: FetchPageOptions) => fetchFirebasePage<T>('gallery', opts),
  count: (filters?: PageFilter[]) => getCollectionCount('gallery', filters),
};

export const leadershipService = {
  create: (data: any) => createFirebaseDoc('leadership', data),
  update: (id: string, data: any) => updateFirebaseDoc('leadership', id, data),
  delete: (id: string) => deleteFirebaseDoc('leadership', id),
  rename: (id: string, newName: string) => renameFirebaseDoc('leadership', id, newName, 'name'),
  clearAll: () => clearFirebaseCollection('leadership'),
  fetchPage: <T,>(opts: FetchPageOptions) => fetchFirebasePage<T>('leadership', opts),
};

export const heroSlidesService = {
  create: (data: any) => createFirebaseDoc('heroSlides', data),
  update: (id: string, data: any) => updateFirebaseDoc('heroSlides', id, data),
  delete: (id: string) => deleteFirebaseDoc('heroSlides', id),
  rename: (id: string, newTitle: string) => renameFirebaseDoc('heroSlides', id, newTitle, 'title'),
  clearAll: () => clearFirebaseCollection('heroSlides'),
  fetchPage: <T,>(opts: FetchPageOptions) => fetchFirebasePage<T>('heroSlides', opts),
};

export const featuredVideosService = {
  create: (data: any) => createFirebaseDoc('featured_videos', data),
  update: (id: string, data: any) => updateFirebaseDoc('featured_videos', id, data),
  delete: (id: string) => deleteFirebaseDoc('featured_videos', id),
  rename: (id: string, newTitle: string) =>
    renameFirebaseDoc('featured_videos', id, newTitle, 'title'),
  clearAll: () => clearFirebaseCollection('featured_videos'),
  fetchPage: <T,>(opts: FetchPageOptions) => fetchFirebasePage<T>('featured_videos', opts),
};

export const messagesService = {
  create: (data: any) => createFirebaseDoc('messages', data),
  markStatus: async (id: string, status: ContactMessage['status']) => {
    const path = `messages/${id}`;
    try {
      const payload: Record<string, any> = {
        status,
        updatedAt: serverTimestamp(),
      };
      if (auth.currentUser?.email) {
        payload.handledBy = auth.currentUser.email;
      }
      if (status === 'replied') {
        payload.repliedAt = serverTimestamp();
      }
      await updateDoc(doc(db, 'messages', id), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },
  recordReply: async (id: string, channel: NonNullable<ContactMessage['repliedVia']>) => {
    const path = `messages/${id}`;
    try {
      const payload: Record<string, any> = {
        status: 'replied',
        repliedVia: channel,
        repliedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (auth.currentUser?.email) {
        payload.handledBy = auth.currentUser.email;
      }
      await updateDoc(doc(db, 'messages', id), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },
  saveAdminNote: async (id: string, adminNote: string) => {
    const path = `messages/${id}`;
    try {
      const payload: Record<string, any> = {
        adminNote: adminNote.trim().slice(0, 1000),
        updatedAt: serverTimestamp(),
      };
      if (auth.currentUser?.email) {
        payload.handledBy = auth.currentUser.email;
      }
      await updateDoc(doc(db, 'messages', id), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },
  update: (id: string, data: any) => updateFirebaseDoc('messages', id, data),
  delete: (id: string) => deleteFirebaseDoc('messages', id),
  clearAll: () => clearFirebaseCollection('messages'),
  fetchPage: <T,>(opts: FetchPageOptions) => fetchFirebasePage<T>('messages', opts),
  fetchOwn: <T,>(uid: string, pageSize: number = 20, cursor?: QueryDocumentSnapshot<DocumentData> | null) =>
    fetchFirebasePage<T>('messages', {
      pageSize,
      filters: [{ field: 'senderId', op: '==', value: uid }],
      orderByField: 'createdAt',
      orderDirection: 'desc',
      cursor,
    }),
  count: (filters?: PageFilter[]) => getCollectionCount('messages', filters),
};
