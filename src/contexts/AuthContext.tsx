import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, Language } from '../types';
import { ApiService } from '../services/api';
import { FirebaseService } from '../services/firebaseService';
import { testFirestoreConnection } from '../firebase/config';
import { apiUrl } from '../services/apiBase';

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
  loginWithGoogle: () => Promise<{ isAdmin: boolean; cancelled?: boolean }>;
  register: (data: {
    name: string;
    email: string;
    password: string;
    age?: number;
    height?: number;
    weight?: number;
    familyHistory?: boolean;
    physicalActivity?: 'sedentary' | 'light' | 'moderate' | 'active';
    smokingStatus?: 'never' | 'former' | 'current';
    preferredLanguage?: Language;
  }) => Promise<{ user: User; requiresVerification: boolean }>;
  verifyEmail: (email: string, code: string) => Promise<User>;
  checkLinkActivation: (email: string) => Promise<{ activated: boolean; user?: User }>;
  resendVerification: (email: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  confirmPasswordReset: (email: string, code: string, newPassword: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
  applySelfDemotion: () => void;
  updateProfile: (updates: Partial<User>) => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function buildAdminUser(email: string, name?: string, id?: string): User {
  const now = new Date().toISOString();
  return {
    id: id || 'admin_primary',
    name: name || 'مدير النظام',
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

const ADMIN_TOKEN_STORAGE_KEY = 'diabetes_app_admin_token';
const CURRENT_PAGE_STORAGE_KEY = 'diabetes_app_current_page';

function readStoredAdminToken(): string | null {
  try {
    const token = localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
    return token && token.trim().length > 0 ? token.trim() : null;
  } catch {
    return null;
  }
}

function saveStoredAdminToken(token: string | null) {
  try {
    if (token) {
      localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

function getInitialSessionUser(storedAdminToken: string | null): User | null {
  const existing = ApiService.getCurrentUser();
  if (!existing) return null;
  if (existing.role === 'admin' && !storedAdminToken && existing.email?.trim().toLowerCase() !== PRIMARY_ADMIN_EMAIL) {
    return null;
  }
  return existing;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [adminToken, setAdminTokenState] = useState<string | null>(() => readStoredAdminToken());
  const [user, setUser] = useState<User | null>(() => getInitialSessionUser(readStoredAdminToken()));
  const [loading, setLoading] = useState<boolean>(() => !getInitialSessionUser(readStoredAdminToken()));

  const setAdminToken = (token: string | null) => {
    saveStoredAdminToken(token);
    setAdminTokenState(token);
  };

  useEffect(() => {
    testFirestoreConnection();
    let cancelled = false;

    const storedToken = readStoredAdminToken();
    if (storedToken) {
      fetch(apiUrl('/api/admin/session'), {
        headers: { Authorization: `Bearer ${storedToken}` }
      })
        .then((res) => {
          if (cancelled) return;
          if (res.status === 401 || res.status === 403) {
            setAdminToken(null);
            const current = ApiService.getCurrentUser();
            if (current && current.role === 'admin') {
              ApiService.setCurrentUser(null);
              setUser(null);
            }
          }
        })
        .catch(() => {
          // Keep session intact on transient network failure
        });
    }

    const unsubscribe = FirebaseService.onAuthChange(async (fbUser) => {
      if (cancelled) return;
      const activeAdminToken = readStoredAdminToken();
      const existing = ApiService.getCurrentUser();

      if (fbUser) {
        try {
          // If this account was deleted by an admin in Cloud Firestore, purge & sign out immediately
          const isDeleted = await FirebaseService.isUserDeletedInCloud(fbUser.uid);
          if (isDeleted) {
            await FirebaseService.purgeCurrentDeletedAuthUser();
            ApiService.setCurrentUser(null);
            setAdminToken(null);
            setUser(null);
            setLoading(false);
            return;
          }

          const isCloudAdmin = await FirebaseService.isCurrentUserCloudAdmin();
          let profile = await FirebaseService.getUserProfile(fbUser.uid);

          // Exchange Firebase token for a valid server adminToken whenever user is a real Cloud Admin
          let resolvedAdminToken = activeAdminToken;
          if (isCloudAdmin && !resolvedAdminToken) {
            try {
              const fbIdToken = await fbUser.getIdToken();
              const exRes = await fetch(apiUrl('/api/admin/exchange-firebase-token'), {
                method: 'POST',
                headers: { Authorization: `Bearer ${fbIdToken}` }
              });
              const exData = await exRes.json().catch(() => ({}));
              if (exRes.ok && exData.isAdmin && exData.adminToken) {
                resolvedAdminToken = exData.adminToken;
                setAdminToken(exData.adminToken);
              }
            } catch {
              // Keep existing state on network issue
            }
          } else if (!isCloudAdmin && resolvedAdminToken) {
            resolvedAdminToken = null;
            setAdminToken(null);
          }

          if (profile) {
            const effectiveRole: 'admin' | 'user' = isCloudAdmin ? 'admin' : 'user';
            if (profile.role !== effectiveRole) {
              profile = { ...profile, role: effectiveRole };
            }
            // If an explicit admin session is active for a different email, keep the admin session
            if (resolvedAdminToken && existing?.role === 'admin' && existing.email?.toLowerCase() !== profile.email?.toLowerCase()) {
              setUser(existing);
              setLoading(false);
              return;
            }
            ApiService.upsertUserRecord(profile);
            ApiService.setCurrentUser(profile);
            setUser(profile);
            setLoading(false);
            return;
          } else if (isCloudAdmin && existing?.role === 'admin') {
            setUser({ ...existing, id: fbUser.uid });
            setLoading(false);
            return;
          }
        } catch {
          // Fall back to verified local session if network issue
        }
      }

      if (existing) {
        if (existing.role === 'admin' && !activeAdminToken && existing.email?.trim().toLowerCase() !== PRIMARY_ADMIN_EMAIL) {
          ApiService.setCurrentUser(null);
          setUser(null);
        } else {
          setUser(existing);
        }
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  // Real-time Firestore profile sync (reflects live name edits, live role promotion/demotion, and live account deletion!)
  useEffect(() => {
    const uid = user?.id;
    if (!uid || !FirebaseService.isFirebaseAuthenticatedUser(uid)) return;

    const unsubscribe = FirebaseService.subscribeToUserProfile(
      uid,
      async (cloudProfile) => {
        const isCloudAdmin =
          cloudProfile.role === 'admin' || (await FirebaseService.isCurrentUserCloudAdmin());

        if (isCloudAdmin && !readStoredAdminToken()) {
          try {
            const fbIdToken = await FirebaseService.getCurrentIdToken();
            if (fbIdToken) {
              const exRes = await fetch(apiUrl('/api/admin/exchange-firebase-token'), {
                method: 'POST',
                headers: { Authorization: `Bearer ${fbIdToken}` }
              });
              const exData = await exRes.json().catch(() => ({}));
              if (exRes.ok && exData.isAdmin && exData.adminToken) {
                setAdminToken(exData.adminToken);
              }
            }
          } catch {
            // Non-fatal
          }
        } else if (!isCloudAdmin && readStoredAdminToken()) {
          setAdminToken(null);
        }

        setUser((prev) => {
          if (!prev || prev.id !== uid) return prev;
          const merged: User = {
            ...prev,
            ...cloudProfile,
            id: uid,
            role: isCloudAdmin ? 'admin' : 'user'
          };
          if (JSON.stringify(merged) === JSON.stringify(prev)) return prev;
          ApiService.upsertUserRecord(merged);
          ApiService.setCurrentUser(merged);
          return merged;
        });
      },
      async () => {
        // Admin deleted this user's Firestore profile while they were online -> sign out immediately
        const deleted = await FirebaseService.isUserDeletedInCloud(uid);
        if (deleted) {
          await FirebaseService.purgeCurrentDeletedAuthUser();
          ApiService.setCurrentUser(null);
          setAdminToken(null);
          setUser(null);
        }
      }
    );

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [user?.id]);

  const loginWithGoogle = async (): Promise<{ isAdmin: boolean; cancelled?: boolean }> => {
    setLoading(true);
    try {
      const fbUser = await FirebaseService.signInWithGoogle();
      if (!fbUser) {
        return { isAdmin: false, cancelled: true };
      }

      // Block & purge deleted accounts immediately
      const isDeleted = await FirebaseService.isUserDeletedInCloud(fbUser.uid);
      if (isDeleted) {
        await FirebaseService.purgeCurrentDeletedAuthUser();
        throw new Error('تم حذف هذا الحساب من قِبل إدارة النظام.');
      }

      let profile = await FirebaseService.getUserProfile(fbUser.uid);

      const isCloudAdmin = await FirebaseService.isCurrentUserCloudAdmin();

      let nextAdminToken: string | null = null;
      try {
        const fbIdToken = await fbUser.getIdToken();
        const exRes = await fetch(apiUrl('/api/admin/exchange-firebase-token'), {
          method: 'POST',
          headers: { Authorization: `Bearer ${fbIdToken}` }
        });
        const exData = await exRes.json().catch(() => ({}));
        if (exRes.status === 403 && exData.deleted) {
          await FirebaseService.purgeCurrentDeletedAuthUser();
          throw new Error(exData.error || 'تم حذف هذا الحساب من قِبل إدارة النظام.');
        }
        if (exRes.ok && exData.isAdmin && exData.adminToken) {
          nextAdminToken = exData.adminToken;
        }
      } catch (err: any) {
        if (err?.message?.includes('تم حذف هذا الحساب')) throw err;
      }

      const finalIsAdmin = profile ? isCloudAdmin : Boolean(isCloudAdmin || nextAdminToken);
      if (!finalIsAdmin) {
        nextAdminToken = null;
      }

      if (!profile) {
        profile = {
          id: fbUser.uid,
          name: fbUser.displayName || (finalIsAdmin ? 'مدير النظام' : 'User'),
          email: fbUser.email || '',
          role: finalIsAdmin ? 'admin' : 'user',
          age: 30,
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
      } else if (finalIsAdmin && profile.role !== 'admin') {
        profile = { ...profile, role: 'admin' };
        await FirebaseService.saveUserProfile(profile).catch(() => {});
      } else if (!finalIsAdmin && profile.role !== 'user') {
        profile = { ...profile, role: 'user' };
      }

      ApiService.upsertUserRecord(profile);
      ApiService.setCurrentUser(profile);
      setAdminToken(nextAdminToken);
      setUser(profile);
      return { isAdmin: finalIsAdmin };
    } catch (err) {
      console.warn('Google Sign In notice:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const setupAdminPassword = async (email: string, pass: string): Promise<void> => {
    const normalizedEmail = email.trim().toLowerCase();
    const res = await fetch(apiUrl('/api/admin/setup-password'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: normalizedEmail, password: pass })
    });
    const data = await res.json();
    if (!res.ok || !data.success || !data.token) {
      throw new Error(data.error || 'تعذر تعيين كلمة مرور الأدمن.');
    }
    const fbAdmin = await FirebaseService.ensureEmailPasswordSession(normalizedEmail, pass, data.admin?.name || 'مدير النظام');
    const adminUser = buildAdminUser(data.admin?.email || PRIMARY_ADMIN_EMAIL, data.admin?.name, fbAdmin?.uid || data.admin?.id);
    ApiService.setCurrentUser(adminUser);
    setAdminToken(data.token);
    setUser(adminUser);
  };

  const loginAsAdmin = async (email: string, pass: string): Promise<void> => {
    const normalizedEmail = email.trim().toLowerCase();
    const res = await fetch(apiUrl('/api/admin/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: normalizedEmail, password: pass })
    });
    const data = await res.json();
    if (!res.ok || !data.success || !data.token) {
      const err: any = new Error(data.error || 'بيانات دخول الأدمن غير صحيحة.');
      if (data.needsSetup) err.needsSetup = true;
      if (data.demoted) err.demoted = true;
      throw err;
    }
    // Establish real Firebase Auth session for the Admin so Cloud Firestore admin CRUD works directly
    const fbAdmin = await FirebaseService.ensureEmailPasswordSession(normalizedEmail, pass, data.admin?.name || 'مدير النظام');
    const adminUser = buildAdminUser(data.admin?.email || normalizedEmail, data.admin?.name, fbAdmin?.uid || data.admin?.id);
    if (fbAdmin) {
      // Ensure /admins/{uid} exists in Cloud Firestore so Firestore rules recognize this active admin immediately
      await FirebaseService.setUserAdminRole(fbAdmin.uid, normalizedEmail, 'admin', adminUser).catch(() => {});
    }
    ApiService.setCurrentUser(adminUser);
    setAdminToken(data.token);
    setUser(adminUser);
  };

  const login = async (email: string, pass: string): Promise<{ isAdmin: boolean }> => {
    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail === PRIMARY_ADMIN_EMAIL) {
      try {
        await loginAsAdmin(normalizedEmail, pass);
        return { isAdmin: true };
      } catch (err: any) {
        // If primary admin was demoted to regular user, allow signing in as a regular user cleanly
        if (!err?.demoted) throw err;
      }
    }
    const res = await ApiService.login(normalizedEmail, pass);
    if (res.user.role === 'admin' && res.adminToken) {
      ApiService.setCurrentUser(res.user);
      setAdminToken(res.adminToken);
      setUser(res.user);
      return { isAdmin: true };
    }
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
    ApiService.setCurrentUser(safeUser);
    setUser(safeUser);
    return safeUser;
  };

  const checkLinkActivation = async (email: string) => {
    return ApiService.checkEmailLinkActivation(email);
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
    try {
      localStorage.removeItem(CURRENT_PAGE_STORAGE_KEY);
    } catch {
      // Ignore
    }
    ApiService.setCurrentUser(null);
    setAdminToken(null);
    setUser(null);
  };

  const applySelfDemotion = () => {
    setAdminToken(null);
    setUser((prev) => {
      if (!prev) return null;
      const demoted: User = {
        ...prev,
        role: 'user',
        updatedAt: new Date().toISOString()
      };
      ApiService.upsertUserRecord(demoted);
      ApiService.setCurrentUser(demoted);
      return demoted;
    });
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
    try {
      localStorage.removeItem(CURRENT_PAGE_STORAGE_KEY);
    } catch {
      // Ignore
    }
    setAdminToken(null);
    setUser(null);
  };

  const isAdmin = Boolean(
    user &&
      user.role === 'admin' &&
      (adminToken ||
        user.email?.trim().toLowerCase() === PRIMARY_ADMIN_EMAIL ||
        user.email?.trim().toLowerCase() === 'oa6265623@gmail.com')
  );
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
      checkLinkActivation,
      resendVerification,
      requestPasswordReset,
      confirmPasswordReset,
      changePassword,
      logout,
      applySelfDemotion,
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
