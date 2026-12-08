import React, { useState, useMemo, useEffect } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { UserPlus, AlertCircle, CheckCircle2, ArrowRight, Mail, KeyRound, RefreshCw, ArrowLeft } from 'lucide-react';
import { Language } from '../types';

interface RegisterPageProps {
  onNavigate: (page: string) => void;
}

export const RegisterPage: React.FC<RegisterPageProps> = ({ onNavigate }) => {
  const { t, isRtl, setLanguage } = useLanguage();
  const { register, verifyEmail, resendVerification, loginWithGoogle } = useAuth();
  const [googleLoading, setGoogleLoading] = useState(false);

  const [step, setStep] = useState<'form' | 'verify'>('form');
  const [verificationCodeInput, setVerificationCodeInput] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendFeedback, setResendFeedback] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [age, setAge] = useState<string>('35');
  const [height, setHeight] = useState<string>('172');
  const [weight, setWeight] = useState<string>('76');
  const [familyHistory, setFamilyHistory] = useState<boolean>(false);
  const [physicalActivity, setPhysicalActivity] = useState<'sedentary' | 'light' | 'moderate' | 'active'>('moderate');
  const [smokingStatus, setSmokingStatus] = useState<'never' | 'former' | 'current'>('never');
  const [preferredLang, setPreferredLang] = useState<Language>('en');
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

  // Compute live BMI
  const computedBmi = useMemo(() => {
    const h = parseFloat(height);
    const w = parseFloat(weight);
    if (h > 0 && w > 0) {
      return (w / Math.pow(h / 100, 2)).toFixed(1);
    }
    return '0.0';
  }, [height, weight]);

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
        age: parseInt(age) || 30,
        height: parseFloat(height) || 170,
        weight: parseFloat(weight) || 70,
        familyHistory,
        physicalActivity,
        smokingStatus,
        preferredLanguage: preferredLang
      });
      // Synchronize language if selected
      setLanguage(preferredLang);
      // Switch to email verification step - DO NOT allow entry without code
      setStep('verify');
      setResendCooldown(60);
      setResendFeedback(
        isRtl
          ? `تم إرسال رمز تأكيد مكوّن من 6 أرقام إلى بريدك الإلكتروني (${email.trim()}).`
          : `A 6-digit confirmation code has been dispatched to your email (${email.trim()}).`
      );
    } catch (err: any) {
      setErrorMsg(err.message || 'Registration failed');
    } finally {
      setIsLoading(false);
    }
  };

  const cleanDigits = (val: string) => (val || '')
    .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString())
    .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d).toString())
    .replace(/\D/g, '')
    .slice(0, 6);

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
      // Upon successful verification, proceed to risk assessment
      onNavigate('risk');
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
          ? 'تم إرسال رمز تحقق جديد بنجاح إلى بريدك الإلكتروني.'
          : 'A fresh verification code was sent to your email.'
      );
    } catch (err: any) {
      setErrorMsg(err.message || (isRtl ? 'تعذر إعادة إرسال الرمز' : 'Could not resend code'));
    }
  };

  const handleGoogleSignUp = async () => {
    setErrorMsg(null);
    setGoogleLoading(true);
    try {
      const result = await loginWithGoogle();
      if (!result.isAdmin) {
        onNavigate('risk');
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
                <div className="w-14 h-14 bg-teal-100 text-teal-700 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-xs ring-4 ring-teal-50">
                  <Mail className="w-7 h-7" />
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  {t.auth.verifyEmailTitle}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                  {t.auth.verifyEmailDesc}
                </p>
              </div>

              {/* Email badge */}
              <div className="mb-5 p-3.5 bg-teal-50/80 border border-teal-200/80 rounded-xl text-center">
                <span className="text-[11px] font-semibold text-teal-800 block">
                  {t.auth.codeSentTo}
                </span>
                <span className="text-sm font-bold text-teal-950 font-mono tracking-tight block mt-0.5">
                  {email}
                </span>
                <div className="mt-2 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-teal-100/70 text-[10px] text-teal-800 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span>{isRtl ? 'مرسل عبر Gmail SMTP الرسمي' : 'Dispatched via Gmail SMTP'}</span>
                </div>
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

              <form onSubmit={handleVerifyCode} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-2 text-center">
                    {t.auth.enterCode}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    maxLength={6}
                    value={verificationCodeInput}
                    onChange={(e) => setVerificationCodeInput(cleanDigits(e.target.value))}
                    placeholder="••••••"
                    className="w-full py-3.5 px-4 text-center text-2xl font-mono font-bold tracking-[0.5em] bg-slate-50 border-2 border-teal-500/40 focus:border-teal-600 rounded-xl text-slate-900 focus:bg-white focus:outline-none focus:ring-4 focus:ring-teal-500/20 transition"
                  />
                  <p className="text-[11px] text-slate-400 text-center mt-1.5">
                    {isRtl ? 'رمز التحقق مكوّن من 6 أرقام (صالح لمدة 15 دقيقة)' : '6 digits verification code (valid for 15 minutes)'}
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={isVerifying || verificationCodeInput.length < 6}
                  className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-teal-600/20 hover:shadow-lg transition disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{isVerifying ? t.common.loading : t.auth.verifyAndLogin}</span>
                  <ArrowRight className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
                </button>
              </form>

              <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col gap-2.5 text-center text-xs">
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resendCooldown > 0}
                  className="font-semibold text-teal-700 hover:text-teal-800 disabled:text-slate-400 flex items-center justify-center gap-1.5 transition"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${resendCooldown > 0 ? 'opacity-40' : ''}`} />
                  <span>
                    {resendCooldown > 0
                      ? (isRtl ? `إعادة إرسال الرمز خلال (${resendCooldown} ثانية)` : `Resend code in (${resendCooldown}s)`)
                      : t.auth.resendCode}
                  </span>
                </button>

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
                  <span>{isRtl ? 'تعديل بيانات التسجيل أو البريد' : 'Edit details or change email'}</span>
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
      <div className="max-w-2xl w-full space-y-6">
        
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
                {t.auth.registerDesc}
              </p>
            </div>

            {errorMsg && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              
              {/* Account Credentials */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t.auth.fullName} *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={isRtl ? 'الاسم الكامل' : 'Full Name'}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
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
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t.auth.password} (min 8 chars) *
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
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
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              {/* Biometrics & Vitals */}
              <div className="pt-2 border-t border-slate-100">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                  {isRtl ? 'المؤشرات الحيوية لنموذج تعلم الآلة (ML Features)' : 'Biometrics & ML Input Features'}
                </span>

                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t.auth.age}
                    </label>
                    <input
                      type="number"
                      value={age}
                      min="15"
                      max="110"
                      onChange={(e) => setAge(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t.auth.height}
                    </label>
                    <input
                      type="number"
                      value={height}
                      min="100"
                      max="240"
                      onChange={(e) => setHeight(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t.auth.weight}
                    </label>
                    <input
                      type="number"
                      value={weight}
                      min="30"
                      max="250"
                      onChange={(e) => setWeight(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                    />
                  </div>
                  <div className="col-span-3 sm:col-span-1">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t.auth.bmiComputed}
                    </label>
                    <div className="px-3 py-2 bg-teal-50 border border-teal-200 rounded-xl text-xs font-bold text-teal-800 text-center">
                      {computedBmi} kg/m²
                    </div>
                  </div>
                </div>
              </div>

              {/* Lifestyle & Clinical History */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t.auth.familyHistory}
                  </label>
                  <select
                    value={familyHistory ? 'yes' : 'no'}
                    onChange={(e) => setFamilyHistory(e.target.value === 'yes')}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                  >
                    <option value="no">{t.auth.familyHistoryNo}</option>
                    <option value="yes">{t.auth.familyHistoryYes}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t.auth.physicalActivity}
                  </label>
                  <select
                    value={physicalActivity}
                    onChange={(e) => setPhysicalActivity(e.target.value as any)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                  >
                    <option value="sedentary">{t.auth.actSedentary}</option>
                    <option value="light">{t.auth.actLight}</option>
                    <option value="moderate">{t.auth.actModerate}</option>
                    <option value="active">{t.auth.actActive}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t.auth.smokingStatus}
                  </label>
                  <select
                    value={smokingStatus}
                    onChange={(e) => setSmokingStatus(e.target.value as any)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                  >
                    <option value="never">{t.auth.smokeNever}</option>
                    <option value="former">{t.auth.smokeFormer}</option>
                    <option value="current">{t.auth.smokeCurrent}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t.auth.prefLanguage}
                  </label>
                  <select
                    value={preferredLang}
                    onChange={(e) => setPreferredLang(e.target.value as Language)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                  >
                    <option value="en">English (LTR)</option>
                    <option value="ar">العربية (RTL)</option>
                  </select>
                </div>
              </div>

              {/* Terms Consent */}
              <div className="pt-2">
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

              {/* Submit */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-teal-600/20 hover:shadow-lg transition disabled:opacity-60 flex items-center justify-center gap-2 mt-4"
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
                  {isRtl ? 'أو التسجيل الفوري بحساب موثّق' : 'Or register instantly with a verified account'}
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
