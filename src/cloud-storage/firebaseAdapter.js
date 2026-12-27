import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  writeBatch,
  serverTimestamp,
  increment,
} from 'firebase/firestore';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { getStorage, ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import { sanitizeFirestorePayload } from '../utils/firestoreSanitize';

// Firebase configuration from environment variables
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID
};

// Initialize Firebase App
let app = null;
let db = null;
let auth = null;
let storage = null;
let isInitialized = false;

/**
 * Initialize Firebase app and services
 */
export const initializeFirebase = () => {
  if (isInitialized) return { app, db, auth };

  try {
    app = getApps().length ? getApp() : initializeApp(firebaseConfig);
    try {
      db = initializeFirestore(app, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      });
    } catch (cacheError) {
      console.warn('[Firestore] Persistent cache unavailable, using default instance:', cacheError?.message || cacheError);
      db = getFirestore(app);
    }
    auth = getAuth(app);
    try {
      storage = getStorage(app);
    } catch {
      storage = null;
    }
    isInitialized = true;
    console.log('Firebase initialized successfully (Patient Portal)');
    return { app, db, auth };
  } catch (error) {
    console.error('Firebase initialization failed:', error);
    throw error;
  }
};

/**
 * Sign in anonymously for public access
 */
export const signInAnonymouslyUser = async () => {
  if (!auth) initializeFirebase();
  try {
    const result = await signInAnonymously(auth);
    return result.user;
  } catch (error) {
    console.error('Anonymous sign-in failed:', error);
    throw error;
  }
};

/**
 * Best-effort anonymous sign-in for public reads.
 * Unlike signInAnonymouslyUser, this NEVER throws: if Anonymous Auth is
 * disabled in the Firebase Console (or sign-in fails for any reason), it
 * logs a warning and returns null so callers can continue reading from
 * Firestore whenever the security rules allow public access.
 */
let anonymousAuthInFlight = null;
export const ensureAnonymousAuth = async () => {
  if (!auth) {
    try {
      initializeFirebase();
    } catch (error) {
      console.warn('[auth] Firebase init failed — continuing without anonymous auth:', error?.code || error);
      return null;
    }
  }

  // Already signed in (from this or a previous call)
  if (auth?.currentUser) return auth.currentUser;

  // Share one in-flight attempt between concurrent callers; a failure is not
  // cached, so a later call retries (e.g. after enabling Anonymous Auth).
  if (!anonymousAuthInFlight) {
    anonymousAuthInFlight = (async () => {
      try {
        const result = await signInAnonymously(auth);
        return result.user;
      } catch (error) {
        console.warn('[auth] Anonymous sign-in unavailable — continuing with public rules:', error?.code || error);
        return null;
      } finally {
        anonymousAuthInFlight = null;
      }
    })();
  }
  return anonymousAuthInFlight;
};

/**
 * Listen to auth state changes
 */
export const onAuthStateChangedListener = (callback) => {
  if (!auth) initializeFirebase();
  return onAuthStateChanged(auth, callback);
};

/**
 * Get Firestore instance
 */
export const getFirestoreInstance = () => {
  if (!db) initializeFirebase();
  return db;
};

/**
 * Best-effort upload of a patient medical file (image or PDF) to Firebase Storage.
 * Returns { url, path } or null if Storage is unavailable/denied so callers can
 * cleanly fall back to compact Firestore storage.
 */
export const uploadMedicalAttachmentToStorage = async (clinicId, file) => {
  try {
    if (!app) initializeFirebase();
    if (!storage) storage = getStorage(app);
    if (!storage || !file) return null;
    const safeClinic = String(clinicId || 'general').replace(/[^a-zA-Z0-9_-]/g, '_');
    const safeName = String(file.name || 'file').replace(/[^a-zA-Z0-9._-]/g, '_').slice(-60);
    const path = `medicalAttachments/${safeClinic}/${Date.now()}_${Math.random().toString(36).slice(2, 6)}_${safeName}`;
    const fileRef = storageRef(storage, path);
    const contentType = file.type || (/\.pdf$/i.test(file.name || '') ? 'application/pdf' : 'image/jpeg');
    await uploadBytes(fileRef, file, { contentType });
    const url = await getDownloadURL(fileRef);
    return { url, path, contentType };
  } catch (err) {
    console.warn('[Storage] Upload unavailable, falling back to Firestore:', err?.code || err?.message || err);
    return null;
  }
};

/**
 * Collection references for the specified collections
 */
export const COLLECTIONS = {
  CLINICS: 'clinics',
  SUBSCRIPTIONS: 'subscriptions',
  SUBSCRIPTION_PLANS: 'subscriptionPlans',
  ADDONS: 'addons',
  ADDON_REQUESTS: 'addonRequests',
  ADDON_ACTIVATIONS: 'addonActivations',
  STANDALONE_ADDONS: 'standaloneAddons',
  FEATURED_CLINIC_STATS: 'featuredClinicStats',
  TRANSACTIONS: 'transactions',
  PAYMENTS: 'payments',
  INVOICES: 'invoices',
  APPOINTMENTS: 'appointments',
  PATIENTS: 'patients',
  MARKETING_LEADS: 'marketingLeads',
  MESSAGES: 'messages',
  SUPPORT_CHATS: 'supportChats',
  PLATFORM_SETTINGS: 'platformSettings',
  SYSTEM_SETTINGS: 'systemSettings',
  ADMIN_NOTIFICATIONS: 'adminNotifications',
  CLINIC_NOTIFICATIONS: 'clinicNotifications',
  MEDICAL_RECORDS: 'medicalRecords',
  PRESCRIPTIONS: 'prescriptions',
  WHATSAPP_TEMPLATES: 'whatsappTemplates',
  PATIENT_PORTAL_CONFIG: 'patientPortalConfig',
  PATIENT_REVIEWS: 'patientReviews'
};

/**
 * Validate doctor PIN login
 * Returns { success, error, clinic, staffMember }
 */
export const validateDoctorLogin = async (slug, pin) => {
  const firestore = getFirestoreInstance();
  const results = await getDocuments(COLLECTIONS.CLINICS, [
    queryWhere('slug', '==', slug),
    queryLimit(1)
  ]);
  if (results.length === 0) return { success: false, error: 'العيادة غير موجودة' };

  const clinic = results[0];
  const storedPin = clinic.pin || clinic.ownerPin;
  if (!storedPin) return { success: false, error: 'لا توجد PIN محددة لهذه العيادة' };

  if (String(storedPin) === String(pin)) {
    const staffMember = clinic.staff?.find(s => s.role === 'doctor' || !s.role) || null;
    return {
      success: true,
      clinic,
      staffMember,
      sessionVersion: clinic.sessionVersion || 1
    };
  }
  return { success: false, error: 'PIN غير صحيح' };
};

/**
 * Validate assistant/secretary PIN login
 * Returns { success, error, clinic, staffMember }
 */
export const validateAssistantLogin = async (slug, pin, identifier) => {
  const firestore = getFirestoreInstance();
  const results = await getDocuments(COLLECTIONS.CLINICS, [
    queryWhere('slug', '==', slug),
    queryLimit(1)
  ]);
  if (results.length === 0) return { success: false, error: 'العيادة غير موجودة' };

  const clinic = results[0];
  const storedPin = clinic.secretaryPin || clinic.pin;
  if (!storedPin) return { success: false, error: 'لا توجد PIN محددة للسكرتارية' };

  if (String(storedPin) === String(pin)) {
    const staffMember = clinic.staff?.find(s => s.role === 'assistant' || s.role === 'receptionist') || null;
    return {
      success: true,
      clinic,
      staffMember,
      sessionVersion: clinic.sessionVersion || 1
    };
  }
  return { success: false, error: 'PIN غير صحيح' };
};

/**
 * Generic CRUD operations
 */

// Create or update a document
export const setDocument = async (collectionName, docId, data) => {
  const firestore = getFirestoreInstance();
  const docRef = doc(firestore, collectionName, String(docId));
  const clean = sanitizeFirestorePayload(data);
  await setDoc(docRef, {
    ...clean,
    updatedAt: serverTimestamp(),
    createdAt: clean.createdAt || serverTimestamp()
  });
  return String(docId);
};

// Merge data into a document (creates if missing)
export const mergeDocument = async (collectionName, docId, data) => {
  const firestore = getFirestoreInstance();
  const docRef = doc(firestore, collectionName, String(docId));
  const clean = sanitizeFirestorePayload(data);
  await setDoc(docRef, {
    ...clean,
    updatedAt: serverTimestamp()
  }, { merge: true });
  return String(docId);
};

// Get a single document
export const getDocument = async (collectionName, docId) => {
  const firestore = getFirestoreInstance();
  const docRef = doc(firestore, collectionName, String(docId));
  const docSnap = await getDoc(docRef);
  if (docSnap.exists()) {
    return { id: docSnap.id, ...docSnap.data() };
  }
  return null;
};

// Get all documents in a collection with optional query constraints
export const getDocuments = async (collectionName, constraints = []) => {
  const firestore = getFirestoreInstance();
  const colRef = collection(firestore, collectionName);
  const q = query(colRef, ...constraints);
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
};

// Update a document
export const updateDocument = async (collectionName, docId, data) => {
  const firestore = getFirestoreInstance();
  const docRef = doc(firestore, collectionName, String(docId));
  const clean = sanitizeFirestorePayload(data);
  await updateDoc(docRef, {
    ...clean,
    updatedAt: serverTimestamp()
  });
  return String(docId);
};

// Delete a document
export const deleteDocument = async (collectionName, docId) => {
  const firestore = getFirestoreInstance();
  const docRef = doc(firestore, collectionName, String(docId));
  await deleteDoc(docRef);
  return true;
};

/**
 * Real-time listeners (onSnapshot) for collections
 */

// Listen to a single document changes
export const onDocumentSnapshot = (collectionName, docId, callback) => {
  const firestore = getFirestoreInstance();
  const docRef = doc(firestore, collectionName, String(docId));
  return onSnapshot(docRef, (docSnap) => {
    if (docSnap.exists()) {
      callback({ id: docSnap.id, ...docSnap.data() });
    } else {
      callback(null);
    }
  }, (error) => {
    console.error(`Error listening to document ${collectionName}/${docId}:`, error);
    callback(null);
  });
};

// Featured clinics (standalone paid add-on) public listeners & click counter
export const featuredClinicStatsApi = {
  COLLECTION: COLLECTIONS.FEATURED_CLINIC_STATS,
  onSnapshot: (callback) => onCollectionSnapshot(COLLECTIONS.FEATURED_CLINIC_STATS, callback),
  recordClick: async (clinicId, activationId = '') => {
    const firestore = getFirestoreInstance();
    const ref = doc(firestore, COLLECTIONS.FEATURED_CLINIC_STATS, String(clinicId));
    try {
      await updateDocument(COLLECTIONS.FEATURED_CLINIC_STATS, String(clinicId), {
        clinicId: String(clinicId),
        clicks: increment(1),
        lastClickAt: serverTimestamp(),
        activationId: activationId || '',
      });
    } catch {
      try {
        await setDocument(COLLECTIONS.FEATURED_CLINIC_STATS, String(clinicId), {
          clinicId: String(clinicId),
          clicks: 1,
          lastClickAt: serverTimestamp(),
          activationId: activationId || '',
        });
      } catch (e) {
        console.warn('[featuredClinicStats] Could not record click:', e?.message || e);
      }
    }
  },
};

// Listen to a collection with optional query constraints
export const onCollectionSnapshot = (collectionName, callback, constraints = []) => {
  const firestore = getFirestoreInstance();
  const colRef = collection(firestore, collectionName);
  const q = query(colRef, ...constraints);
  return onSnapshot(q, (querySnapshot) => {
    const docs = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    callback(docs);
  }, (error) => {
    console.error(`Error listening to collection ${collectionName}:`, error);
    callback([]);
  });
};

/**
 * Batch operations for multiple writes
 */
export const batchWrite = async (operations) => {
  const firestore = getFirestoreInstance();
  const batch = writeBatch(firestore);

  operations.forEach(({ type, collectionName, docId, data }) => {
    const docRef = doc(firestore, collectionName, String(docId));
    const clean = sanitizeFirestorePayload(data || {});
    switch (type) {
      case 'set':
        batch.set(docRef, { ...clean, updatedAt: serverTimestamp(), createdAt: clean.createdAt || serverTimestamp() });
        break;
      case 'update':
        batch.update(docRef, { ...clean, updatedAt: serverTimestamp() });
        break;
      case 'delete':
        batch.delete(docRef);
        break;
    }
  });

  await batch.commit();
  return true;
};

/**
 * Query helpers
 */

// Query by field equality
export const queryWhere = (field, operator, value) => where(field, operator, value);

// Query order by
export const queryOrderBy = (field, direction = 'asc') => orderBy(field, direction);

// Query limit
export const queryLimit = (limitCount) => limit(limitCount);

/**
 * Helper to convert Firestore timestamp to milliseconds for safe sorting
 * Handles both Firestore Timestamp objects and ISO strings
 */
export const toMillis = (value) => {
  if (value === null || value === undefined || value === '') return 0;
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) ? ms : 0;
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 0;
    return value > 0 && value < 1e12 ? value * 1000 : value;
  }
  if (typeof value === 'object') {
    if (typeof value.toMillis === 'function') {
      const ms = Number(value.toMillis());
      return Number.isFinite(ms) ? ms : 0;
    }
    if (typeof value.toDate === 'function') {
      const d = value.toDate();
      const ms = d instanceof Date ? d.getTime() : NaN;
      return Number.isFinite(ms) ? ms : 0;
    }
    const seconds = value.seconds ?? value._seconds;
    if (typeof seconds === 'number' && Number.isFinite(seconds)) {
      const nanos = value.nanoseconds ?? value._nanoseconds ?? 0;
      return Math.round(seconds * 1000 + (Number.isFinite(nanos) ? nanos / 1e6 : 0));
    }
    return 0;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return 0;
    if (/^\d+$/.test(trimmed)) {
      const num = Number(trimmed);
      if (Number.isFinite(num)) return num < 1e12 ? num * 1000 : num;
    }
    const parsed = Date.parse(trimmed);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
};

const safeSortText = (value) => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  const ms = toMillis(value);
  if (ms > 0) return new Date(ms).toISOString();
  return '';
};

/**
 * Normalize a clinic identifier for flexible matching:
 * accepts "1797025466533", "clinic-1797025466533" or "clinic_1797025466533"
 * and returns { raw, bare, prefixed } where bare has no clinic- prefix.
 */
const normalizeClinicIdentifier = (value) => {
  const raw = String(value || '').trim();
  const bare = raw.replace(/^clinic[-_]/i, '');
  return { raw, bare, prefixed: `clinic-${bare}` };
};

/**
 * Resolve a public, non-sensitive clinic summary by id or slug.
 * Matches the document id, the slug field, or either one with/without the
 * "clinic-" prefix. Fetches at most one document and returns ONLY
 * { id, slug, name } — never PINs or any other clinic data.
 */
// Resolve a clinic document once by doc id, numeric id field, or slug.
// Returns { id, docId, slug, name, rawDoc } so initialize() avoids duplicate reads.
export const resolvePublicClinicDoc = async (identifier) => {
  const { raw, bare } = normalizeClinicIdentifier(identifier);
  if (!raw) return null;

  const firestore = getFirestoreInstance();

  const buildResult = (docId, data = {}) => ({
    id: data.id !== undefined && data.id !== null && String(data.id) !== '' ? data.id : docId,
    docId: String(docId),
    slug: data.slug ?? null,
    name: data.name ?? null,
    rawDoc: { id: docId, ...data },
  });

  // 1. Direct document-id lookup (fastest single round-trip)
  const candidates = [raw, bare, ...(/\d+$/.test(raw) ? [raw.match(/(\d+)$/)[1]] : [])]
    .filter(Boolean)
    .filter((value, index, arr) => arr.indexOf(value) === index);
  for (const candidate of candidates) {
    try {
      const snap = await getDoc(doc(firestore, COLLECTIONS.CLINICS, String(candidate)));
      if (snap.exists()) {
        return buildResult(snap.id, snap.data() || {});
      }
    } catch (e) {
      console.warn('[clinicsApi] Direct id lookup failed for', candidate, e?.code || e);
    }
  }

  // 2. Slug, custom Clinic ID, and legacy alias lookup (keeps old & new links working)
  const slugCandidates = [raw, bare, raw.toLowerCase(), bare.toLowerCase(), `clinic-${raw}`, `clinic-${bare}`]
    .filter(Boolean)
    .filter((value, index, arr) => arr.indexOf(value) === index);
  for (const field of ['slug', 'clinicCode', 'customClinicId']) {
    for (const slugValue of slugCandidates) {
      try {
        const results = await getDocuments(COLLECTIONS.CLINICS, [
          queryWhere(field, '==', slugValue),
          queryLimit(1)
        ]);
        if (results.length > 0) {
          return buildResult(results[0].id, results[0]);
        }
      } catch (e) {
        console.warn(`[clinicsApi] ${field} lookup failed for`, slugValue, e?.code || e);
      }
    }
  }
  for (const arrayField of ['previousSlugs', 'previousIds']) {
    for (const aliasValue of slugCandidates) {
      try {
        const results = await getDocuments(COLLECTIONS.CLINICS, [
          queryWhere(arrayField, 'array-contains', aliasValue),
          queryLimit(1)
        ]);
        if (results.length > 0) {
          return buildResult(results[0].id, results[0]);
        }
      } catch (e) {
        console.warn(`[clinicsApi] ${arrayField} lookup failed for`, aliasValue, e?.code || e);
      }
    }
  }

  // 3. Internal numeric id field lookup fallback
  if (/\d+$/.test(bare)) {
    const idFieldCandidates = [Number(bare), bare]
      .filter((value, index, arr) =>
        value !== null && value !== undefined && arr.indexOf(value) === index
      );
    for (const idValue of idFieldCandidates) {
      try {
        const results = await getDocuments(COLLECTIONS.CLINICS, [
          queryWhere('id', '==', idValue),
          queryLimit(1)
        ]);
        if (results.length > 0) {
          return buildResult(results[0].id, results[0]);
        }
      } catch (e) {
        console.warn('[clinicsApi] id-field lookup failed for', idValue, e?.code || e);
      }
    }
  }

  // 4. Case-insensitive fallback (handles DR-AHMED vs dr-ahmed seamlessly)
  try {
    const lowerSet = new Set(slugCandidates.map((s) => String(s).toLowerCase()));
    const allClinics = await getDocuments(COLLECTIONS.CLINICS);
    const matched = allClinics.find((c) => {
      const vals = [
        c.id,
        c.slug,
        c.clinicCode,
        c.customClinicId,
        ...(Array.isArray(c.previousSlugs) ? c.previousSlugs : []),
        ...(Array.isArray(c.previousIds) ? c.previousIds : []),
      ]
        .filter((v) => v !== null && v !== undefined && v !== '')
        .map((v) => String(v).toLowerCase());
      return vals.some((v) => lowerSet.has(v));
    });
    if (matched) return buildResult(matched.id, matched);
  } catch (e) {
    console.warn('[clinicsApi] Case-insensitive clinic lookup failed:', e?.code || e);
  }

  return null;
};

export const getPublicClinicSummary = async (identifier) => {
  const resolved = await resolvePublicClinicDoc(identifier);
  if (!resolved) return null;
  return { id: String(resolved.docId), slug: resolved.slug, name: resolved.name };
};

/**
 * Collection-specific helper functions
 */

// Live subscription plans (single source of truth for attachment limits)
export const subscriptionPlansApi = {
  getAll: async () => {
    try {
      return await getDocuments('subscriptionPlans');
    } catch {
      return [];
    }
  },
  onSnapshot: (callback) => {
    try {
      if (!db) initializeFirebase();
      return onSnapshot(collection(db, 'subscriptionPlans'), (snap) => {
        callback(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      }, () => callback([]));
    } catch {
      return () => {};
    }
  },
};

// Clinics
export const clinicsApi = {
  /**
   * Public, safe lookup by id or slug (with or without "clinic-" prefix).
   * Returns { id, slug, name } only, or null. Fetches a single document.
   */
  getPublicSummaryBySlugOrId: (query) => getPublicClinicSummary(query),
  getAll: async () => {
    try {
      const docs = await getDocuments(COLLECTIONS.CLINICS);
      return docs.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    } catch (e) {
      return [];
    }
  },
  getById: (id) => getDocument(COLLECTIONS.CLINICS, id),
  getBySlug: async (slug) => {
    if (!slug) return null;
    const results = await getDocuments(COLLECTIONS.CLINICS, [queryWhere('slug', '==', slug)]);
    return results[0] || null;
  },
  create: (id, data) => setDocument(COLLECTIONS.CLINICS, id, data),
  update: (id, data) => updateDocument(COLLECTIONS.CLINICS, id, data),
  delete: (id) => deleteDocument(COLLECTIONS.CLINICS, id),
  onSnapshotById: (id, callback) => onDocumentSnapshot(COLLECTIONS.CLINICS, id, callback),
  onSnapshot: (callback) => onCollectionSnapshot(COLLECTIONS.CLINICS, (docs) => {
    const sorted = docs.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    callback(sorted);
  }),
  onSnapshotBySlug: (slug, callback) => onCollectionSnapshot(COLLECTIONS.CLINICS, (docs) => {
    const found = docs.find(d => d.slug === slug);
    callback(found || null);
  }, [queryWhere('slug', '==', slug)])
};

// Query helper matching both string and numeric representations of clinicId
// so legacy numeric clinicId docs and new string clinicId docs always match.
const clinicIdWhere = (clinicId) => {
  const s = String(clinicId ?? '').trim();
  if (/^\d+$/.test(s)) {
    const n = Number(s);
    if (Number.isSafeInteger(n)) {
      return where('clinicId', 'in', [s, n]);
    }
  }
  return where('clinicId', '==', s);
};

const matchesClinicId = (doc, clinicId) => String(doc?.clinicId ?? '') === String(clinicId ?? '');

// Appointments
export const appointmentsApi = {
  getAll: async () => {
    try {
      const docs = await getDocuments(COLLECTIONS.APPOINTMENTS);
      return docs.sort((a, b) => {
        const dateCompare = safeSortText(b.date).localeCompare(safeSortText(a.date));
        if (dateCompare !== 0) return dateCompare;
        return safeSortText(b.time).localeCompare(safeSortText(a.time));
      });
    } catch { return []; }
  },
  getById: (id) => getDocument(COLLECTIONS.APPOINTMENTS, id),
  getByClinicId: async (clinicId) => {
    const docs = await getDocuments(COLLECTIONS.APPOINTMENTS, [clinicIdWhere(clinicId)]);
    return docs.sort((a, b) => {
      const dateCompare = safeSortText(b.date).localeCompare(safeSortText(a.date));
      if (dateCompare !== 0) return dateCompare;
      return safeSortText(b.time).localeCompare(safeSortText(a.time));
    });
  },
  getByPatientId: async (patientId) => {
    try {
      const docs = await getDocuments(COLLECTIONS.APPOINTMENTS, [queryWhere('patientId', '==', patientId)]);
      return docs.sort((a, b) => {
        const dateCompare = safeSortText(b.date).localeCompare(safeSortText(a.date));
        if (dateCompare !== 0) return dateCompare;
        return safeSortText(b.time).localeCompare(safeSortText(a.time));
      });
    } catch {
      return [];
    }
  },
  getByDate: async (clinicId, date) => {
    const docs = await getDocuments(COLLECTIONS.APPOINTMENTS, [clinicIdWhere(clinicId), queryWhere('date', '==', date)]);
    return docs.sort((a, b) => safeSortText(a.time).localeCompare(safeSortText(b.time)));
  },
  create: (id, data) => setDocument(COLLECTIONS.APPOINTMENTS, id, data),
  update: (id, data) => updateDocument(COLLECTIONS.APPOINTMENTS, id, data),
  delete: (id) => deleteDocument(COLLECTIONS.APPOINTMENTS, id),
  onSnapshot: (callback) => onCollectionSnapshot(COLLECTIONS.APPOINTMENTS, (docs) => {
    callback(docs.sort((a, b) => {
      const dateCompare = safeSortText(b.date).localeCompare(safeSortText(a.date));
      if (dateCompare !== 0) return dateCompare;
      return safeSortText(b.time).localeCompare(safeSortText(a.time));
    }));
  }),
  onSnapshotByClinicId: (clinicId, callback) => onCollectionSnapshot(COLLECTIONS.APPOINTMENTS, (docs) => {
    callback(docs.filter(d => matchesClinicId(d, clinicId)).sort((a, b) => {
      const dateCompare = safeSortText(b.date).localeCompare(safeSortText(a.date));
      if (dateCompare !== 0) return dateCompare;
      return safeSortText(b.time).localeCompare(safeSortText(a.time));
    }));
  }, [clinicIdWhere(clinicId)]),
  onSnapshotByClinicAndDate: (clinicId, date, callback) => onCollectionSnapshot(COLLECTIONS.APPOINTMENTS, (docs) => {
    callback(docs.filter(d => matchesClinicId(d, clinicId) && d.date === date).sort((a, b) => safeSortText(a.time).localeCompare(safeSortText(b.time))));
  }, [clinicIdWhere(clinicId), queryWhere('date', '==', date)])
};

// Patients
export const patientsApi = {
  getAll: async () => {
    try {
      const docs = await getDocuments(COLLECTIONS.PATIENTS);
      return docs.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    } catch { return []; }
  },
  getById: (id) => getDocument(COLLECTIONS.PATIENTS, id),
  getByClinicId: async (clinicId) => {
    const docs = await getDocuments(COLLECTIONS.PATIENTS, [clinicIdWhere(clinicId)]);
    return docs.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  },
  getByPhone: async (clinicId, phone) => {
    const docs = await getDocuments(COLLECTIONS.PATIENTS, [clinicIdWhere(clinicId), queryWhere('phone', '==', phone), queryLimit(1)]);
    return docs;
  },
  create: (id, data) => setDocument(COLLECTIONS.PATIENTS, id, data),
  update: (id, data) => updateDocument(COLLECTIONS.PATIENTS, id, data),
  delete: (id) => deleteDocument(COLLECTIONS.PATIENTS, id),
  onSnapshot: (callback) => onCollectionSnapshot(COLLECTIONS.PATIENTS, (docs) => {
    callback(docs.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt)));
  }),
  onSnapshotByClinicId: (clinicId, callback) => onCollectionSnapshot(COLLECTIONS.PATIENTS, (docs) => {
    callback(docs.filter(d => matchesClinicId(d, clinicId)).sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt)));
  }, [clinicIdWhere(clinicId)])
};

// Marketing Leads
export const marketingLeadsApi = {
  getAll: async () => {
    try {
      const docs = await getDocuments(COLLECTIONS.MARKETING_LEADS);
      return docs.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    } catch { return []; }
  },
  getById: (id) => getDocument(COLLECTIONS.MARKETING_LEADS, id),
  getByClinicId: async (clinicId) => {
    const docs = await getDocuments(COLLECTIONS.MARKETING_LEADS, [clinicIdWhere(clinicId)]);
    return docs.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  },
  getByPhone: async (clinicId, phone) => {
    const docs = await getDocuments(COLLECTIONS.MARKETING_LEADS, [clinicIdWhere(clinicId), queryWhere('phone', '==', phone), queryLimit(1)]);
    return docs;
  },
  getByEmail: async (clinicId, email) => {
    const docs = await getDocuments(COLLECTIONS.MARKETING_LEADS, [clinicIdWhere(clinicId), queryWhere('email', '==', email), queryLimit(1)]);
    return docs;
  },
  create: (id, data) => setDocument(COLLECTIONS.MARKETING_LEADS, id, data),
  update: (id, data) => updateDocument(COLLECTIONS.MARKETING_LEADS, id, data),
  delete: (id) => deleteDocument(COLLECTIONS.MARKETING_LEADS, id),
  onSnapshot: (callback) => onCollectionSnapshot(COLLECTIONS.MARKETING_LEADS, (docs) => {
    callback(docs.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt)));
  }),
  onSnapshotByClinicId: (clinicId, callback) => onCollectionSnapshot(COLLECTIONS.MARKETING_LEADS, (docs) => {
    callback(docs.filter(d => matchesClinicId(d, clinicId)).sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt)));
  }, [clinicIdWhere(clinicId)])
};

// Medical Records
export const medicalRecordsApi = {
  getAll: async () => {
    try {
      const docs = await getDocuments(COLLECTIONS.MEDICAL_RECORDS);
      return docs.sort((a, b) => toMillis(b.createdAt || b.date) - toMillis(a.createdAt || a.date));
    } catch { return []; }
  },
  getById: (id) => getDocument(COLLECTIONS.MEDICAL_RECORDS, id),
  getByClinicId: async (clinicId) => {
    const docs = await getDocuments(COLLECTIONS.MEDICAL_RECORDS, [queryWhere('clinicId', '==', clinicId)]);
    return docs.sort((a, b) => toMillis(b.createdAt || b.date) - toMillis(a.createdAt || a.date));
  },
  getByPatientId: async (patientId) => {
    try {
      const docs = await getDocuments(COLLECTIONS.MEDICAL_RECORDS, [queryWhere('patientId', '==', patientId)]);
      return docs.sort((a, b) => toMillis(b.createdAt || b.date) - toMillis(a.createdAt || a.date));
    } catch {
      return [];
    }
  },
  create: (id, data) => setDocument(COLLECTIONS.MEDICAL_RECORDS, id, data),
  update: (id, data) => updateDocument(COLLECTIONS.MEDICAL_RECORDS, id, data),
  delete: (id) => deleteDocument(COLLECTIONS.MEDICAL_RECORDS, id),
  onSnapshot: (callback) => onCollectionSnapshot(COLLECTIONS.MEDICAL_RECORDS, (docs) => {
    callback(docs.sort((a, b) => toMillis(b.createdAt || b.date) - toMillis(a.createdAt || a.date)));
  }),
  onSnapshotByClinicId: (clinicId, callback) => onCollectionSnapshot(COLLECTIONS.MEDICAL_RECORDS, (docs) => {
    callback(docs.filter(d => d.clinicId === clinicId).sort((a, b) => toMillis(b.createdAt || b.date) - toMillis(a.createdAt || a.date)));
  }, [queryWhere('clinicId', '==', clinicId)]),
  onSnapshotByPatientId: (patientId, callback) => onCollectionSnapshot(COLLECTIONS.MEDICAL_RECORDS, (docs) => {
    callback(docs.filter(d => d.patientId === patientId).sort((a, b) => toMillis(b.createdAt || b.date) - toMillis(a.createdAt || a.date)));
  }, [queryWhere('patientId', '==', patientId)])
};

// Prescriptions
export const prescriptionsApi = {
  getAll: async () => {
    try {
      const docs = await getDocuments(COLLECTIONS.PRESCRIPTIONS);
      return docs.sort((a, b) => toMillis(b.createdAt || b.date) - toMillis(a.createdAt || a.date));
    } catch { return []; }
  },
  getById: (id) => getDocument(COLLECTIONS.PRESCRIPTIONS, id),
  getByClinicId: async (clinicId) => {
    const cId = String(clinicId);
    const docs = await getDocuments(COLLECTIONS.PRESCRIPTIONS, [queryWhere('clinicId', '==', cId)]);
    return docs.sort((a, b) => toMillis(b.createdAt || b.date) - toMillis(a.createdAt || a.date));
  },
  getByPatientId: async (patientId) => {
    try {
      const docs = await getDocuments(COLLECTIONS.PRESCRIPTIONS, [queryWhere('patientId', '==', patientId)]);
      return docs.sort((a, b) => toMillis(b.createdAt || b.date) - toMillis(a.createdAt || a.date));
    } catch { return []; }
  },
  create: (id, data) => setDocument(COLLECTIONS.PRESCRIPTIONS, id, data),
  update: (id, data) => updateDocument(COLLECTIONS.PRESCRIPTIONS, id, data),
  delete: (id) => deleteDocument(COLLECTIONS.PRESCRIPTIONS, id),
  onSnapshot: (callback) => onCollectionSnapshot(COLLECTIONS.PRESCRIPTIONS, (docs) => {
    callback(docs.sort((a, b) => toMillis(b.createdAt || b.date) - toMillis(a.createdAt || a.date)));
  }),
  onSnapshotByClinicId: (clinicId, callback) => {
    const cId = String(clinicId);
    return onCollectionSnapshot(COLLECTIONS.PRESCRIPTIONS, (docs) => {
      callback(docs.filter(d => String(d.clinicId) === cId).sort((a, b) => toMillis(b.createdAt || b.date) - toMillis(a.createdAt || a.date)));
    }, [queryWhere('clinicId', '==', cId)]);
  }
};

// Patient Portal Config
export const patientPortalConfigApi = {
  getByClinicId: async (clinicId) => {
    const byId = await getDocument(COLLECTIONS.PATIENT_PORTAL_CONFIG, `config-${clinicId}`).catch(() => null);
    if (byId) return byId;
    const results = await getDocuments(COLLECTIONS.PATIENT_PORTAL_CONFIG, [clinicIdWhere(clinicId), queryLimit(1)]);
    return results[0] || null;
  },
  getBySlug: async (slug) => {
    // First get clinic by slug, then get config
    const clinic = await clinicsApi.getBySlug(slug);
    if (!clinic) return null;
    return patientPortalConfigApi.getByClinicId(clinic.id);
  },
  create: (id, data) => setDocument(COLLECTIONS.PATIENT_PORTAL_CONFIG, id, data),
  update: (id, data) => updateDocument(COLLECTIONS.PATIENT_PORTAL_CONFIG, id, data),
  delete: (id) => deleteDocument(COLLECTIONS.PATIENT_PORTAL_CONFIG, id),
  onSnapshotByClinicId: (clinicId, callback) => onCollectionSnapshot(COLLECTIONS.PATIENT_PORTAL_CONFIG, (docs) => {
    callback(docs.find(d => matchesClinicId(d, clinicId)) || null);
  }, [clinicIdWhere(clinicId)])
};

// Clinic Notifications (notifies Doctor Portal in real time when a patient books online)
export const clinicNotificationsApi = {
  create: (id, data) => setDocument(COLLECTIONS.CLINIC_NOTIFICATIONS, id, data),
};

// Patient Reviews
export const patientReviewsApi = {
  getAll: async () => {
    try {
      const docs = await getDocuments(COLLECTIONS.PATIENT_REVIEWS);
      return docs.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    } catch { return []; }
  },
  getById: (id) => getDocument(COLLECTIONS.PATIENT_REVIEWS, id),
  getByClinicId: async (clinicId) => {
    const docs = await getDocuments(COLLECTIONS.PATIENT_REVIEWS, [clinicIdWhere(clinicId)]);
    return docs.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  },
  getByPatientId: async (patientId) => {
    const docs = await getDocuments(COLLECTIONS.PATIENT_REVIEWS, [queryWhere('patientId', '==', patientId)]);
    return docs.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  },
  getVerifiedByClinicId: async (clinicId) => {
    const docs = await getDocuments(COLLECTIONS.PATIENT_REVIEWS, [clinicIdWhere(clinicId), queryWhere('verified', '==', true)]);
    return docs.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  },
  create: (id, data) => setDocument(COLLECTIONS.PATIENT_REVIEWS, id, data),
  update: (id, data) => updateDocument(COLLECTIONS.PATIENT_REVIEWS, id, data),
  delete: (id) => deleteDocument(COLLECTIONS.PATIENT_REVIEWS, id),
  onSnapshotByClinicId: (clinicId, callback) => onCollectionSnapshot(COLLECTIONS.PATIENT_REVIEWS, (docs) => {
    callback(docs.filter(d => matchesClinicId(d, clinicId)).sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt)));
  }, [clinicIdWhere(clinicId)]),
  onSnapshotVerifiedByClinicId: (clinicId, callback) => onCollectionSnapshot(COLLECTIONS.PATIENT_REVIEWS, (docs) => {
    callback(docs.filter(d => matchesClinicId(d, clinicId) && d.verified === true).sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt)));
  }, [clinicIdWhere(clinicId), queryWhere('verified', '==', true)])
};

/**
 * Initialize all collections with default data if empty (for development)
 */
export const seedCollectionsIfEmpty = async () => {
  console.log('Firebase collections ready for use (Patient Portal)');
};

export default {
  initializeFirebase,
  signInAnonymouslyUser,
  ensureAnonymousAuth,
  onAuthStateChangedListener,
  getFirestoreInstance,
  COLLECTIONS,
  setDocument,
  mergeDocument,
  getDocument,
  getDocuments,
  updateDocument,
  deleteDocument,
  onDocumentSnapshot,
  onCollectionSnapshot,
  batchWrite,
  queryWhere,
  queryOrderBy,
  queryLimit,
  toMillis,
  clinicsApi,
  getPublicClinicSummary,
  resolvePublicClinicDoc,
  appointmentsApi,
  patientsApi,
  marketingLeadsApi,
  medicalRecordsApi,
  prescriptionsApi,
  patientPortalConfigApi,
  clinicNotificationsApi,
  patientReviewsApi,
  seedCollectionsIfEmpty
};