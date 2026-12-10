import React, { useState, useEffect } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import {
  UserCircle2,
  Globe,
  Lock,
  Trash2,
  Save,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

interface ProfilePageProps {
  onNavigate: (page: string) => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({ onNavigate }) => {
  const { t, language, setLanguage, isRtl } = useLanguage();
  const { user, updateProfile, changePassword, deleteAccount } = useAuth();

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [age, setAge] = useState(String(user?.age ?? 30));
  const [height, setHeight] = useState(String(user?.height ?? 170));
  const [weight, setWeight] = useState(String(user?.weight ?? 70));
  const [familyHistory, setFamilyHistory] = useState<boolean>(user?.familyHistory ?? false);
  const [physicalActivity, setPhysicalActivity] = useState(user?.physicalActivity || 'moderate');
  const [smokingStatus, setSmokingStatus] = useState<'never' | 'former' | 'current'>(user?.smokingStatus || 'never');

  // Password state
  const [currPassword, setCurrPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passSuccess, setPassSuccess] = useState(false);
  const [passError, setPassError] = useState('');
  const [isUpdatingPass, setIsUpdatingPass] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Sync form state whenever the authenticated user changes (including auto-sync from readings/assessments)
  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setEmail(user.email || '');
      setAge(String(user.age ?? 30));
      setHeight(String(user.height ?? 170));
      setWeight(String(user.weight ?? 70));
      setFamilyHistory(Boolean(user.familyHistory));
      setPhysicalActivity(user.physicalActivity || 'moderate');
      setSmokingStatus(user.smokingStatus || 'never');
    }
  }, [user]);

  if (!user) return null;

  const isFixedSystemAccount =
    user.email?.trim().toLowerCase() === 'admin@omar.com' ||
    user.email?.trim().toLowerCase() === 'test@omar.com';

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveSuccess(false);
    setSaveError('');
    try {
      const parsedAge = parseFloat(age);
      const parsedHeightVal = parseFloat(height);
      const parsedWeightVal = parseFloat(weight);
      await updateProfile({
        name: name.trim(),
        email: isFixedSystemAccount ? user.email : email.trim().toLowerCase(),
        age: Number.isFinite(parsedAge) && parsedAge >= 0 ? Math.round(parsedAge) : user.age,
        height: Number.isFinite(parsedHeightVal) && parsedHeightVal >= 0 ? parsedHeightVal : user.height,
        weight: Number.isFinite(parsedWeightVal) && parsedWeightVal >= 0 ? parsedWeightVal : user.weight,
        familyHistory,
        physicalActivity: physicalActivity as 'sedentary' | 'light' | 'moderate' | 'active',
        smokingStatus
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      setSaveError(err?.message || (isRtl ? 'تعذر حفظ التعديلات' : 'Failed to save changes'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassError('');
    setPassSuccess(false);
    if (newPassword.length < 8) {
      setPassError(t.auth.passLength);
      return;
    }
    setIsUpdatingPass(true);
    try {
      await changePassword(currPassword, newPassword);
      setPassSuccess(true);
      setCurrPassword('');
      setNewPassword('');
      setTimeout(() => setPassSuccess(false), 3000);
    } catch (err: any) {
      setPassError(err.message || (isRtl ? 'فشل تحديث كلمة المرور' : 'Failed to update password'));
    } finally {
      setIsUpdatingPass(false);
    }
  };

  const handleConfirmDeleteAccount = async () => {
    setIsDeleting(true);
    try {
      await deleteAccount();
      onNavigate('landing');
    } finally {
      setIsDeleting(false);
    }
  };

  const parsedHeight = parseFloat(height);
  const parsedWeight = parseFloat(weight);
  const bmi = parsedHeight > 0 && parsedWeight > 0
    ? (parsedWeight / Math.pow(parsedHeight / 100, 2)).toFixed(1)
    : '0.0';

  return (
    <div className="space-y-6 pb-12 max-w-4xl mx-auto">
      
      {/* Title Header */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-teal-100 text-teal-700 rounded-2xl flex items-center justify-center">
            <UserCircle2 className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              {t.profile.title}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              {user.email} • {user.role.toUpperCase()}
            </p>
          </div>
        </div>
      </div>

      <DisclaimerBanner />

      {/* Account & Static Health Profile Form */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h3 className="font-bold text-sm text-slate-900">
              {t.profile.personalInfo}
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {isRtl
                ? 'تتحدث المؤشرات الصحية (الوزن، العمر، النشاط، التاريخ العائلي) تلقائياً عند تسجيل أي قراءة جديدة أو تقييم مخاطر.'
                : 'Health metrics (weight, age, activity, family history) automatically stay in sync whenever you log new readings or assessments.'}
            </p>
          </div>
          <span className="text-xs px-2.5 py-1 bg-teal-50 text-teal-800 rounded-lg font-bold">
            BMI: {bmi} kg/m²
          </span>
        </div>

        {saveError && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{saveError}</span>
          </div>
        )}

        {saveSuccess && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{t.common.saved}</span>
          </div>
        )}

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.auth.fullName}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.auth.email}
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isFixedSystemAccount}
                dir="ltr"
                className={`w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono ${
                  isFixedSystemAccount ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : 'bg-slate-50 text-slate-900'
                }`}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.auth.age}
              </label>
              <input
                type="number"
                min="0"
                max="120"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.auth.height}
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="260"
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.auth.weight}
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="350"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.auth.smokingStatus}
              </label>
              <select
                value={smokingStatus}
                onChange={(e) => setSmokingStatus(e.target.value as 'never' | 'former' | 'current')}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
              >
                <option value="never">{t.auth.smokeNever}</option>
                <option value="former">{t.auth.smokeFormer}</option>
                <option value="current">{t.auth.smokeCurrent}</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-xs"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? t.common.loading : t.profile.saveChanges}</span>
          </button>
        </form>
      </div>

      {/* Language Switch Section */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2 mb-3">
          <Globe className="w-5 h-5 text-teal-600" />
          <h3 className="font-bold text-sm text-slate-900">
            {t.profile.languagePref}
          </h3>
        </div>
        <p className="text-xs text-slate-500 mb-4">
          {isRtl ? 'تبديل فوري لكامل النظام بين الواجهة العربية (RTL) والإنجليزية (LTR).' : 'Switch entire interface dynamically between English (LTR) and Arabic (RTL).'}
        </p>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setLanguage('en')}
            className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${
              language === 'en'
                ? 'bg-teal-600 border-teal-600 text-white shadow-xs'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            English (Left to Right)
          </button>
          <button
            onClick={() => setLanguage('ar')}
            className={`px-4 py-2 rounded-xl text-xs font-bold border transition font-cairo ${
              language === 'ar'
                ? 'bg-teal-600 border-teal-600 text-white shadow-xs'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            العربية (من اليمين إلى اليسار)
          </button>
        </div>
      </div>

      {/* Security: Password Change */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
          <Lock className="w-5 h-5 text-teal-600" />
          <h3 className="font-bold text-sm text-slate-900">
            {t.profile.changePassword}
          </h3>
        </div>

        {passError && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{passError}</span>
          </div>
        )}

        {passSuccess && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{isRtl ? 'تم تحديث كلمة المرور بنجاح' : 'Password updated successfully'}</span>
          </div>
        )}

        <form onSubmit={handleChangePassword} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.profile.currentPassword}
              </label>
              <input
                type="password"
                value={currPassword}
                onChange={(e) => setCurrPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.profile.newPassword}
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                required
                minLength={8}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={isUpdatingPass}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition"
          >
            {isUpdatingPass ? t.common.loading : t.profile.updatePasswordBtn}
          </button>
        </form>
      </div>

      {/* Privacy and Account Deletion */}
      <div className="bg-rose-50/50 rounded-2xl p-6 border border-rose-200 shadow-xs space-y-3">
        <h3 className="font-bold text-sm text-rose-950">
          {t.profile.privacySection}
        </h3>
        <p className="text-xs text-rose-800 leading-relaxed">
          {t.profile.deleteWarning}
        </p>
        {showDeleteConfirm ? (
          <div className="p-3.5 bg-white border border-rose-300 rounded-xl space-y-3">
            <p className="text-xs font-bold text-rose-900">
              {isRtl
                ? 'هل أنت متأكد تماماً من رغبتك في حذف حسابك وكافة سجلاتك نهائياً؟ لا يمكن التراجع عن هذا الإجراء.'
                : 'Are you sure you want to permanently delete your account and all associated health records? This cannot be undone.'}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDeleteAccount}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition"
              >
                {isDeleting ? t.common.loading : (isRtl ? 'نعم، احذف حسابي نهائياً' : 'Yes, Permanently Delete')}
              </button>
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition"
              >
                {isRtl ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowDeleteConfirm(true)}
            className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs"
          >
            <Trash2 className="w-4 h-4" />
            <span>{t.profile.deleteAccountBtn}</span>
          </button>
        )}
      </div>

    </div>
  );
};
