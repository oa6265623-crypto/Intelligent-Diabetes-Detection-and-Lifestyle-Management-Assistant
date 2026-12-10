import React, { useState, useEffect } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth, PRIMARY_ADMIN_EMAIL } from '../contexts/AuthContext';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { EmailService } from '../services/emailService';
import { apiUrl } from '../services/apiBase';
import {
  LogIn, AlertCircle, ArrowRight,
  KeyRound, Mail, CheckCircle2, RefreshCw, X, ShieldCheck
} from 'lucide-react';

interface LoginPageProps {
  onNavigate: (page: string) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onNavigate }) => {
  const { t, isRtl } = useLanguage();
  const {
    login, loginAsAdmin, setupAdminPassword, loginWithGoogle, verifyEmail,
    resendVerification, requestPasswordReset, confirmPasswordReset
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [generalSuccess, setGeneralSuccess] = useState<string | null>(null);

  // Dedicated Admin Login / First-Run Setup State
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminNeedsSetup, setAdminNeedsSetup] = useState(false);
  const [adminEmailInput, setAdminEmailInput] = useState(PRIMARY_ADMIN_EMAIL);
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);

  // Show confirmation banner when returning from Supabase or SMTP email activation link
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hashRaw = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : '';
    const hashParams = new URLSearchParams(hashRaw);
    const sbAccessToken = hashParams.get('access_token');
    const activatedParam = params.get('activated') === '1';
    const queryEmail = params.get('email');

    if (sbAccessToken) {
      EmailService.confirmSupabaseRedirect(sbAccessToken, queryEmail || undefined).then((res) => {
        const finalEmail = res.email || queryEmail;
        if (finalEmail) setEmail(finalEmail);
        setGeneralSuccess(
          isRtl
            ? 'تم تفعيل حسابك عبر Supabase بنجاح! يمكنك الآن تسجيل الدخول بشكل طبيعي.'
            : 'Your account has been activated via Supabase! You can now sign in normally.'
        );
      });
      window.history.replaceState({}, '', window.location.pathname);
      return;
    }

    if (activatedParam) {
      if (queryEmail) setEmail(queryEmail);
      setGeneralSuccess(
        isRtl
          ? 'تم تفعيل حسابك عبر البريد الإلكتروني بنجاح! يمكنك الآن تسجيل الدخول بشكل طبيعي.'
          : 'Your account has been activated via email! You can now sign in normally.'
      );
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [isRtl]);

  // Forgot Password Modal State
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotStep, setForgotStep] = useState<'request' | 'reset'>('request');
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotCode, setForgotCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPass, setConfirmNewPass] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [forgotSuccess, setForgotSuccess] = useState<string | null>(null);
  const [forgotCooldown, setForgotCooldown] = useState(0);

  // Unverified Account Modal State
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [verifyModalEmail, setVerifyModalEmail] = useState('');
  const [verifyModalCode, setVerifyModalCode] = useState('');
  const [verifyModalLoading, setVerifyModalLoading] = useState(false);
  const [verifyModalError, setVerifyModalError] = useState<string | null>(null);
  const [verifyModalFeedback, setVerifyModalFeedback] = useState<string | null>(null);
  const [verifyModalCooldown, setVerifyModalCooldown] = useState(60);

  // Countdown timers
  useEffect(() => {
    if (forgotCooldown <= 0) return;
    const timer = setInterval(() => setForgotCooldown(c => (c > 0 ? c - 1 : 0)), 1000);
    return () => clearInterval(timer);
  }, [forgotCooldown]);

  useEffect(() => {
    if (verifyModalCooldown <= 0) return;
    const timer = setInterval(() => setVerifyModalCooldown(c => (c > 0 ? c - 1 : 0)), 1000);
    return () => clearInterval(timer);
  }, [verifyModalCooldown]);

  const openAdminAccess = async () => {
    setAdminError(null);
    setAdminEmailInput(PRIMARY_ADMIN_EMAIL);
    setAdminPassword('');
    setAdminConfirmPassword('');
    setShowAdminModal(true);
    try {
      const res = await fetch(apiUrl('/api/admin/auth-status'));
      if (res.ok) {
        const data = await res.json();
        setAdminNeedsSetup(Boolean(data.needsSetup));
      }
    } catch {
      // Ignore
    }
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError(null);

    if (adminPassword.length < 8) {
      setAdminError(isRtl ? 'كلمة مرور الأدمن يجب أن تكون 8 أحرف على الأقل' : 'Admin password must be at least 8 characters');
      return;
    }

    if (adminNeedsSetup && adminPassword !== adminConfirmPassword) {
      setAdminError(isRtl ? 'كلمتا المرور غير متطابقتين' : 'Passwords do not match');
      return;
    }

    setAdminLoading(true);
    try {
      const targetEmail = (adminEmailInput || PRIMARY_ADMIN_EMAIL).trim().toLowerCase();
      if (adminNeedsSetup && targetEmail === PRIMARY_ADMIN_EMAIL) {
        await setupAdminPassword(PRIMARY_ADMIN_EMAIL, adminPassword);
      } else {
        await loginAsAdmin(targetEmail, adminPassword);
      }
      setShowAdminModal(false);
    } catch (err: any) {
      if (err?.needsSetup) {
        setAdminNeedsSetup(true);
        setAdminError(isRtl ? 'يرجى تعيين كلمة مرور الأدمن لأول مرة بالأسفل.' : 'Please set the admin password for the first time below.');
      } else {
        setAdminError(err.message || (isRtl ? 'فشل تسجيل دخول الأدمن' : 'Admin sign-in failed'));
      }
    } finally {
      setAdminLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setGeneralSuccess(null);

    if (!email || !password) {
      setErrorMsg(isRtl ? 'يرجى إدخال البريد الإلكتروني وكلمة المرور' : 'Email and password are required');
      return;
    }

    setIsLoading(true);
    try {
      const result = await login(email, password);
      if (!result.isAdmin) {
        onNavigate('dashboard');
      }
    } catch (err: any) {
      if (err?.needsSetup) {
        setAdminNeedsSetup(true);
        setAdminPassword(password);
        setAdminConfirmPassword('');
        setAdminError(isRtl ? 'لم يتم تعيين كلمة مرور لحساب الأدمن بعد — أكّد كلمة المرور لتفعيل حساب الأدمن والدخول فوراً.' : 'Admin password is not set yet — confirm your password to activate the Admin account.');
        setShowAdminModal(true);
      } else if (err.message === 'EMAIL_NOT_VERIFIED') {
        setVerifyModalEmail(email.trim());
        setVerifyModalCode('');
        if (err.emailError) {
          setVerifyModalError(err.emailError);
          setVerifyModalFeedback(null);
          setVerifyModalCooldown(0);
        } else {
          setVerifyModalError(null);
          setVerifyModalFeedback(
            isRtl
              ? `هذا الحساب لم يتم تأكيده بعد. تم إرسال رمز تحقق مكوّن من 6 أرقام إلى بريدك (${email.trim()}). يرجى إدخاله لإكمال الدخول.`
              : `This account is not verified yet. A 6-digit code has been dispatched to ${email.trim()}. Please enter it to complete sign-in.`
          );
          setVerifyModalCooldown(60);
        }
        setShowVerifyModal(true);
      } else {
        setErrorMsg(err.message || 'Authentication failed. Please check credentials.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Forgot password flow: Request code
  const handleForgotRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError(null);
    setForgotSuccess(null);

    if (!forgotEmail.trim() || !forgotEmail.includes('@')) {
      setForgotError(isRtl ? 'يرجى إدخال بريد إلكتروني صحيح' : 'Please enter a valid email address');
      return;
    }

    setForgotLoading(true);
    try {
      await requestPasswordReset(forgotEmail.trim());
      setForgotStep('reset');
      setForgotCooldown(60);
      setForgotSuccess(
        isRtl
          ? `تم إرسال رمز التحقق المكون من 6 أرقام إلى بريدك الإلكتروني (${forgotEmail.trim()}) عبر Gmail.`
          : `A 6-digit reset code has been sent to your email (${forgotEmail.trim()}).`
      );
    } catch (err: any) {
      setForgotError(err.message || (isRtl ? 'تعذر إرسال رمز الاستعادة' : 'Failed to send reset code'));
    } finally {
      setForgotLoading(false);
    }
  };

  const cleanDigits = (val: string) => (val || '')
    .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString())
    .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d).toString())
    .replace(/\D/g, '')
    .slice(0, 6);

  // Forgot password flow: Confirm reset
  const handleForgotReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError(null);

    const cleaned = cleanDigits(forgotCode);
    if (!cleaned || cleaned.length < 6) {
      setForgotError(isRtl ? 'يرجى إدخال رمز التحقق المكون من 6 أرقام' : 'Enter the 6-digit reset code');
      return;
    }

    if (newPassword.length < 8) {
      setForgotError(isRtl ? 'يجب ألا تقل كلمة المرور عن 8 أحرف' : 'Password must be at least 8 characters');
      return;
    }

    if (newPassword !== confirmNewPass) {
      setForgotError(isRtl ? 'كلمتا المرور غير متطابقتين' : 'Passwords do not match');
      return;
    }

    setForgotLoading(true);
    try {
      await confirmPasswordReset(forgotEmail.trim(), cleaned, newPassword);
      setShowForgotModal(false);
      setEmail(forgotEmail.trim());
      setPassword(newPassword);
      setGeneralSuccess(
        isRtl
          ? 'تم تغيير كلمة المرور بنجاح! يمكنك الآن تسجيل الدخول مباشرة بكلمة المرور الجديدة.'
          : 'Password reset successfully! You can now log in with your new credentials.'
      );
    } catch (err: any) {
      setForgotError(err.message || (isRtl ? 'تعذر إعادة تعيين كلمة المرور' : 'Failed to reset password'));
    } finally {
      setForgotLoading(false);
    }
  };

  // Resend in forgot password modal
  const handleForgotResend = async () => {
    if (forgotCooldown > 0) return;
    setForgotError(null);
    try {
      await requestPasswordReset(forgotEmail.trim());
      setForgotCooldown(60);
      setForgotSuccess(
        isRtl
          ? 'تم إرسال رمز جديد بنجاح إلى بريدك الإلكتروني.'
          : 'A new reset code was dispatched to your email.'
      );
    } catch (err: any) {
      setForgotError(err.message || (isRtl ? 'تعذر إعادة الإرسال' : 'Could not resend code'));
    }
  };

  // Handle Verify Account from unverified login modal
  const handleVerifyAccountModal = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyModalError(null);

    const cleaned = cleanDigits(verifyModalCode);
    if (!cleaned || cleaned.length < 6) {
      setVerifyModalError(isRtl ? 'يرجى إدخال الرمز المكون من 6 أرقام' : 'Enter the 6-digit verification code');
      return;
    }

    setVerifyModalLoading(true);
    try {
      await verifyEmail(verifyModalEmail.trim(), cleaned);
      setShowVerifyModal(false);
      onNavigate('dashboard');
    } catch (err: any) {
      setVerifyModalError(err.message || (isRtl ? 'رمز التحقق غير صحيح' : 'Invalid verification code'));
    } finally {
      setVerifyModalLoading(false);
    }
  };

  const handleVerifyModalResend = async () => {
    if (verifyModalCooldown > 0) return;
    setVerifyModalError(null);
    try {
      await resendVerification(verifyModalEmail);
      setVerifyModalCooldown(60);
      setVerifyModalFeedback(
        isRtl
          ? 'تم إرسال رمز تحقق جديد بنجاح إلى بريدك الإلكتروني.'
          : 'A fresh verification code was sent to your email.'
      );
    } catch (err: any) {
      setVerifyModalError(err.message || (isRtl ? 'تعذر إعادة الإرسال' : 'Could not resend code'));
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 py-12">
      <div className="max-w-md w-full space-y-6">
        
        {/* Card */}
        <div className="bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
          <div className="p-6 sm:p-8">
            
            <div className="text-center mb-6">
              <div className="w-12 h-12 bg-teal-100 text-teal-700 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-xs">
                <LogIn className="w-6 h-6" />
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                {t.auth.loginTitle}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                {t.auth.loginDesc}
              </p>
            </div>

            {generalSuccess && (
              <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
                <span>{generalSuccess}</span>
              </div>
            )}

            {errorMsg && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Firebase Google Sign In */}
            <button
              type="button"
              onClick={async () => {
                setErrorMsg(null);
                setGeneralSuccess(null);
                try {
                  const res = await loginWithGoogle();
                  if (!res.cancelled && !res.isAdmin) {
                    onNavigate('dashboard');
                  }
                } catch (err: any) {
                  setErrorMsg(err.message || 'Google Sign-In failed');
                }
              }}
              className="w-full py-2.5 mb-4 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition shadow-xs"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
              </svg>
              <span>{isRtl ? 'تسجيل الدخول عبر حساب Google' : 'Sign in with Google'}</span>
            </button>

            <div className="relative mb-4">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-[10px] uppercase">
                <span className="bg-white px-2 text-slate-400 font-bold">
                  {isRtl ? 'أو عبر البريد الإلكتروني' : 'Or via credentials'}
                </span>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t.auth.email}
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 transition"
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    {t.auth.password}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotEmail(email || '');
                      setForgotCode('');
                      setNewPassword('');
                      setConfirmNewPass('');
                      setForgotError(null);
                      setForgotSuccess(null);
                      setForgotStep('request');
                      setShowForgotModal(true);
                    }}
                    className="text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline"
                  >
                    {t.auth.forgotPassword}
                  </button>
                </div>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 transition"
                />
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-teal-600/20 hover:shadow-lg transition disabled:opacity-60 flex items-center justify-center gap-2"
              >
                <span>{isLoading ? t.common.loading : t.auth.submitLogin}</span>
                <ArrowRight className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
              </button>
            </form>

            <div className="mt-6 text-center text-xs text-slate-600 space-y-3">
              <div>
                <span>{t.auth.noAccount} </span>
                <button
                  onClick={() => onNavigate('register')}
                  className="font-bold text-teal-700 hover:underline"
                >
                  {t.nav.register}
                </button>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={openAdminAccess}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 hover:text-slate-900 transition"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-slate-500" />
                  <span>{isRtl ? 'دخول الأدمن (صفحة التحكم المخصصة)' : 'Admin Portal Sign-In'}</span>
                </button>
              </div>
            </div>

          </div>
        </div>

        <DisclaimerBanner />
      </div>

      {/* Dedicated Single-Admin Login / First-Run Setup Modal */}
      {showAdminModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full border border-slate-200 shadow-2xl p-6 sm:p-8 relative">
            <button
              onClick={() => setShowAdminModal(false)}
              className="absolute top-4 left-4 sm:left-6 text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100 transition"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-center mb-5">
              <div className="w-12 h-12 bg-slate-900 text-white rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-xs">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-lg sm:text-xl font-extrabold text-slate-900">
                {adminNeedsSetup
                  ? (isRtl ? 'تعيين كلمة مرور الأدمن لأول مرة' : 'First-Time Admin Password Setup')
                  : (isRtl ? 'تسجيل دخول الأدمن' : 'Admin Portal Login')}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {isRtl
                  ? 'حساب إدارة موحّد وحصري للتحكم الكامل بالموقع.'
                  : 'Unified sole-administrator access to the dedicated Admin Page.'}
              </p>
            </div>

            {adminError && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                <span>{adminError}</span>
              </div>
            )}

            <form onSubmit={handleAdminSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isRtl ? 'البريد الإلكتروني للأدمن' : 'Admin Email'}
                </label>
                <input
                  type="email"
                  value={adminEmailInput}
                  onChange={(e) => setAdminEmailInput(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-mono font-bold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                  dir="ltr"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {adminNeedsSetup
                    ? (isRtl ? 'اختر كلمة مرور الأدمن (8 أحرف على الأقل)' : 'Choose Admin Password (min 8 chars)')
                    : (isRtl ? 'كلمة مرور الأدمن' : 'Admin Password')}
                </label>
                <input
                  type="password"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  minLength={8}
                  autoFocus
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              {adminNeedsSetup && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isRtl ? 'تأكيد كلمة مرور الأدمن' : 'Confirm Admin Password'}
                  </label>
                  <input
                    type="password"
                    value={adminConfirmPassword}
                    onChange={(e) => setAdminConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    minLength={8}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={adminLoading}
                className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm shadow-md transition disabled:opacity-60 flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {adminLoading
                    ? t.common.loading
                    : adminNeedsSetup
                      ? (isRtl ? 'حفظ كلمة المرور ودخول صفحة الأدمن' : 'Set Password & Enter Admin Page')
                      : (isRtl ? 'دخول صفحة الأدمن' : 'Enter Admin Page')}
                </span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full border border-slate-200 shadow-2xl p-6 sm:p-8 relative">
            <button
              onClick={() => setShowForgotModal(false)}
              className="absolute top-4 left-4 sm:left-6 text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100 transition"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-center mb-5">
              <div className="w-12 h-12 bg-teal-100 text-teal-700 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-xs">
                <KeyRound className="w-6 h-6" />
              </div>
              <h3 className="text-lg sm:text-xl font-extrabold text-slate-900">
                {t.auth.forgotPasswordTitle}
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-1 leading-relaxed">
                {t.auth.forgotPasswordDesc}
              </p>
            </div>

            {forgotSuccess && (
              <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
                <span>{forgotSuccess}</span>
              </div>
            )}

            {forgotError && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                <span>{forgotError}</span>
              </div>
            )}

            {forgotStep === 'request' ? (
              <form onSubmit={handleForgotRequest} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t.auth.email}
                  </label>
                  <input
                    type="email"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                    autoFocus
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 transition"
                  />
                  <div className="mt-2 text-[11px] text-teal-700 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-500"></span>
                    <span>{isRtl ? 'سيتم إرسال الرمز مباشرة عبر Gmail SMTP' : 'Code sent directly via Gmail SMTP'}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={forgotLoading}
                  className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs sm:text-sm shadow-md transition disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  <Mail className="w-4 h-4" />
                  <span>{forgotLoading ? t.common.loading : t.auth.sendResetCode}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleForgotReset} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.auth.enterCode}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={forgotCode}
                    onChange={(e) => setForgotCode(cleanDigits(e.target.value))}
                    placeholder="••••••"
                    required
                    autoFocus
                    className="w-full py-2.5 px-3 text-center text-xl font-mono font-bold tracking-[0.4em] bg-slate-50 border-2 border-teal-500/40 rounded-xl text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t.auth.newPassword}
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t.auth.confirmNewPassword}
                  </label>
                  <input
                    type="password"
                    value={confirmNewPass}
                    onChange={(e) => setConfirmNewPass(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={forgotLoading || forgotCode.length < 6}
                  className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs sm:text-sm shadow-md transition disabled:opacity-60 flex items-center justify-center gap-2 mt-2"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{forgotLoading ? t.common.loading : t.auth.resetPasswordSubmit}</span>
                </button>

                <div className="pt-2 flex justify-between items-center text-xs">
                  <button
                    type="button"
                    onClick={handleForgotResend}
                    disabled={forgotCooldown > 0}
                    className="text-teal-700 font-semibold hover:underline disabled:text-slate-400 flex items-center gap-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>
                      {forgotCooldown > 0
                        ? (isRtl ? `إعادة الإرسال (${forgotCooldown}ث)` : `Resend (${forgotCooldown}s)`)
                        : t.auth.resendCode}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotStep('request');
                      setForgotError(null);
                    }}
                    className="text-slate-500 hover:underline"
                  >
                    {isRtl ? 'تغيير البريد' : 'Change email'}
                  </button>
                </div>
              </form>
            )}

            <div className="mt-5 pt-3 border-t border-slate-100 text-center">
              <button
                type="button"
                onClick={() => setShowForgotModal(false)}
                className="text-xs text-slate-500 hover:text-slate-700 font-medium"
              >
                {t.auth.backToLogin}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unverified Account Modal */}
      {showVerifyModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full border border-slate-200 shadow-2xl p-6 sm:p-8 relative">
            <button
              onClick={() => setShowVerifyModal(false)}
              className="absolute top-4 left-4 sm:left-6 text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100 transition"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-center mb-5">
              <div className="w-12 h-12 bg-amber-100 text-amber-700 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-xs">
                <Mail className="w-6 h-6" />
              </div>
              <h3 className="text-lg sm:text-xl font-extrabold text-slate-900">
                {t.auth.verifyEmailTitle}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {isRtl 
                  ? 'تم إرسال رمز تأكيد مكوّن من 6 أرقام إلى بريدك الإلكتروني. يجب إدخاله لتفعيل الحساب.'
                  : 'A 6-digit confirmation code was sent to your email. Enter it below to activate your account.'}
              </p>
            </div>

            <div className="mb-4 p-3 bg-teal-50 border border-teal-200 rounded-xl text-center">
              <span className="text-[11px] text-teal-800 font-semibold block">{t.auth.codeSentTo}</span>
              <span className="text-sm font-bold text-teal-950 font-mono block mt-0.5">{verifyModalEmail}</span>
            </div>

            {verifyModalFeedback && (
              <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
                <span>{verifyModalFeedback}</span>
              </div>
            )}

            {verifyModalError && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                <span>{verifyModalError}</span>
              </div>
            )}

            <form onSubmit={handleVerifyAccountModal} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 text-center">
                  {t.auth.enterCode}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={verifyModalCode}
                  onChange={(e) => setVerifyModalCode(cleanDigits(e.target.value))}
                  placeholder="••••••"
                  required
                  autoFocus
                  className="w-full py-3 px-3 text-center text-2xl font-mono font-bold tracking-[0.5em] bg-slate-50 border-2 border-teal-500/40 rounded-xl text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <button
                type="submit"
                disabled={verifyModalLoading || verifyModalCode.length < 6}
                className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs sm:text-sm shadow-md transition disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <KeyRound className="w-4 h-4" />
                <span>{verifyModalLoading ? t.common.loading : t.auth.verifyAndLogin}</span>
              </button>
            </form>

            <div className="mt-5 pt-3 border-t border-slate-100 flex justify-between items-center text-xs">
              <button
                type="button"
                onClick={handleVerifyModalResend}
                disabled={verifyModalCooldown > 0}
                className="text-teal-700 font-semibold hover:underline disabled:text-slate-400 flex items-center gap-1"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>
                  {verifyModalCooldown > 0
                    ? (isRtl ? `إعادة الإرسال (${verifyModalCooldown}ث)` : `Resend (${verifyModalCooldown}s)`)
                    : t.auth.resendCode}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowVerifyModal(false)}
                className="text-slate-500 hover:underline"
              >
                {t.auth.backToLogin}
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
