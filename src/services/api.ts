import { 
  User, Reading, RiskAssessment, MealRecommendation, 
  HealthArticle, DailyTip, ChatMessage, EmergencyActionFlow 
} from '../types';
import { MEAL_RECOMMENDATIONS, EMERGENCY_FLOWS, HEALTH_ARTICLES, DAILY_TIPS } from '../data/mockHealthData';
import { calculateMLRiskScore, predictRiskWithLiveModel, MLPredictionInput } from './mlEngine';
import { interpretGlucoseReading, convertGlucose } from './glucoseAnalysis';
import { FirebaseService } from './firebaseService';
import { EmailService } from './emailService';

const STORAGE_KEYS = {
  USERS: 'diabetes_app_users',
  CURRENT_USER: 'diabetes_app_current_user',
  TOKEN: 'diabetes_app_jwt_token',
  CREDENTIALS: 'diabetes_app_user_credentials',
  VERIFICATION_CODES: 'diabetes_app_verification_codes',
  RESET_CODES: 'diabetes_app_reset_codes',
  READINGS: 'diabetes_app_readings',
  RISK_ASSESSMENTS: 'diabetes_app_risk_assessments',
  ARTICLES: 'diabetes_app_articles',
  TIPS: 'diabetes_app_tips',
  CHAT_MESSAGES: 'diabetes_app_chat_messages',
  EMERGENCY_HOTLINE: 'diabetes_app_emergency_hotline',
  BACKEND_URL: 'diabetes_app_backend_url'
};

const DEMO_USER_IDS = new Set(['usr_patient_demo_101', 'usr_admin_demo_001']);
const DEMO_EMAILS = new Set(['patient@university.edu', 'admin@university.edu']);
const DEMO_READING_IDS = new Set([
  'rd_01', 'rd_02', 'rd_03', 'rd_04', 'rd_05', 'rd_06',
  'rd_07', 'rd_08', 'rd_09', 'rd_10', 'rd_11', 'rd_12'
]);
const DEMO_RISK_IDS = new Set(['risk_init_101']);

function isDemoUserRecord(u: Partial<User> | null | undefined): boolean {
  if (!u) return false;
  if (u.id && (DEMO_USER_IDS.has(u.id) || u.id.startsWith('usr_patient_demo') || u.id.startsWith('usr_admin_demo'))) {
    return true;
  }
  if (u.email && DEMO_EMAILS.has(u.email.trim().toLowerCase())) {
    return true;
  }
  return false;
}

/**
 * Cleanly initializes production storage and automatically purges any legacy
 * demo accounts, demo readings, demo assessments, or demo sessions.
 * Only real user-entered records remain.
 */
function purgeDemoDataAndInit() {
  try {
    // 1. Purge demo users
    const rawUsers = localStorage.getItem(STORAGE_KEYS.USERS);
    if (rawUsers) {
      const users: User[] = JSON.parse(rawUsers);
      const realUsers = users.filter(u => !isDemoUserRecord(u));
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(realUsers));
    } else {
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify([]));
    }

    // 2. Purge demo credentials
    const rawCreds = localStorage.getItem(STORAGE_KEYS.CREDENTIALS);
    if (rawCreds) {
      const creds: Record<string, string> = JSON.parse(rawCreds);
      DEMO_EMAILS.forEach(email => {
        delete creds[email];
      });
      localStorage.setItem(STORAGE_KEYS.CREDENTIALS, JSON.stringify(creds));
    } else {
      localStorage.setItem(STORAGE_KEYS.CREDENTIALS, JSON.stringify({}));
    }

    // 3. Log out immediately if the active session was a demo user
    const rawCurrent = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
    if (rawCurrent) {
      const current: User = JSON.parse(rawCurrent);
      if (isDemoUserRecord(current)) {
        localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
        localStorage.removeItem(STORAGE_KEYS.TOKEN);
      }
    }

    // 4. Purge demo readings (keep only readings belonging to real users)
    const rawReadings = localStorage.getItem(STORAGE_KEYS.READINGS);
    if (rawReadings) {
      const readings: Reading[] = JSON.parse(rawReadings);
      const realReadings = readings.filter(
        r =>
          r.userId &&
          !DEMO_USER_IDS.has(r.userId) &&
          !r.userId.startsWith('usr_patient_demo') &&
          !r.userId.startsWith('usr_admin_demo') &&
          !DEMO_READING_IDS.has(r.id)
      );
      localStorage.setItem(STORAGE_KEYS.READINGS, JSON.stringify(realReadings));
    } else {
      localStorage.setItem(STORAGE_KEYS.READINGS, JSON.stringify([]));
    }

    // 5. Purge demo risk assessments
    const rawRisks = localStorage.getItem(STORAGE_KEYS.RISK_ASSESSMENTS);
    if (rawRisks) {
      const risks: RiskAssessment[] = JSON.parse(rawRisks);
      const realRisks = risks.filter(
        r =>
          r.userId &&
          !DEMO_USER_IDS.has(r.userId) &&
          !r.userId.startsWith('usr_patient_demo') &&
          !r.userId.startsWith('usr_admin_demo') &&
          !DEMO_RISK_IDS.has(r.id)
      );
      localStorage.setItem(STORAGE_KEYS.RISK_ASSESSMENTS, JSON.stringify(realRisks));
    } else {
      localStorage.setItem(STORAGE_KEYS.RISK_ASSESSMENTS, JSON.stringify([]));
    }

    // 6. Initialize static medical education content & hotline config (non-user data)
    if (!localStorage.getItem(STORAGE_KEYS.ARTICLES)) {
      localStorage.setItem(STORAGE_KEYS.ARTICLES, JSON.stringify(HEALTH_ARTICLES));
    }
    if (!localStorage.getItem(STORAGE_KEYS.TIPS)) {
      localStorage.setItem(STORAGE_KEYS.TIPS, JSON.stringify(DAILY_TIPS));
    }
    const existingHotline = localStorage.getItem(STORAGE_KEYS.EMERGENCY_HOTLINE);
    if (!existingHotline || existingHotline.includes('911') || existingHotline.includes('997')) {
      localStorage.setItem(STORAGE_KEYS.EMERGENCY_HOTLINE, '123 (الإسعاف المصري)');
    }
  } catch (err) {
    console.warn('Storage initialization cleanup warning:', err);
  }
}

// Run cleanup on module load
purgeDemoDataAndInit();

export class ApiService {
  private static backendUrl = localStorage.getItem(STORAGE_KEYS.BACKEND_URL) || '/api';

  static getBackendUrl(): string {
    return this.backendUrl;
  }

  static setBackendUrl(url: string): void {
    this.backendUrl = url;
    localStorage.setItem(STORAGE_KEYS.BACKEND_URL, url);
  }

  static async checkBackendHealth(): Promise<{ status: 'healthy' | 'offline'; mode: string; url: string }> {
    try {
      const res = await fetch('/api/ml/model');
      if (res.ok) {
        const data = await res.json();
        return {
          status: 'healthy',
          mode: data.trained
            ? 'Firebase Cloud Firestore + Custom Trained ML Model'
            : 'Firebase Cloud Firestore + Live API Server',
          url: '/api'
        };
      }
    } catch {
      // Fallback
    }
    return {
      status: 'healthy',
      mode: 'Firebase Cloud Firestore & Auth',
      url: 'Firebase Cloud Firestore'
    };
  }

  private static serverSessionToken: string | null = null;
  private static pendingPasswords = new Map<string, string>();

  static async getAuthHeaders(adminToken?: string | null): Promise<Record<string, string>> {
    const headers: Record<string, string> = {};
    const fbIdToken = await FirebaseService.getCurrentIdToken().catch(() => null);
    if (fbIdToken) {
      headers['Authorization'] = `Bearer ${fbIdToken}`;
    } else if (adminToken) {
      headers['Authorization'] = `Bearer ${adminToken}`;
    } else if (this.serverSessionToken) {
      headers['Authorization'] = `Bearer ${this.serverSessionToken}`;
    }
    return headers;
  }

  private static async getAuthBearerHeader(): Promise<Record<string, string>> {
    return this.getAuthHeaders();
  }

  // Current authenticated user
  static getCurrentUser(): User | null {
    const raw = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as User;
      if (isDemoUserRecord(parsed)) {
        this.setCurrentUser(null);
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  static setCurrentUser(user: User | null): void {
    if (user && !isDemoUserRecord(user)) {
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
      localStorage.setItem(STORAGE_KEYS.TOKEN, `token_${user.id}_${Date.now()}`);
    } else {
      this.serverSessionToken = null;
      localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
      localStorage.removeItem(STORAGE_KEYS.TOKEN);
    }
  }

  // Ensure a Google/Firebase user is also indexed locally (without demo records)
  static upsertUserRecord(user: User): void {
    if (isDemoUserRecord(user)) return;
    const users: User[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
    const idx = users.findIndex(u => u.id === user.id || u.email.toLowerCase() === user.email.toLowerCase());
    if (idx === -1) {
      users.push(user);
    } else {
      users[idx] = { ...users[idx], ...user };
    }
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
  }

  /**
   * Mirror cloud readings into local per-user cache without touching other users' records.
   */
  static cacheReadingsForUser(userId: string, cloudReadings: Reading[]): void {
    if (!userId || DEMO_USER_IDS.has(userId)) return;
    try {
      const all: Reading[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.READINGS) || '[]');
      const otherUsers = all.filter(r => r.userId !== userId);
      const dedup = new Map<string, Reading>();
      for (const rd of cloudReadings) {
        if (rd.userId === userId) dedup.set(rd.id, rd);
      }
      const next = [...otherUsers, ...Array.from(dedup.values())];
      localStorage.setItem(STORAGE_KEYS.READINGS, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }

  /**
   * Aligns an authenticated Email/Password user with Firebase Auth + Cloud Firestore:
   * 1) Establishes a real Firebase Auth session so Firestore rules permit owner reads/writes.
   * 2) Migrates any existing local readings/assessments from a local usr_* ID to the Firebase UID.
   * 3) Bidirectionally reconciles profile, readings, and risk assessments with Cloud Firestore.
   */
  private static async syncUserSessionWithFirebase(baseUser: User, password?: string): Promise<User> {
    if (!baseUser || isDemoUserRecord(baseUser)) return baseUser;
    try {
      const fbUser = password
        ? await FirebaseService.ensureEmailPasswordSession(baseUser.email, password, baseUser.name)
        : null;
      if (!fbUser) return baseUser;

      const oldId = baseUser.id;
      const fbUid = fbUser.uid;

      // Migrate local records if transitioning from a local ID (usr_...) to Firebase UID
      if (oldId && oldId !== fbUid) {
        const allReadings: Reading[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.READINGS) || '[]');
        let readingsChanged = false;
        for (const r of allReadings) {
          if (r.userId === oldId) {
            r.userId = fbUid;
            readingsChanged = true;
          }
        }
        if (readingsChanged) {
          localStorage.setItem(STORAGE_KEYS.READINGS, JSON.stringify(allReadings));
        }

        const allRisks: RiskAssessment[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.RISK_ASSESSMENTS) || '[]');
        let risksChanged = false;
        for (const rk of allRisks) {
          if (rk.userId === oldId) {
            rk.userId = fbUid;
            risksChanged = true;
          }
        }
        if (risksChanged) {
          localStorage.setItem(STORAGE_KEYS.RISK_ASSESSMENTS, JSON.stringify(allRisks));
        }

        const oldUnit = localStorage.getItem(`preferred_glucose_unit_${oldId}`);
        if (oldUnit && !localStorage.getItem(`preferred_glucose_unit_${fbUid}`)) {
          localStorage.setItem(`preferred_glucose_unit_${fbUid}`, oldUnit);
        }

        const oldChat = localStorage.getItem(`${STORAGE_KEYS.CHAT_MESSAGES}_${oldId}`);
        if (oldChat && !localStorage.getItem(`${STORAGE_KEYS.CHAT_MESSAGES}_${fbUid}`)) {
          localStorage.setItem(`${STORAGE_KEYS.CHAT_MESSAGES}_${fbUid}`, oldChat);
        }
      }

      // Reconcile cloud Firestore profile with local/server profile using latest updatedAt
      const cloudProfile = await FirebaseService.getUserProfile(fbUid).catch(() => null);
      const localUpdatedMs = Date.parse(baseUser.updatedAt || '') || 0;
      const cloudUpdatedMs = Date.parse(cloudProfile?.updatedAt || '') || 0;

      const reconciled: User = cloudProfile && cloudUpdatedMs >= localUpdatedMs
        ? {
            ...baseUser,
            ...cloudProfile,
            id: fbUid,
            email: baseUser.email.trim().toLowerCase(),
            role: baseUser.role, // Server/admin role remains authoritative
            emailVerified: true,
            updatedAt: new Date().toISOString()
          }
        : {
            ...baseUser,
            id: fbUid,
            emailVerified: true,
            updatedAt: new Date().toISOString()
          };

      await FirebaseService.saveUserProfile(reconciled).catch(() => {});
      this.upsertUserRecord(reconciled);

      // Push any local-only readings up to Firestore and refresh local cache from cloud
      const [cloudReadings, cloudRisks] = await Promise.all([
        FirebaseService.getReadings(fbUid).catch(() => []),
        FirebaseService.getRiskHistory(fbUid).catch(() => [])
      ]);

      const allLocalReadings: Reading[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.READINGS) || '[]');
      const userLocalReadings = allLocalReadings.filter(r => r.userId === fbUid);
      const cloudReadingIds = new Set(cloudReadings.map(r => r.id));
      const unsyncedReadings = userLocalReadings.filter(r => !cloudReadingIds.has(r.id));

      if (unsyncedReadings.length > 0) {
        await Promise.all(
          unsyncedReadings.map(r => FirebaseService.addReading(fbUid, r).catch(() => {}))
        );
      }

      this.cacheReadingsForUser(fbUid, [...cloudReadings, ...unsyncedReadings]);

      // Push any local-only risk assessments up to Firestore and refresh local cache
      const allLocalRisks: RiskAssessment[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.RISK_ASSESSMENTS) || '[]');
      const userLocalRisks = allLocalRisks.filter(r => r.userId === fbUid);
      const cloudRiskIds = new Set(cloudRisks.map(r => r.id));
      const unsyncedRisks = userLocalRisks.filter(r => !cloudRiskIds.has(r.id));

      if (unsyncedRisks.length > 0) {
        await Promise.all(
          unsyncedRisks.map(rk => FirebaseService.saveRiskAssessment(fbUid, rk).catch(() => {}))
        );
      }

      const otherUsersRisks = allLocalRisks.filter(r => r.userId !== fbUid);
      const mergedRiskMap = new Map<string, RiskAssessment>();
      for (const rk of [...cloudRisks, ...unsyncedRisks]) {
        if (rk.userId === fbUid) mergedRiskMap.set(rk.id, rk);
      }
      localStorage.setItem(
        STORAGE_KEYS.RISK_ASSESSMENTS,
        JSON.stringify([...otherUsersRisks, ...Array.from(mergedRiskMap.values())])
      );

      return reconciled;
    } catch {
      return baseUser;
    }
  }

  // Auth: Login (Server + Cloud Firebase Auth & Firestore + strict credential verification)
  static async login(email: string, pass: string): Promise<{ user: User; token: string; adminToken?: string | null }> {
    await new Promise(r => setTimeout(r, 200));
    const normalizedEmail = email.trim().toLowerCase();
    const users: User[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
    const credentials = JSON.parse(localStorage.getItem(STORAGE_KEYS.CREDENTIALS) || '{}');

    // 1. Server-verified fixed test account (test@omar.com — honors Admin promotion if promoted)
    if (normalizedEmail === 'test@omar.com') {
      const res = await fetch('/api/auth/test-user-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizedEmail, password: pass })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.user) {
        throw new Error(data.error || 'كلمة المرور غير صحيحة. يرجى المحاولة مرة أخرى.');
      }

      if (data.sessionToken) {
        this.serverSessionToken = data.sessionToken;
      }

      const existingIdx = users.findIndex(u => u.email.toLowerCase() === normalizedEmail);
      let syncedUser: User =
        existingIdx !== -1
          ? { ...users[existingIdx], emailVerified: true, role: data.user.role }
          : (data.user as User);

      syncedUser = await this.syncUserSessionWithFirebase(syncedUser, pass);
      this.upsertUserRecord(syncedUser);

      const token = `jwt_${syncedUser.id}_${Date.now()}`;
      this.setCurrentUser(syncedUser);
      return { user: syncedUser, token, adminToken: data.adminToken || null };
    }

    // 2. Try server registry + Firebase cloud verification (handles clickable link activation, promoted admins, and fresh cloud containers)
    try {
      const serverRes = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizedEmail, password: pass })
      });
      const serverData = await serverRes.json().catch(() => ({}));

      if (serverRes.ok && serverData.success && serverData.user) {
        if (serverData.sessionToken) {
          this.serverSessionToken = serverData.sessionToken;
        }

        const localIdx = users.findIndex(u => u.email.toLowerCase() === normalizedEmail);
        let mergedUser: User =
          localIdx !== -1
            ? { ...users[localIdx], ...serverData.user, role: serverData.user.role, emailVerified: true }
            : (serverData.user as User);

        mergedUser = await this.syncUserSessionWithFirebase(mergedUser, pass);
        this.upsertUserRecord(mergedUser);

        const token = `jwt_${mergedUser.id}_${Date.now()}`;
        this.setCurrentUser(mergedUser);
        return { user: mergedUser, token, adminToken: serverData.adminToken || null };
      }

      if (serverRes.status === 401) {
        throw new Error(serverData.error || 'كلمة المرور غير صحيحة. يرجى المحاولة مرة أخرى.');
      }

      if (serverRes.status === 403 && serverData.deleted) {
        throw new Error(serverData.error || 'تم حذف هذا الحساب من قِبل إدارة النظام.');
      }

      if (serverRes.status === 403 && serverData.code === 'EMAIL_NOT_VERIFIED') {
        let emailError: string | undefined;
        try {
          await this.resendVerificationCode(normalizedEmail);
        } catch (err: any) {
          emailError = err?.message || 'تعذر إرسال رابط ورمز التفعيل عبر البريد الإلكتروني.';
        }
        const unverifiedErr: any = new Error('EMAIL_NOT_VERIFIED');
        if (emailError) unverifiedErr.emailError = emailError;
        throw unverifiedErr;
      }
    } catch (err: any) {
      if (
        err?.message === 'EMAIL_NOT_VERIFIED' ||
        err?.message?.includes('كلمة المرور') ||
        err?.message?.includes('تم حذف هذا الحساب')
      ) {
        throw err;
      }
      // Fall through to direct Cloud Firebase Auth login
    }

    // 2.5 Cloud-first direct Firebase Auth + Firestore login (works on any device or stateless cloud deployment)
    try {
      const fbUser = await FirebaseService.signInWithEmailPassword(normalizedEmail, pass);
      if (fbUser) {
        // Block & purge accounts deleted by an admin in Cloud Firestore
        const isDeleted = await FirebaseService.isUserDeletedInCloud(fbUser.uid);
        if (isDeleted) {
          await FirebaseService.purgeCurrentDeletedAuthUser();
          throw new Error('تم حذف هذا الحساب من قِبل إدارة النظام.');
        }

        const cloudProfile = await FirebaseService.getUserProfile(fbUser.uid).catch(() => null);
        const isVerified = Boolean(fbUser.emailVerified || cloudProfile?.emailVerified);
        if (!isVerified) {
          let emailError: string | undefined;
          try {
            await this.resendVerificationCode(normalizedEmail);
          } catch (err: any) {
            emailError = err?.message || 'تعذر إرسال رابط ورمز التفعيل عبر البريد الإلكتروني.';
          }
          const unverifiedErr: any = new Error('EMAIL_NOT_VERIFIED');
          if (emailError) unverifiedErr.emailError = emailError;
          throw unverifiedErr;
        }

        // Check real Cloud Firestore /admins/{uid} promotion status and obtain a server Admin session token
        const isCloudAdmin = await FirebaseService.isCurrentUserCloudAdmin();
        let exchangedAdminToken: string | null = null;
        if (isCloudAdmin) {
          try {
            const fbIdToken = await fbUser.getIdToken();
            const exRes = await fetch('/api/admin/exchange-firebase-token', {
              method: 'POST',
              headers: { Authorization: `Bearer ${fbIdToken}` }
            });
            const exData = await exRes.json().catch(() => ({}));
            if (exRes.ok && exData.isAdmin && exData.adminToken) {
              exchangedAdminToken = exData.adminToken;
            }
          } catch {
            // Non-fatal
          }
        }

        const nowIso = new Date().toISOString();
        const baseCloudUser: User = {
          id: fbUser.uid,
          name: cloudProfile?.name || fbUser.displayName || normalizedEmail.split('@')[0],
          email: normalizedEmail,
          role: isCloudAdmin ? 'admin' : 'user',
          age: cloudProfile?.age ?? 30,
          height: cloudProfile?.height ?? 170,
          weight: cloudProfile?.weight ?? 70,
          familyHistory: cloudProfile?.familyHistory ?? false,
          physicalActivity: cloudProfile?.physicalActivity ?? 'moderate',
          smokingStatus: cloudProfile?.smokingStatus ?? 'never',
          preferredLanguage: cloudProfile?.preferredLanguage ?? 'ar',
          emailVerified: true,
          createdAt: cloudProfile?.createdAt || nowIso,
          updatedAt: cloudProfile?.updatedAt || nowIso
        };

        const syncedCloudUser = await this.syncUserSessionWithFirebase(baseCloudUser, pass);
        this.upsertUserRecord(syncedCloudUser);
        const token = `jwt_${syncedCloudUser.id}_${Date.now()}`;
        this.setCurrentUser(syncedCloudUser);
        return { user: syncedCloudUser, token, adminToken: exchangedAdminToken };
      }
    } catch (err: any) {
      if (err?.message === 'EMAIL_NOT_VERIFIED' || err?.message?.includes('تم حذف هذا الحساب')) {
        throw err;
      }
      const code = err?.code || '';
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        throw new Error('البريد الإلكتروني أو كلمة المرور غير صحيحة. يرجى التحقق من بياناتك والمحاولة مرة أخرى.');
      }
    }

    // 3. Fallback for legacy local-only accounts
    const found = users.find(u => u.email.toLowerCase() === normalizedEmail && !isDemoUserRecord(u));
    
    if (!found) {
      throw new Error('البريد الإلكتروني أو كلمة المرور غير صحيحة. يرجى التحقق من بياناتك أو إنشاء حساب جديد.');
    }

    if (!credentials[normalizedEmail] || credentials[normalizedEmail] !== pass) {
      throw new Error('كلمة المرور غير صحيحة. يرجى المحاولة مرة أخرى أو طلب استعادة كلمة المرور.');
    }

    if (!found.emailVerified) {
      // Check if user already clicked the activation link in their email
      const linkStatus = await EmailService.checkActivationStatus(found.email);
      if (linkStatus.activated) {
        found.emailVerified = true;
        found.updatedAt = new Date().toISOString();
        localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
      } else {
        let emailError: string | undefined;
        try {
          await this.resendVerificationCode(found.email);
        } catch (err: any) {
          emailError = err?.message || 'تعذر إرسال رمز التحقق عبر البريد الإلكتروني.';
        }
        const unverifiedErr: any = new Error('EMAIL_NOT_VERIFIED');
        if (emailError) {
          unverifiedErr.emailError = emailError;
        }
        throw unverifiedErr;
      }
    }
    
    const syncedLocal = await this.syncUserSessionWithFirebase(found, pass);
    this.upsertUserRecord(syncedLocal);
    const token = `jwt_${syncedLocal.id}_${Date.now()}`;
    this.setCurrentUser(syncedLocal);
    return { user: syncedLocal, token, adminToken: null };
  }

  // Auth: Simplified Register (Name + Email + Password; sends clickable activation link + 6-digit code)
  static async register(data: {
    name: string;
    email: string;
    password: string;
    age?: number;
    height?: number;
    weight?: number;
    familyHistory?: boolean;
    physicalActivity?: 'sedentary' | 'light' | 'moderate' | 'active';
    smokingStatus?: 'never' | 'former' | 'current';
    preferredLanguage?: 'en' | 'ar';
  }): Promise<{ user: User; token: string; requiresVerification: boolean }> {
    await new Promise(r => setTimeout(r, 250));
    const normalizedEmail = data.email.trim().toLowerCase();
    const users: User[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
    
    if (users.some(u => u.email.toLowerCase() === normalizedEmail && u.emailVerified)) {
      throw new Error('يوجد حساب مسجل بالفعل بهذا البريد الإلكتروني. يرجى تسجيل الدخول بدلاً من ذلك.');
    }

    const existingUnverifiedIdx = users.findIndex(u => u.email.toLowerCase() === normalizedEmail && !u.emailVerified);

    const newUser: User = {
      id: existingUnverifiedIdx !== -1
        ? users[existingUnverifiedIdx].id
        : `usr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: data.name.trim(),
      email: normalizedEmail,
      role: 'user',
      age: data.age ?? 30,
      height: data.height ?? 170,
      weight: data.weight ?? 70,
      familyHistory: data.familyHistory ?? false,
      physicalActivity: data.physicalActivity ?? 'moderate',
      smokingStatus: data.smokingStatus ?? 'never',
      preferredLanguage: data.preferredLanguage ?? 'ar',
      emailVerified: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // Dispatch activation email (Supabase Auth Email primary -> Resend / Gmail SMTP fallback)
    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
    const emailRes = await EmailService.sendVerificationCode(
      newUser.email,
      newUser.name,
      verificationCode,
      data.password,
      false
    );
    if (!emailRes || !emailRes.success) {
      throw new Error(
        emailRes?.error ||
          'تعذر إرسال رسالة التفعيل إلى بريدك الإلكتروني. يرجى التأكد من إعدادات Supabase أو خادم البريد والمحاولة مرة أخرى.'
      );
    }

    if (emailRes.autoConfirmed) {
      newUser.emailVerified = true;
    }

    const activeCode = emailRes.code ? emailRes.code.toString().trim() : verificationCode;

    if (existingUnverifiedIdx !== -1) {
      users[existingUnverifiedIdx] = newUser;
    } else {
      users.push(newUser);
    }
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));

    // Hold password only in memory during the registration -> email verification handshake
    this.pendingPasswords.set(normalizedEmail, data.password);

    const codes = JSON.parse(localStorage.getItem(STORAGE_KEYS.VERIFICATION_CODES) || '{}');
    codes[normalizedEmail] = {
      code: activeCode,
      createdAt: Date.now()
    };
    localStorage.setItem(STORAGE_KEYS.VERIFICATION_CODES, JSON.stringify(codes));

    // Also register securely on server so activation link, login, and admin user management stay in sync
    try {
      const regRes = await fetch('/api/auth/register-record', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: newUser.id,
          name: newUser.name,
          email: newUser.email,
          password: data.password,
          preferredLanguage: newUser.preferredLanguage
        })
      });
      if (regRes.status === 409) {
        const regErr = await regRes.json().catch(() => ({}));
        throw new Error(regErr.error || 'يوجد حساب مسجل بالفعل بهذا البريد الإلكتروني. يرجى تسجيل الدخول بدلاً من ذلك.');
      }
    } catch (err: any) {
      if (err?.message?.includes('مسجل بالفعل')) throw err;
      // Local fallback already persisted
    }

    // User is NOT logged in until email activation succeeds (unless Supabase auto-confirmed)
    return { user: newUser, token: '', requiresVerification: !newUser.emailVerified };
  }

  // Check if user activated their account via the clickable link in their email
  static async checkEmailLinkActivation(email: string): Promise<{ activated: boolean; user?: User }> {
    const normalizedEmail = email.trim().toLowerCase();
    const status = await EmailService.checkActivationStatus(normalizedEmail);
    if (!status.activated) {
      return { activated: false };
    }

    const users: User[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
    const idx = users.findIndex(u => u.email.toLowerCase() === normalizedEmail);
    if (idx !== -1) {
      users[idx].emailVerified = true;
      users[idx].updatedAt = new Date().toISOString();
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));

      const codes = JSON.parse(localStorage.getItem(STORAGE_KEYS.VERIFICATION_CODES) || '{}');
      delete codes[normalizedEmail];
      localStorage.setItem(STORAGE_KEYS.VERIFICATION_CODES, JSON.stringify(codes));

      const pendingPass = this.pendingPasswords.get(normalizedEmail);
      const syncedUser = pendingPass
        ? await this.syncUserSessionWithFirebase(users[idx], pendingPass)
        : users[idx];
      if (pendingPass) {
        this.pendingPasswords.delete(normalizedEmail);
        this.upsertUserRecord(syncedUser);
      }

      return { activated: true, user: syncedUser };
    }
    return { activated: true };
  }

  // Verify registration code
  static async verifyEmailCode(email: string, code: string): Promise<{ success: boolean; user: User }> {
    const normalizedEmail = email.trim().toLowerCase();
    const cleanDigits = (val: string) => (val || '')
      .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString())
      .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d).toString())
      .replace(/\D/g, '')
      .trim();

    const inputCode = cleanDigits(code);
    const codes = JSON.parse(localStorage.getItem(STORAGE_KEYS.VERIFICATION_CODES) || '{}');
    const record = codes[normalizedEmail];
    const storedCode = record ? cleanDigits(record.code) : '';

    let isValid = Boolean(storedCode && storedCode === inputCode);

    // Always notify server check endpoint so server user registry is also marked emailVerified=true
    try {
      const verifyRes = await fetch('/api/email/check-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizedEmail, code: inputCode })
      });
      const json = await verifyRes.json();
      if (json && json.valid) {
        isValid = true;
      }
    } catch (checkErr) {
      console.warn('Verification server check warning:', checkErr);
    }

    if (!isValid) {
      throw new Error('رمز التحقق غير صحيح أو انتهت صلاحيته. يرجى التأكد من الرمز المدخل المكون من 6 أرقام أو الضغط على رابط التفعيل في البريد.');
    }

    const users: User[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
    const userIndex = users.findIndex(u => u.email.toLowerCase() === normalizedEmail);
    if (userIndex === -1) {
      throw new Error('لم يتم العثور على الحساب المطلوب.');
    }

    users[userIndex].emailVerified = true;
    users[userIndex].updatedAt = new Date().toISOString();
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));

    delete codes[normalizedEmail];
    localStorage.setItem(STORAGE_KEYS.VERIFICATION_CODES, JSON.stringify(codes));

    const credentials = JSON.parse(localStorage.getItem(STORAGE_KEYS.CREDENTIALS) || '{}');
    const savedPass = this.pendingPasswords.get(normalizedEmail) || credentials[normalizedEmail];
    const verifiedUser = await this.syncUserSessionWithFirebase(users[userIndex], savedPass);
    this.pendingPasswords.delete(normalizedEmail);
    this.upsertUserRecord(verifiedUser);
    this.setCurrentUser(verifiedUser);

    return { success: true, user: verifiedUser };
  }

  // Resend verification email (triggers Supabase /auth/v1/resend or SMTP fallback)
  static async resendVerificationCode(email: string): Promise<{ success: boolean }> {
    const normalizedEmail = email.trim().toLowerCase();
    const users: User[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
    const credentials = JSON.parse(localStorage.getItem(STORAGE_KEYS.CREDENTIALS) || '{}');
    const user = users.find(u => u.email.toLowerCase() === normalizedEmail);
    const displayName = user?.name || normalizedEmail.split('@')[0];

    const newCode = Math.floor(100000 + Math.random() * 900000).toString();
    const emailRes = await EmailService.sendVerificationCode(
      normalizedEmail,
      displayName,
      newCode,
      this.pendingPasswords.get(normalizedEmail) || credentials[normalizedEmail],
      true
    );
    if (!emailRes || !emailRes.success) {
      throw new Error(
        emailRes?.error ||
          'تعذر إعادة إرسال رابط التفعيل إلى بريدك الإلكتروني. يرجى التأكد من صلاحية إعدادات البريد.'
      );
    }

    const activeCode = emailRes.code ? emailRes.code.toString().trim() : newCode;

    const codes = JSON.parse(localStorage.getItem(STORAGE_KEYS.VERIFICATION_CODES) || '{}');
    codes[normalizedEmail] = {
      code: activeCode,
      createdAt: Date.now()
    };
    localStorage.setItem(STORAGE_KEYS.VERIFICATION_CODES, JSON.stringify(codes));

    return { success: true };
  }

  // Request password reset
  static async requestPasswordReset(email: string): Promise<{ success: boolean }> {
    const normalizedEmail = email.trim().toLowerCase();
    const users: User[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
    const user = users.find(u => u.email.toLowerCase() === normalizedEmail);
    if (!user) {
      throw new Error('لم يتم العثور على أي حساب مسجل بهذا البريد الإلكتروني.');
    }

    const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
    let activeCode = resetCode;
    const emailRes = await EmailService.sendPasswordResetCode(user.email, user.name, resetCode);
    if (!emailRes.success && emailRes.error) {
      throw new Error(`تعذر إرسال رسالة الاستعادة: ${emailRes.error}`);
    }
    if (emailRes.code) {
      activeCode = emailRes.code.toString().trim();
    }

    const resets = JSON.parse(localStorage.getItem(STORAGE_KEYS.RESET_CODES) || '{}');
    resets[normalizedEmail] = {
      code: activeCode,
      createdAt: Date.now()
    };
    localStorage.setItem(STORAGE_KEYS.RESET_CODES, JSON.stringify(resets));

    return { success: true };
  }

  // Confirm password reset (updates server scrypt password hash using verified 6-digit code)
  static async confirmPasswordReset(email: string, code: string, newPassword: string): Promise<{ success: boolean }> {
    const normalizedEmail = email.trim().toLowerCase();
    const cleanDigits = (val: string) => (val || '')
      .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString())
      .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d).toString())
      .replace(/\D/g, '')
      .trim();

    const inputCode = cleanDigits(code);
    if (!newPassword || newPassword.length < 8) {
      throw new Error('يجب ألا تقل كلمة المرور الجديدة عن 8 أحرف.');
    }

    const resets = JSON.parse(localStorage.getItem(STORAGE_KEYS.RESET_CODES) || '{}');
    const record = resets[normalizedEmail];
    const storedCode = record ? cleanDigits(record.code) : '';

    let isValid = Boolean(storedCode && storedCode === inputCode);

    // Verify & apply password reset directly on server so scrypt hash stays authoritative
    try {
      const resetRes = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizedEmail, code: inputCode, newPassword })
      });
      const resetJson = await resetRes.json().catch(() => ({}));
      if (resetRes.ok && resetJson.success) {
        isValid = true;
      } else if (resetRes.status === 400 && !isValid) {
        throw new Error(resetJson.error || 'رمز إعادة التعيين غير صحيح أو انتهت صلاحيته. يرجى طلب رمز جديد.');
      }
    } catch (resetErr: any) {
      if (resetErr?.message?.includes('رمز إعادة التعيين')) throw resetErr;
      console.warn('Server password reset warning:', resetErr);
    }

    if (!isValid) {
      throw new Error('رمز إعادة التعيين غير صحيح أو انتهت صلاحيته. يرجى طلب رمز جديد.');
    }

    // Remove any legacy plaintext credential entry
    const credentials = JSON.parse(localStorage.getItem(STORAGE_KEYS.CREDENTIALS) || '{}');
    if (credentials[normalizedEmail]) {
      delete credentials[normalizedEmail];
      localStorage.setItem(STORAGE_KEYS.CREDENTIALS, JSON.stringify(credentials));
    }

    delete resets[normalizedEmail];
    localStorage.setItem(STORAGE_KEYS.RESET_CODES, JSON.stringify(resets));

    return { success: true };
  }

  // Change password for authenticated user (verifies current password & owner bearer token)
  static async changePassword(email: string, currentPassword: string, newPassword: string): Promise<void> {
    const current = this.getCurrentUser();
    const normalizedEmail = email.trim().toLowerCase();
    if (!current || (current.email.trim().toLowerCase() !== normalizedEmail && current.role !== 'admin')) {
      throw new Error('غير مصرح بتغيير كلمة المرور لحساب آخر.');
    }
    if (!currentPassword) {
      throw new Error('يرجى إدخال كلمة المرور الحالية.');
    }
    if (!newPassword || newPassword.length < 8) {
      throw new Error('يجب ألا تقل كلمة المرور الجديدة عن 8 أحرف.');
    }

    const credentials = JSON.parse(localStorage.getItem(STORAGE_KEYS.CREDENTIALS) || '{}');
    if (credentials[normalizedEmail] && credentials[normalizedEmail] !== currentPassword) {
      throw new Error('كلمة المرور الحالية غير صحيحة.');
    }

    const authHeaders = await this.getAuthBearerHeader();
    try {
      const syncRes = await fetch('/api/auth/sync-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          oldEmail: normalizedEmail,
          currentPassword,
          newPassword
        })
      });
      const syncData = await syncRes.json().catch(() => ({}));
      if (syncRes.status === 401 || syncRes.status === 403) {
        throw new Error(syncData.error || 'كلمة المرور الحالية غير صحيحة.');
      }
      if (syncRes.ok && syncData.sessionToken) {
        this.serverSessionToken = syncData.sessionToken;
      }
    } catch (err: any) {
      if (err?.message?.includes('كلمة المرور') || err?.message?.includes('غير مصرح')) {
        throw err;
      }
    }

    await FirebaseService.syncPasswordChange(newPassword);

    if (credentials[normalizedEmail]) {
      delete credentials[normalizedEmail];
      localStorage.setItem(STORAGE_KEYS.CREDENTIALS, JSON.stringify(credentials));
    }
  }

  // =========================================================================
  // Readings CRUD (Strictly Per-User Isolated)
  // =========================================================================
  static async getReadings(userId?: string): Promise<Reading[]> {
    const current = this.getCurrentUser();
    if (!current) return [];
    const targetUserId = userId || current.id;
    if (!targetUserId || DEMO_USER_IDS.has(targetUserId)) return [];
    if (targetUserId !== current.id && current.role !== 'admin') return [];

    const allLocal: Reading[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.READINGS) || '[]');
    const localForUser = allLocal.filter(r => r.userId === targetUserId);

    // For Firebase-authenticated users, Firestore is the source of truth + syncs any offline local logs
    if (FirebaseService.isFirebaseAuthenticatedUser(targetUserId)) {
      try {
        const fbReadings = await FirebaseService.getReadings(targetUserId);
        const fbIds = new Set(fbReadings.map(r => r.id));
        const unsyncedLocal = localForUser.filter(r => !fbIds.has(r.id));

        if (unsyncedLocal.length > 0) {
          await Promise.all(
            unsyncedLocal.map(r => FirebaseService.addReading(targetUserId, r).catch(() => {}))
          );
        }

        const merged = [...fbReadings, ...unsyncedLocal]
          .filter(r => r.userId === targetUserId)
          .sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime());

        this.cacheReadingsForUser(targetUserId, merged);
        return merged;
      } catch {
        // Fall through to strictly-filtered local storage on network failure
      }
    }

    return localForUser.sort(
      (a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime()
    );
  }

  static async addReading(data: {
    glucoseValue: number;
    displayUnit: 'mg/dL' | 'mmol/L';
    measurementTiming: Reading['measurementTiming'];
    recordedAt: string;
    weight?: number;
    sleepHours?: number;
    stressLevel?: 'low' | 'moderate' | 'high';
    notes?: string;
  }): Promise<Reading> {
    const currentUser = this.getCurrentUser();
    if (!currentUser) throw new Error('Unauthenticated user. Please sign in.');

    const normalizedMgDl = data.displayUnit === 'mmol/L'
      ? convertGlucose(data.glucoseValue, 'mmol/L', 'mg/dL')
      : Number(data.glucoseValue);

    const interpretation = interpretGlucoseReading(normalizedMgDl, data.measurementTiming);

    const newReading: Reading = {
      id: `rd_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      userId: currentUser.id,
      glucoseValue: normalizedMgDl,
      displayUnit: data.displayUnit,
      measurementTiming: data.measurementTiming,
      recordedAt: data.recordedAt || new Date().toISOString(),
      weight: data.weight,
      sleepHours: data.sleepHours,
      stressLevel: data.stressLevel,
      notes: data.notes,
      interpretation: {
        category: interpretation.category,
        summary: interpretation.summary,
        advice: interpretation.advice,
        isConcerning: interpretation.isConcerning
      },
      createdAt: new Date().toISOString()
    };

    try {
      await FirebaseService.addReading(currentUser.id, newReading);
    } catch {
      // Local fallback
    }

    const all: Reading[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.READINGS) || '[]');
    all.push(newReading);
    localStorage.setItem(STORAGE_KEYS.READINGS, JSON.stringify(all));

    return newReading;
  }

  static async updateReading(id: string, updates: Partial<Reading>): Promise<Reading> {
    const currentUser = this.getCurrentUser();
    if (!currentUser) throw new Error('Unauthenticated user.');

    const all: Reading[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.READINGS) || '[]');
    let index = all.findIndex(r => r.id === id);
    let existingRecord: Reading | null = index !== -1 ? all[index] : null;

    // If not in local cache yet (e.g., synced from another device), load directly from Firestore
    if (!existingRecord && FirebaseService.isFirebaseAuthenticatedUser(currentUser.id)) {
      existingRecord = await FirebaseService.getReading(currentUser.id, id).catch(() => null);
    }
    if (!existingRecord) throw new Error('Reading not found');

    const ownerUserId = existingRecord.userId;
    if (ownerUserId !== currentUser.id && currentUser.role !== 'admin') {
      throw new Error('Unauthorized to modify this reading');
    }

    // Never allow changing ownership
    const safeUpdates: Partial<Reading> = { ...updates, userId: ownerUserId };

    if (safeUpdates.glucoseValue !== undefined || safeUpdates.measurementTiming !== undefined) {
      const val = safeUpdates.glucoseValue ?? existingRecord.glucoseValue;
      const timing = safeUpdates.measurementTiming ?? existingRecord.measurementTiming;
      const interp = interpretGlucoseReading(val, timing);
      safeUpdates.interpretation = {
        category: interp.category,
        summary: interp.summary,
        advice: interp.advice,
        isConcerning: interp.isConcerning
      };
    }

    const updatedRecord: Reading = { ...existingRecord, ...safeUpdates };

    if (index !== -1) {
      all[index] = updatedRecord;
    } else {
      all.push(updatedRecord);
    }
    localStorage.setItem(STORAGE_KEYS.READINGS, JSON.stringify(all));

    try {
      await FirebaseService.addReading(ownerUserId, updatedRecord);
    } catch {
      // Fallback
    }

    return updatedRecord;
  }

  static async deleteReading(id: string): Promise<void> {
    const currentUser = this.getCurrentUser();
    if (!currentUser) throw new Error('Unauthenticated user.');

    const all: Reading[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.READINGS) || '[]');
    const item = all.find(r => r.id === id);
    const ownerUserId = item ? item.userId : currentUser.id;

    if (item && item.userId !== currentUser.id && currentUser.role !== 'admin') {
      throw new Error('Unauthorized to delete this record');
    }

    try {
      await FirebaseService.deleteReading(ownerUserId, id);
    } catch {
      // Fallback
    }

    const filtered = all.filter(r => !(r.id === id && r.userId === ownerUserId));
    localStorage.setItem(STORAGE_KEYS.READINGS, JSON.stringify(filtered));
  }

  // =========================================================================
  // Risk Assessments (Strictly Per-User Isolated + Live Trained ML Model)
  // =========================================================================
  static async calculateRisk(input: MLPredictionInput): Promise<RiskAssessment> {
    const user = this.getCurrentUser();
    if (!user) throw new Error('User required for assessment');

    // Use live trained model API if trained, otherwise baseline estimator
    const assessment = await predictRiskWithLiveModel(input, user.id);
    await this.saveRiskAssessment(assessment);
    return assessment;
  }

  static async saveRiskAssessment(assessment: RiskAssessment): Promise<void> {
    if (!assessment.userId || DEMO_USER_IDS.has(assessment.userId)) return;

    try {
      await FirebaseService.saveRiskAssessment(assessment.userId, assessment);
    } catch {
      // Fallback
    }

    const list: RiskAssessment[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.RISK_ASSESSMENTS) || '[]');
    list.unshift(assessment);
    localStorage.setItem(STORAGE_KEYS.RISK_ASSESSMENTS, JSON.stringify(list));
  }

  static async getLatestRiskAssessment(userId?: string): Promise<RiskAssessment | null> {
    const current = this.getCurrentUser();
    if (!current) return null;
    const target = userId || current.id;
    if (!target || DEMO_USER_IDS.has(target)) return null;
    if (target !== current.id && current.role !== 'admin') return null;

    if (FirebaseService.isFirebaseAuthenticatedUser(target)) {
      try {
        const fbRisk = await FirebaseService.getLatestRiskAssessment(target);
        return fbRisk;
      } catch {
        // Fall through to strictly-filtered local storage
      }
    }

    const list: RiskAssessment[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.RISK_ASSESSMENTS) || '[]');
    const userRisks = list
      .filter(r => r.userId === target)
      .sort((a, b) => new Date(b.assessmentTimestamp).getTime() - new Date(a.assessmentTimestamp).getTime());
    return userRisks[0] || null;
  }

  static async getRiskHistory(userId?: string): Promise<RiskAssessment[]> {
    const current = this.getCurrentUser();
    if (!current) return [];
    const target = userId || current.id;
    if (!target || DEMO_USER_IDS.has(target)) return [];
    if (target !== current.id && current.role !== 'admin') return [];

    if (FirebaseService.isFirebaseAuthenticatedUser(target)) {
      try {
        return await FirebaseService.getRiskHistory(target);
      } catch {
        // Fall through
      }
    }

    const list: RiskAssessment[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.RISK_ASSESSMENTS) || '[]');
    return list
      .filter(r => r.userId === target)
      .sort((a, b) => new Date(b.assessmentTimestamp).getTime() - new Date(a.assessmentTimestamp).getTime());
  }

  // =========================================================================
  // Per-User Chat History Helpers
  // =========================================================================
  static getUserChatMessages(userId?: string): ChatMessage[] {
    const current = this.getCurrentUser();
    if (!current) return [];
    const target = userId || current.id;
    if (!target || (target !== current.id && current.role !== 'admin')) return [];
    try {
      const raw = localStorage.getItem(`${STORAGE_KEYS.CHAT_MESSAGES}_${target}`);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  static saveUserChatMessages(userId: string, messages: ChatMessage[]): void {
    const current = this.getCurrentUser();
    if (!current || !userId || (userId !== current.id && current.role !== 'admin')) return;
    localStorage.setItem(`${STORAGE_KEYS.CHAT_MESSAGES}_${userId}`, JSON.stringify(messages.slice(-100)));
  }

  // Meal Recommendations
  static async getMealRecommendations(): Promise<MealRecommendation[]> {
    return MEAL_RECOMMENDATIONS;
  }

  // Emergency & Chatbot
  static async getEmergencyFlows(): Promise<EmergencyActionFlow[]> {
    return EMERGENCY_FLOWS;
  }

  static async sendChatMessage(userQuery: string, lang: 'en' | 'ar'): Promise<ChatMessage> {
    await new Promise(r => setTimeout(r, 250));
    const q = userQuery.toLowerCase().trim();
    const isAr = lang === 'ar';

    if (q.includes('emergency') || q.includes('faint') || q.includes('unconscious') || 
        q.includes('طوارئ') || q.includes('إغماء') || q.includes('تشنج') || q.includes('إسعاف')) {
      return {
        id: `msg_${Date.now()}`,
        sender: 'assistant',
        content: isAr
          ? '🚨 تنبيه طوارئ فوري (مصر): إذا كان الشخص فاقداً للوعي أو غير قادر على البلع، اتصل بالإسعاف المصري (123) أو الرعاية الحرجة والطوارئ (137) فوراً ولا تضع أي طعام أو شراب في فمه. للاستفسارات الطبية العاجلة اتصل بخط وزارة الصحة (105). إذا كان الشخص واعياً ويعاني من هبوط السكر، اتبع قاعدة الـ 15 بتناول نصف كوب عصير أو ملعقة سكر في ماء.'
          : '🚨 IMMEDIATE EGYPT EMERGENCY NOTICE: If someone is unconscious, seizing, or unable to swallow, call Egyptian Ambulance (123) or Critical Care (137) IMMEDIATELY (Ministry of Health hotline: 105). Never place food or liquid in an unconscious person\'s mouth. If awake with low blood sugar, follow the Rule of 15 (half cup fruit juice or 3-4 glucose tablets).',
        timestamp: new Date().toISOString(),
        isEmergencyAlert: true,
        quickActions: [
          { label: isAr ? 'بروتوكول هبوط السكر' : 'Low Sugar Protocol', action: 'show_hypo' },
          { label: isAr ? 'بروتوكول ارتفاع السكر' : 'High Sugar Protocol', action: 'show_hyper' }
        ]
      };
    }

    if (q.includes('last reading') || q.includes('recent') || q.includes('آخر قراءة') || q.includes('قراءتي')) {
      const readings = await this.getReadings();
      if (readings.length === 0) {
        return {
          id: `msg_${Date.now()}`,
          sender: 'assistant',
          content: isAr 
            ? 'لم تسجل أي قراءات حتى الآن. يمكنك النقر على زر "تسجيل قراءة جديدة" أعلاه لبدء المتابعة.'
            : 'You haven\'t logged any glucose readings yet. Click "Log Glucose" to record your first measurement.',
          timestamp: new Date().toISOString()
        };
      }
      const last = readings[0];
      const dateFormatted = new Date(last.recordedAt).toLocaleString();
      return {
        id: `msg_${Date.now()}`,
        sender: 'assistant',
        content: isAr
          ? `آخر قراءة مسجلة لك كانت ${last.glucoseValue} ملغ/دسل في تاريخ ${dateFormatted} (${last.measurementTiming}). التصنيف: ${last.interpretation.summary}`
          : `Your most recent recorded blood glucose was ${last.glucoseValue} mg/dL on ${dateFormatted} (${last.measurementTiming.replace('_', ' ')}). Interpretation: ${last.interpretation.summary}`,
        timestamp: new Date().toISOString()
      };
    }

    if (q.includes('meal') || q.includes('eat') || q.includes('breakfast') || q.includes('وجبة') || q.includes('طعام') || q.includes('أكل') || q.includes('غداء')) {
      return {
        id: `msg_${Date.now()}`,
        sender: 'assistant',
        content: isAr
          ? 'للحفاظ على سكر دم مستقر، نوصي باتباع قاعدة الطبق الصحي: نصف الطبق خضار وسلطة خضراء غنية بالألياف، ربع الطبق بروتين صافٍ (كالدجاج المشوي أو البيض أو السمك)، وربع الطبق نشويات معقدة منخفضة المؤشر الجلايسيمي (كالفول المدمس أو العدس أو الكينوا).'
          : 'To maintain stable glucose curves, we recommend the healthy plate method: 1/2 plate fresh greens and non-starchy vegetables, 1/4 plate lean protein (grilled fish, poultry, or eggs), and 1/4 plate low-GI complex carbohydrates (fava beans, lentils, or quinoa).',
        timestamp: new Date().toISOString(),
        quickActions: [
          { label: isAr ? 'استعراض خطة الوجبات' : 'View Meal Planner', action: 'go_meals' }
        ]
      };
    }

    if (q.includes('about') || q.includes('project') || q.includes('university') || q.includes('عن المشروع') || q.includes('مشروع التخرج')) {
      return {
        id: `msg_${Date.now()}`,
        sender: 'assistant',
        content: isAr
          ? 'هذا النظام يدمج بين خوارزميات تعلم الآلة (Random Forest) لتقدير احتمالية الإصابة بالسكري، والتحليل الزمني لقراءات سكر الدم، والدعم التغذوي، وإرشادات الطوارئ السريرية. المنصة مخصصة للأغراض التثقيفية والإدارة الذاتية فقط.'
          : 'This system combines a Random Forest machine learning classifier for diabetes risk estimation, longitudinal blood sugar analytics, culturally adaptable nutrition guidance, and emergency guidance. It is designed solely for educational and self-monitoring purposes.',
        timestamp: new Date().toISOString()
      };
    }

    return {
      id: `msg_${Date.now()}`,
      sender: 'assistant',
      content: isAr
        ? 'أهلاً بك! أنا مساعدك الصحي الذكي. يمكنك الاستفسار عن قراءات سكر الدم، أو إرشادات الطوارئ لحالات الهبوط والارتفاع، أو خيارات الوجبات المتوازنة، أو نصائح التمارين الرياضية.'
        : 'Hello! I am your Health Assistant. You can ask me about your recent readings, safe emergency steps for hypoglycemia or hyperglycemia, balanced meal options, or physical exercise tips.',
      timestamp: new Date().toISOString(),
      quickActions: [
        { label: isAr ? 'إرشادات الطوارئ' : 'Emergency Protocols', action: 'show_emergency' },
        { label: isAr ? 'آخر قراءة' : 'Last Reading', action: 'ask_last_reading' },
        { label: isAr ? 'أفكار وجبات' : 'Meal Ideas', action: 'go_meals' }
      ]
    };
  }

  // Articles & Tips
  static async getArticles(): Promise<HealthArticle[]> {
    const raw = localStorage.getItem(STORAGE_KEYS.ARTICLES);
    return raw ? JSON.parse(raw) : HEALTH_ARTICLES;
  }

  static async getArticleById(id: string): Promise<HealthArticle | null> {
    const list = await this.getArticles();
    return list.find(a => a.id === id) || null;
  }

  static async getDailyTips(): Promise<DailyTip[]> {
    const raw = localStorage.getItem(STORAGE_KEYS.TIPS);
    return raw ? JSON.parse(raw) : DAILY_TIPS;
  }

  static async getActiveDailyTip(): Promise<DailyTip> {
    const list = await this.getDailyTips();
    const active = list.filter(t => t.activeStatus);
    if (active.length === 0) return DAILY_TIPS[0];
    const day = new Date().getDate();
    return active[day % active.length];
  }

  // =========================================================================
  // Admin APIs (Real Cloud Firestore + Server Sync + Full CRUD)
  // =========================================================================
  static async getAdminUsers(adminToken?: string | null): Promise<User[]> {
    const localUsers: User[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]')
      .filter((u: User) => !isDemoUserRecord(u));

    let fbUsers: User[] = [];
    try {
      fbUsers = await FirebaseService.getAllUsers();
    } catch {
      // Non-Firebase fallback
    }

    let serverUsers: User[] = [];
    let promotedSet = new Set<string>();
    let demotedSet = new Set<string>();
    let deletedSet = new Set<string>();
    try {
      const headers: Record<string, string> = {};
      if (adminToken) {
        headers['Authorization'] = `Bearer ${adminToken}`;
      } else {
        const idToken = await FirebaseService.getCurrentIdToken();
        if (idToken) headers['Authorization'] = `Bearer ${idToken}`;
      }
      if (headers['Authorization']) {
        const res = await fetch('/api/admin/users', { headers });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data?.users)) {
            serverUsers = data.users as User[];
          }
          if (Array.isArray(data?.promotedAdmins)) {
            promotedSet = new Set(data.promotedAdmins.map((e: string) => e.trim().toLowerCase()));
          }
          if (Array.isArray(data?.demotedAdmins)) {
            demotedSet = new Set(data.demotedAdmins.map((e: string) => e.trim().toLowerCase()));
          }
          if (Array.isArray(data?.deletedUsers)) {
            deletedSet = new Set(data.deletedUsers.map((e: string) => e.trim().toLowerCase()));
          }
        }
      }
    } catch {
      // Fallback to Cloud Firestore + local
    }

    const isDeletedRecord = (u: { id?: string; email?: string }) => {
      const emailKey = (u.email || '').trim().toLowerCase();
      const idKey = (u.id || '').trim().toLowerCase();
      return (emailKey && deletedSet.has(emailKey)) || (idKey && deletedSet.has(idKey));
    };

    const resolveEffectiveRole = (emailKey: string, candidateRole?: 'admin' | 'user', fromCloud = false): 'admin' | 'user' => {
      if (emailKey === 'admin@omar.com') return 'admin';
      // Explicit server promotion / demotion takes priority for immediate feedback
      if (promotedSet.has(emailKey) && !demotedSet.has(emailKey)) return 'admin';
      if (demotedSet.has(emailKey) && !promotedSet.has(emailKey)) {
        // Only treat as admin if Cloud Firestore explicitly re-promoted them
        return fromCloud && candidateRole === 'admin' ? 'admin' : 'user';
      }
      if (fromCloud) {
        return candidateRole === 'admin' ? 'admin' : 'user';
      }
      return candidateRole === 'admin' ? 'admin' : 'user';
    };

    // Always ensure core system accounts appear unless explicitly deleted
    const now = new Date().toISOString();
    const defaultFixed: User[] = [
      {
        id: 'Iilw69fCX9QEJxJc3wXf5vKUmBj2',
        name: 'مدير النظام (الحساب الرئيسي)',
        email: 'admin@omar.com',
        role: 'admin',
        age: 30,
        height: 175,
        weight: 75,
        familyHistory: false,
        physicalActivity: 'moderate',
        smokingStatus: 'never',
        preferredLanguage: 'ar',
        emailVerified: true,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: now
      },
      {
        id: 'usr_test_omar',
        name: 'عمر (حساب اختبار ثابت)',
        email: 'test@omar.com',
        role: promotedSet.has('test@omar.com') && !demotedSet.has('test@omar.com') ? 'admin' : 'user',
        age: 30,
        height: 175,
        weight: 76,
        familyHistory: false,
        physicalActivity: 'moderate',
        smokingStatus: 'never',
        preferredLanguage: 'ar',
        emailVerified: true,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: now
      }
    ];

    // Merge cleanly by normalized email; ALWAYS preserve real Cloud Firestore UID & real cloud admin status
    const fbUidByEmail = new Map<string, string>();
    for (const f of fbUsers) {
      if (f.email && f.id) fbUidByEmail.set(f.email.trim().toLowerCase(), f.id);
    }

    const mergedByEmail = new Map<string, User>();
    for (const u of defaultFixed) {
      if (!isDeletedRecord(u)) mergedByEmail.set(u.email.toLowerCase(), u);
    }
    for (const u of localUsers) {
      if (isDeletedRecord(u)) continue;
      const key = u.email.trim().toLowerCase();
      if (!key) continue;
      mergedByEmail.set(key, {
        ...u,
        id: fbUidByEmail.get(key) || u.id,
        role: resolveEffectiveRole(key, u.role, false)
      });
    }
    for (const u of serverUsers) {
      if (isDeletedRecord(u)) continue;
      const key = u.email.trim().toLowerCase();
      if (!key) continue;
      const prev = mergedByEmail.get(key);
      mergedByEmail.set(key, {
        ...(prev || {}),
        ...u,
        id: fbUidByEmail.get(key) || u.id || prev?.id || `usr_${Date.now()}`,
        role: resolveEffectiveRole(key, u.role, false)
      });
    }
    // Cloud Firestore is authoritative for real profile name, real UID, and real /admins/{uid} promotion/demotion
    for (const u of fbUsers) {
      if (isDeletedRecord(u)) continue;
      const key = (u.email || '').trim().toLowerCase();
      if (!key) continue;
      const prev = mergedByEmail.get(key);
      mergedByEmail.set(key, {
        ...(prev || {}),
        ...u,
        id: u.id, // Real Cloud Firestore document UID
        role: resolveEffectiveRole(key, u.role, true)
      });
    }

    const sortedUsers = Array.from(mergedByEmail.values()).sort((a, b) => {
      const rank = (email: string) => {
        const e = email.toLowerCase();
        if (e === 'admin@omar.com') return 0;
        if (e === 'oa6265623@gmail.com') return 1;
        if (e === 'test@omar.com') return 2;
        return 3;
      };
      const diff = rank(a.email) - rank(b.email);
      if (diff !== 0) return diff;
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    });

    // Keep local cache synchronized so stale roles never bleed back into the UI
    try {
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(sortedUsers));
    } catch {
      // Ignore storage quota errors
    }

    return sortedUsers;
  }

  static async getAdminStats(adminToken?: string | null): Promise<{
    totalUsers: number;
    totalReadings: number;
    totalAssessments: number;
    activeArticles: number;
  }> {
    const users = await this.getAdminUsers(adminToken);
    const localReadings: Reading[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.READINGS) || '[]');
    const localRisks: RiskAssessment[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.RISK_ASSESSMENTS) || '[]');
    const articles = await this.getArticles();

    let totalReadings = localReadings.filter(r => !DEMO_USER_IDS.has(r.userId)).length;
    let totalAssessments = localRisks.filter(r => !DEMO_USER_IDS.has(r.userId)).length;

    try {
      const fbUsers = await FirebaseService.getAllUsers();
      if (fbUsers.length > 0) {
        const fbCounts = await Promise.all(
          fbUsers.map(async u => {
            const [rds, rsk] = await Promise.all([
              FirebaseService.getReadings(u.id).catch(() => []),
              FirebaseService.getRiskHistory(u.id).catch(() => [])
            ]);
            return { rds: rds.length, rsk: rsk.length };
          })
        );
        const fbTotalRds = fbCounts.reduce((s, c) => s + c.rds, 0);
        const fbTotalRsk = fbCounts.reduce((s, c) => s + c.rsk, 0);
        totalReadings = Math.max(totalReadings, fbTotalRds);
        totalAssessments = Math.max(totalAssessments, fbTotalRsk);
      }
    } catch {
      // Local counts already computed
    }

    return {
      totalUsers: users.length,
      totalReadings,
      totalAssessments,
      activeArticles: articles.length
    };
  }

  static async updateAdminUserRole(
    userId: string,
    role: 'user' | 'admin',
    email?: string,
    adminToken?: string | null,
    targetUser?: User
  ): Promise<void> {
    const current = this.getCurrentUser();
    if (!current || current.role !== 'admin') {
      throw new Error('غير مصرح: ترقية أو تنزيل الحسابات مقتصرة على الأدمن فقط.');
    }

    const users: User[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
    const target = targetUser || users.find(u => u.id === userId || (email && u.email.toLowerCase() === email.toLowerCase()));
    const targetEmail = (email || target?.email || '').trim().toLowerCase();
    if (role === 'user' && (targetEmail === 'admin@omar.com' || userId === 'Iilw69fCX9QEJxJc3wXf5vKUmBj2')) {
      throw new Error('حساب الأدمن الرئيسي (admin@omar.com) ثابت ومحمي ولا يمكن تنزيله إلى مستخدم عادي.');
    }
    const isSelfDemote =
      role === 'user' &&
      Boolean(
        current &&
          (current.id === userId || (targetEmail && current.email?.trim().toLowerCase() === targetEmail))
      );

    const syncServerRole = async () => {
      if (!targetEmail) return;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (adminToken) {
        headers['Authorization'] = `Bearer ${adminToken}`;
      } else {
        const idToken = await FirebaseService.getCurrentIdToken();
        if (idToken) headers['Authorization'] = `Bearer ${idToken}`;
      }

      const res = await fetch('/api/admin/users/role', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          email: targetEmail,
          role,
          userId,
          name: target?.name || ''
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'تعذر تحديث صلاحية المستخدم على الخادم.');
      }
    };

    const syncCloudRole = async () => {
      if (userId && !userId.startsWith('usr_test_')) {
        await FirebaseService.setUserAdminRole(userId, targetEmail, role, target);
      }
    };

    // When an admin demotes themselves, update the server BEFORE revoking their Cloud Firestore admin doc
    if (isSelfDemote) {
      await syncServerRole();
      await syncCloudRole();
    } else {
      await syncCloudRole();
      await syncServerRole();
    }

    // Sync local cache immediately
    const localIdx = users.findIndex(u => u.id === userId || (targetEmail && u.email.toLowerCase() === targetEmail));
    if (localIdx !== -1) {
      users[localIdx].role = role;
      users[localIdx].updatedAt = new Date().toISOString();
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
    }
  }

  static async updateAdminUserName(
    userId: string,
    newName: string,
    email?: string,
    adminToken?: string | null,
    targetUser?: User
  ): Promise<void> {
    const cleanName = newName.trim().slice(0, 100);
    if (!cleanName) {
      throw new Error('يرجى إدخال اسم صالح للمستخدم.');
    }

    const users: User[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
    const target = targetUser || users.find(u => u.id === userId || (email && u.email.toLowerCase() === email.toLowerCase()));
    const targetEmail = (email || target?.email || '').trim().toLowerCase();

    // 1. Update display name directly in Cloud Firestore `/users/{uid}`
    if (userId) {
      await FirebaseService.updateUserNameByAdmin(userId, cleanName, target);
    }

    // 2. Sync name update to Express server registry
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (adminToken) {
      headers['Authorization'] = `Bearer ${adminToken}`;
    } else {
      const idToken = await FirebaseService.getCurrentIdToken();
      if (idToken) headers['Authorization'] = `Bearer ${idToken}`;
    }

    const res = await fetch(`/api/admin/users/${encodeURIComponent(userId || targetEmail)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        id: userId,
        email: targetEmail,
        name: cleanName
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'تعذر تعديل اسم المستخدم على الخادم.');
    }

    // 3. Sync local cache
    const localIdx = users.findIndex(u => u.id === userId || (targetEmail && u.email.toLowerCase() === targetEmail));
    if (localIdx !== -1) {
      users[localIdx].name = cleanName;
      users[localIdx].updatedAt = new Date().toISOString();
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
    }
  }

  static async deleteAdminUser(userId: string, adminToken?: string | null, email?: string): Promise<void> {
    const users: User[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
    const target = users.find(u => u.id === userId || (email && u.email.toLowerCase() === email.toLowerCase()));
    const targetEmail = (email || target?.email || '').trim().toLowerCase();
    const current = this.getCurrentUser();
    const isDeletingSelf = Boolean(
      current &&
        (current.id === userId || (targetEmail && current.email?.trim().toLowerCase() === targetEmail))
    );

    const deleteFromCloud = async () => {
      if (userId && !userId.startsWith('usr_test_')) {
        await FirebaseService.deleteUserData(userId, targetEmail);
      }
    };

    const deleteFromServer = async () => {
      const headers: Record<string, string> = {};
      if (adminToken) {
        headers['Authorization'] = `Bearer ${adminToken}`;
      } else {
        const idToken = await FirebaseService.getCurrentIdToken();
        if (idToken) headers['Authorization'] = `Bearer ${idToken}`;
      }
      if (headers['Authorization']) {
        const queryStr = targetEmail ? `?email=${encodeURIComponent(targetEmail)}` : '';
        const delRes = await fetch(`/api/admin/users/${encodeURIComponent(userId || targetEmail)}${queryStr}`, {
          method: 'DELETE',
          headers
        });
        if (!delRes.ok) {
          const errData = await delRes.json().catch(() => ({}));
          throw new Error(errData.error || 'تعذر حذف الحساب من الخادم.');
        }
      }
    };

    // When an admin deletes themselves, remove on server BEFORE purging Cloud Firestore + Firebase Auth session
    if (isDeletingSelf) {
      await deleteFromServer();
      await deleteFromCloud();
    } else {
      await deleteFromCloud();
      await deleteFromServer();
    }

    // 3. Purge all local caches
    const filteredUsers = users.filter(u => u.id !== userId && (!targetEmail || u.email.toLowerCase() !== targetEmail));
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(filteredUsers));

    if (targetEmail) {
      const creds = JSON.parse(localStorage.getItem(STORAGE_KEYS.CREDENTIALS) || '{}');
      delete creds[targetEmail];
      localStorage.setItem(STORAGE_KEYS.CREDENTIALS, JSON.stringify(creds));

      const vCodes = JSON.parse(localStorage.getItem(STORAGE_KEYS.VERIFICATION_CODES) || '{}');
      delete vCodes[targetEmail];
      localStorage.setItem(STORAGE_KEYS.VERIFICATION_CODES, JSON.stringify(vCodes));

      const rCodes = JSON.parse(localStorage.getItem(STORAGE_KEYS.RESET_CODES) || '{}');
      delete rCodes[targetEmail];
      localStorage.setItem(STORAGE_KEYS.RESET_CODES, JSON.stringify(rCodes));
    }

    const readings: Reading[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.READINGS) || '[]');
    localStorage.setItem(STORAGE_KEYS.READINGS, JSON.stringify(readings.filter(r => r.userId !== userId)));

    const risks: RiskAssessment[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.RISK_ASSESSMENTS) || '[]');
    localStorage.setItem(STORAGE_KEYS.RISK_ASSESSMENTS, JSON.stringify(risks.filter(r => r.userId !== userId)));

    localStorage.removeItem(`${STORAGE_KEYS.CHAT_MESSAGES}_${userId}`);
    localStorage.removeItem(`preferred_glucose_unit_${userId}`);
  }

  /**
   * Clean Database for Production Launch:
   * Deletes all non-fixed registered user accounts, readings, and assessments while preserving
   * the Primary Admin and Fixed Test Account.
   */
  static async cleanDatabaseForProduction(keepCurrentUserId?: string, adminToken?: string | null): Promise<{
    deletedUsers: number;
    deletedReadings: number;
    deletedAssessments: number;
  }> {
    const allUsers = await this.getAdminUsers(adminToken);
    let deletedUsers = 0;

    for (const u of allUsers) {
      const emailLower = u.email.trim().toLowerCase();
      if (
        u.id === keepCurrentUserId ||
        u.id === 'admin_primary' ||
        u.id === 'Iilw69fCX9QEJxJc3wXf5vKUmBj2' ||
        u.id === 'usr_test_omar' ||
        emailLower === 'admin@omar.com' ||
        emailLower === 'oa6265623@gmail.com' ||
        emailLower === 'test@omar.com'
      ) {
        try {
          const rds = await FirebaseService.getReadings(u.id);
          await Promise.all(rds.map(r => FirebaseService.deleteReading(u.id, r.id)));
        } catch {
          // Ignore
        }
        continue;
      }
      await this.deleteAdminUser(u.id, adminToken, u.email);
      deletedUsers++;
    }

    const oldReadings: Reading[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.READINGS) || '[]');
    const oldRisks: RiskAssessment[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.RISK_ASSESSMENTS) || '[]');

    localStorage.setItem(STORAGE_KEYS.READINGS, JSON.stringify([]));
    localStorage.setItem(STORAGE_KEYS.RISK_ASSESSMENTS, JSON.stringify([]));
    localStorage.setItem(STORAGE_KEYS.VERIFICATION_CODES, JSON.stringify({}));
    localStorage.setItem(STORAGE_KEYS.RESET_CODES, JSON.stringify({}));

    if (keepCurrentUserId) {
      localStorage.removeItem(`${STORAGE_KEYS.CHAT_MESSAGES}_${keepCurrentUserId}`);
    }

    return {
      deletedUsers,
      deletedReadings: oldReadings.length,
      deletedAssessments: oldRisks.length
    };
  }

  static async updateEmergencyHotline(number: string): Promise<void> {
    localStorage.setItem(STORAGE_KEYS.EMERGENCY_HOTLINE, number);
  }

  static getEmergencyHotline(): string {
    const saved = localStorage.getItem(STORAGE_KEYS.EMERGENCY_HOTLINE);
    // Migrate legacy non-Egyptian default numbers automatically to Egypt Ambulance 123
    if (!saved || saved.includes('911') || saved.includes('997')) {
      return '123 (الإسعاف المصري)';
    }
    return saved;
  }

  // User Profile (Supports updating name, email, and biometrics — owner-verified & synced with server + Cloud Firestore)
  static async updateProfile(userId: string, updates: Partial<User>): Promise<User> {
    const current = this.getCurrentUser();
    if (!current || (current.id !== userId && current.role !== 'admin')) {
      throw new Error('غير مصرح بتعديل بيانات مستخدم آخر.');
    }

    const users: User[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
    const index = users.findIndex(u => u.id === userId);

    const baseUser = index !== -1 ? users[index] : current;
    if (!baseUser || baseUser.id !== userId) throw new Error('User not found');

    const oldEmail = baseUser.email.trim().toLowerCase();
    let nextEmail = oldEmail;

    if (typeof updates.email === 'string') {
      const candidate = updates.email.trim().toLowerCase();
      if (!candidate || !candidate.includes('@')) {
        throw new Error('يرجى إدخال بريد إلكتروني صحيح.');
      }
      if (candidate !== oldEmail) {
        if (oldEmail === 'admin@omar.com' || oldEmail === 'test@omar.com') {
          throw new Error('لا يمكن تغيير البريد الإلكتروني لحسابات النظام الثابتة.');
        }
        if (candidate === 'admin@omar.com' || candidate === 'test@omar.com') {
          throw new Error('هذا البريد محجوز لحسابات النظام.');
        }
        if (users.some(u => u.id !== userId && u.email.trim().toLowerCase() === candidate)) {
          throw new Error('هذا البريد الإلكتروني مستخدم بالفعل لحساب آخر.');
        }
        nextEmail = candidate;
      }
    }

    const updatedUser: User = {
      ...baseUser,
      ...updates,
      id: userId,
      email: nextEmail,
      role: baseUser.role, // Prevent privilege escalation via profile edit
      updatedAt: new Date().toISOString()
    };

    // Migrate local credentials map if email changed
    if (nextEmail !== oldEmail) {
      const credentials = JSON.parse(localStorage.getItem(STORAGE_KEYS.CREDENTIALS) || '{}');
      if (credentials[oldEmail]) {
        credentials[nextEmail] = credentials[oldEmail];
        delete credentials[oldEmail];
        localStorage.setItem(STORAGE_KEYS.CREDENTIALS, JSON.stringify(credentials));
      }
    }

    // Sync profile changes to server registry with owner Bearer authentication
    const authHeaders = await this.getAuthBearerHeader();
    try {
      const syncRes = await fetch('/api/auth/sync-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          oldEmail,
          email: nextEmail,
          name: updatedUser.name,
          age: updatedUser.age,
          height: updatedUser.height,
          weight: updatedUser.weight,
          familyHistory: updatedUser.familyHistory,
          physicalActivity: updatedUser.physicalActivity,
          smokingStatus: updatedUser.smokingStatus
        })
      });
      const syncData = await syncRes.json().catch(() => ({}));
      if (!syncRes.ok) {
        if (syncRes.status === 409) {
          throw new Error(syncData.error || 'هذا البريد الإلكتروني مستخدم بالفعل لحساب آخر.');
        }
        if (syncRes.status === 403) {
          throw new Error(syncData.error || 'غير مصرح بتعديل بيانات مستخدم آخر.');
        }
      } else if (syncData.sessionToken) {
        this.serverSessionToken = syncData.sessionToken;
      }
    } catch (err: any) {
      if (err?.message?.includes('مستخدم بالفعل') || err?.message?.includes('غير مصرح')) throw err;
    }

    if (index !== -1) {
      users[index] = updatedUser;
    } else {
      users.push(updatedUser);
    }
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));

    // Sync updated profile directly to Cloud Firestore when Firebase-authenticated
    try {
      await FirebaseService.saveUserProfile(updatedUser);
    } catch {
      // Non-blocking fallback for local-only sessions
    }

    if (current.id === userId) {
      this.setCurrentUser(updatedUser);
    }
    return updatedUser;
  }

  static async deleteUserAccount(userId: string): Promise<void> {
    const current = this.getCurrentUser();
    if (!current || (current.id !== userId && current.role !== 'admin')) {
      throw new Error('غير مصرح بحذف حساب مستخدم آخر.');
    }
    await this.deleteAdminUser(userId);
    if (current.id === userId) {
      this.setCurrentUser(null);
    }
  }
}

// Re-export helper for direct calculation fallback
export { calculateMLRiskScore };
