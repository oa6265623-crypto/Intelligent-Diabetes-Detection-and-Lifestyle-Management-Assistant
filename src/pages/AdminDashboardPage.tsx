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
  ShieldOff,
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
  Search,
  Pencil,
  Check,
  X,
  Lock,
  User as UserIcon
} from 'lucide-react';

interface AdminDashboardPageProps {
  onExitToLanding?: () => void;
  onSwitchToUserView?: () => void;
}

const EGYPT_EMERGENCY_NUMBERS = [
  { number: '123', labelAr: 'الإسعاف المصري', labelEn: 'Egyptian Ambulance' },
  { number: '137', labelAr: 'الرعاية الحرجة والطوارئ', labelEn: 'Critical Care & ER' },
  { number: '105', labelAr: 'خط وزارة الصحة', labelEn: 'Ministry of Health' },
  { number: '122', labelAr: 'شرطة النجدة', labelEn: 'Police Emergency' },
  { number: '180', labelAr: 'المطافئ والحماية المدنية', labelEn: 'Civil Defense / Fire' }
];

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  onExitToLanding,
  onSwitchToUserView
}) => {
  const { language, toggleLanguage, t, isRtl } = useLanguage();
  const { user, isAdmin, adminToken, logout, applySelfDemotion } = useAuth();

  const [usersList, setUsersList] = useState<User[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalReadings: 0,
    totalAssessments: 0,
    activeArticles: 4
  });

  // Role change, inline name edit & delete user state
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);
  const [updatingRoleEmail, setUpdatingRoleEmail] = useState<string | null>(null);
  const [recentlyChangedRole, setRecentlyChangedRole] = useState<{ email: string; role: 'admin' | 'user' } | null>(null);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editingNameValue, setEditingNameValue] = useState<string>('');
  const [savingNameUserId, setSavingNameUserId] = useState<string | null>(null);
  const [userActionFeedback, setUserActionFeedback] = useState<{ success: boolean; message: string } | null>(null);

  // Database cleanup state
  const [showCleanDbConfirm, setShowCleanDbConfirm] = useState(false);
  const [isCleaningDb, setIsCleaningDb] = useState(false);
  const [cleanDbMessage, setCleanDbMessage] = useState<string | null>(null);

  // Egypt emergency hotline config
  const [emergencyPhone, setEmergencyPhone] = useState<string>(ApiService.getEmergencyHotline());
  const [saveEmergencySuccess, setSaveEmergencySuccess] = useState(false);

  // Email Provider status & test state (Supabase Auth Email / Resend / Gmail SMTP)
  const [smtpStatus, setSmtpStatus] = useState<{
    checked: boolean;
    configured: boolean;
    provider?: string;
    service?: string;
    sender?: string | null;
    host?: string;
    port?: number;
    code?: string;
    error?: string;
  }>({ checked: false, configured: false });
  const [testEmailRecipient, setTestEmailRecipient] = useState<string>('');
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
    const [list, adminStats, liveModel, emailStat] = await Promise.all([
      ApiService.getAdminUsers(adminToken),
      ApiService.getAdminStats(adminToken),
      fetchActiveModelInfo(),
      EmailService.checkStatus()
    ]);

    setUsersList(list);
    setStats({
      ...adminStats,
      totalUsers: list.length
    });
    setModelInfo(liveModel);
    setSmtpStatus({
      checked: true,
      configured: Boolean(emailStat.configured),
      provider: emailStat.provider,
      service: emailStat.service,
      sender: emailStat.sender,
      host: emailStat.host,
      port: emailStat.port,
      code: emailStat.code,
      error: emailStat.error
    });
    setTestEmailRecipient((prev) => prev || (emailStat.sender && emailStat.sender.includes('@') ? emailStat.sender : ''));
  };

  useEffect(() => {
    loadData();
  }, [adminToken]);

  const handleLogout = async () => {
    await logout();
    onExitToLanding?.();
  };

  const handleToggleUserRole = async (targetUser: User) => {
    if (!isAdmin) {
      setUserActionFeedback({
        success: false,
        message: isRtl ? 'غير مصرح: هذه العملية مقتصرة على الأدمن فقط.' : 'Unauthorized: Admin privileges required.'
      });
      return;
    }
    const targetEmail = targetUser.email.trim().toLowerCase();
    if (targetEmail === PRIMARY_ADMIN_EMAIL && targetUser.role === 'admin') {
      setUserActionFeedback({
        success: false,
        message: isRtl
          ? 'حساب الأدمن الرئيسي ثابت ومحمي ولا يمكن تنزيله إلى مستخدم عادي.'
          : 'The primary admin account is permanently locked and cannot be demoted.'
      });
      return;
    }
    const isCurrentSelf =
      targetEmail === user?.email?.trim().toLowerCase() || targetUser.id === user?.id;

    const nextRole: 'admin' | 'user' = targetUser.role === 'admin' ? 'user' : 'admin';
    setUpdatingRoleEmail(targetEmail);
    setUserActionFeedback(null);
    try {
      await ApiService.updateAdminUserRole(targetUser.id, nextRole, targetEmail, adminToken, targetUser);
      if (isCurrentSelf && nextRole === 'user') {
        applySelfDemotion();
        return;
      }
      // Update row immediately so the badge change is instant, then reload verified state from Firestore + Server
      setUsersList(prev =>
        prev.map(u =>
          u.email.trim().toLowerCase() === targetEmail ? { ...u, role: nextRole } : u
        )
      );
      setRecentlyChangedRole({ email: targetEmail, role: nextRole });
      setUserActionFeedback({
        success: true,
        message:
          nextRole === 'admin'
            ? (isRtl
                ? `تمت ترقية (${targetUser.name} — ${targetEmail}) إلى أدمن بنجاح في قاعدة البيانات.`
                : `Promoted (${targetUser.name} — ${targetEmail}) to Admin in database.`)
            : (isRtl
                ? `تم تنزيل (${targetUser.name} — ${targetEmail}) إلى مستخدم عادي بنجاح في قاعدة البيانات.`
                : `Demoted (${targetUser.name} — ${targetEmail}) back to Regular User in database.`)
      });
      await loadData();
    } catch (err: any) {
      setUserActionFeedback({
        success: false,
        message: err?.message || (isRtl ? 'تعذر تعديل صلاحية المستخدم' : 'Failed to update user role')
      });
    } finally {
      setUpdatingRoleEmail(null);
    }
  };

  const handleStartEditName = (targetUser: User) => {
    setEditingUserId(targetUser.id);
    setEditingNameValue(targetUser.name || '');
    setUserActionFeedback(null);
  };

  const handleCancelEditName = () => {
    setEditingUserId(null);
    setEditingNameValue('');
  };

  const handleSaveUserName = async (targetUser: User) => {
    const trimmed = editingNameValue.trim();
    if (!trimmed) {
      setUserActionFeedback({
        success: false,
        message: isRtl ? 'يرجى كتابة اسم غير فارغ.' : 'Please enter a valid name.'
      });
      return;
    }

    setSavingNameUserId(targetUser.id);
    setUserActionFeedback(null);
    try {
      await ApiService.updateAdminUserName(targetUser.id, trimmed, targetUser.email, adminToken, targetUser);
      setEditingUserId(null);
      setEditingNameValue('');
      setUserActionFeedback({
        success: true,
        message: isRtl
          ? `تم تحديث الاسم إلى "${trimmed}" وحفظه في قاعدة البيانات بنجاح.`
          : `Updated name to "${trimmed}" in database successfully.`
      });
      await loadData();
    } catch (err: any) {
      setUserActionFeedback({
        success: false,
        message: err?.message || (isRtl ? 'تعذر تعديل الاسم في قاعدة البيانات.' : 'Failed to update name.')
      });
    } finally {
      setSavingNameUserId(null);
    }
  };

  const handleConfirmDeleteUser = async (targetUser: User) => {
    const targetEmail = targetUser.email.trim().toLowerCase();
    const isCurrentSelf =
      targetEmail === user?.email?.trim().toLowerCase() || targetUser.id === user?.id;

    setUserActionFeedback(null);
    setDeletingUserId(targetUser.id);
    try {
      await ApiService.deleteAdminUser(targetUser.id, adminToken, targetUser.email);
      setConfirmDeleteUserId(null);
      if (isCurrentSelf) {
        await logout();
        onExitToLanding?.();
        return;
      }
      setUserActionFeedback({
        success: true,
        message: isRtl
          ? `تم حذف الحساب (${targetUser.name} — ${targetUser.email}) وكل قراءاته نهائياً من قاعدة البيانات.`
          : `Permanently deleted (${targetUser.name} — ${targetUser.email}) and all data from database.`
      });
      await loadData();
    } catch (err: any) {
      setUserActionFeedback({
        success: false,
        message: err?.message || (isRtl ? 'تعذر حذف الحساب من قاعدة البيانات' : 'Could not delete account')
      });
      setConfirmDeleteUserId(null);
    } finally {
      setDeletingUserId(null);
    }
  };

  const handleCleanDatabase = async () => {
    setIsCleaningDb(true);
    setCleanDbMessage(null);
    try {
      const result = await ApiService.cleanDatabaseForProduction(user?.id, adminToken);
      setCleanDbMessage(
        isRtl
          ? `تم تنظيف قاعدة البيانات بنجاح: حذف ${result.deletedUsers} حساب، ${result.deletedReadings} قراءة، و ${result.deletedAssessments} تقييم (مع الإبقاء على حسابات النظام الثابتة).`
          : `Database cleaned: removed ${result.deletedUsers} accounts, ${result.deletedReadings} readings, and ${result.deletedAssessments} assessments (fixed system accounts preserved).`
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
      u.email?.toLowerCase().includes(q) ||
      u.role?.toLowerCase().includes(q)
    );
  });

  const adminCount = usersList.filter(u => u.role === 'admin').length;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">

      {/* Dedicated Standalone Admin Header */}
      <header className="sticky top-0 z-30 bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-[72px] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white p-1 flex items-center justify-center shrink-0 shadow-xs">
              <img
                src="/assets/aistudio/image_b064eabd.png"
                alt="GlucoSense AI Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="flex flex-col justify-center gap-1 min-w-0 text-start">
              <h1 className="font-bold text-sm sm:text-base leading-normal truncate">
                {isRtl ? 'لوحة تحكم الأدمن — GlucoSense AI' : 'GlucoSense AI Admin Console'}
              </h1>
              <span className="text-xs text-slate-300 font-mono leading-normal block truncate" dir="ltr">
                {user?.email || PRIMARY_ADMIN_EMAIL}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onSwitchToUserView && (
              <button
                onClick={onSwitchToUserView}
                className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5 transition"
              >
                <UserIcon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{isRtl ? 'حسابي الصحي' : 'My Health'}</span>
              </button>
            )}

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
              <span className="text-xs font-bold">{isRtl ? 'إجمالي الحسابات' : 'Total Accounts'}</span>
              <Users className="w-4 h-4 text-teal-600" />
            </div>
            <div className="flex items-baseline gap-2">
              <div className="text-2xl font-extrabold text-slate-900">{stats.totalUsers}</div>
              <span className="text-[11px] font-semibold text-teal-700">
                ({adminCount} {isRtl ? 'أدمن' : 'Admin'})
              </span>
            </div>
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

        {/* Section 1: All User Accounts & Role Promotion Control */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-extrabold text-base text-slate-900">
                {isRtl ? 'إدارة الحسابات والصلاحيات (مستخدم ⇄ أدمن)' : 'Accounts & Role Permissions (User ⇄ Admin)'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isRtl
                  ? 'يعرض جميع المستخدمين المسجلين في قاعدة البيانات السحابية بأسمائهم وبياناتهم، مع صلاحية فعلية لتعديل الاسم، الترقية لأدمن، أو الحذف النهائي.'
                  : 'Lists all users from Cloud Firestore with real database permissions to edit names, promote/demote Admin access, or permanently delete accounts.'}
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

          {userActionFeedback && (
            <div className={`mx-5 mt-4 p-3 rounded-xl border text-xs flex items-center gap-2 ${
              userActionFeedback.success
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}>
              {userActionFeedback.success
                ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                : <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />}
              <span className="font-medium">{userActionFeedback.message}</span>
            </div>
          )}

          <div className="overflow-x-auto mt-2">
            <table className="w-full text-start text-xs">
              <thead className="bg-slate-50 border-y border-slate-200 text-slate-600 font-bold text-[11px]">
                <tr>
                  <th className="px-4 py-3 text-start">{isRtl ? 'الاسم (قابل للتعديل)' : 'Name (Editable)'}</th>
                  <th className="px-4 py-3 text-start">{isRtl ? 'البريد الإلكتروني' : 'Email'}</th>
                  <th className="px-4 py-3 text-start">{isRtl ? 'الصلاحية' : 'Role'}</th>
                  <th className="px-4 py-3 text-start">{isRtl ? 'الحالة' : 'Status'}</th>
                  <th className="px-4 py-3 text-center">{isRtl ? 'الترقية والصلاحية' : 'Admin Role'}</th>
                  <th className="px-4 py-3 text-center">{isRtl ? 'حذف نهائي' : 'Delete'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      {isRtl ? 'لا توجد حسابات مطابقة للبحث.' : 'No matching user accounts.'}
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => {
                    const emailLower = u.email.trim().toLowerCase();
                    const isLockedPrimaryAdmin = emailLower === PRIMARY_ADMIN_EMAIL;
                    const isPrimary = isLockedPrimaryAdmin;
                    const isCurrentSelf = emailLower === user?.email?.trim().toLowerCase();
                    const isFixedTest = emailLower === 'test@omar.com';
                    const isUpdatingThis = updatingRoleEmail === emailLower;
                    const isEditingThis = editingUserId === u.id;
                    const isSavingName = savingNameUserId === u.id;
                    const isDeletingThis = deletingUserId === u.id;
                    const justChanged = recentlyChangedRole?.email === emailLower;

                    return (
                      <tr
                        key={`${u.id}_${emailLower}`}
                        className={`transition-colors ${
                          justChanged
                            ? recentlyChangedRole.role === 'admin'
                              ? 'bg-emerald-50/70'
                              : 'bg-amber-50/70'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="px-4 py-3 min-w-[200px]">
                          {isEditingThis ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={editingNameValue}
                                onChange={(e) => setEditingNameValue(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveUserName(u);
                                  if (e.key === 'Escape') handleCancelEditName();
                                }}
                                maxLength={100}
                                autoFocus
                                className="w-36 sm:w-44 px-2.5 py-1 bg-white border border-teal-400 rounded-lg text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                              />
                              <button
                                type="button"
                                disabled={isSavingName}
                                onClick={() => handleSaveUserName(u)}
                                title={isRtl ? 'حفظ الاسم' : 'Save Name'}
                                className="p-1.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white rounded-lg transition"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={isSavingName}
                                onClick={handleCancelEditName}
                                title={isRtl ? 'إلغاء' : 'Cancel'}
                                className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <div className="font-bold text-slate-900">{u.name}</div>
                                {isPrimary && (
                                  <span className="text-[10px] text-teal-700 font-semibold">
                                    {isRtl ? 'الحساب الرئيسي للنظام' : 'System Primary Account'}
                                  </span>
                                )}
                                {isFixedTest && (
                                  <span className="text-[10px] text-sky-700 font-semibold">
                                    {isRtl ? 'حساب تجريبي' : 'Test Account'}
                                  </span>
                                )}
                                {isCurrentSelf && !isPrimary && (
                                  <span className="text-[10px] text-emerald-700 font-semibold">
                                    {isRtl ? 'حسابك الحالي' : 'Your Current Account'}
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => handleStartEditName(u)}
                                title={isRtl ? 'تعديل الاسم' : 'Edit Name'}
                                className="p-1.5 text-slate-500 hover:text-teal-700 hover:bg-teal-50 rounded-lg transition shrink-0"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-700 font-mono" dir="ltr">{u.email}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col items-start gap-1">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-bold text-[11px] ${
                              u.role === 'admin'
                                ? 'bg-emerald-950 text-emerald-100 border border-emerald-700'
                                : 'bg-slate-100 text-slate-700 border border-slate-200'
                            }`}>
                              {u.role === 'admin'
                                ? <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                                : <UserIcon className="w-3 h-3 text-slate-500" />}
                              <span>
                                {u.role === 'admin'
                                  ? (isRtl ? 'أدمن' : 'Admin')
                                  : (isRtl ? 'مستخدم عادي' : 'User')}
                              </span>
                            </span>
                            {justChanged && (
                              <span className={`text-[10px] font-bold ${
                                recentlyChangedRole.role === 'admin' ? 'text-emerald-700' : 'text-amber-700'
                              }`}>
                                {recentlyChangedRole.role === 'admin'
                                  ? (isRtl ? '✓ تمت الترقية الآن' : '✓ Promoted')
                                  : (isRtl ? '✓ تم التنزيل الآن' : '✓ Demoted')}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-block px-2 py-0.5 rounded-md font-semibold text-[10px] ${
                            u.emailVerified
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}>
                            {u.emailVerified
                              ? (isRtl ? 'مُفعّل' : 'Verified')
                              : (isRtl ? 'بانتظار التفعيل' : 'Pending')}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          {isLockedPrimaryAdmin ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200 select-none">
                              <Lock className="w-3.5 h-3.5 text-teal-600" />
                              <span>{isRtl ? 'أدمن ثابت (محمي)' : 'Fixed Admin'}</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={isUpdatingThis}
                              onClick={() => handleToggleUserRole(u)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition disabled:opacity-50 ${
                                u.role === 'admin'
                                  ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200'
                                  : 'bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200'
                              }`}
                            >
                              {u.role === 'admin' ? (
                                <>
                                  <ShieldOff className="w-3.5 h-3.5" />
                                  <span>{isUpdatingThis ? '...' : (isRtl ? 'تنزيل لمستخدم' : 'Demote to User')}</span>
                                </>
                              ) : (
                                <>
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                  <span>{isUpdatingThis ? '...' : (isRtl ? 'ترقية لأدمن' : 'Promote to Admin')}</span>
                                </>
                              )}
                            </button>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {isLockedPrimaryAdmin ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 text-slate-400 text-[11px] font-semibold select-none">
                              <Lock className="w-3.5 h-3.5" />
                              <span>{isRtl ? 'محمي' : 'Protected'}</span>
                            </span>
                          ) : confirmDeleteUserId === u.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                disabled={isDeletingThis}
                                onClick={() => handleConfirmDeleteUser(u)}
                                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-lg text-[11px] font-bold transition"
                              >
                                {isDeletingThis ? '...' : (isRtl ? 'تأكيد الحذف' : 'Confirm')}
                              </button>
                              <button
                                disabled={isDeletingThis}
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
                    );
                  })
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
                  {isRtl
                    ? `نموذج الذكاء الاصطناعي (${modelInfo.model?.modelType === 'gbdt' ? 'GBDT — XGBoost' : 'ML Engine'})`
                    : `AI Prediction Model (${modelInfo.model?.modelType === 'gbdt' ? 'GBDT — XGBoost' : 'ML Engine'})`}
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
                      ? `${modelInfo.model.metrics.nTotalSamples.toLocaleString()} سجل • ${modelInfo.model.hyperparameters.nTrees} شجرة معززة`
                      : `${modelInfo.model.metrics.nTotalSamples.toLocaleString()} records • ${modelInfo.model.hyperparameters.nTrees} boosted trees`}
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

            {/* Email SMTP Diagnostics & Test + Database Cleanup */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-5">

              {/* Email Provider Live Status & Quick Test (Firebase Auth / Gmail SMTP / Supabase) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-extrabold text-xs text-slate-900">
                    <Mail className="w-4 h-4 text-teal-600" />
                    <span>
                      {smtpStatus.service
                        ? `${isRtl ? 'خدمة البريد:' : 'Mail Service:'} ${smtpStatus.service}`
                        : isRtl ? 'خدمة إرسال البريد (Firebase / Gmail SMTP)' : 'Email Service (Firebase / Gmail SMTP)'}
                    </span>
                  </div>
                  {smtpStatus.checked && (
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                      smtpStatus.configured
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-rose-50 text-rose-800 border border-rose-200'
                    }`}>
                      {smtpStatus.configured
                        ? (isRtl ? 'متصل وجاهز' : 'Connected')
                        : (isRtl ? 'يحتاج تفعيل' : 'Setup Required')}
                    </span>
                  )}
                </div>

                {smtpStatus.checked && (
                  <div className={`p-3 rounded-xl border text-xs leading-relaxed ${
                    smtpStatus.configured
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                      : 'bg-amber-50 border-amber-200 text-amber-950'
                  }`}>
                    <div className="font-semibold">
                      {smtpStatus.provider === 'supabase'
                        ? (isRtl ? 'مشروع Supabase المتصل:' : 'Connected Supabase Project:')
                        : (isRtl ? 'حساب الإرسال المضبوط:' : 'Configured Sender:')}{' '}
                      <span className="font-mono" dir="ltr">{smtpStatus.sender || '—'}</span>
                    </div>
                    {!smtpStatus.configured && smtpStatus.error && (
                      <p className="mt-1 text-[11px] text-rose-800">{smtpStatus.error}</p>
                    )}
                  </div>
                )}

                {testEmailResult && (
                  <div className={`p-2.5 rounded-xl border text-xs flex items-start gap-2 ${
                    testEmailResult.success
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}>
                    {testEmailResult.success ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> : <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />}
                    <span>{testEmailResult.message}</span>
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    type="email"
                    value={testEmailRecipient}
                    onChange={(e) => setTestEmailRecipient(e.target.value)}
                    placeholder="anyone@example.com"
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
                            ? (isRtl ? `تم إرسال بريد تجريبي بنجاح إلى ${testEmailRecipient}` : `Test email sent successfully to ${testEmailRecipient}`)
                            : (res.error || 'Failed to send')
                        });
                      } finally {
                        setIsSendingTestEmail(false);
                      }
                    }}
                    className="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isSendingTestEmail ? '...' : (isRtl ? 'إرسال تجريبي' : 'Send Test')}</span>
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
                        ? 'هل أنت متأكد من مسح كل حسابات المستخدمين الإضافية والقراءات؟ (سيبقى admin@omar.com و test@omar.com)'
                        : 'Confirm wiping all extra user accounts and readings? (admin@omar.com and test@omar.com remain preserved)'}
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
                    <span>{isRtl ? 'مسح الحسابات الإضافية والقراءات' : 'Wipe Extra Accounts & Data'}</span>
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
