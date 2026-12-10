import React, { useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { EMERGENCY_FLOWS } from '../data/mockHealthData';
import { ApiService } from '../services/api';
import { 
  X, AlertTriangle, PhoneCall, ShieldAlert, 
  HelpCircle, CheckCircle2, ChevronRight 
} from 'lucide-react';

interface EmergencyModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultFlow?: 'severe_low' | 'severe_high';
}

export const EmergencyModal: React.FC<EmergencyModalProps> = ({ 
  isOpen, 
  onClose,
  defaultFlow = 'severe_low'
}) => {
  const { isRtl } = useLanguage();
  const [selectedFlowId, setSelectedFlowId] = useState<string>(
    defaultFlow === 'severe_high' ? 'flow_hyper' : 'flow_hypo'
  );

  if (!isOpen) return null;

  const currentFlow = EMERGENCY_FLOWS.find(f => f.id === selectedFlowId) || EMERGENCY_FLOWS[0];
  const hotline = ApiService.getEmergencyHotline();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-rose-200 overflow-hidden my-6">
        
        {/* Critical Red Top Banner */}
        <div className="px-6 py-4 bg-gradient-to-r from-rose-700 via-rose-600 to-red-600 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 rounded-xl">
              <AlertTriangle className="w-6 h-6 text-white animate-pulse" />
            </div>
            <div className="flex flex-col gap-1 text-start">
              <h3 className="font-extrabold text-base sm:text-lg leading-snug">
                {isRtl ? 'بروتوكول السلامة الطبية لحالات الطوارئ' : 'Emergency Blood Glucose Protocols'}
              </h3>
              <p className="text-xs text-rose-100 font-medium leading-snug">
                {isRtl ? 'إجراءات إنقاذ سريرية معتمدة لحالات الهبوط والارتفاع الحاد' : 'Standard Clinical Triage for Acute Hypo & Hyperglycemia'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-rose-100 hover:text-white hover:bg-white/20 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Situation Selector Buttons */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            onClick={() => setSelectedFlowId('flow_hypo')}
            className={`p-3 rounded-xl border text-left transition flex items-center justify-between ${
              selectedFlowId === 'flow_hypo'
                ? 'bg-amber-50 border-amber-400 text-amber-950 shadow-xs'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <div>
              <span className="block font-bold text-xs sm:text-sm">
                {isRtl ? 'هبوط حاد في السكر (< 70 ملغ/دسل)' : 'Severe Low Sugar (< 70 mg/dL)'}
              </span>
              <span className="text-[11px] text-amber-700">
                {isRtl ? 'تعرق، رجفة، جوع شديد، دوخة' : 'Trembling, sweating, dizziness'}
              </span>
            </div>
            <div className={`w-3 h-3 rounded-full ${selectedFlowId === 'flow_hypo' ? 'bg-amber-500' : 'bg-slate-300'}`} />
          </button>

          <button
            onClick={() => setSelectedFlowId('flow_hyper')}
            className={`p-3 rounded-xl border text-left transition flex items-center justify-between ${
              selectedFlowId === 'flow_hyper'
                ? 'bg-rose-50 border-rose-400 text-rose-950 shadow-xs'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <div>
              <span className="block font-bold text-xs sm:text-sm">
                {isRtl ? 'ارتفاع حاد في السكر (> 250 ملغ/دسل)' : 'Severe High Sugar (> 250 mg/dL)'}
              </span>
              <span className="text-[11px] text-rose-700">
                {isRtl ? 'عطش شديد، تبول، غثيان، تنفس سريع' : 'Extreme thirst, nausea, deep breathing'}
              </span>
            </div>
            <div className={`w-3 h-3 rounded-full ${selectedFlowId === 'flow_hyper' ? 'bg-rose-500' : 'bg-slate-300'}`} />
          </button>
        </div>

        {/* Flow Content */}
        <div className="p-6 space-y-5 max-h-[60vh] overflow-y-auto">
          
          {/* Unconscious Warning Box */}
          <div className="p-3.5 bg-red-100/80 border-2 border-red-300 rounded-xl text-red-950 text-xs sm:text-sm flex items-start gap-2.5">
            <ShieldAlert className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold block uppercase tracking-wide text-red-900">
                {isRtl ? 'تنبيه سريري بالغ الأهمية:' : 'Critical Clinical Life Safety Warning:'}
              </span>
              <p className="mt-0.5 font-medium leading-relaxed">
                {isRtl
                  ? 'إذا كان الشخص فاقداً للوعي، أو عاجزاً عن البلع، أو يتشنج، لا تحاول أبداً وضع أي طعام أو شراب أو ماء في فمه. اتصل بالإسعاف فوراً وضعه على جانبه (وضعية الإفاقة).'
                  : 'If the person is unconscious, convulsing, or cannot swallow safely, NEVER put food, drinks, or hands into their mouth. Call emergency services immediately and place them in the recovery position.'}
              </p>
            </div>
          </div>

          {/* Action Steps */}
          <div>
            <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2 mb-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{isRtl ? 'الخطوات الفورية المطلوبة:' : 'Immediate Action Steps:'}</span>
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-800">
              {(isRtl ? currentFlow.immediateStepsAr : currentFlow.immediateStepsEn).map((step, idx) => (
                <li key={idx} className="flex items-start gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                  <span className="w-5 h-5 rounded-full bg-teal-100 text-teal-800 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="leading-relaxed font-medium">{step}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Symptoms Checklist */}
          <div>
            <h4 className="font-bold text-xs text-slate-700 mb-2">
              {isRtl ? 'الأعراض المرافقة الشائعة:' : 'Accompanying Symptoms Checklist:'}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {(isRtl ? currentFlow.symptomsAr : currentFlow.symptomsEn).map((sym, i) => (
                <div key={i} className="text-xs text-slate-600 flex items-center gap-1.5 bg-slate-100/70 px-2.5 py-1.5 rounded-md">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                  <span>{sym}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Official Egypt Emergency Hotlines */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
            <span className="font-bold text-xs text-slate-900 block">
              {isRtl ? 'أرقام الطوارئ الرسمية في جمهورية مصر العربية:' : 'Official Egypt Emergency Numbers:'}
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              <a href="tel:123" className="p-2 bg-white hover:bg-rose-50 border border-rose-200 rounded-lg transition">
                <span className="block text-base font-extrabold text-rose-700 font-mono">123</span>
                <span className="text-[11px] font-semibold text-slate-700">{isRtl ? 'الإسعاف المصري' : 'Ambulance'}</span>
              </a>
              <a href="tel:137" className="p-2 bg-white hover:bg-amber-50 border border-slate-200 rounded-lg transition">
                <span className="block text-base font-extrabold text-amber-700 font-mono">137</span>
                <span className="text-[11px] font-semibold text-slate-700">{isRtl ? 'الرعاية الحرجة' : 'Critical Care'}</span>
              </a>
              <a href="tel:105" className="p-2 bg-white hover:bg-teal-50 border border-slate-200 rounded-lg transition">
                <span className="block text-base font-extrabold text-teal-700 font-mono">105</span>
                <span className="text-[11px] font-semibold text-slate-700">{isRtl ? 'وزارة الصحة' : 'Health Ministry'}</span>
              </a>
              <a href="tel:122" className="p-2 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition">
                <span className="block text-base font-extrabold text-slate-800 font-mono">122</span>
                <span className="text-[11px] font-semibold text-slate-700">{isRtl ? 'شرطة النجدة' : 'Police'}</span>
              </a>
            </div>
          </div>

          {/* When to Call Ambulance Box */}
          <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-amber-900 text-xs sm:text-sm flex items-start gap-2.5">
            <PhoneCall className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold block text-amber-950">
                {isRtl ? 'متى تطلب الإسعاف المصري (123) فوراً؟' : 'When to Call Egypt Ambulance (123) Immediately?'}
              </span>
              <p className="mt-0.5 font-medium leading-relaxed">
                {isRtl ? currentFlow.whenToCallAmbulanceAr : currentFlow.whenToCallAmbulanceEn}
              </p>
            </div>
          </div>
        </div>

        {/* Footer with Big Call Ambulance Button */}
        <div className="p-4 bg-slate-100 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-slate-600 font-medium">
            <span>{isRtl ? 'خط الإسعاف والطوارئ في مصر:' : 'Egypt Emergency Dispatch:'} </span>
            <span className="font-extrabold text-slate-900">{hotline}</span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={onClose}
              className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition"
            >
              {isRtl ? 'إغلاق الدليل' : 'Close Guide'}
            </button>
            <a
              href="tel:123"
              className="flex-1 sm:flex-none px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition flex items-center justify-center gap-2 shadow-xs"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>{isRtl ? 'اتصال بالإسعاف المصري (123)' : 'Call Egypt Ambulance (123)'}</span>
            </a>
          </div>
        </div>

      </div>
    </div>
  );
};
