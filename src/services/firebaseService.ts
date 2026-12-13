import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  deleteDoc,
  query,
  orderBy,
  limit,
  onSnapshot,
  Unsubscribe
} from 'firebase/firestore';
import {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile as updateFirebaseAuthProfile,
  updatePassword as updateFirebaseAuthPassword,
  deleteUser as deleteFirebaseAuthUser,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  User as FirebaseUser
} from 'firebase/auth';
import { db, auth, googleProvider, handleFirestoreError, OperationType } from '../firebase/config';
import { User, Reading, RiskAssessment, HealthArticle, DailyTip } from '../types';
import { HEALTH_ARTICLES, DAILY_TIPS } from '../data/mockHealthData';

const PRIMARY_ADMIN_UID = 'Iilw69fCX9QEJxJc3wXf5vKUmBj2';

function isDemoId(uid?: string): boolean {
  if (!uid) return true;
  return uid.startsWith('usr_patient_demo') || uid.startsWith('usr_admin_demo');
}

function isStaticSuperAdmin(): boolean {
  if (!auth.currentUser) return false;
  return auth.currentUser.uid === PRIMARY_ADMIN_UID;
}

function canAccessUser(targetUid: string): boolean {
  if (isDemoId(targetUid)) return false;
  if (!auth.currentUser) return false;
  if (auth.currentUser.uid === targetUid) return true;
  if (isStaticSuperAdmin()) return true;
  return false;
}

/**
 * Recursively strips `undefined` and `NaN` properties before Firestore writes,
 * preventing Firestore SDK `Unsupported field value: undefined` rejections.
 */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter(item => item !== undefined)
      .map(item => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      if (typeof v === 'number' && Number.isNaN(v)) continue;
      out[k] = stripUndefined(v);
    }
    return out as T;
  }
  return value;
}

function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function sanitizeNonNegativeNumber(val: unknown, fallback: number): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, num);
}

function sanitizeDocId(id: string, prefix: string): string {
  const cleaned = String(id || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `${prefix}_${Date.now()}`;
}

/**
 * Normalizes a User document to strictly adhere to firebase-blueprint.json & firestore.rules.
 */
function sanitizeUserForFirestore(user: User): User {
  const now = new Date().toISOString();
  const safeName = (user.name || user.email?.split('@')[0] || 'User').trim().slice(0, 100) || 'User';
  const safeEmail = (user.email || '').trim().toLowerCase().slice(0, 150);
  const safeRole: 'user' | 'admin' = user.role === 'admin' ? 'admin' : 'user';
  const safeLang: 'en' | 'ar' = user.preferredLanguage === 'en' ? 'en' : 'ar';
  const safeActivity =
    user.physicalActivity && ['sedentary', 'light', 'moderate', 'active'].includes(user.physicalActivity)
      ? user.physicalActivity
      : 'moderate';
  const safeSmoking =
    user.smokingStatus && ['never', 'former', 'current'].includes(user.smokingStatus)
      ? user.smokingStatus
      : 'never';

  return stripUndefined({
    ...user,
    id: sanitizeDocId(user.id, 'usr'),
    name: safeName,
    email: safeEmail,
    role: safeRole,
    age: sanitizeNonNegativeNumber(user.age, 30),
    height: sanitizeNonNegativeNumber(user.height, 170),
    weight: sanitizeNonNegativeNumber(user.weight, 70),
    familyHistory: Boolean(user.familyHistory),
    physicalActivity: safeActivity,
    smokingStatus: safeSmoking,
    preferredLanguage: safeLang,
    emailVerified: Boolean(user.emailVerified),
    createdAt: user.createdAt || now,
    updatedAt: now
  });
}

/**
 * Normalizes a Reading document to strictly adhere to firebase-blueprint.json & firestore.rules.
 */
function sanitizeReadingForFirestore(uid: string, reading: Reading): Reading {
  const now = new Date().toISOString();
  const validTimings: Reading['measurementTiming'][] = [
    'fasting',
    'before_meal',
    'after_meal',
    'bedtime',
    'random'
  ];
  const safeTiming = validTimings.includes(reading.measurementTiming)
    ? reading.measurementTiming
    : 'random';
  const safeUnit: 'mg/dL' | 'mmol/L' = reading.displayUnit === 'mmol/L' ? 'mmol/L' : 'mg/dL';
  const safeNotes =
    typeof reading.notes === 'string' && reading.notes.trim().length > 0
      ? reading.notes.trim().slice(0, 500)
      : undefined;

  return stripUndefined({
    ...reading,
    id: sanitizeDocId(reading.id, 'rd'),
    userId: uid,
    glucoseValue: sanitizeNonNegativeNumber(reading.glucoseValue, 100),
    displayUnit: safeUnit,
    measurementTiming: safeTiming,
    recordedAt: reading.recordedAt || now,
    weight:
      typeof reading.weight === 'number' && Number.isFinite(reading.weight)
        ? sanitizeNonNegativeNumber(reading.weight, 70)
        : undefined,
    sleepHours:
      typeof reading.sleepHours === 'number' && Number.isFinite(reading.sleepHours)
        ? sanitizeNonNegativeNumber(reading.sleepHours, 7)
        : undefined,
    stressLevel:
      reading.stressLevel && ['low', 'moderate', 'high'].includes(reading.stressLevel)
        ? reading.stressLevel
        : undefined,
    notes: safeNotes,
    createdAt: reading.createdAt || now
  });
}

/**
 * Normalizes a RiskAssessment document to strictly adhere to firebase-blueprint.json & firestore.rules.
 */
function sanitizeRiskForFirestore(uid: string, assessment: RiskAssessment): RiskAssessment {
  const now = new Date().toISOString();
  const safeCategory: RiskAssessment['riskCategory'] =
    assessment.riskCategory === 'high' || assessment.riskCategory === 'moderate'
      ? assessment.riskCategory
      : 'low';

  return stripUndefined({
    ...assessment,
    id: sanitizeDocId(assessment.id, 'risk'),
    userId: uid,
    modelVersion: String(assessment.modelVersion || 'rf-v1').slice(0, 100),
    probability: Number(clampNumber(assessment.probability, 0, 1, 0).toFixed(4)),
    riskCategory: safeCategory,
    assessmentTimestamp: assessment.assessmentTimestamp || now,
    disclaimer: String(assessment.disclaimer || '').slice(0, 500)
  });
}

export class FirebaseService {
  /**
   * Sign in with Google Popup (returns null cleanly if user closes/cancels the popup)
   */
  static async signInWithGoogle(): Promise<FirebaseUser | null> {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      return result.user;
    } catch (err: any) {
      const code = String(err?.code || '');
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return null;
      }
      if (code === 'auth/popup-blocked') {
        throw new Error('المتصفح منع فتح نافذة تسجيل الدخول بـ Google. يرجى السماح بالنوافذ المنبثقة (Pop-ups) أو فتح الموقع في تبويب جديد.');
      }
      if (code === 'auth/unauthorized-domain') {
        throw new Error('نطاق المعاينة الحالي غير مضاف ضمن النطاقات المصرّح بها في Firebase Auth. استخدم الدخول بالبريد وكلمة المرور أو افتح الرابط الرسمي.');
      }
      if (code === 'auth/network-request-failed') {
        throw new Error('تعذر الاتصال بخدمة Google بسبب مشكلة في الشبكة. يرجى المحاولة مرة أخرى.');
      }
      throw err;
    }
  }

  /**
   * Direct Firebase Auth Email/Password sign-in (does NOT auto-create accounts).
   * Enables logging in on any fresh browser or stateless cloud deployment directly via Firebase Auth + Firestore.
   */
  static async signInWithEmailPassword(email: string, password: string): Promise<FirebaseUser | null> {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password || password.length < 6) return null;
    try {
      const cred = await signInWithEmailAndPassword(auth, normalizedEmail, password);
      return cred.user;
    } catch {
      return null;
    }
  }

  /**
   * Ensure an Email/Password user also has an active Firebase Auth session
   * so Firestore security rules (`request.auth.uid == userId`) allow cloud sync
   * of their profile, readings, and risk assessments across devices.
   */
  static async ensureEmailPasswordSession(
    email: string,
    password: string,
    displayName?: string
  ): Promise<FirebaseUser | null> {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password || password.length < 6) {
      return auth.currentUser?.email?.toLowerCase() === normalizedEmail ? auth.currentUser : null;
    }

    if (auth.currentUser && auth.currentUser.email?.toLowerCase() === normalizedEmail) {
      return auth.currentUser;
    }

    try {
      const cred = await signInWithEmailAndPassword(auth, normalizedEmail, password);
      return cred.user;
    } catch (signInErr: any) {
      const code = String(signInErr?.code || '');
      // If user does not yet exist in Firebase Auth, provision them cleanly so Firestore sync works
      if (
        code === 'auth/user-not-found' ||
        code === 'auth/invalid-credential' ||
        code === 'auth/invalid-login-credentials'
      ) {
        try {
          const created = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
          if (displayName && created.user) {
            await updateFirebaseAuthProfile(created.user, {
              displayName: displayName.trim().slice(0, 100)
            }).catch(() => {});
          }
          return created.user;
        } catch {
          // Account may exist in Firebase Auth with a different password (e.g., Google-linked)
          return null;
        }
      }
      return null;
    }
  }

  /**
   * Sync password change to Firebase Auth when signed in via Email/Password
   */
  static async syncPasswordChange(newPassword: string): Promise<void> {
    if (!auth.currentUser || !newPassword || newPassword.length < 6) return;
    try {
      await updateFirebaseAuthPassword(auth.currentUser, newPassword);
    } catch {
      // Non-fatal if recent login is required
    }
  }

  /**
   * Sign out from Firebase
   */
  static async signOut(): Promise<void> {
    await firebaseSignOut(auth);
  }

  /**
   * Get current Firebase Auth ID token for authenticated backend API calls
   */
  static async getCurrentIdToken(): Promise<string | null> {
    if (!auth.currentUser) return null;
    try {
      return await auth.currentUser.getIdToken();
    } catch {
      return null;
    }
  }

  /**
   * Check whether a given userId is currently signed into Firebase Auth
   */
  static isFirebaseAuthenticatedUser(uid?: string): boolean {
    if (!uid || !auth.currentUser) return false;
    return auth.currentUser.uid === uid;
  }

  /**
   * Auth state listener
   */
  static onAuthChange(callback: (user: FirebaseUser | null) => void) {
    return onAuthStateChanged(auth, callback);
  }

  /**
   * Live subscription to the authenticated user's Firestore profile document.
   * Fires `onDeleted` if an admin deletes the user's document while they are signed in.
   */
  static subscribeToUserProfile(
    uid: string,
    onUpdate: (profile: User) => void,
    onDeleted?: () => void
  ): Unsubscribe | null {
    if (!canAccessUser(uid)) return null;
    const path = `users/${uid}`;
    let sawExistingDoc = false;
    return onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          sawExistingDoc = true;
          onUpdate({ ...(snap.data() as User), id: snap.id });
        } else if (sawExistingDoc && onDeleted) {
          onDeleted();
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, path);
      }
    );
  }

  /**
   * Check whether the currently authenticated Firebase user holds real Cloud Firestore admin privileges
   * (either primary super-admin or granted via /admins/{uid}).
   */
  static async isCurrentUserCloudAdmin(): Promise<boolean> {
    if (!auth.currentUser) return false;
    const uid = auth.currentUser.uid;
    try {
      const deletedSnap = await getDoc(doc(db, 'deletedUsers', uid)).catch(() => null);
      if (deletedSnap && deletedSnap.exists()) return false;

      const adminSnap = await getDoc(doc(db, 'admins', uid)).catch(() => null);
      if (adminSnap && adminSnap.exists()) return true;

      if (isStaticSuperAdmin()) {
        const userSnap = await getDoc(doc(db, 'users', uid)).catch(() => null);
        if (userSnap && userSnap.exists()) {
          return (userSnap.data() as User).role === 'admin';
        }
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  /**
   * Check whether a Firebase user UID has been deleted by an admin (tombstone in /deletedUsers/{uid}).
   */
  static async isUserDeletedInCloud(uid: string): Promise<boolean> {
    if (!uid || !auth.currentUser) return false;
    try {
      const snap = await getDoc(doc(db, 'deletedUsers', uid));
      return snap.exists();
    } catch {
      return false;
    }
  }

  /**
   * Permanently remove the currently signed-in Firebase Auth account (used when a deleted user attempts to sign back in).
   */
  static async purgeCurrentDeletedAuthUser(): Promise<void> {
    if (!auth.currentUser) return;
    try {
      await deleteFirebaseAuthUser(auth.currentUser);
    } catch {
      await firebaseSignOut(auth).catch(() => {});
    }
  }

  /**
   * Live subscription to the authenticated user's Firestore readings subcollection
   */
  static subscribeToReadings(
    uid: string,
    onUpdate: (readings: Reading[]) => void
  ): Unsubscribe | null {
    if (!canAccessUser(uid)) return null;
    const path = `users/${uid}/readings`;
    const q = query(
      collection(db, 'users', uid, 'readings'),
      orderBy('recordedAt', 'desc'),
      limit(200)
    );
    return onSnapshot(
      q,
      (snap) => {
        const list: Reading[] = [];
        snap.forEach(d => {
          const rd = d.data() as Reading;
          if (rd.userId === uid) {
            list.push(rd);
          }
        });
        onUpdate(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
  }

  /**
   * Get user profile in Firestore (strictly scoped to owner or cloud admin)
   */
  static async getUserProfile(uid: string): Promise<User | null> {
    if (!auth.currentUser || isDemoId(uid)) return null;
    const path = `users/${uid}`;
    try {
      const snap = await getDoc(doc(db, 'users', uid));
      if (!snap.exists()) return null;
      return { ...(snap.data() as User), id: snap.id };
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  /**
   * Admin-only: list all registered real user profiles from Cloud Firestore (including promoted admin status)
   */
  static async getAllUsers(): Promise<User[]> {
    if (!auth.currentUser) return [];
    try {
      const [usersSnap, adminsSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(300))),
        getDocs(query(collection(db, 'admins'), limit(200))).catch(() => null)
      ]);
      const adminUidSet = new Set<string>();
      if (adminsSnap) {
        adminsSnap.forEach(d => adminUidSet.add(d.id));
      }
      const list: User[] = [];
      usersSnap.forEach(d => {
        const raw = d.data() as User;
        const uid = d.id || raw.id;
        if (!isDemoId(uid)) {
          const isFixedPrimary = uid === PRIMARY_ADMIN_UID || raw.email?.trim().toLowerCase() === 'admin@omar.com';
          const explicitlyDemoted = !isFixedPrimary && raw.role === 'user' && !adminUidSet.has(uid);
          const isCloudAdmin =
            isFixedPrimary ||
            (!explicitlyDemoted && (adminUidSet.has(uid) || raw.role === 'admin'));
          list.push({
            ...raw,
            id: uid,
            role: isCloudAdmin ? 'admin' : 'user'
          });
        }
      });
      return list;
    } catch {
      return [];
    }
  }

  /**
   * Admin-only: Real Cloud Firestore role promotion / demotion.
   * Writes or deletes `/admins/{targetUid}` (enforced directly by firestore.rules `isAdmin()`)
   * and updates `/users/{targetUid}.role`.
   */
  static async setUserAdminRole(
    targetUid: string,
    targetEmail: string,
    role: 'admin' | 'user',
    fallbackUser?: Partial<User>
  ): Promise<boolean> {
    if (!auth.currentUser || !targetUid || isDemoId(targetUid)) return false;
    const cleanUid = sanitizeDocId(targetUid, 'usr');
    const cleanEmail = (targetEmail || fallbackUser?.email || '').trim().toLowerCase().slice(0, 150);
    if (role === 'user' && (cleanUid === PRIMARY_ADMIN_UID || cleanEmail === 'admin@omar.com')) {
      throw new Error('حساب الأدمن الرئيسي (admin@omar.com) ثابت ومحمي ولا يمكن تنزيله إلى مستخدم عادي.');
    }
    const now = new Date().toISOString();

    // 1. When promoting, grant /admins/{uid} first so subsequent writes see elevated role
    if (role === 'admin') {
      await setDoc(doc(db, 'admins', cleanUid), {
        id: cleanUid,
        email: cleanEmail || `${cleanUid}@local.user`,
        promotedBy: (auth.currentUser.email || auth.currentUser.uid).slice(0, 150),
        promotedAt: now
      });
    }

    // 2. Sync `/users/{uid}` role field (done before removing /admins/{uid} on demotion so self-demotion succeeds)
    const userRef = doc(db, 'users', cleanUid);
    const existingSnap = await getDoc(userRef).catch(() => null);
    if (existingSnap && existingSnap.exists()) {
      const existingData = existingSnap.data() as User;
      const sanitized = sanitizeUserForFirestore({
        ...existingData,
        id: cleanUid,
        role,
        updatedAt: now
      });
      await setDoc(userRef, sanitized, { merge: true });
    } else if (fallbackUser && cleanEmail) {
      const sanitized = sanitizeUserForFirestore({
        id: cleanUid,
        name: fallbackUser.name || cleanEmail.split('@')[0],
        email: cleanEmail,
        role,
        age: fallbackUser.age ?? 30,
        height: fallbackUser.height ?? 170,
        weight: fallbackUser.weight ?? 70,
        familyHistory: Boolean(fallbackUser.familyHistory),
        physicalActivity: fallbackUser.physicalActivity || 'moderate',
        smokingStatus: fallbackUser.smokingStatus || 'never',
        preferredLanguage: fallbackUser.preferredLanguage || 'ar',
        emailVerified: fallbackUser.emailVerified ?? true,
        createdAt: fallbackUser.createdAt || now,
        updatedAt: now
      });
      await setDoc(userRef, sanitized, { merge: true });
    }

    // 3. When demoting, revoke /admins/{uid} after updating /users/{uid}
    if (role === 'user') {
      try {
        await deleteDoc(doc(db, 'admins', cleanUid));
      } catch (err: any) {
        const code = String(err?.code || '');
        if (code !== 'not-found') {
          throw err;
        }
      }
    }
    return true;
  }

  /**
   * Admin-only: Update a user's display name directly in Cloud Firestore `/users/{targetUid}`.
   */
  static async updateUserNameByAdmin(
    targetUid: string,
    newName: string,
    fallbackUser?: Partial<User>
  ): Promise<User | null> {
    if (!auth.currentUser || !targetUid || isDemoId(targetUid)) return null;
    const cleanUid = sanitizeDocId(targetUid, 'usr');
    const cleanName = newName.trim().slice(0, 100);
    if (!cleanName) throw new Error('يرجى إدخال اسم صالح.');

    const now = new Date().toISOString();
    const userRef = doc(db, 'users', cleanUid);
    const existingSnap = await getDoc(userRef).catch(() => null);

    if (existingSnap && existingSnap.exists()) {
      const existingData = existingSnap.data() as User;
      const sanitized = sanitizeUserForFirestore({
        ...existingData,
        id: cleanUid,
        name: cleanName,
        updatedAt: now
      });
      await setDoc(userRef, sanitized, { merge: true });
      return sanitized;
    }

    if (fallbackUser?.email) {
      const sanitized = sanitizeUserForFirestore({
        id: cleanUid,
        name: cleanName,
        email: fallbackUser.email,
        role: fallbackUser.role === 'admin' ? 'admin' : 'user',
        age: fallbackUser.age ?? 30,
        height: fallbackUser.height ?? 170,
        weight: fallbackUser.weight ?? 70,
        familyHistory: Boolean(fallbackUser.familyHistory),
        physicalActivity: fallbackUser.physicalActivity || 'moderate',
        smokingStatus: fallbackUser.smokingStatus || 'never',
        preferredLanguage: fallbackUser.preferredLanguage || 'ar',
        emailVerified: fallbackUser.emailVerified ?? true,
        createdAt: fallbackUser.createdAt || now,
        updatedAt: now
      });
      await setDoc(userRef, sanitized, { merge: true });
      return sanitized;
    }

    return null;
  }

  /**
   * Save or update user profile (sanitized & undefined-stripped for Firestore rules)
   */
  static async saveUserProfile(user: User): Promise<void> {
    if (!auth.currentUser || isDemoId(user.id)) return;
    const sanitized = sanitizeUserForFirestore(user);
    if (sanitized.id !== auth.currentUser.uid) {
      const callerIsAdmin = await this.isCurrentUserCloudAdmin();
      if (!callerIsAdmin) return;
    } else if (sanitized.role === 'admin') {
      const callerIsAdmin = await this.isCurrentUserCloudAdmin();
      if (!callerIsAdmin) {
        sanitized.role = 'user';
      }
    }
    const path = `users/${sanitized.id}`;
    try {
      await setDoc(doc(db, 'users', sanitized.id), sanitized, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  /**
   * Add or update a reading in users/{uid}/readings/{readingId}
   */
  static async addReading(uid: string, reading: Reading): Promise<void> {
    if (!canAccessUser(uid)) return;
    if (reading.userId !== uid) {
      throw new Error('Reading userId mismatch: data must belong to the target user.');
    }
    const sanitized = sanitizeReadingForFirestore(uid, reading);
    const path = `users/${uid}/readings/${sanitized.id}`;
    try {
      await setDoc(doc(db, 'users', uid, 'readings', sanitized.id), sanitized);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  /**
   * Fetch a single reading belonging to uid
   */
  static async getReading(uid: string, readingId: string): Promise<Reading | null> {
    if (!canAccessUser(uid)) return null;
    const path = `users/${uid}/readings/${readingId}`;
    try {
      const snap = await getDoc(doc(db, 'users', uid, 'readings', readingId));
      if (!snap.exists()) return null;
      const data = snap.data() as Reading;
      return data.userId === uid ? data : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  /**
   * Get readings for a specific user (bounded query for quota efficiency; allows owner or cloud admin via Firestore rules)
   */
  static async getReadings(uid: string): Promise<Reading[]> {
    if (!auth.currentUser || isDemoId(uid)) return [];
    const path = `users/${uid}/readings`;
    try {
      const q = query(
        collection(db, 'users', uid, 'readings'),
        orderBy('recordedAt', 'desc'),
        limit(200)
      );
      const snap = await getDocs(q);
      const list: Reading[] = [];
      snap.forEach(d => {
        const rd = d.data() as Reading;
        if (rd.userId === uid) {
          list.push(rd);
        }
      });
      return list;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  /**
   * Delete a reading belonging to uid
   */
  static async deleteReading(uid: string, readingId: string): Promise<void> {
    if (!auth.currentUser || isDemoId(uid)) return;
    const path = `users/${uid}/readings/${readingId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'readings', readingId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  /**
   * Save risk assessment to users/{uid}/riskAssessments/{id}
   */
  static async saveRiskAssessment(uid: string, assessment: RiskAssessment): Promise<void> {
    if (!canAccessUser(uid)) return;
    if (assessment.userId !== uid) {
      throw new Error('RiskAssessment userId mismatch: data must belong to the target user.');
    }
    const sanitized = sanitizeRiskForFirestore(uid, assessment);
    const path = `users/${uid}/riskAssessments/${sanitized.id}`;
    try {
      await setDoc(doc(db, 'users', uid, 'riskAssessments', sanitized.id), sanitized);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  /**
   * Get latest risk assessment for a specific user
   */
  static async getLatestRiskAssessment(uid: string): Promise<RiskAssessment | null> {
    if (!auth.currentUser || isDemoId(uid)) return null;
    const path = `users/${uid}/riskAssessments`;
    try {
      const q = query(
        collection(db, 'users', uid, 'riskAssessments'),
        orderBy('assessmentTimestamp', 'desc'),
        limit(1)
      );
      const snap = await getDocs(q);
      if (snap.empty) return null;
      const data = snap.docs[0].data() as RiskAssessment;
      return data.userId === uid ? data : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  /**
   * Get risk assessment history for a specific user
   */
  static async getRiskHistory(uid: string): Promise<RiskAssessment[]> {
    if (!auth.currentUser || isDemoId(uid)) return [];
    const path = `users/${uid}/riskAssessments`;
    try {
      const q = query(
        collection(db, 'users', uid, 'riskAssessments'),
        orderBy('assessmentTimestamp', 'desc'),
        limit(100)
      );
      const snap = await getDocs(q);
      const list: RiskAssessment[] = [];
      snap.forEach(d => {
        const data = d.data() as RiskAssessment;
        if (data.userId === uid) {
          list.push(data);
        }
      });
      return list;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  /**
   * Delete ALL Firestore data (readings, risk assessments, admin role, and profile) for a specific user,
   * and when performed by an admin on another user, write a tombstone to `/deletedUsers/{uid}`
   * so the deleted account is permanently blocked from re-entering Firestore.
   */
  static async deleteUserData(uid: string, targetEmail?: string): Promise<void> {
    if (!auth.currentUser || !uid || isDemoId(uid)) return;
    const cleanUid = sanitizeDocId(uid, 'usr');
    const isDeletingSelf = auth.currentUser.uid === cleanUid;
    try {
      const readingsSnap = await getDocs(query(collection(db, 'users', cleanUid, 'readings'), limit(500)));
      await Promise.all(readingsSnap.docs.map(d => deleteDoc(d.ref)));

      const riskSnap = await getDocs(query(collection(db, 'users', cleanUid, 'riskAssessments'), limit(500)));
      await Promise.all(riskSnap.docs.map(d => deleteDoc(d.ref)));

      // Delete the main user profile document first (before removing self admin privileges)
      await deleteDoc(doc(db, 'users', cleanUid));

      // Write permanent tombstone while caller still has admin privileges
      const cleanEmail = (targetEmail || `${cleanUid}@deleted.local`).trim().toLowerCase().slice(0, 150);
      await setDoc(doc(db, 'deletedUsers', cleanUid), {
        id: cleanUid,
        email: cleanEmail,
        deletedBy: (auth.currentUser.email || auth.currentUser.uid).slice(0, 150),
        deletedAt: new Date().toISOString()
      }).catch(() => {});

      // Remove admin role record if promoted (after tombstone when deleting self)
      await deleteDoc(doc(db, 'admins', cleanUid)).catch(() => {});

      if (isDeletingSelf && auth.currentUser) {
        await deleteFirebaseAuthUser(auth.currentUser).catch(() => firebaseSignOut(auth).catch(() => {}));
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${cleanUid}`);
    }
  }

  /**
   * Fetch public health education articles
   */
  static async syncArticles(): Promise<HealthArticle[]> {
    try {
      const snap = await getDocs(query(collection(db, 'articles'), limit(50)));
      if (snap.empty) {
        return HEALTH_ARTICLES;
      }
      const list: HealthArticle[] = [];
      snap.forEach(d => list.push(d.data() as HealthArticle));
      return list;
    } catch {
      return HEALTH_ARTICLES;
    }
  }

  /**
   * Fetch public daily metabolic tips
   */
  static async syncDailyTips(): Promise<DailyTip[]> {
    try {
      const snap = await getDocs(query(collection(db, 'dailyTips'), limit(50)));
      if (snap.empty) {
        return DAILY_TIPS;
      }
      const list: DailyTip[] = [];
      snap.forEach(d => list.push(d.data() as DailyTip));
      return list;
    } catch {
      return DAILY_TIPS;
    }
  }
}
