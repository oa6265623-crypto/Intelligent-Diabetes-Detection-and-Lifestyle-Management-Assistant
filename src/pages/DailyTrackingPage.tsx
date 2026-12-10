import React, { useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { useHealthData } from '../contexts/HealthDataContext';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { MeasurementTiming, GlucoseUnit, Reading } from '../types';
import { convertGlucose } from '../services/glucoseAnalysis';
import {
  Droplet,
  CheckCircle2,
  AlertCircle,
  Clock,
  Trash2,
  Sparkles,
  Info,
  Calendar,
  Layers,
  Heart
} from 'lucide-react';

interface DailyTrackingPageProps {
  onNavigate: (page: string) => void;
  onOpenEmergency: () => void;
}

export const DailyTrackingPage: React.FC<DailyTrackingPageProps> = ({ onNavigate, onOpenEmergency }) => {
  const { t, isRtl } = useLanguage();
  const { user, isAuthenticated } = useAuth();
  const { readings, addReading, deleteReading, preferredUnit, setPreferredUnit } = useHealthData();

  const [glucoseVal, setGlucoseVal] = useState<string>('');
  const [unit, setUnit] = useState<GlucoseUnit>(preferredUnit);
  const [timing, setTiming] = useState<MeasurementTiming>('fasting');
  const [recordedAt, setRecordedAt] = useState<string>(() => {
    const now = new Date();
    const offset = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - offset).toISOString().slice(0, 16);
  });
  const [weight, setWeight] = useState<string>('');
  const [sleepHours, setSleepHours] = useState<string>('7.5');
  const [stressLevel, setStressLevel] = useState<'low' | 'moderate' | 'high'>('low');
  const [notes, setNotes] = useState<string>('');

  const [lastSubmittedReading, setLastSubmittedReading] = useState<Reading | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isAuthenticated || !user) {
    return (
      <div className="max-w-lg mx-auto my-12 bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-xs">
        <Droplet className="w-10 h-10 text-teal-600 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-slate-900 mb-2">
          {isRtl ? 'يرجى تسجيل الدخول لتسجيل القراءات' : 'Sign in required to log readings'}
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed mb-6">
          {isRtl
            ? 'تسجيل قراءات السكر متاح فقط للمستخدمين المسجلين لحفظ بياناتك بشكل آمن ومرتبط بحسابك.'
            : 'Glucose reading logs are only available to signed-in users so your records stay securely tied to your account.'}
        </p>
        <button
          onClick={() => onNavigate('login')}
          className="px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold transition"
        >
          {t.nav.login}
        </button>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const val = parseFloat(glucoseVal);
    if (isNaN(val) || val < 0) {
      setErrorMsg(isRtl ? 'يرجى إدخال قيمة صحيحة لسكر الدم (0 أو أكبر)' : 'Please provide a valid non-negative glucose reading');
      return;
    }

    if (unit === 'mg/dL' && (val < 0 || val > 700)) {
      setErrorMsg(isRtl ? 'قيمة سكر الدم يجب أن تكون بين 0 و 700 ملغ/دسل' : 'Reading must be between 0 and 700 mg/dL');
      return;
    }
    if (unit === 'mmol/L' && (val < 0 || val > 38.8)) {
      setErrorMsg(isRtl ? 'قيمة سكر الدم يجب أن تكون بين 0 و 38.8 مليمول/لتر' : 'Reading must be between 0 and 38.8 mmol/L');
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await addReading({
        glucoseValue: val,
        displayUnit: unit,
        measurementTiming: timing,
        recordedAt: new Date(recordedAt).toISOString(),
        weight: weight ? parseFloat(weight) : undefined,
        sleepHours: sleepHours ? parseFloat(sleepHours) : undefined,
        stressLevel,
        notes: notes.trim() || undefined
      });
      setLastSubmittedReading(created);
      setGlucoseVal('');
      setNotes('');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to record measurement');
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatDisplay = (mgDl: number) => {
    if (unit === 'mmol/L') {
      return `${convertGlucose(mgDl, 'mg/dL', 'mmol/L')} mmol/L`;
    }
    return `${mgDl} mg/dL`;
  };

  return (
    <div className="space-y-6 pb-12 max-w-5xl mx-auto">
      
      {/* Page Title */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs">
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
          {t.tracking.title}
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          {t.tracking.subtitle}
        </p>
      </div>

      <DisclaimerBanner />

      {/* Real-time Analysis Feedback Banner (if user just submitted a reading) */}
      {lastSubmittedReading && (
        <div className={`p-5 rounded-2xl border shadow-xs animate-in fade-in duration-200 ${
          lastSubmittedReading.interpretation.category === 'normal'
            ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
            : lastSubmittedReading.interpretation.category === 'elevated'
            ? 'bg-amber-50 border-amber-200 text-amber-950'
            : 'bg-rose-50 border-rose-200 text-rose-950'
        }`}>
          <div className="flex items-start justify-between gap-3 mb-2">
            <div className="flex items-center gap-2 font-bold text-sm">
              <Sparkles className="w-4 h-4 text-teal-600" />
              <span>{t.tracking.interpretationTitle}</span>
            </div>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-extrabold uppercase bg-white/80 shadow-2xs">
              {lastSubmittedReading.interpretation.category}
            </span>
          </div>

          <p className="text-xs sm:text-sm font-semibold mb-1">
            {lastSubmittedReading.interpretation.summary}
          </p>
          <p className="text-xs text-slate-700 leading-relaxed">
            {lastSubmittedReading.interpretation.advice}
          </p>

          {lastSubmittedReading.interpretation.isConcerning && (
            <div className="mt-3 pt-3 border-t border-rose-200/60 flex items-center justify-between">
              <span className="text-xs font-semibold text-rose-800">
                {isRtl ? 'هل تشعر بأعراض حادة كالدوار أو التشوش؟' : 'Experiencing symptoms like severe dizziness or nausea?'}
              </span>
              <button
                onClick={onOpenEmergency}
                className="px-3 py-1 bg-rose-600 text-white rounded-lg text-xs font-bold hover:bg-rose-700 transition"
              >
                {isRtl ? 'عرض بروتوكول الطوارئ' : 'Open Emergency Guide'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main Form & Recent History Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Tracking Form (7 columns) */}
        <div className="lg:col-span-7 bg-white rounded-2xl p-6 border border-slate-200 shadow-xs">
          <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
            <Droplet className="w-5 h-5 text-teal-600" />
            <h3 className="font-bold text-sm text-slate-900">
              {t.tracking.formTitle}
            </h3>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            
            {/* Glucose value and unit */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t.tracking.glucoseValue} *
                </label>
                <input
                  type="number"
                  min="0"
                  step={unit === 'mmol/L' ? '0.1' : '1'}
                  value={glucoseVal}
                  onChange={(e) => setGlucoseVal(e.target.value)}
                  placeholder={unit === 'mg/dL' ? '105' : '5.8'}
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-base font-bold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t.tracking.unit}
                </label>
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
                  <button
                    type="button"
                    onClick={() => { setUnit('mg/dL'); setPreferredUnit('mg/dL'); }}
                    className={`py-2 text-xs font-bold rounded-lg transition ${
                      unit === 'mg/dL' ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    mg/dL
                  </button>
                  <button
                    type="button"
                    onClick={() => { setUnit('mmol/L'); setPreferredUnit('mmol/L'); }}
                    className={`py-2 text-xs font-bold rounded-lg transition ${
                      unit === 'mmol/L' ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    mmol/L
                  </button>
                </div>
              </div>
            </div>

            {/* Timing and Date */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t.tracking.timing} *
                </label>
                <select
                  value={timing}
                  onChange={(e) => setTiming(e.target.value as MeasurementTiming)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                >
                  <option value="fasting">{t.tracking.timings.fasting}</option>
                  <option value="before_meal">{t.tracking.timings.before_meal}</option>
                  <option value="after_meal">{t.tracking.timings.after_meal}</option>
                  <option value="bedtime">{t.tracking.timings.bedtime}</option>
                  <option value="random">{t.tracking.timings.random}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t.tracking.dateTime} *
                </label>
                <input
                  type="datetime-local"
                  value={recordedAt}
                  onChange={(e) => setRecordedAt(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                  required
                />
              </div>
            </div>

            {/* Supplementary Vitals: Sleep, Stress, Weight */}
            <div className="grid grid-cols-3 gap-2 pt-1">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1 truncate">
                  {t.tracking.weightOptional}
                </label>
                <input
                  type="number"
                  min="0"
                  max="350"
                  step="0.1"
                  placeholder={user?.weight !== undefined ? `${user.weight} kg` : 'kg'}
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs"
                />
                <span className="block text-[10px] text-teal-700 mt-0.5 truncate">
                  {isRtl ? 'تعديله يُحدّث الملف الشخصي تلقائياً' : 'Updates profile automatically'}
                </span>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1 truncate">
                  {t.tracking.sleepOptional}
                </label>
                <input
                  type="number"
                  min="0"
                  max="24"
                  step="0.5"
                  placeholder="hours"
                  value={sleepHours}
                  onChange={(e) => setSleepHours(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1 truncate">
                  {t.tracking.stressOptional}
                </label>
                <select
                  value={stressLevel}
                  onChange={(e) => setStressLevel(e.target.value as any)}
                  className="w-full px-2 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs"
                >
                  <option value="low">{t.tracking.stressLow}</option>
                  <option value="moderate">{t.tracking.stressModerate}</option>
                  <option value="high">{t.tracking.stressHigh}</option>
                </select>
              </div>
            </div>

            {/* Notes */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.tracking.notesOptional}
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={isRtl ? 'سجل مكونات الوجبة، التمارين، أو أي ملاحظة صحية...' : 'e.g. Ate whole wheat toast with eggs, rested well'}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs sm:text-sm shadow-xs transition flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isSubmitting ? t.common.loading : t.tracking.saveBtn}</span>
            </button>
          </form>

          <p className="mt-3 text-[11px] text-slate-400 text-center">
            {t.tracking.conversionNotice}
          </p>
        </div>

        {/* Recent Submissions Sidebar (5 columns) */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900">
                {isRtl ? 'أحدث القراءات المسجلة' : 'Recent Glucose Logs'}
              </h3>
              <button
                onClick={() => onNavigate('history')}
                className="text-xs font-semibold text-teal-700 hover:underline"
              >
                {t.nav.history}
              </button>
            </div>

            <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
              {readings.slice(0, 6).map((r) => (
                <div
                  key={r.id}
                  className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 flex items-center justify-between gap-3 text-xs hover:bg-white transition"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm text-slate-900">
                        {formatDisplay(r.glucoseValue)}
                      </span>
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                        r.interpretation.category === 'normal'
                          ? 'bg-emerald-100 text-emerald-800'
                          : r.interpretation.category === 'elevated'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}>
                        {r.interpretation.category}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-2">
                      <span>{r.measurementTiming.replace('_', ' ')}</span>
                      <span>•</span>
                      <span>{new Date(r.recordedAt).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                    </div>

                    {r.notes && (
                      <p className="text-[11px] text-slate-600 truncate mt-0.5">
                        {r.notes}
                      </p>
                    )}
                  </div>

                  <button
                    onClick={() => deleteReading(r.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition shrink-0"
                    title={t.common.delete}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100">
            <button
              onClick={() => onNavigate('history')}
              className="w-full py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-semibold text-slate-700 transition text-center"
            >
              {isRtl ? 'عرض سجل القراءات الكامل وتصدير PDF' : 'View Full History Table & Export PDF'}
            </button>
          </div>
        </div>

      </div>

    </div>
  );
};
