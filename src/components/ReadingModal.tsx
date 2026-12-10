import React, { useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { useHealthData } from '../contexts/HealthDataContext';
import { MeasurementTiming, GlucoseUnit } from '../types';
import { X, Droplet, Clock, CheckCircle2, AlertCircle } from 'lucide-react';
import { convertGlucose } from '../services/glucoseAnalysis';

interface ReadingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const ReadingModal: React.FC<ReadingModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const { t, isRtl } = useLanguage();
  const { user, isAuthenticated } = useAuth();
  const { addReading, preferredUnit } = useHealthData();

  const [glucoseValue, setGlucoseValue] = useState<string>('');
  const [unit, setUnit] = useState<GlucoseUnit>(preferredUnit);
  const [timing, setTiming] = useState<MeasurementTiming>('fasting');
  const [recordedAt, setRecordedAt] = useState<string>(() => {
    const now = new Date();
    // Format to datetime-local input YYYY-MM-DDTHH:mm
    const offset = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - offset).toISOString().slice(0, 16);
  });
  const [weight, setWeight] = useState<string>('');
  const [sleepHours, setSleepHours] = useState<string>('');
  const [stressLevel, setStressLevel] = useState<'low' | 'moderate' | 'high'>('low');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen || !isAuthenticated || !user) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!isAuthenticated || !user) {
      setErrorMsg(isRtl ? 'يجب تسجيل الدخول أولاً لتسجيل قراءات السكر' : 'Please sign in first to log glucose readings');
      return;
    }

    const val = parseFloat(glucoseValue);
    if (isNaN(val) || val < 0) {
      setErrorMsg(isRtl ? 'يرجى إدخال قيمة صحيحة لسكر الدم (0 أو أكبر)' : 'Please enter a valid non-negative glucose reading');
      return;
    }

    // Safety range validation
    if (unit === 'mg/dL' && (val < 0 || val > 700)) {
      setErrorMsg(isRtl ? 'قيمة سكر الدم يجب أن تكون بين 0 و 700 ملغ/دسل' : 'Glucose reading must be between 0 and 700 mg/dL');
      return;
    }
    if (unit === 'mmol/L' && (val < 0 || val > 38.8)) {
      setErrorMsg(isRtl ? 'قيمة سكر الدم يجب أن تكون بين 0 و 38.8 مليمول/لتر' : 'Glucose reading must be between 0 and 38.8 mmol/L');
      return;
    }

    setIsSubmitting(true);
    try {
      await addReading({
        glucoseValue: val,
        displayUnit: unit,
        measurementTiming: timing,
        recordedAt: new Date(recordedAt).toISOString(),
        weight: weight ? parseFloat(weight) : undefined,
        sleepHours: sleepHours ? parseFloat(sleepHours) : undefined,
        stressLevel,
        notes: notes.trim() || undefined
      });
      // Reset form
      setGlucoseValue('');
      setNotes('');
      onClose();
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to record reading');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden my-8">
        
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-teal-700 to-teal-600 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 bg-white/10 rounded-xl shrink-0">
              <Droplet className="w-5 h-5 text-teal-100" />
            </div>
            <div className="flex flex-col gap-0.5 min-w-0 text-start">
              <h3 className="font-bold text-base leading-snug">
                {t.tracking.formTitle}
              </h3>
              <p className="text-xs text-teal-100/90 leading-snug">
                {isRtl ? 'تسجيل فوري مع التحليل السريري' : 'Instant Log with Clinical Interpretation'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-teal-100 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Glucose Value & Unit */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.tracking.glucoseValue} *
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step={unit === 'mmol/L' ? '0.1' : '1'}
                  value={glucoseValue}
                  onChange={(e) => setGlucoseValue(e.target.value)}
                  placeholder={unit === 'mg/dL' ? 'e.g. 110' : 'e.g. 6.1'}
                  required
                  autoFocus
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-base font-bold focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.tracking.unit}
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setUnit('mg/dL')}
                  className={`py-1.5 text-xs font-bold rounded-lg transition ${
                    unit === 'mg/dL' ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  mg/dL
                </button>
                <button
                  type="button"
                  onClick={() => setUnit('mmol/L')}
                  className={`py-1.5 text-xs font-bold rounded-lg transition ${
                    unit === 'mmol/L' ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  mmol/L
                </button>
              </div>
            </div>
          </div>

          {/* Timing & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.tracking.timing} *
              </label>
              <select
                value={timing}
                onChange={(e) => setTiming(e.target.value as MeasurementTiming)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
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
                {t.tracking.dateTime}
              </label>
              <input
                type="datetime-local"
                value={recordedAt}
                onChange={(e) => setRecordedAt(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          {/* Optional Vitals: Sleep, Stress, Weight */}
          <div className="grid grid-cols-3 gap-2 pt-1">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1 truncate">
                {isRtl ? 'الوزن (كجم)' : 'Weight (kg)'}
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
                {isRtl ? 'يُحدّث الملف تلقائياً' : 'Auto-syncs profile'}
              </span>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1 truncate">
                {isRtl ? 'نوم (ساعات)' : 'Sleep (hrs)'}
              </label>
              <input
                type="number"
                min="0"
                max="24"
                step="0.5"
                placeholder="hrs"
                value={sleepHours}
                onChange={(e) => setSleepHours(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1 truncate">
                {isRtl ? 'التوتر' : 'Stress'}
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
              placeholder={isRtl ? 'مثال: وجبة عدس مع خبز بر، مشي 15 دقيقة...' : 'e.g. Lentil stew with whole pita, 15 min walk post meal'}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white shadow-xs hover:shadow-sm transition disabled:opacity-60 flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isSubmitting ? t.common.loading : t.tracking.saveBtn}</span>
            </button>
          </div>
        </form>

      </div>
    </div>
  );
};
