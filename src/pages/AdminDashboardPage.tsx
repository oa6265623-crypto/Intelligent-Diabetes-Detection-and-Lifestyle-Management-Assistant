import React, { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth, PRIMARY_ADMIN_EMAIL } from '../contexts/AuthContext';
import { ApiService } from '../services/api';
import { User } from '../types';
import {
  fetchActiveModelInfo,
  trainModelWithDataset,
  LiveModelInfo
} from '../services/mlEngine';
import { EmailService } from '../services/emailService';
import {
  ShieldCheck,
  Users,
  Activity,
  BrainCircuit,
  Trash2,
  PhoneCall,
  Save,
  CheckCircle2,
  RefreshCw,
  Mail,
  Send,
  AlertCircle,
  Upload,
  Download,
  Database,
  LogOut,
  Globe,
  Search
} from 'lucide-react';

interface AdminDashboardPageProps {
  onExitToLanding?: () => void;
}

const EGYPT_EMERGENCY_NUMBERS = [
  { number: '123', labelAr: 'الإسعاف المصري', labelEn: 'Egyptian Ambulance' },
  { number: '137', labelAr: 'الرعاية الحرجة والطوارئ', labelEn: 'Critical Care & ER' },
  { number: '105', labelAr: 'خط وزارة الصحة', labelEn: 'Ministry of Health' },
  { number: '122', labelAr: 'شرطة النجدة', labelEn: 'Police Emergency' },
  { number: '180', labelAr: 'المطافئ والحماية المدنية', labelEn: 'Civil Defense / Fire' }
];

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({ onExitToLanding }) => {
  const { language, toggleLanguage, t, isRtl } = useLanguage();
  const { user, adminToken, logout } = useAuth();

  const [usersList, setUsersList] = useState<User[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalReadings: 0,
    totalAssessments: 0,
    activeArticles: 4
  });

  // Delete user inline confirmation
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);

  // Database cleanup state
  const [showCleanDbConfirm, setShowCleanDbConfirm] = useState(false);
  const [isCleaningDb, setIsCleaningDb] = useState(false);
  const [cleanDbMessage, setCleanDbMessage] = useState<string | null>(null);

  // Egypt emergency hotline config
  const [emergencyPhone, setEmergencyPhone] = useState<string>(ApiService.getEmergencyHotline());
  const [saveEmergencySuccess, setSaveEmergencySuccess] = useState(false);

  // Email test state
  const [testEmailRecipient, setTestEmailRecipient] = useState<string>(PRIMARY_ADMIN_EMAIL);
  const [isSendingTestEmail, setIsSendingTestEmail] = useState<boolean>(false);
  const [testEmailResult, setTestEmailResult] = useState<{ success: boolean; message: string } | null>(null);

  // AI Model simple management state
  const [modelInfo, setModelInfo] = useState<LiveModelInfo>({ trained: false, mode: 'baseline_estimator' });
  const [datasetName, setDatasetName] = useState<string>('Custom Clinical Dataset');
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [uploadedContent, setUploadedContent] = useState<string>('');
  const [uploadedFormat, setUploadedFormat] = useState<'csv' | 'json'>('csv');
  const [isTraining, setIsTraining] = useState(false);
  const [trainResult, setTrainResult] = useState<{ success: boolean; message: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadData = async () => {
    const [list, adminStats, liveModel] = await Promise.all([
      ApiService.getAdminUsers(),
      ApiService.getAdminStats(),
      fetchActiveModelInfo()
    ]);
    // Exclude primary admin account from regular patient accounts table
    const patientAccounts = list.filter(
      (u) => u.email?.trim().toLowerCase() !== PRIMARY_ADMIN_EMAIL && u.id !== 'admin_primary'
    );
    setUsersList(patientAccounts);
    setStats({
      ...adminStats,
      totalUsers: patientAccounts.length
    });
    setModelInfo(liveModel);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleLogout = async () => {
    await logout();
    onExitToLanding?.();
  };

  const handleConfirmDeleteUser = async (targetUserId: string) => {
    await ApiService.deleteAdminUser(targetUserId);
    setConfirmDeleteUserId(null);
    await loadData();
  };

  const handleCleanDatabase = async () => {
    setIsCleaningDb(true);
    setCleanDbMessage(null);
    try {
      const result = await ApiService.cleanDatabaseForProduction(user?.id);
      setCleanDbMessage(
        isRtl
          ? `تم تنظيف قاعدة البيانات بنجاح: حذف ${result.deletedUsers} حساب، ${result.deletedReadings} قراءة، و ${result.deletedAssessments} تقييم.`
          : `Database cleaned: removed ${result.deletedUsers} accounts, ${result.deletedReadings} readings, and ${result.deletedAssessments} assessments.`
      );
      setShowCleanDbConfirm(false);
      await loadData();
    } finally {
      setIsCleaningDb(false);
    }
  };

  const handleSaveEmergency = async (e: React.FormEvent) => {
    e.preventDefault();
    await ApiService.updateEmergencyHotline(emergencyPhone.trim());
    setSaveEmergencySuccess(true);
    setTimeout(() => setSaveEmergencySuccess(false), 3000);
  };

  const handleDownloadCsvTemplate = () => {
    const template = [
      'age,bmi,family_history,physical_activity,systolic_bp,fasting_glucose,hba1c,insulin,outcome',
      '48,31.4,1,sedentary,138,134,6.7,165,1',
      '27,22.1,0,active,112,86,5.1,62,0'
    ].join('\n');

    const blob = new Blob([template], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'diabetes_training_template.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFileName(file.name);
    setDatasetName(file.name.replace(/\.(csv|json)$/i, ''));
    setUploadedFormat(file.name.toLowerCase().endsWith('.json') ? 'json' : 'csv');

    const reader = new FileReader();
    reader.onload = () => {
      setUploadedContent(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.readAsText(file);
  };

  const handleTrainNow = async () => {
    setTrainResult(null);
    if (!uploadedContent.trim()) {
      setTrainResult({
        success: false,
        message: isRtl ? 'اختر ملف CSV أو JSON أولاً.' : 'Please choose a CSV or JSON dataset file first.'
      });
      return;
    }

    setIsTraining(true);
    try {
      const payload =
        uploadedFormat === 'json'
          ? {
              datasetName,
              records: (() => {
                const parsed = JSON.parse(uploadedContent);
                return Array.isArray(parsed) ? parsed : parsed.records;
              })(),
              nTrees: 100,
              adminToken
            }
          : {
              datasetName,
              csv: uploadedContent,
              nTrees: 100,
              adminToken
            };

      const res = await trainModelWithDataset(payload);
      if (res.success && res.model) {
        setTrainResult({
          success: true,
          message: isRtl
            ? `تم تحديث وتدريب النموذج بنجاح! الدقة: ${(res.model.metrics.accuracy * 100).toFixed(1)}% • ROC-AUC: ${res.model.metrics.rocAuc.toFixed(3)}`
            : `Model retrained successfully! Accuracy: ${(res.model.metrics.accuracy * 100).toFixed(1)}% • ROC-AUC: ${res.model.metrics.rocAuc.toFixed(3)}`
        });
        setUploadedFileName('');
        setUploadedContent('');
        await loadData();
      } else {
        setTrainResult({
          success: false,
          message: res.error || (isRtl ? 'تعذر تدريب النموذج' : 'Training failed')
        });
      }
    } catch (err: any) {
      setTrainResult({
        success: false,
        message: err.message || (isRtl ? 'خطأ في قراءة الملف' : 'Invalid dataset file')
      });
    } finally {
      setIsTraining(false);
    }
  };

  const filteredUsers = usersList.filter((u) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      u.name?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">

      {/* Dedicated Standalone Admin Header */}
      <header className="sticky top-0 z-30 bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-teal-600 flex items-center justify-center text-white shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-extrabold text-sm sm:text-base leading-tight truncate">
                {isRtl ? 'صفحة تحكم الأدمن — GlucoSense' : 'GlucoSense Admin Console'}
              </h1>
              <span className="text-[11px] text-slate-300 font-mono block truncate" dir="ltr">
                {PRIMARY_ADMIN_EMAIL}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadData}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isRtl ? 'تحديث' : 'Refresh'}</span>
            </button>

            <button
              onClick={toggleLanguage}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{language === 'en' ? 'العربية' : 'EN'}</span>
            </button>

            <button
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{isRtl ? 'خروج' : 'Logout'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Single-Page Control Workspace */}
      <main className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6 flex-1">

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 mb-1">
              <span className="text-xs font-bold">{isRtl ? 'حسابات المستخدمين' : 'User Accounts'}</span>
              <Users className="w-4 h-4 text-teal-600" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900">{stats.totalUsers}</div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 mb-1">
              <span className="text-xs font-bold">{isRtl ? 'إجمالي القراءات' : 'Total Readings'}</span>
              <Activity className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900">{stats.totalReadings}</div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 mb-1">
              <span className="text-xs font-bold">{isRtl ? 'دقة نموذج الذكاء الاصطناعي' : 'AI Model Accuracy'}</span>
              <BrainCircuit className="w-4 h-4 text-purple-600" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900">
              {modelInfo.trained && modelInfo.model
                ? `${(modelInfo.model.metrics.accuracy * 100).toFixed(1)}%`
                : '—'}
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 mb-1">
              <span className="text-xs font-bold">{isRtl ? 'طوارئ مصر (الإسعاف)' : 'Egypt Ambulance'}</span>
              <PhoneCall className="w-4 h-4 text-rose-600" />
            </div>
            <div className="text-xl font-extrabold text-rose-700 truncate">{emergencyPhone}</div>
          </div>
        </div>

        {/* Section 1: All User Accounts Control */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-extrabold text-base text-slate-900">
                {isRtl ? 'التحكم في حسابات المستخدمين' : 'User Accounts Management'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isRtl
                  ? 'جميع الحسابات المسجلة معزولة تماماً، ولا يمكن لأي مستخدم آخر امتلاك صلاحية الأدمن.'
                  : 'All registered patient accounts are strictly isolated. Admin access is exclusively locked to your account.'}
              </p>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute top-2.5 start-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isRtl ? 'بحث بالاسم أو الإيميل...' : 'Search by name or email...'}
                className="w-full ps-9 pe-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold text-[11px]">
                <tr>
                  <th className="px-4 py-3 text-start">{isRtl ? 'الاسم' : 'Name'}</th>
                  <th className="px-4 py-3 text-start">{isRtl ? 'البريد الإلكتروني' : 'Email'}</th>
                  <th className="px-4 py-3 text-start">{isRtl ? 'العمر' : 'Age'}</th>
                  <th className="px-4 py-3 text-start">{isRtl ? 'تاريخ التسجيل' : 'Joined'}</th>
                  <th className="px-4 py-3 text-center">{isRtl ? 'حذف الحساب' : 'Delete'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                      {isRtl ? 'لا توجد حسابات مستخدمين مسجلة حالياً.' : 'No registered user accounts yet.'}
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-bold text-slate-900">{u.name}</td>
                      <td className="px-4 py-3 text-slate-600 font-mono" dir="ltr">{u.email}</td>
                      <td className="px-4 py-3 text-slate-600">{u.age || '—'}</td>
                      <td className="px-4 py-3 text-slate-500">
                        {u.createdAt ? new Date(u.createdAt).toLocaleDateString(isRtl ? 'ar-EG' : 'en-US') : '—'}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {confirmDeleteUserId === u.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => handleConfirmDeleteUser(u.id)}
                              className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-[11px] font-bold transition"
                            >
                              {isRtl ? 'تأكيد الحذف' : 'Confirm'}
                            </button>
                            <button
                              onClick={() => setConfirmDeleteUserId(null)}
                              className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-semibold transition"
                            >
                              {isRtl ? 'إلغاء' : 'Cancel'}
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmDeleteUserId(u.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-rose-600 hover:bg-rose-50 rounded-lg font-semibold transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{isRtl ? 'حذف' : 'Delete'}</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 2 & 3 Side by Side */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          {/* AI Model Control Card */}
          <section className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <BrainCircuit className="w-5 h-5 text-purple-600" />
                <h2 className="font-extrabold text-sm text-slate-900">
                  {isRtl ? 'نموذج الذكاء الاصطناعي (Random Forest)' : 'AI Prediction Model'}
                </h2>
              </div>
              <button
                type="button"
                onClick={handleDownloadCsvTemplate}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-bold flex items-center gap-1 transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isRtl ? 'قالب CSV' : 'CSV Template'}</span>
              </button>
            </div>

            {modelInfo.trained && modelInfo.model ? (
              <div className="space-y-3">
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs">
                  <div className="font-bold text-emerald-950">{modelInfo.model.datasetName}</div>
                  <div className="text-emerald-800 mt-1">
                    {isRtl
                      ? `${modelInfo.model.metrics.nTotalSamples} سجل • ${modelInfo.model.hyperparameters.nTrees} شجرة قرار`
                      : `${modelInfo.model.metrics.nTotalSamples} records • ${modelInfo.model.hyperparameters.nTrees} decision trees`}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                    <div className="text-[10px] text-slate-500">Accuracy</div>
                    <div className="text-base font-extrabold text-slate-900">
                      {(modelInfo.model.metrics.accuracy * 100).toFixed(1)}%
                    </div>
                  </div>
                  <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                    <div className="text-[10px] text-slate-500">ROC-AUC</div>
                    <div className="text-base font-extrabold text-teal-700">
                      {modelInfo.model.metrics.rocAuc.toFixed(3)}
                    </div>
                  </div>
                  <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                    <div className="text-[10px] text-slate-500">F1 Score</div>
                    <div className="text-base font-extrabold text-slate-900">
                      {(modelInfo.model.metrics.f1Score * 100).toFixed(1)}%
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
                {isRtl ? 'لم يتم رفع بيانات تدريب بعد.' : 'No dataset trained yet.'}
              </div>
            )}

            {trainResult && (
              <div className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                trainResult.success
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}>
                {trainResult.success ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                <span>{trainResult.message}</span>
              </div>
            )}

            <div className="pt-2 space-y-2.5">
              <div className="text-xs font-bold text-slate-700">
                {isRtl ? 'إعادة التدريب على ملف بيانات جديد (Kaggle / CSV / JSON):' : 'Retrain with a new CSV or JSON dataset:'}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.json,text/csv,application/json"
                onChange={handleFileSelected}
                className="hidden"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 flex items-center gap-1.5 transition"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadedFileName || (isRtl ? 'اختيار ملف بيانات' : 'Choose Dataset File')}</span>
                </button>

                <button
                  type="button"
                  disabled={isTraining || !uploadedContent}
                  onClick={handleTrainNow}
                  className="px-4 py-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition"
                >
                  {isTraining ? (isRtl ? 'جاري التدريب...' : 'Training...') : (isRtl ? 'تدريب وتفعيل' : 'Train & Activate')}
                </button>
              </div>
            </div>
          </section>

          {/* Egypt Emergency Numbers + Email Test + Cleanup */}
          <section className="space-y-6">

            {/* Egyptian Emergency Numbers */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                <PhoneCall className="w-5 h-5 text-rose-600" />
                <h2 className="font-extrabold text-sm text-slate-900">
                  {isRtl ? 'أرقام الطوارئ المصرية المعتمدة' : 'Egypt Emergency Numbers'}
                </h2>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {EGYPT_EMERGENCY_NUMBERS.map((item) => (
                  <div key={item.number} className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                    <div className="text-base font-extrabold text-rose-700 font-mono">{item.number}</div>
                    <div className="text-[11px] font-semibold text-slate-700">
                      {isRtl ? item.labelAr : item.labelEn}
                    </div>
                  </div>
                ))}
              </div>

              {saveEmergencySuccess && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>{t.common.saved}</span>
                </div>
              )}

              <form onSubmit={handleSaveEmergency} className="flex gap-2">
                <input
                  type="text"
                  value={emergencyPhone}
                  onChange={(e) => setEmergencyPhone(e.target.value)}
                  placeholder="123 (الإسعاف المصري)"
                  className="flex-1 px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900"
                  required
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition shrink-0"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isRtl ? 'حفظ' : 'Save'}</span>
                </button>
              </form>
            </div>

            {/* Email Test + Database Cleanup */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-5">

              {/* Gmail SMTP Quick Test */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 font-extrabold text-xs text-slate-900">
                  <Mail className="w-4 h-4 text-teal-600" />
                  <span>{isRtl ? 'اختبار إرسال البريد (Gmail)' : 'Test Gmail SMTP Delivery'}</span>
                </div>

                {testEmailResult && (
                  <div className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 ${
                    testEmailResult.success
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}>
                    {testEmailResult.success ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                    <span>{testEmailResult.message}</span>
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    type="email"
                    value={testEmailRecipient}
                    onChange={(e) => setTestEmailRecipient(e.target.value)}
                    className="flex-1 px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono"
                    dir="ltr"
                  />
                  <button
                    type="button"
                    disabled={isSendingTestEmail || !testEmailRecipient}
                    onClick={async () => {
                      setIsSendingTestEmail(true);
                      setTestEmailResult(null);
                      try {
                        const res = await EmailService.sendTestEmail(testEmailRecipient, adminToken);
                        setTestEmailResult({
                          success: res.success,
                          message: res.success
                            ? (isRtl ? `تم إرسال بريد تجريبي إلى ${testEmailRecipient}` : `Test email sent to ${testEmailRecipient}`)
                            : (res.error || 'Failed to send')
                        });
                      } finally {
                        setIsSendingTestEmail(false);
                      }
                    }}
                    className="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isSendingTestEmail ? '...' : (isRtl ? 'اختبار' : 'Test')}</span>
                  </button>
                </div>
              </div>

              {/* Clean Database */}
              <div className="pt-4 border-t border-slate-100 space-y-2.5">
                <div className="flex items-center gap-2 font-extrabold text-xs text-rose-900">
                  <Database className="w-4 h-4 text-rose-600" />
                  <span>{isRtl ? 'تنظيف قاعدة البيانات بالكامل' : 'Clean Database for Production'}</span>
                </div>

                {cleanDbMessage && (
                  <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs rounded-xl flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{cleanDbMessage}</span>
                  </div>
                )}

                {showCleanDbConfirm ? (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl space-y-2.5">
                    <p className="text-xs font-bold text-rose-900">
                      {isRtl
                        ? 'هل أنت متأكد من مسح كل حسابات المستخدمين والقراءات التجريبية؟'
                        : 'Confirm wiping all non-admin user accounts and readings?'}
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={isCleaningDb}
                        onClick={handleCleanDatabase}
                        className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold transition"
                      >
                        {isCleaningDb ? t.common.loading : (isRtl ? 'نعم، مسح الآن' : 'Yes, Wipe Now')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowCleanDbConfirm(false)}
                        className="px-3.5 py-1.5 bg-white border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold transition"
                      >
                        {isRtl ? 'إلغاء' : 'Cancel'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowCleanDbConfirm(true)}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{isRtl ? 'مسح الحسابات والقراءات التجريبية' : 'Wipe All Test Accounts & Data'}</span>
                  </button>
                )}
              </div>

            </div>
          </section>

        </div>
      </main>
    </div>
  );
};
