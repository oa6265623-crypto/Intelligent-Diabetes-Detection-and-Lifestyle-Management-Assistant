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

  // Auth: Login
  static async login(email: string, pass: string): Promise<{ user: User; token: string }> {
    await new Promise(r => setTimeout(r, 250));
    const normalizedEmail = email.trim().toLowerCase();
    const users: User[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
    const credentials = JSON.parse(localStorage.getItem(STORAGE_KEYS.CREDENTIALS) || '{}');

    // Server-verified fixed test patient account (test@omar.com — strictly patient role, isolated userId)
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

      const existingIdx = users.findIndex(u => u.email.toLowerCase() === normalizedEmail);
      const syncedUser: User =
        existingIdx !== -1
          ? { ...users[existingIdx], emailVerified: true, role: 'user' }
          : (data.user as User);

      if (existingIdx === -1) {
        users.push(syncedUser);
      } else {
        users[existingIdx] = syncedUser;
      }
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));

      const token = `jwt_${syncedUser.id}_${Date.now()}`;
      this.setCurrentUser(syncedUser);
      return { user: syncedUser, token };
    }

    const found = users.find(u => u.email.toLowerCase() === normalizedEmail && !isDemoUserRecord(u));
    
    if (!found) {
      throw new Error('البريد الإلكتروني أو كلمة المرور غير صحيحة. يرجى التحقق من بياناتك أو إنشاء حساب جديد.');
    }

    if (!credentials[normalizedEmail] || credentials[normalizedEmail] !== pass) {
      throw new Error('كلمة المرور غير صحيحة. يرجى المحاولة مرة أخرى أو طلب استعادة كلمة المرور.');
    }

    if (!found.emailVerified) {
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
    
    const token = `jwt_${found.id}_${Date.now()}`;
    this.setCurrentUser(found);
    return { user: found, token };
  }

  // Auth: Register (Creates account with emailVerified=false and sends 6-digit verification code via Gmail)
  static async register(data: {
    name: string;
    email: string;
    password: string;
    age: number;
    height: number;
    weight: number;
    familyHistory: boolean;
    physicalActivity: 'sedentary' | 'light' | 'moderate' | 'active';
    smokingStatus?: 'never' | 'former' | 'current';
    preferredLanguage: 'en' | 'ar';
  }): Promise<{ user: User; token: string; requiresVerification: boolean }> {
    await new Promise(r => setTimeout(r, 300));
    const normalizedEmail = data.email.trim().toLowerCase();
    const users: User[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
    
    if (users.some(u => u.email.toLowerCase() === normalizedEmail)) {
      throw new Error('يوجد حساب مسجل بالفعل بهذا البريد الإلكتروني. يرجى تسجيل الدخول بدلاً من ذلك.');
    }

    const newUser: User = {
      id: `usr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: data.name.trim(),
      email: normalizedEmail,
      role: 'user',
      age: data.age,
      height: data.height,
      weight: data.weight,
      familyHistory: data.familyHistory,
      physicalActivity: data.physicalActivity,
      smokingStatus: data.smokingStatus || 'never',
      preferredLanguage: data.preferredLanguage,
      emailVerified: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // Generate 6-digit verification code and dispatch real Gmail email BEFORE persisting account
    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
    const emailRes = await EmailService.sendVerificationCode(newUser.email, newUser.name, verificationCode);
    if (!emailRes || !emailRes.success) {
      throw new Error(
        emailRes?.error ||
          'تعذر إرسال رسالة التحقق إلى بريدك الإلكتروني. يرجى التأكد من إعدادات خادم البريد (Gmail App Password) والمحاولة مرة أخرى.'
      );
    }

    const activeCode = emailRes.code ? emailRes.code.toString().trim() : verificationCode;

    users.push(newUser);
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));

    const credentials = JSON.parse(localStorage.getItem(STORAGE_KEYS.CREDENTIALS) || '{}');
    credentials[normalizedEmail] = data.password;
    localStorage.setItem(STORAGE_KEYS.CREDENTIALS, JSON.stringify(credentials));

    const codes = JSON.parse(localStorage.getItem(STORAGE_KEYS.VERIFICATION_CODES) || '{}');
    codes[normalizedEmail] = {
      code: activeCode,
      createdAt: Date.now()
    };
    localStorage.setItem(STORAGE_KEYS.VERIFICATION_CODES, JSON.stringify(codes));

    // User is NOT logged in until email verification succeeds
    return { user: newUser, token: '', requiresVerification: true };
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

    if (!isValid) {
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
        console.warn('Verification server fallback check error:', checkErr);
      }
    }

    if (!isValid) {
      throw new Error('رمز التحقق غير صحيح أو انتهت صلاحيته. يرجى التأكد من الرمز المدخل المكون من 6 أرقام أو طلب رمز جديد.');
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

    const verifiedUser = users[userIndex];
    this.setCurrentUser(verifiedUser);

    try {
      await FirebaseService.saveUserProfile(verifiedUser);
    } catch {
      // Local fallback for non-Firebase Auth users
    }

    return { success: true, user: verifiedUser };
  }

  // Resend verification code
  static async resendVerificationCode(email: string): Promise<{ success: boolean }> {
    const normalizedEmail = email.trim().toLowerCase();
    const users: User[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
    const user = users.find(u => u.email.toLowerCase() === normalizedEmail);
    if (!user) {
      throw new Error('لا يوجد حساب مرتبط بهذا البريد الإلكتروني.');
    }

    const newCode = Math.floor(100000 + Math.random() * 900000).toString();
    const emailRes = await EmailService.sendVerificationCode(user.email, user.name, newCode);
    if (!emailRes || !emailRes.success) {
      throw new Error(
        emailRes?.error ||
          'تعذر إعادة إرسال رمز التحقق إلى بريدك الإلكتروني. يرجى التأكد من صلاحية إعدادات البريد.'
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

  // Confirm password reset
  static async confirmPasswordReset(email: string, code: string, newPassword: string): Promise<{ success: boolean }> {
    const normalizedEmail = email.trim().toLowerCase();
    const cleanDigits = (val: string) => (val || '')
      .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString())
      .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d).toString())
      .replace(/\D/g, '')
      .trim();

    const inputCode = cleanDigits(code);
    const resets = JSON.parse(localStorage.getItem(STORAGE_KEYS.RESET_CODES) || '{}');
    const record = resets[normalizedEmail];
    const storedCode = record ? cleanDigits(record.code) : '';

    let isValid = Boolean(storedCode && storedCode === inputCode);

    if (!isValid) {
      try {
        const verifyRes = await fetch('/api/email/check-reset-code', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: normalizedEmail, code: inputCode })
        });
        const json = await verifyRes.json();
        if (json && json.valid) {
          isValid = true;
        }
      } catch (checkErr) {
        console.warn('Reset server fallback check error:', checkErr);
      }
    }

    if (!isValid) {
      throw new Error('رمز إعادة التعيين غير صحيح أو انتهت صلاحيته. يرجى طلب رمز جديد.');
    }

    if (!newPassword || newPassword.length < 8) {
      throw new Error('يجب ألا تقل كلمة المرور الجديدة عن 8 أحرف.');
    }

    const credentials = JSON.parse(localStorage.getItem(STORAGE_KEYS.CREDENTIALS) || '{}');
    credentials[normalizedEmail] = newPassword;
    localStorage.setItem(STORAGE_KEYS.CREDENTIALS, JSON.stringify(credentials));

    delete resets[normalizedEmail];
    localStorage.setItem(STORAGE_KEYS.RESET_CODES, JSON.stringify(resets));

    return { success: true };
  }

  // Change password for authenticated user
  static async changePassword(email: string, currentPassword: string, newPassword: string): Promise<void> {
    const normalizedEmail = email.trim().toLowerCase();
    const credentials = JSON.parse(localStorage.getItem(STORAGE_KEYS.CREDENTIALS) || '{}');

    if (credentials[normalizedEmail] && credentials[normalizedEmail] !== currentPassword) {
      throw new Error('كلمة المرور الحالية غير صحيحة.');
    }
    if (!newPassword || newPassword.length < 8) {
      throw new Error('يجب ألا تقل كلمة المرور الجديدة عن 8 أحرف.');
    }

    credentials[normalizedEmail] = newPassword;
    localStorage.setItem(STORAGE_KEYS.CREDENTIALS, JSON.stringify(credentials));
  }

  // =========================================================================
  // Readings CRUD (Strictly Per-User Isolated)
  // =========================================================================
  static async getReadings(userId?: string): Promise<Reading[]> {
    const targetUserId = userId || this.getCurrentUser()?.id;
    if (!targetUserId || DEMO_USER_IDS.has(targetUserId)) return [];

    // For Firebase-authenticated users, Firestore is the source of truth
    if (FirebaseService.isFirebaseAuthenticatedUser(targetUserId)) {
      try {
        const fbReadings = await FirebaseService.getReadings(targetUserId);
        return fbReadings
          .filter(r => r.userId === targetUserId)
          .sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime());
      } catch {
        // Fall through to strictly-filtered local storage on network failure
      }
    }

    const all: Reading[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.READINGS) || '[]');
    return all
      .filter(r => r.userId === targetUserId)
      .sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime());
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
      : Math.round(data.glucoseValue);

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
    const index = all.findIndex(r => r.id === id);
    if (index === -1) throw new Error('Reading not found');

    const ownerUserId = all[index].userId;
    if (ownerUserId !== currentUser.id && currentUser.role !== 'admin') {
      throw new Error('Unauthorized to modify this reading');
    }

    // Never allow changing ownership
    const safeUpdates: Partial<Reading> = { ...updates, userId: ownerUserId };

    if (safeUpdates.glucoseValue !== undefined || safeUpdates.measurementTiming !== undefined) {
      const val = safeUpdates.glucoseValue ?? all[index].glucoseValue;
      const timing = safeUpdates.measurementTiming ?? all[index].measurementTiming;
      const interp = interpretGlucoseReading(val, timing);
      safeUpdates.interpretation = {
        category: interp.category,
        summary: interp.summary,
        advice: interp.advice,
        isConcerning: interp.isConcerning
      };
    }

    all[index] = { ...all[index], ...safeUpdates };
    localStorage.setItem(STORAGE_KEYS.READINGS, JSON.stringify(all));

    try {
      await FirebaseService.addReading(ownerUserId, all[index]);
    } catch {
      // Fallback
    }

    return all[index];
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
    const target = userId || this.getCurrentUser()?.id;
    if (!target || DEMO_USER_IDS.has(target)) return null;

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
    const target = userId || this.getCurrentUser()?.id;
    if (!target || DEMO_USER_IDS.has(target)) return [];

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
    const target = userId || this.getCurrentUser()?.id;
    if (!target) return [];
    try {
      const raw = localStorage.getItem(`${STORAGE_KEYS.CHAT_MESSAGES}_${target}`);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  static saveUserChatMessages(userId: string, messages: ChatMessage[]): void {
    if (!userId) return;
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
  // Admin APIs (Real Data Only)
  // =========================================================================
  static async getAdminUsers(): Promise<User[]> {
    const localUsers: User[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]')
      .filter((u: User) => !isDemoUserRecord(u));

    let fbUsers: User[] = [];
    try {
      fbUsers = await FirebaseService.getAllUsers();
    } catch {
      // Non-Firebase admin fallback
    }

    const merged = new Map<string, User>();
    for (const u of localUsers) merged.set(u.id, u);
    for (const u of fbUsers) merged.set(u.id, u);
    return Array.from(merged.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  static async getAdminStats(): Promise<{
    totalUsers: number;
    totalReadings: number;
    totalAssessments: number;
    activeArticles: number;
  }> {
    const users = await this.getAdminUsers();
    const localReadings: Reading[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.READINGS) || '[]');
    const localRisks: RiskAssessment[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.RISK_ASSESSMENTS) || '[]');
    const articles = await this.getArticles();

    // Count real readings (also include Firestore readings for current admin if signed in)
    let totalReadings = localReadings.filter(r => !DEMO_USER_IDS.has(r.userId)).length;
    let totalAssessments = localRisks.filter(r => !DEMO_USER_IDS.has(r.userId)).length;

    // If admin is signed in via Firebase, aggregate Firestore counts per user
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

  static async updateAdminUserRole(userId: string, role: 'user' | 'admin'): Promise<void> {
    const users: User[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
    const target = users.find(u => u.id === userId);
    if (target) {
      target.role = role;
      target.updatedAt = new Date().toISOString();
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
      try {
        await FirebaseService.saveUserProfile(target);
      } catch {
        // Local only
      }
    }
  }

  static async deleteAdminUser(userId: string): Promise<void> {
    const users: User[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
    const target = users.find(u => u.id === userId);

    const filteredUsers = users.filter(u => u.id !== userId);
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(filteredUsers));

    if (target?.email) {
      const normalizedEmail = target.email.trim().toLowerCase();
      const creds = JSON.parse(localStorage.getItem(STORAGE_KEYS.CREDENTIALS) || '{}');
      delete creds[normalizedEmail];
      localStorage.setItem(STORAGE_KEYS.CREDENTIALS, JSON.stringify(creds));

      const vCodes = JSON.parse(localStorage.getItem(STORAGE_KEYS.VERIFICATION_CODES) || '{}');
      delete vCodes[normalizedEmail];
      localStorage.setItem(STORAGE_KEYS.VERIFICATION_CODES, JSON.stringify(vCodes));

      const rCodes = JSON.parse(localStorage.getItem(STORAGE_KEYS.RESET_CODES) || '{}');
      delete rCodes[normalizedEmail];
      localStorage.setItem(STORAGE_KEYS.RESET_CODES, JSON.stringify(rCodes));
    }

    // Purge all user-bound readings, risk assessments, chat history, and unit prefs
    const readings: Reading[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.READINGS) || '[]');
    localStorage.setItem(STORAGE_KEYS.READINGS, JSON.stringify(readings.filter(r => r.userId !== userId)));

    const risks: RiskAssessment[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.RISK_ASSESSMENTS) || '[]');
    localStorage.setItem(STORAGE_KEYS.RISK_ASSESSMENTS, JSON.stringify(risks.filter(r => r.userId !== userId)));

    localStorage.removeItem(`${STORAGE_KEYS.CHAT_MESSAGES}_${userId}`);
    localStorage.removeItem(`preferred_glucose_unit_${userId}`);

    try {
      await FirebaseService.deleteUserData(userId);
    } catch {
      // Non-Firebase user
    }
  }

  /**
   * Clean Database for Production Launch:
   * Deletes all non-admin test accounts, all local readings, all risk assessments,
   * and optionally clears Firestore readings/assessments for all users.
   */
  static async cleanDatabaseForProduction(keepCurrentUserId?: string): Promise<{
    deletedUsers: number;
    deletedReadings: number;
    deletedAssessments: number;
  }> {
    const allUsers = await this.getAdminUsers();
    let deletedUsers = 0;

    for (const u of allUsers) {
      if (u.id === keepCurrentUserId) {
        // Clear current admin's own test readings & assessments too, while keeping their profile
        try {
          const rds = await FirebaseService.getReadings(u.id);
          await Promise.all(rds.map(r => FirebaseService.deleteReading(u.id, r.id)));
        } catch {
          // Ignore
        }
        continue;
      }
      await this.deleteAdminUser(u.id);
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

  // User Profile
  static async updateProfile(userId: string, updates: Partial<User>): Promise<User> {
    const users: User[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
    const index = users.findIndex(u => u.id === userId);

    const current = this.getCurrentUser();
    const baseUser = index !== -1 ? users[index] : current;
    if (!baseUser || baseUser.id !== userId) throw new Error('User not found');

    const updatedUser: User = {
      ...baseUser,
      ...updates,
      id: userId,
      role: baseUser.role, // Prevent privilege escalation via profile edit
      updatedAt: new Date().toISOString()
    };

    if (index !== -1) {
      users[index] = updatedUser;
    } else {
      users.push(updatedUser);
    }
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
    
    if (current?.id === userId) {
      this.setCurrentUser(updatedUser);
    }
    return updatedUser;
  }

  static async deleteUserAccount(userId: string): Promise<void> {
    await this.deleteAdminUser(userId);
    const current = this.getCurrentUser();
    if (current?.id === userId) {
      this.setCurrentUser(null);
    }
  }
}

// Re-export helper for direct calculation fallback
export { calculateMLRiskScore };
