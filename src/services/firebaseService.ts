import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  deleteDoc,
  query,
  orderBy,
  limit
} from 'firebase/firestore';
import {
  signInWithPopup,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  User as FirebaseUser
} from 'firebase/auth';
import { db, auth, googleProvider, handleFirestoreError, OperationType } from '../firebase/config';
import { User, Reading, RiskAssessment, HealthArticle, DailyTip } from '../types';
import { HEALTH_ARTICLES, DAILY_TIPS } from '../data/mockHealthData';

const ADMIN_EMAIL = 'oa6265623@gmail.com';

function isDemoId(uid?: string): boolean {
  if (!uid) return true;
  return uid.startsWith('usr_patient_demo') || uid.startsWith('usr_admin_demo');
}

function canAccessUser(targetUid: string): boolean {
  if (isDemoId(targetUid)) return false;
  if (!auth.currentUser) return false;
  if (auth.currentUser.uid === targetUid) return true;
  if (auth.currentUser.email?.toLowerCase() === ADMIN_EMAIL && auth.currentUser.emailVerified) return true;
  return false;
}

export class FirebaseService {
  /**
   * Sign in with Google Popup
   */
  static async signInWithGoogle(): Promise<FirebaseUser> {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      return result.user;
    } catch (err: any) {
      const code = String(err?.code || '');
      if (code === 'auth/popup-blocked') {
        throw new Error('المتصفح منع فتح نافذة تسجيل الدخول بـ Google. يرجى السماح بالنوافذ المنبثقة (Pop-ups) أو فتح الموقع في تبويب جديد.');
      }
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        throw new Error('تم إغلاق نافذة تسجيل الدخول بـ Google قبل إتمام العملية.');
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
   * Get user profile in Firestore (strictly scoped to owner or admin)
   */
  static async getUserProfile(uid: string): Promise<User | null> {
    if (!canAccessUser(uid)) return null;
    const path = `users/${uid}`;
    try {
      const snap = await getDoc(doc(db, 'users', uid));
      if (!snap.exists()) return null;
      return snap.data() as User;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  /**
   * Admin-only: list all registered real user profiles from Firestore
   */
  static async getAllUsers(): Promise<User[]> {
    if (!auth.currentUser || auth.currentUser.email?.toLowerCase() !== ADMIN_EMAIL) {
      return [];
    }
    const path = 'users';
    try {
      const q = query(collection(db, 'users'), limit(200));
      const snap = await getDocs(q);
      const list: User[] = [];
      snap.forEach(d => {
        const data = d.data() as User;
        if (!isDemoId(data.id)) {
          list.push(data);
        }
      });
      return list;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  /**
   * Save or update user profile
   */
  static async saveUserProfile(user: User): Promise<void> {
    if (!canAccessUser(user.id)) return;
    const path = `users/${user.id}`;
    try {
      await setDoc(doc(db, 'users', user.id), {
        ...user,
        updatedAt: new Date().toISOString()
      }, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  /**
   * Add reading to users/{uid}/readings/{readingId}
   */
  static async addReading(uid: string, reading: Reading): Promise<void> {
    if (!canAccessUser(uid)) return;
    if (reading.userId !== uid) {
      throw new Error('Reading userId mismatch: data must belong to the target user.');
    }
    const path = `users/${uid}/readings/${reading.id}`;
    try {
      await setDoc(doc(db, 'users', uid, 'readings', reading.id), reading);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  /**
   * Get readings for a specific user (bounded query for quota efficiency)
   */
  static async getReadings(uid: string): Promise<Reading[]> {
    if (!canAccessUser(uid)) return [];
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
    if (!canAccessUser(uid)) return;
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
    const path = `users/${uid}/riskAssessments/${assessment.id}`;
    try {
      await setDoc(doc(db, 'users', uid, 'riskAssessments', assessment.id), assessment);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  /**
   * Get latest risk assessment for a specific user
   */
  static async getLatestRiskAssessment(uid: string): Promise<RiskAssessment | null> {
    if (!canAccessUser(uid)) return null;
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
    if (!canAccessUser(uid)) return [];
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
   * Delete all Firestore data (readings, risk assessments, and profile) for a specific user
   */
  static async deleteUserData(uid: string): Promise<void> {
    if (!canAccessUser(uid)) return;
    try {
      const readingsSnap = await getDocs(query(collection(db, 'users', uid, 'readings'), limit(200)));
      await Promise.all(readingsSnap.docs.map(d => deleteDoc(d.ref)));

      const riskSnap = await getDocs(query(collection(db, 'users', uid, 'riskAssessments'), limit(200)));
      await Promise.all(riskSnap.docs.map(d => deleteDoc(d.ref)));

      await deleteDoc(doc(db, 'users', uid));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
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
