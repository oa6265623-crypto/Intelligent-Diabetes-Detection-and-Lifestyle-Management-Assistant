import { RiskAssessment } from '../types';
import { FirebaseService } from './firebaseService';
import { apiUrl } from './apiBase';

export interface MLPredictionInput {
  age: number;
  bmi: number;
  familyHistory: boolean;
  physicalActivity: 'sedentary' | 'light' | 'moderate' | 'active';
  systolicBP?: number;
  fastingGlucose?: number;
  hba1c?: number;
  insulin?: number;
  smokingStatus?: 'never' | 'former' | 'current';
}

export interface LiveModelMetrics {
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  rocAuc: number;
  nTotalSamples: number;
  nTrainSamples: number;
  nTestSamples: number;
  positiveRate: number;
  confusionMatrix: [[number, number], [number, number]];
}

export interface LiveModelInfo {
  trained: boolean;
  mode: 'trained_model' | 'baseline_estimator';
  model?: {
    modelVersion: string;
    modelType?: 'gbdt' | 'random_forest';
    algorithm: string;
    datasetName: string;
    datasetSourceUrl?: string;
    datasetSources?: Array<{ name: string; url: string; rows: number; region?: string }>;
    trainedAt: string;
    featureNames: string[];
    featureImportances: Record<string, number>;
    hyperparameters: {
      nTrees: number;
      maxDepth: number;
      minSamplesLeaf: number;
      testSplitRatio: number;
      learningRate?: number;
      l2Lambda?: number;
      subsample?: number;
    };
    metrics: LiveModelMetrics;
  };
}

export interface ModelSchemaResponse {
  endpoint: {
    train: string;
    predict: string;
    status: string;
    schema: string;
    reset: string;
  };
  authHeader: string;
  minimumSamples: number;
  recommendedSamples: string;
  supportedFormats: string[];
  requiredColumns: Array<{
    name: string;
    aliases: string[];
    type: string;
    range: string;
    unit: string;
    descriptionEn: string;
    descriptionAr: string;
  }>;
  optionalColumns: Array<{
    name: string;
    aliases: string[];
    type: string;
    range: string;
    unit: string;
    descriptionEn: string;
    descriptionAr: string;
  }>;
  csvHeaderExample: string;
  jsonPayloadExample: Record<string, unknown>;
}

/**
 * Fetch current active ML model status and real evaluation metrics from server
 */
export async function fetchActiveModelInfo(): Promise<LiveModelInfo> {
  try {
    const res = await fetch(apiUrl('/api/ml/model'));
    if (!res.ok) throw new Error('Failed to load model status');
    const data = await res.json();
    return {
      trained: Boolean(data.trained),
      mode: data.trained ? 'trained_model' : 'baseline_estimator',
      model: data.model
    };
  } catch {
    return { trained: false, mode: 'baseline_estimator' };
  }
}

/**
 * Fetch exact dataset schema & requirements from server
 */
export async function fetchModelSchema(): Promise<ModelSchemaResponse | null> {
  try {
    const res = await fetch(apiUrl('/api/ml/schema'));
    if (!res.ok) return null;
    const data = await res.json();
    return data.schema || null;
  } catch {
    return null;
  }
}

/**
 * Train the Random Forest model on the user's real dataset (CSV or JSON)
 */
export async function trainModelWithDataset(payload: {
  datasetName: string;
  csv?: string;
  records?: Record<string, unknown>[];
  nTrees?: number;
  testSplitRatio?: number;
  apiKey?: string;
  adminToken?: string | null;
}): Promise<{
  success: boolean;
  skippedRows?: number;
  model?: LiveModelInfo['model'];
  error?: string;
}> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (payload.adminToken) {
    headers['Authorization'] = `Bearer ${payload.adminToken}`;
  } else if (payload.apiKey?.trim()) {
    headers['x-api-key'] = payload.apiKey.trim();
  } else {
    const idToken = await FirebaseService.getCurrentIdToken();
    if (idToken) {
      headers['Authorization'] = `Bearer ${idToken}`;
    }
  }

  const res = await fetch(apiUrl('/api/ml/train'), {
    method: 'POST',
    headers,
    body: JSON.stringify({
      datasetName: payload.datasetName,
      csv: payload.csv,
      records: payload.records,
      nTrees: payload.nTrees,
      testSplitRatio: payload.testSplitRatio
    })
  });
  return await res.json();
}

/**
 * Delete / reset the custom trained model artifact
 */
export async function resetTrainedModel(
  apiKey?: string,
  adminToken?: string | null
): Promise<{ success: boolean; error?: string }> {
  const headers: Record<string, string> = {};
  if (adminToken) {
    headers['Authorization'] = `Bearer ${adminToken}`;
  } else if (apiKey?.trim()) {
    headers['x-api-key'] = apiKey.trim();
  } else {
    const idToken = await FirebaseService.getCurrentIdToken();
    if (idToken) {
      headers['Authorization'] = `Bearer ${idToken}`;
    }
  }
  const res = await fetch(apiUrl('/api/ml/model'), { method: 'DELETE', headers });
  return await res.json();
}

function buildExplanationsAndRecommendations(
  input: MLPredictionInput,
  riskCategory: 'low' | 'moderate' | 'high'
) {
  const { age, bmi, familyHistory, physicalActivity, systolicBP, fastingGlucose } = input;
  const factorsExplanation: string[] = [];

  if (fastingGlucose && fastingGlucose >= 250) {
    factorsExplanation.push(
      `⚠️ ارتفاع حرج وخطير جداً في سكر الصيام (${fastingGlucose} mg/dL — الطبيعي 70–99): يستدعي مراجعة طوارئ فورية أو الاتصال بالإسعاف المصري (123).`
    );
  } else if (fastingGlucose && fastingGlucose >= 126) {
    factorsExplanation.push(
      `ارتفاع واضح في سكر الدم الصائم (${fastingGlucose} mg/dL ≥ 126): ضمن نطاق مؤشر الإصابة بالسكري وفقاً لمعايير جمعية السكري الأمريكية (ADA).`
    );
  } else if (fastingGlucose && fastingGlucose >= 100) {
    factorsExplanation.push(
      `سكر صائم في نطاق ما قبل السكري (${fastingGlucose} mg/dL — بين 100 و 125): يشير إلى بداية مقاومة الإنسولين.`
    );
  } else if (fastingGlucose && fastingGlucose < 70) {
    factorsExplanation.push(
      `⚠️ هبوط في سكر الدم الصائم (${fastingGlucose} mg/dL < 70): يتطلب متابعة فورية وتناول 15 جم كربوهيدرات سريعة إذا ظهرت أعراض الهبوط.`
    );
  } else if (fastingGlucose) {
    factorsExplanation.push(
      `مستوى سكر الصيام طبيعي (${fastingGlucose} mg/dL — ضمن النطاق السليم 70–99).`
    );
  }

  if (bmi >= 30) {
    factorsExplanation.push(`ارتفاع مؤشر كتلة الجسم (${bmi.toFixed(1)} kg/m² — سمنة): عامل رئيسي يزيد من مقاومة الإنسولين.`);
  } else if (bmi >= 25) {
    factorsExplanation.push(`زيادة في الوزن (${bmi.toFixed(1)} kg/m² — الطبيعي 18.5–24.9): ترفع الحمل الأيضي بشكل متوسط.`);
  } else {
    factorsExplanation.push(`مؤشر كتلة الجسم ضمن النطاق الصحي (${bmi.toFixed(1)} kg/m²).`);
  }

  if (familyHistory) {
    factorsExplanation.push('وجود تاريخ عائلي من الدرجة الأولى يزيد الاستعداد الوراثي لاضطراب سكر الدم.');
  }

  if (age >= 45) {
    factorsExplanation.push(`العمر (${age} سنة): يزداد خطر السكري من النوع الثاني تدريجياً بعد سن 45.`);
  }

  if (physicalActivity === 'sedentary') {
    factorsExplanation.push('نمط الحياة الخامل يقلل من استهلاك العضلات للجلوكوز وحساسية الإنسولين.');
  } else if (physicalActivity === 'active' || physicalActivity === 'moderate') {
    factorsExplanation.push('النشاط البدني المنتظم عامل وقائي يساعد في تحسين حساسية الخلايا للإنسولين.');
  }

  if (systolicBP && systolicBP >= 140) {
    factorsExplanation.push(`ضغط الدم الانقباضي مرتفع (${systolicBP} mmHg ≥ 140): يرتبط ارتباطاً وثيقاً بمتلازمة الأيض.`);
  } else if (systolicBP && systolicBP >= 130) {
    factorsExplanation.push(`ضغط الدم الانقباضي مرتفع قليلاً (${systolicBP} mmHg — الطبيعي أقل من 120).`);
  }

  const recommendations: string[] = [];
  if (fastingGlucose && fastingGlucose >= 250) {
    recommendations.push('🚨 حالة ارتفاع حاد في السكر: اشرب ماءً فوراً، لا تمارس مجهوداً بدنياً، وتوجه للطوارئ أو اتصل بالإسعاف المصري (123) أو الرعاية الحرجة (137) إذا وجد قيء أو دوخة أو ضيق تنفس.');
  }
  if (riskCategory === 'high') {
    recommendations.push('احجز فحصاً معملياً فورياً للسكر الصائم والسكر التراكمي (HbA1c) ومراجعة طبيب باطنة أو غدد صماء.');
    recommendations.push('اعتمد نظاماً غذائياً منخفض المؤشر الجلايسيمي (خضار، بروتين مشوي، فول/عدس، عيش بلدي أسمر بكميات محسوبة) وتجنب السكريات والمشروبات المحلاة.');
    recommendations.push('مارس المشي المعتدل لمدة 150 دقيقة أسبوعياً (إلا إذا كان السكر فوق 250 ملغ/دسل وقتها يُمنع المجهود حتى ينخفض).');
  } else if (riskCategory === 'moderate') {
    recommendations.push('اعمل على خفض الوزن تدريجياً بنسبة 5–7% إذا كان مؤشر الكتلة فوق 25 مع تقليل الخبز الأبيض والسكريات.');
    recommendations.push('أجرِ تحليل سكر صائم وتراكمي (HbA1c) كل 6 أشهر لمتابعة التحسن.');
    recommendations.push('احرص على المشي 15 دقيقة بعد الوجبات الرئيسية لتحسين استجابة السكر.');
  } else {
    recommendations.push('حافظ على وزنك الصحي والنشاط البدني المنتظم والنوم الكافي (7–8 ساعات).');
    recommendations.push('أجرِ فحصاً دورياً سنوياً للاطمئنان على استقرار مؤشراتك الأيضية.');
  }

  return { factorsExplanation, recommendations };
}

/**
 * Primary prediction entry point:
 * Calls the live trained Random Forest API (/api/ml/predict) when a trained model exists,
 * and falls back cleanly to the ADA-calibrated clinical estimator otherwise.
 */
export async function predictRiskWithLiveModel(
  input: MLPredictionInput,
  userId: string
): Promise<RiskAssessment> {
  try {
    const res = await fetch(apiUrl('/api/ml/predict'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input)
    });
    if (res.ok) {
      const data = await res.json();
      if (data.success && data.trained && data.prediction) {
        const { probability, riskCategory, modelVersion } = data.prediction;
        const { factorsExplanation, recommendations } = buildExplanationsAndRecommendations(input, riskCategory);
        return {
          id: `risk_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          userId,
          modelVersion,
          predictionMode: 'trained_model',
          probability,
          riskCategory,
          assessmentTimestamp: new Date().toISOString(),
          featuresUsed: {
            age: input.age,
            bmi: Math.round(input.bmi * 10) / 10,
            familyHistory: input.familyHistory,
            physicalActivity: input.physicalActivity,
            systolicBP: input.systolicBP,
            fastingGlucose: input.fastingGlucose
          },
          factorsExplanation,
          recommendations,
          disclaimer: 'أداة تقدير مخاطر تعليمية غير تشخيصية — استشر طبيبك المختص لإجراء التحاليل المعملية المؤكدة.'
        };
      }
    }
  } catch {
    // Fall back to ADA-calibrated clinical estimator
  }

  return calculateMLRiskScore(input, userId, false);
}

/**
 * ADA-calibrated clinical risk estimator fallback (strictly monotonic with glucose, BMI, age, BP).
 */
export function calculateMLRiskScore(
  input: MLPredictionInput,
  userId: string,
  isTrainedModel: boolean = false
): RiskAssessment {
  const { age, bmi, familyHistory, physicalActivity, systolicBP, fastingGlucose } = input;

  let logOdds = -2.40;

  if (age < 30) {
    logOdds += (age - 20) * 0.02;
  } else if (age < 50) {
    logOdds += 0.20 + (age - 30) * 0.04;
  } else {
    logOdds += 1.00 + (age - 50) * 0.035;
  }

  if (bmi >= 35) logOdds += 1.65;
  else if (bmi >= 30) logOdds += 1.20;
  else if (bmi >= 25) logOdds += 0.65;
  else if (bmi < 18.5) logOdds -= 0.10;

  if (familyHistory) logOdds += 0.85;

  switch (physicalActivity) {
    case 'sedentary':
      logOdds += 0.55;
      break;
    case 'light':
      logOdds += 0.20;
      break;
    case 'moderate':
      logOdds -= 0.25;
      break;
    case 'active':
      logOdds -= 0.65;
      break;
  }

  if (systolicBP && systolicBP > 0) {
    if (systolicBP >= 140) logOdds += 0.60;
    else if (systolicBP >= 130) logOdds += 0.35;
    else if (systolicBP >= 120) logOdds += 0.15;
  }

  if (fastingGlucose && fastingGlucose > 0) {
    if (fastingGlucose >= 250) logOdds += 4.50;
    else if (fastingGlucose >= 200) logOdds += 3.20;
    else if (fastingGlucose >= 126) logOdds += 2.10;
    else if (fastingGlucose >= 100) logOdds += 1.05;
    else if (fastingGlucose < 85) logOdds -= 0.20;
  }

  let prob = 1 / (1 + Math.exp(-logOdds));

  // Enforce strict ADA clinical floors
  if (fastingGlucose && fastingGlucose >= 350) prob = Math.max(prob, 0.98);
  else if (fastingGlucose && fastingGlucose >= 250) prob = Math.max(prob, 0.94);
  else if (fastingGlucose && fastingGlucose >= 200) prob = Math.max(prob, 0.86);
  else if (fastingGlucose && fastingGlucose >= 126) prob = Math.max(prob, 0.68 + ((fastingGlucose - 126) / 74) * 0.18);
  else if (fastingGlucose && fastingGlucose >= 100) prob = Math.max(prob, 0.36 + ((fastingGlucose - 100) / 26) * 0.22);

  const probability = Math.min(0.98, Math.max(0.03, Math.round(prob * 100) / 100));

  let riskCategory: 'low' | 'moderate' | 'high' = 'low';
  if (probability >= 0.60) riskCategory = 'high';
  else if (probability >= 0.30) riskCategory = 'moderate';

  const { factorsExplanation, recommendations } = buildExplanationsAndRecommendations(input, riskCategory);

  return {
    id: `risk_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    userId,
    modelVersion: isTrainedModel ? 'Trained Random Forest Model' : 'ADA-Calibrated Clinical Estimator',
    predictionMode: isTrainedModel ? 'trained_model' : 'demonstration',
    probability,
    riskCategory,
    assessmentTimestamp: new Date().toISOString(),
    featuresUsed: {
      age,
      bmi: Math.round(bmi * 10) / 10,
      familyHistory,
      physicalActivity,
      systolicBP,
      fastingGlucose
    },
    factorsExplanation,
    recommendations,
    disclaimer: 'أداة تقدير مخاطر تعليمية غير تشخيصية — استشر طبيبك المختص لإجراء التحاليل المعملية المؤكدة.'
  };
}
