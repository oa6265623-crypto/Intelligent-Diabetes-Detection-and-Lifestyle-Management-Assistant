import React, { useState, useEffect } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import {
  UserPlus,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  Mail,
  KeyRound,
  RefreshCw,
  ArrowLeft,
  ExternalLink
} from 'lucide-react';
import { Language } from '../types';

interface RegisterPageProps {
  onNavigate: (page: string) => void;
}

export const RegisterPage: React.FC<RegisterPageProps> = ({ onNavigate }) => {
  const { t, isRtl, language, setLanguage } = useLanguage();
  const { register, verifyEmail, checkLinkActivation, resendVerification, loginWithGoogle } = useAuth();
  const [googleLoading, setGoogleLoading] = useState(false);

  const [step, setStep] = useState<'form' | 'verify'>('form');
  const [verificationCodeInput, setVerificationCodeInput] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [isCheckingLink, setIsCheckingLink] = useState(false);
  const [linkActivated, setLinkActivated] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendFeedback, setResendFeedback] = useState<string | null>(null);

  // Clean, simple sign-up fields only
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [preferredLang, setPreferredLang] = useState<Language>(language);
  const [termsConsent, setTermsConsent] = useState<boolean>(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Timer for resend cooldown
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Auto-poll activation link status while waiting on the verification screen
  useEffect(() => {
    if (step !== 'verify' || !email.trim() || linkActivated) return;
    let active = true;
    const interval = setInterval(async () => {
      const status = await checkLinkActivation(email.trim());
      if (active && status.activated) {
        setLinkActivated(true);
        setErrorMsg(null);
        setResendFeedback(
          isRtl
            ? 'تم تفعيل بريدك الإلكتروني بنجاح عبر رابط التفعيل! يمكنك الآن تسجيل الدخول مباشرة.'
            : 'Your email has been activated via the activation link! You can now sign in.'
        );
      }
    }, 4000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [step, email, linkActivated, checkLinkActivation, isRtl]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim()) {
      setErrorMsg(isRtl ? 'الاسم الكامل مطلوب' : 'Full name is required');
      return;
    }
    if (!email.includes('@')) {
      setErrorMsg(t.auth.emailRequired);
      return;
    }
    if (password.length < 8) {
      setErrorMsg(t.auth.passLength);
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg(t.auth.passMismatch);
      return;
    }
    if (!termsConsent) {
      setErrorMsg(t.auth.consentRequired);
      return;
    }

    setIsLoading(true);
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
        preferredLanguage: preferredLang
      });
      setLanguage(preferredLang);
      setStep('verify');
      setLinkActivated(false);
      setResendCooldown(60);
      setResendFeedback(
        isRtl
          ? `تم إرسال رسالة التفعيل إلى بريدك (${email.trim()}). افتح بريدك واضغط على زر "تفعيل الحساب الآن" أو أدخل الرمز أدناه.`
          : `An activation email was sent to (${email.trim()}). Click "Activate Account" in your inbox or enter the 6-digit code below.`
      );
    } catch (err: any) {
      setErrorMsg(err.message || (isRtl ? 'فشل إنشاء الحساب' : 'Registration failed'));
    } finally {
      setIsLoading(false);
    }
  };

  const cleanDigits = (val: string) => (val || '')
    .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString())
    .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d).toString())
    .replace(/\D/g, '')
    .slice(0, 6);

  const handleCheckLinkNow = async () => {
    setErrorMsg(null);
    setIsCheckingLink(true);
    try {
      const status = await checkLinkActivation(email.trim());
      if (status.activated) {
        setLinkActivated(true);
        onNavigate('login');
      } else {
        setErrorMsg(
          isRtl
            ? 'لم يتم الضغط على رابط التفعيل في بريدك بعد. افتح البريد واضغط على زر التفعيل أو أدخل الرمز المكون من 6 أرقام.'
            : 'Activation link has not been clicked yet. Open your inbox and click Activate, or enter the 6-digit code.'
        );
      }
    } finally {
      setIsCheckingLink(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setResendFeedback(null);

    const cleanedCode = cleanDigits(verificationCodeInput);
    if (!cleanedCode || cleanedCode.length < 6) {
      setErrorMsg(isRtl ? 'يرجى إدخال رمز التحقق المكون من 6 أرقام' : 'Please enter the 6-digit verification code');
      return;
    }

    setIsVerifying(true);
    try {
      await verifyEmail(email.trim(), cleanedCode);
      onNavigate('dashboard');
    } catch (err: any) {
      setErrorMsg(err.message || (isRtl ? 'رمز التحقق غير صحيح' : 'Invalid verification code'));
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0) return;
    setErrorMsg(null);
    try {
      await resendVerification(email.trim());
      setResendCooldown(60);
      setResendFeedback(
        isRtl
          ? 'تم إعادة إرسال رابط ورمز التفعيل بنجاح إلى بريدك الإلكتروني.'
          : 'A fresh activation link and code were sent to your email.'
      );
    } catch (err: any) {
      setErrorMsg(err.message || (isRtl ? 'تعذر إعادة إرسال الرسالة' : 'Could not resend email'));
    }
  };

  const handleGoogleSignUp = async () => {
    setErrorMsg(null);
    setGoogleLoading(true);
    try {
      const result = await loginWithGoogle();
      if (!result.cancelled && !result.isAdmin) {
        onNavigate('dashboard');
      }
    } catch (err: any) {
      setErrorMsg(err.message || (isRtl ? 'تعذر التسجيل عبر Google' : 'Google sign-up failed'));
    } finally {
      setGoogleLoading(false);
    }
  };

  if (step === 'verify') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 py-12">
        <div className="max-w-md w-full space-y-6">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
            <div className="p-6 sm:p-8">

              <div className="text-center mb-6">
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-xs ring-4 ${
                  linkActivated
                    ? 'bg-emerald-100 text-emerald-700 ring-emerald-50'
                    : 'bg-teal-100 text-teal-700 ring-teal-50'
                }`}>
                  {linkActivated ? <CheckCircle2 className="w-7 h-7" /> : <Mail className="w-7 h-7" />}
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  {linkActivated
                    ? (isRtl ? 'تم تفعيل حسابك بنجاح!' : 'Account Activated!')
                    : (isRtl ? 'فعّل حسابك من بريدك الإلكتروني' : 'Activate Your Account')}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                  {linkActivated
                    ? (isRtl
                        ? 'حسابك جاهز الآن — اضغط بالأسفل للانتقال لتسجيل الدخول.'
                        : 'Your account is now active — click below to sign in.')
                    : (isRtl
                        ? 'افتح رسالة التفعيل المرسلة إلى بريدك واضغط على زر "تفعيل الحساب الآن"، أو أدخل رمز التأكيد أدناه.'
                        : 'Open the activation email in your inbox and click "Activate Account", or enter the 6-digit code below.')}
                </p>
              </div>

              <div className="mb-5 p-3.5 bg-teal-50/80 border border-teal-200/80 rounded-xl text-center">
                <span className="text-[11px] font-semibold text-teal-800 block">
                  {t.auth.codeSentTo}
                </span>
                <span className="text-sm font-bold text-teal-950 font-mono tracking-tight block mt-0.5" dir="ltr">
                  {email}
                </span>
              </div>

              {resendFeedback && (
                <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
                  <span>{resendFeedback}</span>
                </div>
              )}

              {errorMsg && (
                <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Primary CTA for link activation */}
              {linkActivated ? (
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm shadow-md transition flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isRtl ? 'الانتقال لتسجيل الدخول الآن' : 'Proceed to Sign In'}</span>
                  <ArrowRight className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleCheckLinkNow}
                    disabled={isCheckingLink}
                    className="w-full py-3 mb-5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-teal-600/20 transition disabled:opacity-60 flex items-center justify-center gap-2"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>
                      {isCheckingLink
                        ? t.common.loading
                        : isRtl
                          ? 'ضغطت على رابط التفعيل — متابعة لتسجيل الدخول'
                          : 'I Clicked the Activation Link — Sign In'}
                    </span>
                  </button>

                  <div className="relative my-4">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-slate-200" />
                    </div>
                    <div className="relative flex justify-center text-[11px]">
                      <span className="bg-white px-3 text-slate-400 font-semibold">
                        {isRtl ? 'أو فعّل باستخدام الرمز المكون من 6 أرقام' : 'Or activate with the 6-digit code'}
                      </span>
                    </div>
                  </div>

                  <form onSubmit={handleVerifyCode} className="space-y-3.5">
                    <div>
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        value={verificationCodeInput}
                        onChange={(e) => setVerificationCodeInput(cleanDigits(e.target.value))}
                        placeholder="••••••"
                        className="w-full py-3 px-4 text-center text-2xl font-mono font-bold tracking-[0.5em] bg-slate-50 border-2 border-teal-500/40 focus:border-teal-600 rounded-xl text-slate-900 focus:bg-white focus:outline-none focus:ring-4 focus:ring-teal-500/20 transition"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isVerifying || verificationCodeInput.length < 6}
                      className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm transition disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      <KeyRound className="w-4 h-4" />
                      <span>{isVerifying ? t.common.loading : t.auth.verifyAndLogin}</span>
                    </button>
                  </form>
                </>
              )}

              <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col gap-2.5 text-center text-xs">
                {!linkActivated && (
                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={resendCooldown > 0}
                    className="font-semibold text-teal-700 hover:text-teal-800 disabled:text-slate-400 flex items-center justify-center gap-1.5 transition"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${resendCooldown > 0 ? 'opacity-40' : ''}`} />
                    <span>
                      {resendCooldown > 0
                        ? (isRtl ? `إعادة إرسال رسالة التفعيل خلال (${resendCooldown} ثانية)` : `Resend email in (${resendCooldown}s)`)
                        : (isRtl ? 'إعادة إرسال رابط ورمز التفعيل' : 'Resend Activation Email')}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setStep('form');
                    setErrorMsg(null);
                    setResendFeedback(null);
                  }}
                  className="text-slate-500 hover:text-slate-700 hover:underline flex items-center justify-center gap-1 mt-1"
                >
                  <ArrowLeft className={`w-3.5 h-3.5 ${isRtl ? 'rotate-180' : ''}`} />
                  <span>{isRtl ? 'تعديل البريد أو بيانات التسجيل' : 'Edit details or change email'}</span>
                </button>
              </div>

            </div>
          </div>

          <DisclaimerBanner />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 py-12">
      <div className="max-w-md w-full space-y-6">

        <div className="bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
          <div className="p-6 sm:p-8">

            <div className="text-center mb-6">
              <div className="w-12 h-12 bg-teal-100 text-teal-700 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-xs">
                <UserPlus className="w-6 h-6" />
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                {t.auth.registerTitle}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                {isRtl
                  ? 'أنشئ حسابك بخطوة واحدة سريعة — يمكنك تعديل بياناتك الصحية لاحقاً من صفحة الملف الشخصي.'
                  : 'Create your account in seconds — manage your health profile anytime from Settings.'}
              </p>
            </div>

            {errorMsg && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t.auth.fullName} *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isRtl ? 'أدخل اسمك الكامل' : 'Full Name'}
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t.auth.email} *
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  dir="ltr"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t.auth.password} ({isRtl ? '8 أحرف على الأقل' : 'min 8 chars'}) *
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  minLength={8}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t.auth.confirmPassword} *
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  minLength={8}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t.auth.prefLanguage}
                </label>
                <select
                  value={preferredLang}
                  onChange={(e) => setPreferredLang(e.target.value as Language)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900"
                >
                  <option value="ar">العربية (RTL)</option>
                  <option value="en">English (LTR)</option>
                </select>
              </div>

              <div className="pt-1">
                <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={termsConsent}
                    onChange={(e) => setTermsConsent(e.target.checked)}
                    className="mt-0.5 rounded text-teal-600 focus:ring-teal-500 w-4 h-4"
                  />
                  <span className="leading-relaxed">
                    {t.auth.termsConsent}
                  </span>
                </label>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-teal-600/20 hover:shadow-lg transition disabled:opacity-60 flex items-center justify-center gap-2 mt-2"
              >
                <span>{isLoading ? t.common.loading : t.auth.submitRegister}</span>
                <ArrowRight className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
              </button>
            </form>

            <div className="relative my-5">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="bg-white px-3 text-slate-400">
                  {isRtl ? 'أو التسجيل الفوري بحساب موثّق' : 'Or register instantly with Google'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGoogleSignUp}
              disabled={googleLoading || isLoading}
              className="w-full py-2.5 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm transition flex items-center justify-center gap-2.5 disabled:opacity-60"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              <span>
                {googleLoading
                  ? t.common.loading
                  : isRtl
                    ? 'إنشاء حساب موثّق عبر Google'
                    : 'Sign up with Google'}
              </span>
            </button>

            <div className="mt-6 text-center text-xs text-slate-600">
              <span>{t.auth.hasAccount} </span>
              <button
                onClick={() => onNavigate('login')}
                className="font-bold text-teal-700 hover:underline"
              >
                {t.nav.login}
              </button>
            </div>

          </div>
        </div>

        <DisclaimerBanner />
      </div>
    </div>
  );
};
