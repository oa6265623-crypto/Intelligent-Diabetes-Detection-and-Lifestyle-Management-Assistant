import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, Language } from '../types';
import { ApiService } from '../services/api';
import { FirebaseService } from '../services/firebaseService';
import { testFirestoreConnection } from '../firebase/config';

export const PRIMARY_ADMIN_EMAIL = 'admin@omar.com';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  adminToken: string | null;
  loading: boolean;
  login: (email: string, pass: string) => Promise<{ isAdmin: boolean }>;
  loginAsAdmin: (email: string, pass: string) => Promise<void>;
  setupAdminPassword: (email: string, pass: string) => Promise<void>;
  loginWithGoogle: () => Promise<{ isAdmin: boolean }>;
  register: (data: {
    name: string;
    email: string;
    password: string;
    age: number;
    height: number;
    weight: number;
    familyHistory: boolean;
    physicalActivity: 'sedentary' | 'light' | 'moderate' | 'active';
    smokingStatus?: 'never' | 'former' | 'current';
    preferredLanguage: Language;
  }) => Promise<{ user: User; requiresVerification: boolean }>;
  verifyEmail: (email: string, code: string) => Promise<User>;
  resendVerification: (email: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  confirmPasswordReset: (email: string, code: string, newPassword: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (updates: Partial<User>) => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function buildPrimaryAdminUser(email: string): User {
  const now = new Date().toISOString();
  return {
    id: 'admin_primary',
    name: 'مدير النظام',
    email: email.trim().toLowerCase(),
    role: 'admin',
    age: 30,
    height: 175,
    weight: 75,
    familyHistory: false,
    physicalActivity: 'moderate',
    preferredLanguage: 'ar',
    emailVerified: true,
    createdAt: now,
    updatedAt: now
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    testFirestoreConnection();

    const unsubscribe = FirebaseService.onAuthChange(async (fbUser) => {
      if (fbUser) {
        try {
          const isPrimaryAdmin = fbUser.email?.trim().toLowerCase() === PRIMARY_ADMIN_EMAIL;
          let profile = await FirebaseService.getUserProfile(fbUser.uid);
          if (profile) {
            // Enforce strict single-admin rule
            const normalizedRole: 'admin' | 'user' = isPrimaryAdmin ? 'admin' : 'user';
            if (profile.role !== normalizedRole) {
              profile = { ...profile, role: normalizedRole };
            }
            ApiService.upsertUserRecord(profile);
            ApiService.setCurrentUser(profile);
            setUser(profile);
            setLoading(false);
            return;
          }
        } catch {
          // Fall back to verified local session if network issue
        }
      }
      const existing = ApiService.getCurrentUser();
      // Never auto-restore a stale admin session without an active server token or Firebase Admin session
      if (existing && existing.email?.trim().toLowerCase() === PRIMARY_ADMIN_EMAIL && existing.role === 'admin') {
        setUser(null);
      } else {
        setUser(existing);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const loginWithGoogle = async (): Promise<{ isAdmin: boolean }> => {
    setLoading(true);
    try {
      const fbUser = await FirebaseService.signInWithGoogle();
      let profile = await FirebaseService.getUserProfile(fbUser.uid);

      const isConfiguredAdmin = fbUser.email?.trim().toLowerCase() === PRIMARY_ADMIN_EMAIL;

      if (!profile) {
        profile = {
          id: fbUser.uid,
          name: fbUser.displayName || (isConfiguredAdmin ? 'مدير النظام' : 'User'),
          email: fbUser.email || '',
          role: isConfiguredAdmin ? 'admin' : 'user',
          age: 35,
          height: 170,
          weight: 70,
          familyHistory: false,
          physicalActivity: 'moderate',
          smokingStatus: 'never',
          preferredLanguage: 'ar',
          emailVerified: fbUser.emailVerified,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        await FirebaseService.saveUserProfile(profile);
      } else {
        const expectedRole: 'admin' | 'user' = isConfiguredAdmin ? 'admin' : 'user';
        if (profile.role !== expectedRole) {
          profile.role = expectedRole;
          await FirebaseService.saveUserProfile(profile);
        }
      }

      ApiService.upsertUserRecord(profile);
      ApiService.setCurrentUser(profile);
      setUser(profile);
      return { isAdmin: isConfiguredAdmin };
    } catch (err) {
      console.error('Google Sign In error:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const setupAdminPassword = async (email: string, pass: string): Promise<void> => {
    const res = await fetch('/api/admin/setup-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim().toLowerCase(), password: pass })
    });
    const data = await res.json();
    if (!res.ok || !data.success || !data.token) {
      throw new Error(data.error || 'تعذر تعيين كلمة مرور الأدمن.');
    }
    const adminUser = buildPrimaryAdminUser(data.admin?.email || PRIMARY_ADMIN_EMAIL);
    setAdminToken(data.token);
    setUser(adminUser);
  };

  const loginAsAdmin = async (email: string, pass: string): Promise<void> => {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim().toLowerCase(), password: pass })
    });
    const data = await res.json();
    if (!res.ok || !data.success || !data.token) {
      const err: any = new Error(data.error || 'بيانات دخول الأدمن غير صحيحة.');
      if (data.needsSetup) err.needsSetup = true;
      throw err;
    }
    const adminUser = buildPrimaryAdminUser(data.admin?.email || PRIMARY_ADMIN_EMAIL);
    setAdminToken(data.token);
    setUser(adminUser);
  };

  const login = async (email: string, pass: string): Promise<{ isAdmin: boolean }> => {
    if (email.trim().toLowerCase() === PRIMARY_ADMIN_EMAIL) {
      await loginAsAdmin(email, pass);
      return { isAdmin: true };
    }
    const res = await ApiService.login(email, pass);
    // Ensure non-primary accounts never carry admin role
    const safeUser: User = { ...res.user, role: 'user' };
    ApiService.setCurrentUser(safeUser);
    setAdminToken(null);
    setUser(safeUser);
    return { isAdmin: false };
  };

  const register = async (data: Parameters<AuthContextType['register']>[0]) => {
    if (data.email.trim().toLowerCase() === PRIMARY_ADMIN_EMAIL) {
      throw new Error('هذا البريد محجوز لحساب الأدمن الرئيسي فقط.');
    }
    const res = await ApiService.register(data);
    return { user: res.user, requiresVerification: res.requiresVerification };
  };

  const verifyEmail = async (email: string, code: string) => {
    const res = await ApiService.verifyEmailCode(email, code);
    const safeUser: User = { ...res.user, role: 'user' };
    setUser(safeUser);
    return safeUser;
  };

  const resendVerification = async (email: string) => {
    await ApiService.resendVerificationCode(email);
  };

  const requestPasswordReset = async (email: string) => {
    await ApiService.requestPasswordReset(email);
  };

  const confirmPasswordReset = async (email: string, code: string, newPassword: string) => {
    await ApiService.confirmPasswordReset(email, code, newPassword);
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    if (!user) throw new Error('Not authenticated');
    await ApiService.changePassword(user.email, currentPassword, newPassword);
  };

  const logout = async () => {
    try {
      await FirebaseService.signOut();
    } catch {
      // Ignore
    }
    ApiService.setCurrentUser(null);
    setAdminToken(null);
    setUser(null);
  };

  const updateProfile = async (updates: Partial<User>) => {
    if (!user) return;
    const updated = await ApiService.updateProfile(user.id, updates);
    try {
      await FirebaseService.saveUserProfile(updated);
    } catch {
      // Local fallback
    }
    setUser(updated);
  };

  const deleteAccount = async () => {
    if (!user) return;
    await ApiService.deleteUserAccount(user.id);
    try {
      await FirebaseService.signOut();
    } catch {
      // Ignore
    }
    setAdminToken(null);
    setUser(null);
  };

  const isAdmin =
    Boolean(user) &&
    user?.email?.trim().toLowerCase() === PRIMARY_ADMIN_EMAIL &&
    user?.role === 'admin';
  const isAuthenticated = !!user;

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated,
      isAdmin,
      adminToken,
      loading,
      login,
      loginAsAdmin,
      setupAdminPassword,
      loginWithGoogle,
      register,
      verifyEmail,
      resendVerification,
      requestPasswordReset,
      confirmPasswordReset,
      changePassword,
      logout,
      updateProfile,
      deleteAccount
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
