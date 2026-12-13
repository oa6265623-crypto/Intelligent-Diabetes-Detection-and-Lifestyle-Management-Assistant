import React, { useState, useEffect } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { useHealthData } from '../contexts/HealthDataContext';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { fetchActiveModelInfo, LiveModelInfo } from '../services/mlEngine';
import {
  BrainCircuit,
  Activity,
  CheckCircle2,
  Layers,
  Sparkles,
  RefreshCw,
  FileCode2,
  Heart,
  Info,
  AlertTriangle,
  PhoneCall
} from 'lucide-react';

interface RiskAssessmentPageProps {
  onNavigate: (page: string) => void;
}

export const RiskAssessmentPage: React.FC<RiskAssessmentPageProps> = ({ onNavigate }) => {
  const { t, isRtl } = useLanguage();
  const { user, isAdmin } = useAuth();
  const { latestRisk, executeRiskAssessment, readings } = useHealthData();

  const computeUserBmi = () =>
    user && user.height > 0 ? parseFloat((user.weight / Math.pow(user.height / 100, 2)).toFixed(1)) : 24.0;

  const latestFasting = readings.find(r => r.measurementTiming === 'fasting')?.glucoseValue;

  const [age, setAge] = useState<string>(String(user?.age ?? 35));
  const [bmi, setBmi] = useState<string>(String(computeUserBmi()));
  const [familyHistory, setFamilyHistory] = useState<boolean>(user?.familyHistory ?? false);
  const [physicalActivity, setPhysicalActivity] = useState<'sedentary' | 'light' | 'moderate' | 'active'>(
    user?.physicalActivity || 'moderate'
  );
  const [systolicBP, setSystolicBP] = useState<string>('');
  const [fastingGlucose, setFastingGlucose] = useState<string>(latestFasting !== undefined ? String(latestFasting) : '');

  const [isEvaluating, setIsEvaluating] = useState<boolean>(false);
  const [validationWarning, setValidationWarning] = useState<string | null>(null);
  const [showModelDetails, setShowModelDetails] = useState<boolean>(false);
  const [modelInfo, setModelInfo] = useState<LiveModelInfo | null>(null);

  // Sync form defaults cleanly whenever the authenticated user or their latest fasting reading changes
  useEffect(() => {
    if (user) {
      setAge(String(user.age ?? 35));
      setBmi(String(computeUserBmi()));
      setFamilyHistory(Boolean(user.familyHistory));
      setPhysicalActivity(user.physicalActivity || 'moderate');
    }
  }, [user?.id, user?.age, user?.height, user?.weight, user?.familyHistory, user?.physicalActivity]);

  useEffect(() => {
    if (latestFasting !== undefined) {
      setFastingGlucose(String(latestFasting));
    }
  }, [latestFasting]);

  useEffect(() => {
    fetchActiveModelInfo().then(setModelInfo);
  }, []);

  const handleRunAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationWarning(null);

    const parsedAge = age.trim() === '' ? NaN : parseFloat(age);
    const parsedBmi = bmi.trim() === '' ? NaN : parseFloat(bmi);
    const parsedBP = systolicBP.trim() !== '' ? parseFloat(systolicBP) : undefined;
    const parsedFG = fastingGlucose.trim() !== '' ? parseFloat(fastingGlucose) : undefined;

    if (Number.isNaN(parsedAge) || parsedAge < 0) {
      setValidationWarning(
        isRtl
          ? 'يرجى إدخال عمر صحيح (0 أو أكبر).'
          : 'Please enter a valid non-negative age.'
      );
      return;
    }

    if (Number.isNaN(parsedBmi) || parsedBmi < 0) {
      setValidationWarning(
        isRtl
          ? 'يرجى إدخال قيمة مؤشر كتلة جسم صحيحة (0 أو أكبر).'
          : 'Please enter a valid non-negative BMI.'
      );
      return;
    }

    if (parsedBP !== undefined && (Number.isNaN(parsedBP) || parsedBP < 0)) {
      setValidationWarning(
        isRtl
          ? 'يرجى إدخال قيمة صحيحة لضغط الدم الانقباضي (0 أو أكبر).'
          : 'Please enter a valid non-negative systolic blood pressure.'
      );
      return;
    }

    if (parsedFG !== undefined && (Number.isNaN(parsedFG) || parsedFG < 0)) {
      setValidationWarning(
        isRtl
          ? 'قيمة السكر المدخلة غير صالحة. يرجى إدخال رقم صحيح (0 أو أكبر).'
          : 'Invalid glucose reading. Please enter a non-negative value.'
      );
      return;
    }

    if (parsedFG !== undefined && parsedFG > 600) {
      setValidationWarning(
        isRtl
          ? `تنبيه: القيمة (${parsedFG} mg/dL) تتجاوز الحد الأقصى لأجهزة القياس المنزلية (600 mg/dL). إذا كانت هذه نتيجة معملية حقيقية فهي حالة طوارئ حرجة تستدعي الاتصال بالإسعاف المصري (123) فوراً.`
          : `Warning: ${parsedFG} mg/dL exceeds home glucometer limits (600 mg/dL). If this is a real lab result, it is a critical medical emergency — call Egypt Ambulance (123) immediately.`
      );
    }

    setIsEvaluating(true);
    try {
      await executeRiskAssessment({
        age: parsedAge,
        bmi: parsedBmi,
        familyHistory,
        physicalActivity,
        systolicBP: parsedBP,
        fastingGlucose: parsedFG
      });
    } catch (err) {
      console.error(err);
    } finally {
      setIsEvaluating(false);
    }
  };

  const probPercent = latestRisk ? Math.round(latestRisk.probability * 100) : null;
  const trainedModel = modelInfo?.trained ? modelInfo.model : null;

  return (
    <div className="space-y-6 pb-12 max-w-5xl mx-auto">
      
      {/* Title Header */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-purple-50 text-purple-700 text-xs font-bold mb-2">
            <BrainCircuit className="w-3.5 h-3.5" />
            <span>
              {trainedModel
                ? trainedModel.modelVersion
                : (isRtl ? 'مُقدّر المخاطر السريري الأساسي (جاهز للتدريب)' : 'Clinical Baseline Estimator (Ready for Training)')}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            {t.risk.title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {t.risk.subtitle}
          </p>
        </div>

        <button
          onClick={() => setShowModelDetails(!showModelDetails)}
          className="px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-2 self-start md:self-auto transition"
        >
          <Layers className="w-4 h-4 text-purple-600" />
          <span>{isRtl ? 'حالة ومعايير نموذج الذكاء الاصطناعي' : 'Inspect AI Model Metrics'}</span>
        </button>
      </div>

      <DisclaimerBanner full={true} />

      {/* Live Model Technical Metrics Card (Collapsible) */}
      {showModelDetails && (
        <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-xl border border-slate-800 space-y-4">
          {trainedModel ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <FileCode2 className="w-5 h-5 text-emerald-400" />
                  <span className="font-bold text-sm tracking-wide">
                    {trainedModel.algorithm}
                  </span>
                </div>
                <span className="text-xs text-slate-400 font-mono">
                  Dataset: {trainedModel.datasetName} (N={trainedModel.metrics.nTotalSamples})
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
                <div className="p-3 bg-slate-800/80 rounded-xl border border-slate-700">
                  <span className="text-[11px] text-slate-400 uppercase font-semibold block">Accuracy</span>
                  <span className="text-xl font-bold text-emerald-400">{(trainedModel.metrics.accuracy * 100).toFixed(1)}%</span>
                </div>
                <div className="p-3 bg-slate-800/80 rounded-xl border border-slate-700">
                  <span className="text-[11px] text-slate-400 uppercase font-semibold block">Precision</span>
                  <span className="text-xl font-bold text-teal-400">{(trainedModel.metrics.precision * 100).toFixed(1)}%</span>
                </div>
                <div className="p-3 bg-slate-800/80 rounded-xl border border-slate-700">
                  <span className="text-[11px] text-slate-400 uppercase font-semibold block">Recall</span>
                  <span className="text-xl font-bold text-blue-400">{(trainedModel.metrics.recall * 100).toFixed(1)}%</span>
                </div>
                <div className="p-3 bg-slate-800/80 rounded-xl border border-slate-700">
                  <span className="text-[11px] text-slate-400 uppercase font-semibold block">F1-Score</span>
                  <span className="text-xl font-bold text-purple-400">{(trainedModel.metrics.f1Score * 100).toFixed(1)}%</span>
                </div>
                <div className="p-3 bg-slate-800/80 rounded-xl border border-slate-700">
                  <span className="text-[11px] text-slate-400 uppercase font-semibold block">ROC-AUC</span>
                  <span className="text-xl font-bold text-amber-400">{trainedModel.metrics.rocAuc.toFixed(3)}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-2">
                <div className="p-3 bg-slate-800/50 rounded-xl border border-slate-700/60">
                  <span className="font-bold text-slate-300 block mb-2">
                    Confusion Matrix (Test Split N={trainedModel.metrics.nTestSamples}):
                  </span>
                  <div className="grid grid-cols-2 gap-2 text-center font-mono">
                    <div className="bg-slate-900 p-2 rounded">TN: {trainedModel.metrics.confusionMatrix[0][0]}</div>
                    <div className="bg-slate-900 p-2 rounded text-amber-400">FP: {trainedModel.metrics.confusionMatrix[0][1]}</div>
                    <div className="bg-slate-900 p-2 rounded text-amber-400">FN: {trainedModel.metrics.confusionMatrix[1][0]}</div>
                    <div className="bg-slate-900 p-2 rounded text-emerald-400">TP: {trainedModel.metrics.confusionMatrix[1][1]}</div>
                  </div>
                </div>

                <div className="p-3 bg-slate-800/50 rounded-xl border border-slate-700/60 text-slate-300 space-y-1.5">
                  <span className="font-bold text-slate-200 block">Learned Feature Importances:</span>
                  {Object.entries(trainedModel.featureImportances)
                    .sort((a, b) => b[1] - a[1])
                    .map(([feat, imp]) => (
                      <div key={feat} className="flex items-center justify-between font-mono text-[11px]">
                        <span>{feat}</span>
                        <span className="text-teal-400">{(imp * 100).toFixed(1)}%</span>
                      </div>
                    ))}
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Info className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <p className="font-bold text-white text-sm">
                    {isRtl
                      ? 'لم يتم تدريب نموذج مخصص ببياناتك الفعلية بعد'
                      : 'No Custom Dataset Trained Yet'}
                  </p>
                  <p className="text-slate-300 leading-relaxed">
                    {isRtl
                      ? 'يعمل التطبيق حالياً بالمُقدّر السريري الأساسي. يمكنك رفع ملف البيانات (CSV / JSON) أو إرساله عبر API `/api/ml/train` من لوحة المشرف لتدريب النموذج وتفعيله فوراً.'
                      : 'The system is currently running the clinical baseline estimator. Upload your dataset (CSV/JSON) or call POST /api/ml/train from the Admin Dashboard to train and activate your custom Random Forest model.'}
                  </p>
                </div>
              </div>
              {isAdmin && (
                <button
                  onClick={() => onNavigate('admin')}
                  className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shrink-0 transition"
                >
                  {isRtl ? 'الانتقال لتدريب الموديل' : 'Open Model Training'}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Main Grid: Form on Left, Results on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Input Parameters Form (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-slate-200 shadow-xs">
          <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
            <Activity className="w-4 h-4 text-teal-600" />
            <h3 className="font-bold text-sm text-slate-900">
              {isRtl ? 'المعايير الحيوية للمريض' : 'Biometric Feature Inputs'}
            </h3>
          </div>

          <form onSubmit={handleRunAssessment} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.risk.formFields.age}
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.risk.formFields.bmi}
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={bmi}
                onChange={(e) => setBmi(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                required
              />
              <span className="text-[10px] text-slate-400 mt-0.5 block">
                {isRtl ? 'المعدل الطبيعي: 18.5 - 24.9 كجم/م²' : 'Standard reference: 18.5 – 24.9 kg/m²'}
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.risk.formFields.familyHistory}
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
                {t.risk.formFields.physicalActivity}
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
                {t.risk.formFields.systolicBP}
              </label>
              <input
                type="number"
                step="any"
                min="0"
                placeholder="e.g. 120"
                value={systolicBP}
                onChange={(e) => setSystolicBP(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
              />
              <span className="text-[10px] text-slate-400 mt-0.5 block">
                {isRtl ? 'الطبيعي: 90 - 120 mmHg | مرتفع: 140+ mmHg' : 'Normal: 90–120 mmHg | High: 140+ mmHg'}
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.risk.formFields.fastingGlucose}
              </label>
              <input
                type="number"
                step="any"
                min="0"
                placeholder="e.g. 95"
                value={fastingGlucose}
                onChange={(e) => setFastingGlucose(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
              />
              <span className="text-[10px] text-slate-400 mt-0.5 block">
                {isRtl
                  ? 'طبيعي: 70–99 | ما قبل السكري: 100–125 | سكري: 126+ | حرج: 250+ ملغ/دسل'
                  : 'Normal: 70–99 | Prediabetes: 100–125 | Diabetes: 126+ | Critical: 250+ mg/dL'}
              </span>
            </div>

            {validationWarning && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed font-medium">{validationWarning}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isEvaluating}
              className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow-xs transition flex items-center justify-center gap-2 mt-4"
            >
              <RefreshCw className={`w-4 h-4 ${isEvaluating ? 'animate-spin' : ''}`} />
              <span>{isEvaluating ? t.common.loading : t.risk.runBtn}</span>
            </button>
          </form>
        </div>

        {/* Results & Explanations (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          {latestRisk ? (
            <>
              <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs">
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-purple-600" />
                    <h3 className="font-bold text-sm text-slate-900">
                      {t.risk.resultsTitle}
                    </h3>
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {new Date(latestRisk.assessmentTimestamp).toLocaleString()}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200/80 mb-5">
                  <div>
                    <span className="text-xs font-semibold text-slate-500 block mb-0.5">
                      {t.risk.estimatedProbability}
                    </span>
                    <div className="text-4xl font-extrabold text-slate-900 tracking-tight">
                      {probPercent}%
                    </div>
                    <span className="text-[11px] text-slate-500 block mt-1">
                      {latestRisk.modelVersion}
                    </span>
                  </div>

                  <div className="text-left sm:text-right">
                    <span className="text-xs font-semibold text-slate-500 block mb-1">
                      {t.risk.riskLevel}
                    </span>
                    <span className={`inline-block px-3 py-1 rounded-full text-xs font-extrabold ${
                      latestRisk.riskCategory === 'low'
                        ? 'bg-emerald-100 text-emerald-800'
                        : latestRisk.riskCategory === 'moderate'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}>
                      {latestRisk.riskCategory === 'low' ? t.risk.levelLow : latestRisk.riskCategory === 'moderate' ? t.risk.levelModerate : t.risk.levelHigh}
                    </span>
                  </div>
                </div>

                {/* ADA Pre-Diabetes (Moderate Risk) Alert Banner */}
                {(latestRisk.clinicalStatus === 'prediabetic' ||
                  (latestRisk.featuresUsed.fastingGlucose !== undefined &&
                    latestRisk.featuresUsed.fastingGlucose >= 100 &&
                    latestRisk.featuresUsed.fastingGlucose < 126) ||
                  (latestRisk.featuresUsed.hba1c !== undefined &&
                    latestRisk.featuresUsed.hba1c >= 5.7 &&
                    latestRisk.featuresUsed.hba1c < 6.5)) && (
                  <div className="mb-5 p-4 bg-amber-50 border border-amber-300 text-amber-950 rounded-xl flex items-start gap-2.5 text-xs">
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-extrabold block text-sm text-amber-900">
                        {isRtl
                          ? 'تنبيه ما قبل السكري (Pre-diabetic — خطورة متوسطة)'
                          : 'ADA Pre-Diabetes Alert (Moderate Risk)'}
                      </span>
                      <p className="text-amber-900/90 mt-0.5 leading-relaxed">
                        {isRtl
                          ? (latestRisk.clinicalAlertAr ||
                              'القيم المدخلة تقع في نطاق ما قبل السكري وفقاً لمعايير ADA (سكر صائم 100–125 mg/dL أو تراكمي HbA1c بين 5.7% و 6.4%). يُنصح بتعديل نمط الحياة والمتابعة الدورية.')
                          : (latestRisk.clinicalAlertEn ||
                              'Lab markers fall in the ADA Pre-diabetic range (FPG 100–125 mg/dL or HbA1c 5.7%–6.4%). Early lifestyle intervention and routine follow-up are strongly advised.')}
                      </p>
                    </div>
                  </div>
                )}

                {/* Critical Glucose Emergency Banner (Egypt 123) */}
                {latestRisk.featuresUsed.fastingGlucose !== undefined &&
                  (latestRisk.featuresUsed.fastingGlucose >= 250 || latestRisk.featuresUsed.fastingGlucose < 70) && (
                    <div className="mb-5 p-4 bg-rose-600 text-white rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5 text-xs">
                        <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-extrabold block text-sm">
                            {latestRisk.featuresUsed.fastingGlucose >= 250
                              ? (isRtl
                                  ? `تنبيه طوارئ حرج: سكر الصيام (${latestRisk.featuresUsed.fastingGlucose} mg/dL) مرتفع بشكل خطير!`
                                  : `CRITICAL ALERT: Fasting glucose (${latestRisk.featuresUsed.fastingGlucose} mg/dL) is dangerously high!`)
                              : (isRtl
                                  ? `تنبيه هبوط سكر: القراءة (${latestRisk.featuresUsed.fastingGlucose} mg/dL) أقل من 70!`
                                  : `HYPOGLYCEMIA ALERT: Glucose (${latestRisk.featuresUsed.fastingGlucose} mg/dL) is below 70!`)}
                          </span>
                          <p className="text-rose-100 mt-0.5">
                            {isRtl
                              ? 'تواصل مع طبيبك فوراً أو اتصل بالإسعاف المصري (123) / الرعاية الحرجة (137) عند وجود أي أعراض حادة.'
                              : 'Contact your doctor immediately or call Egypt Ambulance (123) / Critical Care (137) if acute symptoms appear.'}
                          </p>
                        </div>
                      </div>
                      <a
                        href="tel:123"
                        className="px-4 py-2 bg-white text-rose-700 hover:bg-rose-50 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 shrink-0 transition"
                      >
                        <PhoneCall className="w-3.5 h-3.5" />
                        <span>{isRtl ? 'الإسعاف 123' : 'Call 123'}</span>
                      </a>
                    </div>
                  )}

                {/* Live calibrated progress bar with actual score indicator */}
                <div className="space-y-1.5 mb-5">
                  <div className="flex justify-between text-[11px] font-semibold text-slate-500" dir="ltr">
                    <span>{isRtl ? 'منخفض (<30%)' : 'Low (<30%)'}</span>
                    <span>{isRtl ? 'متوسط (30-59%)' : 'Moderate (30–59%)'}</span>
                    <span>{isRtl ? 'مرتفع (60%+)' : 'High (60%+)'}</span>
                  </div>
                  <div className="relative w-full h-3 bg-slate-100 rounded-full overflow-visible" dir="ltr">
                    <div className="w-full h-full rounded-full overflow-hidden flex">
                      <div className="h-full bg-emerald-400" style={{ width: '30%' }} />
                      <div className="h-full bg-amber-400" style={{ width: '30%' }} />
                      <div className="h-full bg-rose-500" style={{ width: '40%' }} />
                    </div>
                    {probPercent !== null && (
                      <div
                        className="absolute -top-1 w-5 h-5 rounded-full bg-slate-900 border-2 border-white shadow-md -translate-x-1/2 transition-all duration-300"
                        style={{ left: `${Math.min(98, Math.max(2, probPercent))}%` }}
                        title={`${probPercent}%`}
                      />
                    )}
                  </div>
                </div>

                {/* Contributing factors breakdown */}
                <div className="space-y-2 mb-5">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    {t.risk.factorsIdentified}:
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-700">
                    {latestRisk.factorsExplanation.map((fact, idx) => (
                      <li key={idx} className="flex items-start gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200/60">
                        <span className="w-1.5 h-1.5 rounded-full bg-purple-600 mt-1.5 shrink-0" />
                        <span className="leading-relaxed font-medium">{fact}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Evidence Recommendations */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
                    <span>{t.risk.recommendationsTitle}:</span>
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-700">
                    {latestRisk.recommendations.map((rec, rIdx) => (
                      <li key={rIdx} className="flex items-start gap-2 bg-teal-50/60 p-2.5 rounded-lg border border-teal-100 text-teal-950">
                        <span className="w-1.5 h-1.5 rounded-full bg-teal-600 mt-1.5 shrink-0" />
                        <span className="leading-relaxed">{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="bg-gradient-to-r from-emerald-50 to-teal-50 p-4 rounded-2xl border border-emerald-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Heart className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span className="text-xs font-semibold text-emerald-950">
                    {isRtl ? 'استكشف الوجبات المتوازنة الملائمة لنتيجتك' : 'Explore meal suggestions tailored for metabolic stability'}
                  </span>
                </div>
                <button
                  onClick={() => onNavigate('meals')}
                  className="px-3.5 py-1.5 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition shrink-0"
                >
                  {t.nav.mealAssistant}
                </button>
              </div>
            </>
          ) : (
            <div className="bg-white rounded-2xl p-12 text-center border border-slate-200">
              <BrainCircuit className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-bold text-slate-800">
                {isRtl ? 'لم يتم تشغيل تقييم المخاطر بعد' : 'No Risk Assessment Calculated Yet'}
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                {isRtl ? 'املأ المعايير الحيوية على اليسار واضغط على تنفيذ التقييم' : 'Fill in the biometric inputs on the left and run the machine learning assessment.'}
              </p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
};
