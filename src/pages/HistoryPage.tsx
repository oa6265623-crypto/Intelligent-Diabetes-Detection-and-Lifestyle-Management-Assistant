import React, { useState, useMemo, useEffect } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { useHealthData } from '../contexts/HealthDataContext';
import { generateGlucoseReportPDF, generateGlucoseReportPDFBase64 } from '../services/pdfExport';
import { convertGlucose } from '../services/glucoseAnalysis';
import { Reading } from '../types';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import {
  FileDown,
  Search,
  Trash2,
  Eye,
  X,
  Droplet,
  ChevronLeft,
  ChevronRight,
  Mail,
  Send,
  CheckCircle2,
  AlertCircle,
  Paperclip,
  Upload
} from 'lucide-react';
import { EmailService } from '../services/emailService';

export const HistoryPage: React.FC = () => {
  const { t, language, isRtl } = useLanguage();
  const { user, adminToken } = useAuth();
  const { readings, deleteReading, preferredUnit } = useHealthData();

  // Search, filter, sort state
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [timingFilter, setTimingFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'val_desc' | 'val_asc'>('date_desc');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 8;

  // Selected reading for detail modal
  const [selectedReading, setSelectedReading] = useState<Reading | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  // Email report state (supports sending from any logged-in user to any recipient email(s))
  const [showEmailModal, setShowEmailModal] = useState<boolean>(false);
  const [emailRecipient, setEmailRecipient] = useState<string>('');
  const [emailNotes, setEmailNotes] = useState<string>('');
  const [attachGeneratedPdf, setAttachGeneratedPdf] = useState<boolean>(true);
  const [uploadedAttachment, setUploadedAttachment] = useState<{
    filename: string;
    contentBase64: string;
    contentType: string;
    sizeKb: number;
  } | null>(null);
  const [isSendingEmail, setIsSendingEmail] = useState<boolean>(false);
  const [emailResult, setEmailResult] = useState<{ success: boolean; message: string } | null>(null);

  useEffect(() => {
    setEmailRecipient('');
    setEmailResult(null);
  }, [user?.id]);

  const handleReportFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 7 * 1024 * 1024) {
      setEmailResult({
        success: false,
        message: isRtl ? 'حجم الملف يتجاوز 7 ميجابايت. يرجى اختيار ملف أصغر.' : 'File size exceeds 7 MB limit.'
      });
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      if (base64) {
        setUploadedAttachment({
          filename: file.name,
          contentBase64: base64,
          contentType: file.type || 'application/octet-stream',
          sizeKb: Math.max(1, Math.round(file.size / 1024))
        });
        setEmailResult(null);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Filtered & sorted readings
  const filteredReadings = useMemo(() => {
    let result = [...readings];

    // Search query filter (search notes or date)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(r => 
        (r.notes && r.notes.toLowerCase().includes(q)) ||
        r.recordedAt.includes(q) ||
        r.interpretation.summary.toLowerCase().includes(q)
      );
    }

    // Timing filter
    if (timingFilter !== 'all') {
      result = result.filter(r => r.measurementTiming === timingFilter);
    }

    // Category filter
    if (categoryFilter !== 'all') {
      result = result.filter(r => r.interpretation.category === categoryFilter);
    }

    // Sorting
    result.sort((a, b) => {
      if (sortBy === 'date_desc') {
        return new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime();
      }
      if (sortBy === 'date_asc') {
        return new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime();
      }
      if (sortBy === 'val_desc') {
        return b.glucoseValue - a.glucoseValue;
      }
      if (sortBy === 'val_asc') {
        return a.glucoseValue - b.glucoseValue;
      }
      return 0;
    });

    return result;
  }, [readings, searchQuery, timingFilter, categoryFilter, sortBy]);

  // Pagination calculation
  const totalPages = Math.ceil(filteredReadings.length / pageSize) || 1;
  const paginatedReadings = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredReadings.slice(start, start + pageSize);
  }, [filteredReadings, currentPage]);

  const handleExportPDF = () => {
    if (!user) return;
    setIsExporting(true);
    try {
      generateGlucoseReportPDF(user, filteredReadings, language);
    } catch (err) {
      console.error(err);
    } finally {
      setIsExporting(false);
    }
  };

  const formatDisplay = (mgDl: number) => {
    if (preferredUnit === 'mmol/L') {
      return `${convertGlucose(mgDl, 'mg/dL', 'mmol/L')} mmol/L`;
    }
    return `${mgDl} mg/dL`;
  };

  return (
    <div className="space-y-6 pb-12 max-w-6xl mx-auto">
      
      {/* Title Header with Export Action */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            {t.history.title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {t.history.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            onClick={() => {
              setEmailResult(null);
              setShowEmailModal(true);
            }}
            className="px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-bold transition shadow-xs flex items-center gap-2"
          >
            <Mail className="w-4 h-4" />
            <span>{isRtl ? 'إرسال / رفع تقرير بالبريد' : 'Email / Attach Report'}</span>
          </button>

          <button
            onClick={handleExportPDF}
            disabled={filteredReadings.length === 0 || isExporting}
            className="px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold transition shadow-xs flex items-center gap-2 disabled:opacity-50"
          >
            <FileDown className="w-4 h-4" />
            <span>{isExporting ? t.history.pdfGenerating : t.history.exportPdfBtn}</span>
          </button>
        </div>
      </div>

      <DisclaimerBanner />

      {/* Filter and Search Controls Bar */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          
          {/* Search Box */}
          <div className="relative">
            <Search className={`w-4 h-4 text-slate-400 absolute top-3 ${isRtl ? 'right-3' : 'left-3'}`} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
              placeholder={t.history.searchPlaceholder}
              className={`w-full py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 ${isRtl ? 'pr-9 pl-3' : 'pl-9 pr-3'}`}
            />
          </div>

          {/* Timing Filter */}
          <div>
            <select
              value={timingFilter}
              onChange={(e) => { setTimingFilter(e.target.value); setCurrentPage(1); }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-700"
            >
              <option value="all">{t.history.allTimings}</option>
              <option value="fasting">{t.tracking.timings.fasting}</option>
              <option value="before_meal">{t.tracking.timings.before_meal}</option>
              <option value="after_meal">{t.tracking.timings.after_meal}</option>
              <option value="bedtime">{t.tracking.timings.bedtime}</option>
              <option value="random">{t.tracking.timings.random}</option>
            </select>
          </div>

          {/* Category Filter */}
          <div>
            <select
              value={categoryFilter}
              onChange={(e) => { setCategoryFilter(e.target.value); setCurrentPage(1); }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-700"
            >
              <option value="all">{t.history.allCategories}</option>
              <option value="normal">{t.tracking.categories.normal}</option>
              <option value="elevated">{t.tracking.categories.elevated}</option>
              <option value="high">{t.tracking.categories.high}</option>
              <option value="hypoglycemia">{t.tracking.categories.hypoglycemia}</option>
            </select>
          </div>

          {/* Sort By */}
          <div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-700"
            >
              <option value="date_desc">{isRtl ? 'الأحدث أولاً' : 'Date: Newest First'}</option>
              <option value="date_asc">{isRtl ? 'الأقدم أولاً' : 'Date: Oldest First'}</option>
              <option value="val_desc">{isRtl ? 'الأعلى تركيزاً' : 'Glucose: High to Low'}</option>
              <option value="val_asc">{isRtl ? 'الأقل تركيزاً' : 'Glucose: Low to High'}</option>
            </select>
          </div>

        </div>
      </div>

      {/* History Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-4 py-3.5">{t.history.tableHeader.dateTime}</th>
                <th className="px-4 py-3.5">{t.history.tableHeader.glucose}</th>
                <th className="px-4 py-3.5">{t.history.tableHeader.timing}</th>
                <th className="px-4 py-3.5">{t.history.tableHeader.status}</th>
                <th className="px-4 py-3.5">{t.history.tableHeader.notes}</th>
                <th className="px-4 py-3.5 text-center">{t.history.tableHeader.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedReadings.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                    <Droplet className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <span>{t.history.noResults}</span>
                  </td>
                </tr>
              ) : (
                paginatedReadings.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/80 transition-colors">
                    
                    {/* Date */}
                    <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                      {new Date(r.recordedAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                    </td>

                    {/* Value */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="font-extrabold text-sm text-slate-900">
                        {formatDisplay(r.glucoseValue)}
                      </span>
                    </td>

                    {/* Timing */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 font-medium">
                        {r.measurementTiming.replace('_', ' ')}
                      </span>
                    </td>

                    {/* Status badge */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-md font-bold uppercase text-[10px] ${
                        r.interpretation.category === 'normal'
                          ? 'bg-emerald-100 text-emerald-800'
                          : r.interpretation.category === 'elevated'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}>
                        {r.interpretation.category}
                      </span>
                    </td>

                    {/* Notes */}
                    <td className="px-4 py-3 max-w-xs truncate text-slate-600">
                      {r.notes || <span className="text-slate-300 italic">—</span>}
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-3 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => setSelectedReading(r)}
                          className="p-1.5 text-slate-500 hover:text-teal-700 hover:bg-teal-50 rounded-lg transition"
                          title={t.history.viewDetails}
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {confirmDeleteId === r.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => {
                                deleteReading(r.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-md text-[10px] font-bold transition"
                            >
                              {isRtl ? 'تأكيد' : 'Confirm'}
                            </button>
                            <button
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md text-[10px] font-semibold transition"
                            >
                              {isRtl ? 'إلغاء' : 'Cancel'}
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmDeleteId(r.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                            title={t.common.delete}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>

                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination controls */}
        {totalPages > 1 && (
          <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span>
              {isRtl ? `صفحة ${currentPage} من ${totalPages}` : `Page ${currentPage} of ${totalPages}`} ({filteredReadings.length} {isRtl ? 'سجل' : 'records'})
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="p-1.5 bg-white border border-slate-200 rounded-lg disabled:opacity-40 hover:bg-slate-100 transition"
              >
                <ChevronLeft className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
              </button>
              <button
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 bg-white border border-slate-200 rounded-lg disabled:opacity-40 hover:bg-slate-100 transition"
              >
                <ChevronRight className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Reading Audit Details Modal */}
      {selectedReading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 bg-teal-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Droplet className="w-5 h-5 text-teal-100" />
                <h3 className="font-bold text-sm">
                  {t.history.detailsModalTitle}
                </h3>
              </div>
              <button
                onClick={() => setSelectedReading(null)}
                className="p-1 text-teal-100 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs">
              <div className="flex justify-between p-3 bg-slate-50 rounded-xl">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Glucose Reading</span>
                  <span className="text-2xl font-extrabold text-slate-900">
                    {formatDisplay(selectedReading.glucoseValue)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Classification</span>
                  <span className="font-bold text-xs uppercase px-2 py-0.5 rounded-full bg-slate-200 text-slate-800 inline-block mt-1">
                    {selectedReading.interpretation.category}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-slate-700">
                <div className="p-2.5 bg-slate-50 rounded-lg">
                  <span className="text-[10px] text-slate-400 block">Measurement Timing</span>
                  <span className="font-semibold capitalize">{selectedReading.measurementTiming.replace('_', ' ')}</span>
                </div>
                <div className="p-2.5 bg-slate-50 rounded-lg">
                  <span className="text-[10px] text-slate-400 block">Recorded Timestamp</span>
                  <span className="font-semibold">{new Date(selectedReading.recordedAt).toLocaleString()}</span>
                </div>
              </div>

              {/* Interpretation Summary & Advice */}
              <div className="p-3 bg-teal-50/60 border border-teal-100 rounded-xl space-y-1">
                <span className="font-bold text-teal-900 block">Clinical Assessment:</span>
                <p className="text-teal-950 font-medium">{selectedReading.interpretation.summary}</p>
                <p className="text-slate-600 text-[11px] mt-1">{selectedReading.interpretation.advice}</p>
              </div>

              {selectedReading.notes && (
                <div className="p-2.5 bg-slate-50 rounded-lg text-slate-700">
                  <span className="text-[10px] text-slate-400 block">Patient Notes</span>
                  <p className="italic">{selectedReading.notes}</p>
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setSelectedReading(null)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 rounded-xl text-xs font-bold text-slate-800 transition"
              >
                {t.common.close}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Email Report Modal */}
      {showEmailModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-5 bg-gradient-to-r from-sky-600 to-teal-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
                  <Mail className="w-5 h-5 text-white" />
                </div>
                <div className="flex flex-col gap-0.5 text-start">
                  <h3 className="font-bold text-base leading-snug">
                    {isRtl ? 'إرسال التقرير الطبي عبر البريد' : 'Email Clinical Report'}
                  </h3>
                  <p className="text-white/85 text-xs leading-snug">
                    {isRtl ? 'إرسال ملخص السجلات الحيوية إلى طبيبك أو بريدك' : 'Send glycemic summary to doctor or your inbox'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowEmailModal(false)}
                className="p-1.5 text-white/80 hover:text-white rounded-lg hover:bg-white/10 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4">
              {emailResult && (
                <div
                  className={`p-3.5 rounded-xl text-xs flex items-center gap-2.5 ${
                    emailResult.success
                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border border-rose-200 text-rose-800'
                  }`}
                >
                  {emailResult.success ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  <span className="font-medium">{emailResult.message}</span>
                </div>
              )}

              {/* Summary Stats Preview */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 grid grid-cols-3 gap-2 text-center">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">
                    {isRtl ? 'عدد القراءات' : 'Total Logs'}
                  </span>
                  <span className="text-lg font-extrabold text-slate-900">
                    {filteredReadings.length}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">
                    {isRtl ? 'متوسط السكر' : 'Avg Glucose'}
                  </span>
                  <span className="text-lg font-extrabold text-teal-600">
                    {filteredReadings.length > 0
                      ? formatDisplay(Math.round(filteredReadings.reduce((acc, r) => acc + r.glucoseValue, 0) / filteredReadings.length))
                      : '-'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">
                    {isRtl ? 'ضمن النطاق' : 'In Range'}
                  </span>
                  <span className="text-lg font-extrabold text-emerald-600">
                    {filteredReadings.length > 0
                      ? `${Math.round((filteredReadings.filter(r => r.interpretation.category === 'normal').length / filteredReadings.length) * 100)}%`
                      : '-'}
                  </span>
                </div>
              </div>

              {/* Recipient Input (supports any recipient or multiple comma-separated emails) */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-bold text-slate-700">
                    {isRtl ? 'البريد الإلكتروني للمستلم (أي إيميل أو عدة إيميلات):' : 'Recipient Email(s):'}
                  </label>
                  <div className="flex items-center gap-1.5">
                    {user?.email && (
                      <button
                        type="button"
                        onClick={() => setEmailRecipient(user.email)}
                        className="px-2 py-0.5 text-[11px] font-bold bg-teal-50 hover:bg-teal-100 text-teal-700 border border-teal-200 rounded-lg transition"
                      >
                        {isRtl ? 'إرسال لبريدي' : 'Use my email'}
                      </button>
                    )}
                    {emailRecipient && (
                      <button
                        type="button"
                        onClick={() => setEmailRecipient('')}
                        className="px-2 py-0.5 text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-lg transition"
                      >
                        {isRtl ? 'مستلم آخر' : 'Clear'}
                      </button>
                    )}
                  </div>
                </div>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute top-3 left-3" />
                  <input
                    type="text"
                    inputMode="email"
                    dir="ltr"
                    value={emailRecipient}
                    onChange={(e) => setEmailRecipient(e.target.value)}
                    placeholder="doctor@clinic.com, friend@gmail.com"
                    className="w-full py-2.5 pl-9 pr-3 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 font-mono text-left"
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  {isRtl
                    ? `يمكنك كتابة أي بريد إلكتروني (أو أكثر من بريد مفصول بفاصلة) — يتم الإرسال باسم حسابك (${user?.email || 'الحالي'}).`
                    : `Enter any recipient email (or comma-separated emails) — sent on behalf of your account (${user?.email || 'current'}).`}
                </p>
              </div>

              {/* PDF Auto-Attachment & Custom Report Upload */}
              <div className="space-y-2.5 p-3.5 bg-slate-50 border border-slate-200 rounded-2xl">
                <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={attachGeneratedPdf && filteredReadings.length > 0}
                    disabled={filteredReadings.length === 0}
                    onChange={(e) => setAttachGeneratedPdf(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  <span className="flex items-center gap-1.5">
                    <Paperclip className="w-3.5 h-3.5 text-teal-600" />
                    {isRtl
                      ? 'إرفاق التقرير الطبي بصيغة PDF تلقائياً مع البريد'
                      : 'Automatically attach generated clinical PDF report'}
                  </span>
                </label>

                <div className="pt-1 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-sky-50 text-sky-700 border border-sky-200 rounded-xl text-[11px] font-bold cursor-pointer transition">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isRtl ? 'رفع ملف تقرير إضافي (PDF / Word / Excel / صورة)' : 'Upload extra file (PDF / Word / Excel / Image)'}</span>
                    <input
                      type="file"
                      accept=".pdf,.csv,.txt,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx"
                      onChange={handleReportFileSelect}
                      className="hidden"
                    />
                  </label>

                  {uploadedAttachment && (
                    <div className="flex items-center gap-1.5 px-2.5 py-1 bg-teal-50 border border-teal-200 rounded-lg text-[11px] text-teal-800 font-semibold max-w-full">
                      <Paperclip className="w-3 h-3 shrink-0" />
                      <span className="truncate max-w-[180px]">{uploadedAttachment.filename}</span>
                      <span className="text-teal-600">({uploadedAttachment.sizeKb} KB)</span>
                      <button
                        type="button"
                        onClick={() => setUploadedAttachment(null)}
                        className="p-0.5 hover:bg-teal-100 rounded text-teal-700"
                        title={isRtl ? 'إزالة الملف' : 'Remove file'}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Notes Input */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  {isRtl ? 'ملاحظات إضافية مرفقة مع التقرير (اختياري):' : 'Additional Notes (Optional):'}
                </label>
                <textarea
                  rows={2}
                  value={emailNotes}
                  onChange={(e) => setEmailNotes(e.target.value)}
                  placeholder={isRtl ? 'مثال: تقرير خاص بالمتابعة الأسبوعية بعد تعديل جرعة العلاج...' : 'e.g. Weekly follow-up report after medication adjustment...'}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-800 leading-relaxed">
                <strong>{isRtl ? 'تنبيه سريري:' : 'Clinical Notice:'}</strong>{' '}
                {isRtl
                  ? 'سيتم إرسال تقرير بصري منظم يتضمن جدول أحدث القراءات والملف المرفق (PDF) مباشرة عبر خادم Gmail الرسمي.'
                  : 'A formatted summary containing recent readings and attached PDF report will be delivered directly via official Gmail SMTP.'}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowEmailModal(false)}
                className="px-4 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl text-xs font-bold transition"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                disabled={isSendingEmail || !emailRecipient}
                onClick={async () => {
                  setIsSendingEmail(true);
                  setEmailResult(null);
                  try {
                    const avgMgDl = filteredReadings.length > 0
                      ? Math.round(filteredReadings.reduce((acc, r) => acc + r.glucoseValue, 0) / filteredReadings.length)
                      : 0;
                    const inRangeCount = filteredReadings.filter(r => r.interpretation.category === 'normal').length;
                    const inRangePercent = filteredReadings.length > 0
                      ? Math.round((inRangeCount / filteredReadings.length) * 100)
                      : 0;

                    const attachments: Array<{ filename: string; contentBase64: string; contentType?: string }> = [];
                    if (attachGeneratedPdf && user && filteredReadings.length > 0) {
                      const pdfObj = generateGlucoseReportPDFBase64(user, filteredReadings, language);
                      attachments.push(pdfObj);
                    }
                    if (uploadedAttachment) {
                      attachments.push({
                        filename: uploadedAttachment.filename,
                        contentBase64: uploadedAttachment.contentBase64,
                        contentType: uploadedAttachment.contentType
                      });
                    }

                    const recentReadings = filteredReadings.slice(0, 10).map(r => ({
                      recordedAt: new Date(r.recordedAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }),
                      glucoseDisplay: formatDisplay(r.glucoseValue),
                      timing: r.measurementTiming.replace('_', ' '),
                      category: r.interpretation.category
                    }));

                    const res = await EmailService.sendReport(
                      {
                        to: emailRecipient.trim(),
                        userName: user?.name || (isRtl ? 'المريض' : 'Patient'),
                        senderEmail: user?.email,
                        avgGlucose: preferredUnit === 'mmol/L'
                          ? `${convertGlucose(avgMgDl, 'mg/dL', 'mmol/L')} mmol/L`
                          : `${avgMgDl} mg/dL`,
                        totalLogs: filteredReadings.length,
                        inRangePercent,
                        notes: emailNotes.trim() || undefined,
                        recentReadings,
                        attachments: attachments.length > 0 ? attachments : undefined
                      },
                      adminToken
                    );

                    if (res.success) {
                      const deliveredTo = res.recipient || emailRecipient.trim();
                      setEmailResult({
                        success: true,
                        message: isRtl
                          ? `تم إرسال التقرير الطبي${res.attachmentsCount ? ` (مع ${res.attachmentsCount} مرفق)` : ''} بنجاح إلى ${deliveredTo}!`
                          : `Clinical report${res.attachmentsCount ? ` (with ${res.attachmentsCount} attachment)` : ''} sent successfully to ${deliveredTo}!`
                      });
                    } else {
                      setEmailResult({
                        success: false,
                        message: res.error || (isRtl ? 'فشل إرسال التقرير' : 'Failed to send report')
                      });
                    }
                  } catch (err: any) {
                    setEmailResult({
                      success: false,
                      message: err.message || 'Connection error'
                    });
                  } finally {
                    setIsSendingEmail(false);
                  }
                }}
                className="px-5 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-bold transition shadow-xs flex items-center gap-2 disabled:opacity-50"
              >
                <Send className={`w-4 h-4 ${isSendingEmail ? 'animate-pulse' : ''}`} />
                <span>
                  {isSendingEmail
                    ? (isRtl ? 'جاري الإرسال...' : 'Sending...')
                    : (isRtl ? 'إرسال التقرير الآن' : 'Send Report Now')}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
