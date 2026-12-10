import fs from 'fs';
import path from 'path';

export type PhysicalActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active';

export interface RawTrainingRecord {
  [key: string]: unknown;
}

export interface DatasetSourceInfo {
  name: string;
  url: string;
  rows: number;
  region?: string;
}

export interface NormalizedTrainingSample {
  age: number;
  bmi: number;
  family_history: number;      // 0 or 1
  physical_activity: number;   // 0, 1, 2, 3
  systolic_bp: number;
  fasting_glucose: number;
  hba1c?: number;
  insulin?: number;
  outcome: 0 | 1;
}

export interface PredictFeaturesInput {
  age: number;
  bmi: number;
  familyHistory: boolean | number;
  physicalActivity: PhysicalActivityLevel | number;
  systolicBP?: number;
  fastingGlucose?: number;
  hba1c?: number;
  insulin?: number;
  smokingStatus?: 'never' | 'former' | 'current' | number;
  heartDisease?: boolean | number;
}

interface TreeNode {
  leaf: boolean;
  prob?: number;          // Probability of class 1 at leaf (Random Forest)
  value?: number;         // Newton-Raphson leaf weight in log-odds space (GBDT)
  samples?: number;
  featureIndex?: number;
  threshold?: number;
  defaultLeft?: boolean;  // Native missing-value split direction (XGBoost-style)
  left?: TreeNode;
  right?: TreeNode;
}

export interface TrainedModelArtifact {
  modelVersion: string;
  modelType?: 'gbdt' | 'random_forest';
  algorithm: string;
  datasetName: string;
  datasetSourceUrl?: string;
  datasetSources?: DatasetSourceInfo[];
  trainedAt: string;
  featureNames: string[];
  featureMedians: Record<string, number>;
  featureImportances: Record<string, number>;
  baseLogOdds?: number;
  learningRate?: number;
  decisionThreshold?: number;
  metrics: {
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
  };
  hyperparameters: {
    nTrees: number;
    maxDepth: number;
    minSamplesLeaf: number;
    testSplitRatio: number;
    learningRate?: number;
    l2Lambda?: number;
    subsample?: number;
  };
  trees: TreeNode[];
}

export const MODEL_SCHEMA_SPEC = {
  endpoint: {
    train: 'POST /api/ml/train',
    predict: 'POST /api/ml/predict',
    status: 'GET /api/ml/model',
    schema: 'GET /api/ml/schema',
    reset: 'DELETE /api/ml/model'
  },
  authHeader: 'x-api-key: <ML_ADMIN_API_KEY> OR Authorization: Bearer <Firebase Admin ID Token>',
  minimumSamples: 20,
  recommendedSamples: '200+ (balanced between outcome=0 and outcome=1)',
  supportedFormats: ['JSON ({ datasetName, records: [...] })', 'CSV ({ datasetName, csv: "..." })'],
  requiredColumns: [
    {
      name: 'age',
      aliases: ['Age', 'AGE', 'patient_age'],
      type: 'number',
      range: '0 - 120',
      unit: 'years',
      descriptionEn: 'Patient age in years',
      descriptionAr: 'عمر المريض بالسنوات'
    },
    {
      name: 'bmi',
      aliases: ['BMI', 'body_mass_index'],
      type: 'number',
      range: '10 - 100',
      unit: 'kg/m²',
      descriptionEn: 'Body Mass Index (weight_kg / height_m^2)',
      descriptionAr: 'مؤشر كتلة الجسم (الوزن ÷ مربع الطول بالمتر)'
    },
    {
      name: 'outcome',
      aliases: ['Outcome', 'diabetes', 'diabetes_status', 'CLASS', 'class', 'target', 'label'],
      type: 'binary (0 | 1 | Y/N/P | Diabetic/Normal)',
      range: '0 (No Diabetes) or 1 (Diabetes)',
      unit: 'target label',
      descriptionEn: 'Ground-truth target label for supervised training',
      descriptionAr: 'النتيجة الفعلية للتدريب (0 = سليم / غير مصاب، 1 = مصاب بالسكري)'
    }
  ],
  optionalColumns: [
    {
      name: 'systolic_bp',
      aliases: ['systolicBP', 'systolic', 'Systolic', 'BloodPressure', 'blood_pressure', 'bp', 'hypertension'],
      type: 'number',
      range: '50 - 260',
      unit: 'mmHg',
      descriptionEn: 'Resting systolic blood pressure or hypertension flag',
      descriptionAr: 'ضغط الدم الانقباضي وقت الراحة أو مؤشر ارتفاع الضغط'
    },
    {
      name: 'fasting_glucose',
      aliases: ['fastingGlucose', 'Glucose', 'glucose', 'fpg', 'fbs', 'FBS', 'blood_glucose_level'],
      type: 'number',
      range: '35 - 600',
      unit: 'mg/dL',
      descriptionEn: 'Fasting plasma glucose / blood glucose level',
      descriptionAr: 'نسبة سكر الدم الصائم أو العشوائي'
    },
    {
      name: 'hba1c',
      aliases: ['HbA1c', 'HbA1c_level', 'a1c', 'glycohemoglobin'],
      type: 'number',
      range: '3.0 - 20.0',
      unit: '%',
      descriptionEn: 'Hemoglobin A1c 3-month average',
      descriptionAr: 'السكر التراكمي HbA1c'
    },
    {
      name: 'smoking_status',
      aliases: ['smoking_history', 'smokingStatus', 'Smoking'],
      type: 'categorical (never/former/current or 0-2)',
      range: '0=never, 1=former, 2=current',
      unit: 'level',
      descriptionEn: 'Smoking history status',
      descriptionAr: 'حالة التدخين'
    },
    {
      name: 'heart_disease',
      aliases: ['heartDisease', 'HeartDisease'],
      type: 'binary (0 | 1)',
      range: '0 or 1',
      unit: 'boolean',
      descriptionEn: 'History of cardiovascular disease',
      descriptionAr: 'تاريخ أمراض القلب'
    },
    {
      name: 'family_history',
      aliases: ['familyHistory', 'FamilyHistory', 'diabetes_pedigree', 'DiabetesPedigreeFunction'],
      type: 'binary (0 | 1 | pedigree >= 0.5)',
      range: '0 or 1',
      unit: 'boolean',
      descriptionEn: 'First-degree family history of diabetes',
      descriptionAr: 'وجود تاريخ عائلي للسكري'
    },
    {
      name: 'physical_activity',
      aliases: ['physicalActivity', 'PhysicalActivity', 'activity'],
      type: 'categorical (0-3 or text)',
      range: '0=sedentary, 1=light, 2=moderate, 3=active',
      unit: 'level',
      descriptionEn: 'Daily physical activity level',
      descriptionAr: 'مستوى النشاط البدني'
    },
    {
      name: 'insulin',
      aliases: ['Insulin', 'serum_insulin'],
      type: 'number',
      range: '1 - 1000',
      unit: 'µU/mL',
      descriptionEn: '2-Hour serum insulin',
      descriptionAr: 'مستوى الأنسولين في الدم'
    }
  ],
  csvHeaderExample: 'age,bmi,systolic_bp,fasting_glucose,hba1c,smoking_status,heart_disease,outcome',
  jsonPayloadExample: {
    datasetName: 'Multi-Cohort Clinical Diabetes Dataset',
    testSplitRatio: 0.2,
    nTrees: 140,
    records: [
      {
        age: 45,
        bmi: 28.4,
        systolic_bp: 132,
        fasting_glucose: 145,
        hba1c: 6.8,
        smoking_status: 'former',
        heart_disease: 0,
        outcome: 1
      },
      {
        age: 29,
        bmi: 22.1,
        systolic_bp: 114,
        fasting_glucose: 86,
        hba1c: 5.1,
        smoking_status: 'never',
        heart_disease: 0,
        outcome: 0
      }
    ]
  }
};

const DATA_DIR = path.resolve(process.cwd(), 'data');
const MODEL_FILE_PATH = path.resolve(DATA_DIR, 'trained_model.json');

function assertInsideDataDir(targetPath: string) {
  const resolved = path.resolve(targetPath);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid model storage path');
  }
}

// Seeded PRNG (Mulberry32) for deterministic train/val/test split and boosting
function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getField(record: RawTrainingRecord, aliases: string[]): unknown {
  for (const key of aliases) {
    if (record[key] !== undefined && record[key] !== null && record[key] !== '') {
      return record[key];
    }
  }
  const lowerMap = new Map<string, unknown>();
  for (const [k, v] of Object.entries(record)) {
    lowerMap.set(k.trim().toLowerCase(), v);
  }
  for (const key of aliases) {
    const val = lowerMap.get(key.toLowerCase());
    if (val !== undefined && val !== null && val !== '') {
      return val;
    }
  }
  return undefined;
}

function getFieldWithKey(record: RawTrainingRecord, aliases: string[]): { key: string; value: unknown } | undefined {
  for (const key of aliases) {
    if (record[key] !== undefined && record[key] !== null && record[key] !== '') {
      return { key, value: record[key] };
    }
  }
  const lowerMap = new Map<string, { key: string; value: unknown }>();
  for (const [k, v] of Object.entries(record)) {
    lowerMap.set(k.trim().toLowerCase(), { key: k.trim(), value: v });
  }
  for (const key of aliases) {
    const hit = lowerMap.get(key.toLowerCase());
    if (hit && hit.value !== undefined && hit.value !== null && hit.value !== '') {
      return hit;
    }
  }
  return undefined;
}

function parseNumber(val: unknown): number | undefined {
  if (typeof val === 'number') return Number.isFinite(val) ? val : undefined;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return undefined;
    const num = Number(trimmed);
    return Number.isFinite(num) ? num : undefined;
  }
  return undefined;
}

function parseBinary(val: unknown): 0 | 1 | undefined {
  if (typeof val === 'boolean') return val ? 1 : 0;
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return undefined;
    if (val === 0) return 0;
    if (val === 1) return 1;
    return val >= 0.5 ? 1 : 0;
  }
  if (typeof val === 'string') {
    const v = val.trim().toLowerCase();
    if (!v) return undefined;
    if (['1', 'true', 'yes', 'y', 'positive', 'diabetic', 'نعم'].includes(v)) return 1;
    if (['0', 'false', 'no', 'n', 'p', 'negative', 'healthy', 'normal', 'non-diabetic', 'pre-diabetic', 'prediabetic', 'لا'].includes(v)) {
      return 0;
    }
    const asNum = Number(v);
    if (Number.isFinite(asNum)) return asNum >= 0.5 ? 1 : 0;
  }
  return undefined;
}

export function encodeSmokingStatus(val: unknown): number | undefined {
  if (typeof val === 'number' && Number.isFinite(val)) {
    if (val >= 0 && val <= 2) return Math.round(val);
    return undefined;
  }
  if (typeof val === 'string') {
    const v = val.trim().toLowerCase();
    if (!v || v === 'no info' || v === 'unknown' || v === 'never' || v === 'non-smoker' || v === '0') return 0;
    if (v === 'former' || v === 'ever' || v === 'not current' || v === '1') return 1;
    if (v === 'current' || v === 'smoker' || v === 'yes' || v === '2') return 2;
  }
  return undefined;
}

export function encodePhysicalActivity(val: unknown): number | undefined {
  if (typeof val === 'number' && Number.isFinite(val)) {
    if (val >= 0 && val <= 3) return Math.round(val);
    return undefined;
  }
  if (typeof val === 'string') {
    const v = val.trim().toLowerCase();
    if (v === '0' || v === 'sedentary' || v === 'none' || v === 'inactive' || v === 'خامل') return 0;
    if (v === '1' || v === 'light' || v === 'low' || v === 'خفيف') return 1;
    if (v === '2' || v === 'moderate' || v === 'medium' || v === 'متوسط') return 2;
    if (v === '3' || v === 'active' || v === 'high' || v === 'vigorous' || v === 'نشط') return 3;
  }
  return undefined;
}

/**
 * RFC-4180 compatible CSV parser (handles quoted commas and CRLF/LF/CR line endings)
 */
export function parseCsvToRecords(csvText: string): RawTrainingRecord[] {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r\n|\n|\r/)
    .map(l => l.trim())
    .filter(l => l.length > 0);

  if (lines.length < 2) {
    throw new Error('CSV must include a header row and at least one data row.');
  }

  const splitLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  };

  const headers = splitLine(lines[0]);
  const records: RawTrainingRecord[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = splitLine(lines[i]);
    if (values.length === 0) continue;
    const obj: RawTrainingRecord = {};
    headers.forEach((h, idx) => {
      obj[h] = values[idx] ?? '';
    });
    records.push(obj);
  }

  return records;
}

function median(values: number[], fallback: number): number {
  if (values.length === 0) return fallback;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function sigmoid(z: number): number {
  if (z >= 20) return 1 - 2e-9;
  if (z <= -20) return 2e-9;
  return 1 / (1 + Math.exp(-z));
}

interface ParsedRow {
  age: number;
  bmi: number;
  family_history?: number;
  physical_activity?: number;
  systolic_bp?: number;
  fasting_glucose?: number;
  hba1c?: number;
  insulin?: number;
  smoking_status?: number;
  heart_disease?: number;
  outcome: 0 | 1;
}

function parseRawRecords(rawRecords: RawTrainingRecord[]): { parsed: ParsedRow[]; skippedRows: number } {
  const parsed: ParsedRow[] = [];
  let skippedRows = 0;

  for (const rec of rawRecords) {
    if (!rec || typeof rec !== 'object') {
      skippedRows++;
      continue;
    }

    const age = parseNumber(getField(rec, ['age', 'Age', 'AGE', 'patient_age']));
    const bmi = parseNumber(getField(rec, ['bmi', 'BMI', 'body_mass_index']));
    const fhRaw = getField(rec, ['family_history', 'familyHistory', 'FamilyHistory', 'diabetes_pedigree', 'DiabetesPedigreeFunction']);
    const familyHistory = fhRaw !== undefined ? parseBinary(fhRaw) : undefined;
    const actRaw = getField(rec, ['physical_activity', 'physicalActivity', 'PhysicalActivity', 'activity']);
    const physicalActivity = actRaw !== undefined ? encodePhysicalActivity(actRaw) : undefined;

    // Check explicit binary/categorical target columns before 3-class numeric labels
    const outcome = parseBinary(
      getField(rec, ['outcome', 'Outcome', 'diabetes', 'diabetes_status', 'CLASS', 'class', 'target', 'label'])
    );

    const bpHit = getFieldWithKey(rec, ['systolic_bp', 'systolicBP', 'systolic', 'Systolic', 'BloodPressure', 'blood_pressure', 'bp']);
    let systolicBP = bpHit ? parseNumber(bpHit.value) : undefined;
    // Pima / Frankfurt Hospital "BloodPressure" column records Diastolic BP (~50-110 mmHg);
    // map diastolic BP cleanly to clinical systolic equivalent so multi-cohort merges align
    if (
      systolicBP !== undefined &&
      bpHit &&
      bpHit.key.toLowerCase() === 'bloodpressure' &&
      systolicBP >= 35 &&
      systolicBP < 115
    ) {
      systolicBP = Math.min(240, Math.max(85, Math.round(systolicBP * 1.45 + 15)));
    }
    const hypertensionRaw = getField(rec, ['hypertension', 'Hypertension', 'high_bp', 'HighBP']);
    const hypertension = hypertensionRaw !== undefined ? parseBinary(hypertensionRaw) : undefined;
    if (systolicBP === undefined && hypertension !== undefined) {
      systolicBP = hypertension === 1 ? 148 : 118;
    }

    const fastingGlucose = parseNumber(
      getField(rec, ['fasting_glucose', 'fastingGlucose', 'Glucose', 'glucose', 'fpg', 'fbs', 'FBS', 'blood_glucose_level'])
    );
    const hba1c = parseNumber(getField(rec, ['hba1c', 'HbA1c', 'HbA1c_level', 'a1c', 'glycohemoglobin']));
    const insulin = parseNumber(getField(rec, ['insulin', 'Insulin', 'serum_insulin']));
    const smokingRaw = getField(rec, ['smoking_history', 'smoking_status', 'smokingStatus', 'Smoking']);
    const smokingStatus = smokingRaw !== undefined ? encodeSmokingStatus(smokingRaw) : undefined;
    const heartRaw = getField(rec, ['heart_disease', 'heartDisease', 'HeartDisease']);
    const heartDisease = heartRaw !== undefined ? parseBinary(heartRaw) : undefined;

    // Age starts at 0 to support pediatric/infant profiles
    if (
      age === undefined || age < 0 || age > 120 ||
      bmi === undefined || bmi < 10 || bmi > 100 ||
      outcome === undefined
    ) {
      skippedRows++;
      continue;
    }

    parsed.push({
      age,
      bmi,
      family_history: familyHistory,
      physical_activity: physicalActivity,
      systolic_bp: systolicBP !== undefined && systolicBP >= 50 && systolicBP <= 260 ? systolicBP : undefined,
      fasting_glucose: fastingGlucose !== undefined && fastingGlucose >= 35 && fastingGlucose <= 600 ? fastingGlucose : undefined,
      hba1c: hba1c !== undefined && hba1c >= 3 && hba1c <= 20 ? hba1c : undefined,
      insulin: insulin !== undefined && insulin > 0 && insulin <= 1000 ? insulin : undefined,
      smoking_status: smokingStatus,
      heart_disease: heartDisease,
      outcome
    });
  }

  // Fallback global diastolic -> systolic check for single-cohort datasets using lowercase "bp"/"blood_pressure"
  const rawBpVals = parsed.map(r => r.systolic_bp).filter((v): v is number => v !== undefined);
  const rawBpMedian = median(rawBpVals, 120);
  if (rawBpVals.length > 0 && rawBpMedian < 95) {
    for (const row of parsed) {
      if (row.systolic_bp !== undefined) {
        row.systolic_bp = Math.min(240, Math.max(85, Math.round(row.systolic_bp * 1.45 + 15)));
      }
    }
  }

  return { parsed, skippedRows };
}

function computeRocAuc(yTrue: number[], yScores: number[]): number {
  const pairs = yTrue.map((y, i) => ({ y, score: yScores[i] }));
  pairs.sort((a, b) => b.score - a.score);

  const totalPos = yTrue.filter(y => y === 1).length;
  const totalNeg = yTrue.length - totalPos;
  if (totalPos === 0 || totalNeg === 0) return 0.5;

  let tp = 0;
  let fp = 0;
  let prevTp = 0;
  let prevFp = 0;
  let auc = 0;

  for (let i = 0; i < pairs.length; i++) {
    if (pairs[i].y === 1) tp++;
    else fp++;

    const isLastOrChanged = i === pairs.length - 1 || pairs[i].score !== pairs[i + 1].score;
    if (isLastOrChanged) {
      const tpr = tp / totalPos;
      const fpr = fp / totalNeg;
      const prevTpr = prevTp / totalPos;
      const prevFpr = prevFp / totalNeg;
      auc += ((fpr - prevFpr) * (tpr + prevTpr)) / 2;
      prevTp = tp;
      prevFp = fp;
    }
  }
  return Math.round(auc * 10000) / 10000;
}

// =========================================================================
// Histogram-Based Second-Order Newton-Raphson GBDT (XGBoost / LightGBM Style)
// =========================================================================

const MISSING_BIN = 255;
const MAX_BINS = 128;

interface FeatureBinning {
  thresholds: number[]; // thresholds[b] is upper bound of bin b (split threshold between bin b and b+1)
  nBins: number;
}

function buildFeatureBinning(
  X: number[][],
  trainIndices: number[],
  nFeatures: number
): { binnings: FeatureBinning[]; binnedX: Uint8Array[] } {
  const nTotal = X.length;
  const binnings: FeatureBinning[] = [];
  const binnedX: Uint8Array[] = [];

  for (let f = 0; f < nFeatures; f++) {
    const vals: number[] = [];
    for (let i = 0; i < trainIndices.length; i++) {
      const v = X[trainIndices[i]][f];
      if (Number.isFinite(v)) vals.push(v);
    }
    vals.sort((a, b) => a - b);

    // Collect distinct split thresholds (exact if <= MAX_BINS unique values, otherwise quantile edges)
    const uniqueVals: number[] = [];
    for (let i = 0; i < vals.length; i++) {
      if (i === 0 || vals[i] !== vals[i - 1]) uniqueVals.push(vals[i]);
    }

    const thresholds: number[] = [];
    if (uniqueVals.length <= 1) {
      // Constant feature
    } else if (uniqueVals.length <= MAX_BINS) {
      for (let i = 0; i < uniqueVals.length - 1; i++) {
        thresholds.push((uniqueVals[i] + uniqueVals[i + 1]) / 2);
      }
    } else {
      for (let b = 1; b < MAX_BINS; b++) {
        const qIdx = Math.min(vals.length - 1, Math.floor((b * vals.length) / MAX_BINS));
        const cand = vals[qIdx];
        if (thresholds.length === 0 || cand > thresholds[thresholds.length - 1]) {
          thresholds.push(cand);
        }
      }
    }

    const nBins = thresholds.length + 1;
    binnings.push({ thresholds, nBins });

    // Pre-bin entire dataset X[:, f] into compact Uint8Array for O(N) histogram scanning
    const colBins = new Uint8Array(nTotal);
    for (let r = 0; r < nTotal; r++) {
      const v = X[r][f];
      if (!Number.isFinite(v)) {
        colBins[r] = MISSING_BIN;
        continue;
      }
      // Binary search upper bound in thresholds
      let lo = 0;
      let hi = thresholds.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (v <= thresholds[mid]) hi = mid;
        else lo = mid + 1;
      }
      colBins[r] = lo;
    }
    binnedX.push(colBins);
  }

  return { binnings, binnedX };
}

function buildGbdtTree(
  binnedX: Uint8Array[],
  binnings: FeatureBinning[],
  grad: Float64Array,
  hess: Float64Array,
  indices: number[],
  depth: number,
  maxDepth: number,
  minSamplesLeaf: number,
  minChildWeight: number,
  l2Lambda: number,
  minSplitGain: number,
  colsampleRatio: number,
  nFeatures: number,
  rng: () => number,
  featureGainAccumulator: number[]
): TreeNode {
  const n = indices.length;
  let totalG = 0;
  let totalH = 0;
  for (let i = 0; i < n; i++) {
    const idx = indices[i];
    totalG += grad[idx];
    totalH += hess[idx];
  }

  const rawLeafVal = -totalG / (totalH + l2Lambda);
  const leafValue = Math.max(-5, Math.min(5, Math.round(rawLeafVal * 100000) / 100000));

  if (depth >= maxDepth || n < minSamplesLeaf * 2 || totalH < minChildWeight * 2) {
    return { leaf: true, value: leafValue, samples: n };
  }

  const parentScore = (totalG * totalG) / (totalH + l2Lambda);

  // Select candidate feature subset (column subsampling)
  const candidateFeatures: number[] = [];
  for (let f = 0; f < nFeatures; f++) {
    if (colsampleRatio >= 0.999 || rng() <= colsampleRatio) {
      candidateFeatures.push(f);
    }
  }
  if (candidateFeatures.length === 0) {
    candidateFeatures.push(Math.floor(rng() * nFeatures));
  }

  let bestGain = 0;
  let bestFeature = -1;
  let bestBin = -1;
  let bestDefaultLeft = true;

  for (const f of candidateFeatures) {
    const { nBins } = binnings[f];
    if (nBins <= 1) continue;

    const colBins = binnedX[f];
    const binG = new Float64Array(nBins);
    const binH = new Float64Array(nBins);
    const binC = new Int32Array(nBins);
    let missG = 0;
    let missH = 0;
    let missC = 0;

    for (let i = 0; i < n; i++) {
      const idx = indices[i];
      const b = colBins[idx];
      if (b === MISSING_BIN) {
        missG += grad[idx];
        missH += hess[idx];
        missC++;
      } else {
        binG[b] += grad[idx];
        binH[b] += hess[idx];
        binC[b]++;
      }
    }

    const nonMissG = totalG - missG;
    const nonMissH = totalH - missH;
    const nonMissC = n - missC;

    let leftG = 0;
    let leftH = 0;
    let leftC = 0;

    for (let b = 0; b < nBins - 1; b++) {
      leftG += binG[b];
      leftH += binH[b];
      leftC += binC[b];

      const rightG = nonMissG - leftG;
      const rightH = nonMissH - leftH;
      const rightC = nonMissC - leftC;

      // Evaluate Direction A: missing values go RIGHT (defaultLeft = false)
      const rGA = rightG + missG;
      const rHA = rightH + missH;
      const rCA = rightC + missC;
      if (leftC >= minSamplesLeaf && rCA >= minSamplesLeaf && leftH >= minChildWeight && rHA >= minChildWeight) {
        const gainA =
          0.5 * ((leftG * leftG) / (leftH + l2Lambda) + (rGA * rGA) / (rHA + l2Lambda) - parentScore) - minSplitGain;
        if (gainA > bestGain) {
          bestGain = gainA;
          bestFeature = f;
          bestBin = b;
          bestDefaultLeft = false;
        }
      }

      // Evaluate Direction B: missing values go LEFT (defaultLeft = true)
      if (missC > 0) {
        const lGB = leftG + missG;
        const lHB = leftH + missH;
        const lCB = leftC + missC;
        if (lCB >= minSamplesLeaf && rightC >= minSamplesLeaf && lHB >= minChildWeight && rightH >= minChildWeight) {
          const gainB =
            0.5 * ((lGB * lGB) / (lHB + l2Lambda) + (rightG * rightG) / (rightH + l2Lambda) - parentScore) - minSplitGain;
          if (gainB > bestGain) {
            bestGain = gainB;
            bestFeature = f;
            bestBin = b;
            bestDefaultLeft = true;
          }
        }
      }
    }
  }

  if (bestFeature === -1 || bestGain <= 1e-6) {
    return { leaf: true, value: leafValue, samples: n };
  }

  const bestThreshold = binnings[bestFeature].thresholds[bestBin];
  const colBins = binnedX[bestFeature];
  const leftIndices: number[] = [];
  const rightIndices: number[] = [];

  for (let i = 0; i < n; i++) {
    const idx = indices[i];
    const b = colBins[idx];
    if (b === MISSING_BIN) {
      if (bestDefaultLeft) leftIndices.push(idx);
      else rightIndices.push(idx);
    } else if (b <= bestBin) {
      leftIndices.push(idx);
    } else {
      rightIndices.push(idx);
    }
  }

  if (leftIndices.length < minSamplesLeaf || rightIndices.length < minSamplesLeaf) {
    return { leaf: true, value: leafValue, samples: n };
  }

  featureGainAccumulator[bestFeature] += bestGain;

  return {
    leaf: false,
    featureIndex: bestFeature,
    threshold: Math.round(bestThreshold * 10000) / 10000,
    defaultLeft: bestDefaultLeft,
    samples: n,
    left: buildGbdtTree(
      binnedX,
      binnings,
      grad,
      hess,
      leftIndices,
      depth + 1,
      maxDepth,
      minSamplesLeaf,
      minChildWeight,
      l2Lambda,
      minSplitGain,
      colsampleRatio,
      nFeatures,
      rng,
      featureGainAccumulator
    ),
    right: buildGbdtTree(
      binnedX,
      binnings,
      grad,
      hess,
      rightIndices,
      depth + 1,
      maxDepth,
      minSamplesLeaf,
      minChildWeight,
      l2Lambda,
      minSplitGain,
      colsampleRatio,
      nFeatures,
      rng,
      featureGainAccumulator
    )
  };
}

function predictGbdtTree(node: TreeNode, features: number[]): number {
  let curr = node;
  while (!curr.leaf && curr.featureIndex !== undefined && curr.threshold !== undefined) {
    const val = features[curr.featureIndex];
    let goLeft: boolean;
    if (!Number.isFinite(val)) {
      goLeft = curr.defaultLeft !== undefined ? curr.defaultLeft : true;
    } else {
      goLeft = val <= curr.threshold;
    }
    if (goLeft) {
      if (!curr.left) break;
      curr = curr.left;
    } else {
      if (!curr.right) break;
      curr = curr.right;
    }
  }
  return curr.value ?? 0;
}

function predictTree(node: TreeNode, features: number[]): number {
  let curr = node;
  while (!curr.leaf && curr.featureIndex !== undefined && curr.threshold !== undefined) {
    if (features[curr.featureIndex] <= curr.threshold) {
      if (!curr.left) break;
      curr = curr.left;
    } else {
      if (!curr.right) break;
      curr = curr.right;
    }
  }
  return curr.prob ?? 0.5;
}

/**
 * Train an XGBoost-style Regularized Gradient Boosted Decision Tree (GBDT) classifier
 * with Second-Order Newton-Raphson Binomial Log-Loss optimization, native missing-value
 * split routing, stochastic row/column subsampling, early stopping, and validation
 * threshold calibration.
 */
export function trainGradientBoostedModel(options: {
  records: RawTrainingRecord[];
  datasetName?: string;
  datasetSourceUrl?: string;
  datasetSources?: DatasetSourceInfo[];
  nTrees?: number;
  maxDepth?: number;
  learningRate?: number;
  l2Lambda?: number;
  subsample?: number;
  testSplitRatio?: number;
}): { artifact: TrainedModelArtifact; skippedRows: number } {
  const rawRecords = options.records;
  if (!Array.isArray(rawRecords) || rawRecords.length === 0) {
    throw new Error('Training records array is empty.');
  }
  if (rawRecords.length > 250000) {
    throw new Error('Dataset exceeds 250,000 rows limit per training request.');
  }

  const { parsed, skippedRows } = parseRawRecords(rawRecords);

  if (parsed.length < 20) {
    throw new Error(
      `Not enough valid samples for training. Found ${parsed.length} valid rows (skipped ${skippedRows}); minimum required is 20 rows with age, bmi, and outcome (0/1).`
    );
  }

  const posIndices: number[] = [];
  const negIndices: number[] = [];
  parsed.forEach((row, idx) => {
    if (row.outcome === 1) posIndices.push(idx);
    else negIndices.push(idx);
  });

  if (posIndices.length < 3 || negIndices.length < 3) {
    throw new Error(
      `Dataset must contain both classes (outcome=0 and outcome=1) with at least 3 samples each. Found positive=${posIndices.length}, negative=${negIndices.length}.`
    );
  }

  // Select informative clinical features present in >= 50% of samples with non-zero variance
  // (prevents cohort-exclusive sparse columns from acting as hospital-ID proxies in multi-cohort merges)
  const candidateFeatureOrder = [
    'age',
    'bmi',
    'family_history',
    'physical_activity',
    'systolic_bp',
    'fasting_glucose',
    'hba1c',
    'insulin',
    'smoking_status',
    'heart_disease'
  ] as const;

  type CandidateFeature = (typeof candidateFeatureOrder)[number];
  const featureNames: CandidateFeature[] = [];
  for (const fname of candidateFeatureOrder) {
    const presentVals = parsed
      .map(r => r[fname])
      .filter((v): v is number => v !== undefined);
    if (presentVals.length < parsed.length * 0.5 && fname !== 'age' && fname !== 'bmi') continue;
    let minV = Infinity;
    let maxV = -Infinity;
    for (let i = 0; i < presentVals.length; i++) {
      if (presentVals[i] < minV) minV = presentVals[i];
      if (presentVals[i] > maxV) maxV = presentVals[i];
    }
    if (maxV > minV || fname === 'age' || fname === 'bmi') {
      featureNames.push(fname);
    }
  }

  const featureMedians: Record<string, number> = {
    age: median(parsed.map(r => r.age), 40),
    bmi: median(parsed.map(r => r.bmi), 26),
    family_history: 0,
    physical_activity: 1,
    systolic_bp: median(parsed.map(r => r.systolic_bp).filter((v): v is number => v !== undefined), 120),
    fasting_glucose: median(parsed.map(r => r.fasting_glucose).filter((v): v is number => v !== undefined), 100),
    hba1c: median(parsed.map(r => r.hba1c).filter((v): v is number => v !== undefined), 5.7),
    insulin: median(parsed.map(r => r.insulin).filter((v): v is number => v !== undefined), 80),
    smoking_status: 0,
    heart_disease: 0
  };

  // Preserve NaN for genuinely missing optional lab columns so XGBoost-style native missing routing learns optimal direction
  const X: number[][] = parsed.map(row =>
    featureNames.map(fname => {
      const v = row[fname];
      return v !== undefined && Number.isFinite(v) ? v : Number.NaN;
    })
  );
  const y: number[] = parsed.map(r => r.outcome);

  const rng = createRng(202604);
  const shuffle = (arr: number[]) => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  // Stratified 80% Train-Dev / 20% Untouched Held-Out Test
  const testSplitRatio = Math.min(0.4, Math.max(0.1, options.testSplitRatio ?? 0.2));
  const shufPos = shuffle(posIndices);
  const shufNeg = shuffle(negIndices);

  const posTestCount = Math.max(1, Math.round(shufPos.length * testSplitRatio));
  const negTestCount = Math.max(1, Math.round(shufNeg.length * testSplitRatio));

  const testIndices = [...shufPos.slice(0, posTestCount), ...shufNeg.slice(0, negTestCount)];
  const trainDevPos = shufPos.slice(posTestCount);
  const trainDevNeg = shufNeg.slice(negTestCount);

  // Carve 10% Validation from Train-Dev strictly for early stopping & threshold tuning (zero test leakage)
  const valRatio = parsed.length >= 200 ? 0.1 : 0.15;
  const posValCount = Math.max(1, Math.round(trainDevPos.length * valRatio));
  const negValCount = Math.max(1, Math.round(trainDevNeg.length * valRatio));

  const valIndices = [...trainDevPos.slice(0, posValCount), ...trainDevNeg.slice(0, negValCount)];
  const fitIndices = [...trainDevPos.slice(posValCount), ...trainDevNeg.slice(negValCount)];
  const allTrainDevCount = fitIndices.length + valIndices.length;

  const isLargeDataset = fitIndices.length >= 10000;
  const maxTrees = Math.min(250, Math.max(20, Math.round(options.nTrees ?? (isLargeDataset ? 160 : 100))));
  const maxDepth = Math.min(8, Math.max(3, Math.round(options.maxDepth ?? (isLargeDataset ? 6 : 4))));
  const learningRate = Math.min(0.3, Math.max(0.02, options.learningRate ?? (isLargeDataset ? 0.08 : 0.06)));
  const l2Lambda = Math.max(0.5, options.l2Lambda ?? (isLargeDataset ? 3.0 : 2.0));
  const subsample = Math.min(1.0, Math.max(0.6, options.subsample ?? 0.85));
  const colsampleRatio = isLargeDataset ? 0.85 : 0.85;
  const minSamplesLeaf = isLargeDataset
    ? Math.max(15, Math.min(50, Math.floor(fitIndices.length * 0.0003)))
    : Math.max(2, Math.min(10, Math.floor(fitIndices.length * 0.015)));
  const minChildWeight = isLargeDataset ? 4.0 : 1.0;
  const minSplitGain = isLargeDataset ? 0.05 : 0.01;

  // Build quantile histograms strictly from fitIndices (no val/test leakage)
  const { binnings, binnedX } = buildFeatureBinning(X, fitIndices, featureNames.length);

  // Compute initial log-odds prior from fitIndices
  let fitPos = 0;
  for (let i = 0; i < fitIndices.length; i++) fitPos += y[fitIndices[i]];
  const prior = Math.min(0.99, Math.max(0.01, fitPos / Math.max(1, fitIndices.length)));
  const baseLogOdds = Math.round(Math.log(prior / (1 - prior)) * 100000) / 100000;

  const rawMargins = new Float64Array(parsed.length);
  rawMargins.fill(baseLogOdds);

  const grad = new Float64Array(parsed.length);
  const hess = new Float64Array(parsed.length);

  const trees: TreeNode[] = [];
  const gainAcc = new Array(featureNames.length).fill(0);

  let bestValLoss = Infinity;
  let bestIteration = 0;
  const earlyStoppingRounds = 25;

  for (let m = 0; m < maxTrees; m++) {
    // Compute exact 1st & 2nd derivatives of Binomial Log-Loss on fitIndices
    for (let i = 0; i < fitIndices.length; i++) {
      const idx = fitIndices[i];
      const p = sigmoid(rawMargins[idx]);
      grad[idx] = p - y[idx];
      hess[idx] = Math.max(p * (1 - p), 1e-6);
    }

    // Stochastic row subsampling without replacement
    const roundIndices: number[] = [];
    for (let i = 0; i < fitIndices.length; i++) {
      if (subsample >= 0.999 || rng() <= subsample) {
        roundIndices.push(fitIndices[i]);
      }
    }
    const activeIndices = roundIndices.length >= minSamplesLeaf * 2 ? roundIndices : fitIndices;

    const tree = buildGbdtTree(
      binnedX,
      binnings,
      grad,
      hess,
      activeIndices,
      0,
      maxDepth,
      minSamplesLeaf,
      minChildWeight,
      l2Lambda,
      minSplitGain,
      colsampleRatio,
      featureNames.length,
      rng,
      gainAcc
    );
    trees.push(tree);

    // Update margins on fitIndices and valIndices
    for (let i = 0; i < fitIndices.length; i++) {
      const idx = fitIndices[i];
      rawMargins[idx] += learningRate * predictGbdtTree(tree, X[idx]);
    }

    let valLossSum = 0;
    for (let i = 0; i < valIndices.length; i++) {
      const idx = valIndices[i];
      rawMargins[idx] += learningRate * predictGbdtTree(tree, X[idx]);
      const p = sigmoid(rawMargins[idx]);
      const yi = y[idx];
      valLossSum += -(yi * Math.log(p) + (1 - yi) * Math.log(1 - p));
    }
    const valLoss = valLossSum / Math.max(1, valIndices.length);

    if (valLoss < bestValLoss - 1e-5) {
      bestValLoss = valLoss;
      bestIteration = m + 1;
    } else if (m + 1 - bestIteration >= earlyStoppingRounds && m >= 35) {
      break;
    }
  }

  // Trim ensemble to the exact best validation iteration
  const finalTrees = bestIteration > 0 ? trees.slice(0, bestIteration) : trees;

  // Calibrate decision threshold strictly on validation split (optimizing Accuracy + F1 balance)
  const valProbs = valIndices.map(idx => {
    let score = baseLogOdds;
    for (const t of finalTrees) score += learningRate * predictGbdtTree(t, X[idx]);
    return sigmoid(score);
  });

  let bestThreshold = 0.5;
  let bestValObjective = -1;
  for (let th = 0.30; th <= 0.70; th += 0.02) {
    let vTp = 0;
    let vTn = 0;
    let vFp = 0;
    let vFn = 0;
    for (let i = 0; i < valIndices.length; i++) {
      const actual = y[valIndices[i]];
      const pred = valProbs[i] >= th ? 1 : 0;
      if (actual === 1 && pred === 1) vTp++;
      else if (actual === 0 && pred === 0) vTn++;
      else if (actual === 0 && pred === 1) vFp++;
      else vFn++;
    }
    const vAcc = (vTp + vTn) / Math.max(1, valIndices.length);
    const vPrec = vTp + vFp > 0 ? vTp / (vTp + vFp) : 0;
    const vRec = vTp + vFn > 0 ? vTp / (vTp + vFn) : 0;
    const vF1 = vPrec + vRec > 0 ? (2 * vPrec * vRec) / (vPrec + vRec) : 0;
    // Joint objective favoring high accuracy AND high F1-score simultaneously
    const obj = 0.65 * vAcc + 0.35 * vF1;
    if (obj > bestValObjective) {
      bestValObjective = obj;
      bestThreshold = Math.round(th * 100) / 100;
    }
  }

  // Evaluate ONCE on completely unseen held-out 20% test set
  let tn = 0;
  let fp = 0;
  let fn = 0;
  let tp = 0;
  const yTestTrue: number[] = [];
  const yTestProbs: number[] = [];

  for (const idx of testIndices) {
    const rowX = X[idx];
    let score = baseLogOdds;
    for (const tree of finalTrees) {
      score += learningRate * predictGbdtTree(tree, rowX);
    }
    const prob = sigmoid(score);
    const pred = prob >= bestThreshold ? 1 : 0;
    const actual = y[idx];

    yTestTrue.push(actual);
    yTestProbs.push(prob);

    if (actual === 0 && pred === 0) tn++;
    else if (actual === 0 && pred === 1) fp++;
    else if (actual === 1 && pred === 0) fn++;
    else if (actual === 1 && pred === 1) tp++;
  }

  const totalTest = testIndices.length;
  const accuracy = totalTest > 0 ? (tp + tn) / totalTest : 0;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1Score = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const rocAuc = computeRocAuc(yTestTrue, yTestProbs);

  const totalGain = gainAcc.reduce((a, b) => a + b, 0) || 1;
  const featureImportances: Record<string, number> = {};
  featureNames.forEach((fname, i) => {
    featureImportances[fname] = Math.round((gainAcc[i] / totalGain) * 1000) / 1000;
  });

  const artifact: TrainedModelArtifact = {
    modelVersion: `GBDT-XGBoost v${new Date().toISOString().slice(0, 10)} (${finalTrees.length} boosted trees, depth ${maxDepth})`,
    modelType: 'gbdt',
    algorithm: 'Histogram Gradient Boosted Decision Trees (XGBoost-Style 2nd-Order Newton Log-Loss)',
    datasetName: (options.datasetName || 'Multi-Cohort Clinical Diabetes Dataset').slice(0, 160),
    datasetSourceUrl: options.datasetSourceUrl,
    datasetSources: options.datasetSources,
    trainedAt: new Date().toISOString(),
    featureNames,
    featureMedians,
    featureImportances,
    baseLogOdds,
    learningRate,
    decisionThreshold: bestThreshold,
    metrics: {
      accuracy: Math.round(accuracy * 10000) / 10000,
      precision: Math.round(precision * 10000) / 10000,
      recall: Math.round(recall * 10000) / 10000,
      f1Score: Math.round(f1Score * 10000) / 10000,
      rocAuc,
      nTotalSamples: parsed.length,
      nTrainSamples: allTrainDevCount,
      nTestSamples: testIndices.length,
      positiveRate: Math.round((posIndices.length / parsed.length) * 1000) / 1000,
      confusionMatrix: [
        [tn, fp],
        [fn, tp]
      ]
    },
    hyperparameters: {
      nTrees: finalTrees.length,
      maxDepth,
      minSamplesLeaf,
      testSplitRatio,
      learningRate,
      l2Lambda,
      subsample
    },
    trees: finalTrees
  };

  saveModelArtifact(artifact);
  return { artifact, skippedRows };
}

/**
 * Backward-compatible alias used by /api/ml/train — delegates directly to the upgraded GBDT engine.
 */
export function trainRandomForestModel(options: {
  records: RawTrainingRecord[];
  datasetName?: string;
  datasetSourceUrl?: string;
  datasetSources?: DatasetSourceInfo[];
  nTrees?: number;
  maxDepth?: number;
  testSplitRatio?: number;
}): { artifact: TrainedModelArtifact; skippedRows: number } {
  return trainGradientBoostedModel(options);
}

export function saveModelArtifact(artifact: TrainedModelArtifact): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  assertInsideDataDir(MODEL_FILE_PATH);
  fs.writeFileSync(MODEL_FILE_PATH, JSON.stringify(artifact), 'utf-8');
}

export function loadModelArtifact(): TrainedModelArtifact | null {
  try {
    assertInsideDataDir(MODEL_FILE_PATH);
    if (!fs.existsSync(MODEL_FILE_PATH)) return null;
    const raw = fs.readFileSync(MODEL_FILE_PATH, 'utf-8');
    return JSON.parse(raw) as TrainedModelArtifact;
  } catch (err) {
    console.warn('Could not load trained model artifact:', err);
    return null;
  }
}

export function deleteModelArtifact(): boolean {
  assertInsideDataDir(MODEL_FILE_PATH);
  if (fs.existsSync(MODEL_FILE_PATH)) {
    fs.unlinkSync(MODEL_FILE_PATH);
    return true;
  }
  return false;
}

export function computeClinicalCalibrationScore(input: PredictFeaturesInput): number {
  const age = Number.isFinite(input.age) ? input.age : 35;
  const bmi = Number.isFinite(input.bmi) ? input.bmi : 24;
  const familyHistory = Boolean(input.familyHistory);
  const activityNum = encodePhysicalActivity(input.physicalActivity) ?? 1;
  const systolicBP = typeof input.systolicBP === 'number' && Number.isFinite(input.systolicBP) ? input.systolicBP : undefined;
  const fastingGlucose = typeof input.fastingGlucose === 'number' && Number.isFinite(input.fastingGlucose) ? input.fastingGlucose : undefined;
  const hba1c = typeof input.hba1c === 'number' && Number.isFinite(input.hba1c) ? input.hba1c : undefined;

  let score = 0.05;

  if (age >= 60) score += 0.18;
  else if (age >= 45) score += 0.08 + ((age - 45) / 15) * 0.10;
  else if (age >= 30) score += 0.02 + ((age - 30) / 15) * 0.06;

  if (bmi >= 35) score += 0.24;
  else if (bmi >= 30) score += 0.14 + ((bmi - 30) / 5) * 0.10;
  else if (bmi >= 25) score += 0.05 + ((bmi - 25) / 5) * 0.09;

  if (familyHistory) score += 0.10;

  if (activityNum === 0) score += 0.07;
  else if (activityNum === 1) score += 0.03;
  else if (activityNum === 2) score -= 0.02;
  else if (activityNum === 3) score -= 0.05;

  if (systolicBP !== undefined && systolicBP > 0) {
    if (systolicBP >= 160) score += 0.13;
    else if (systolicBP >= 140) score += 0.09 + ((systolicBP - 140) / 20) * 0.04;
    else if (systolicBP >= 130) score += 0.05 + ((systolicBP - 130) / 10) * 0.04;
    else if (systolicBP >= 120) score += 0.02;
  }

  if (fastingGlucose !== undefined && fastingGlucose > 0) {
    if (fastingGlucose >= 250) {
      score = Math.max(score + 0.60, 0.96);
    } else if (fastingGlucose >= 200) {
      score = Math.max(score + 0.50, 0.88 + ((fastingGlucose - 200) / 50) * 0.07);
    } else if (fastingGlucose >= 126) {
      score = Math.max(score + 0.36, 0.68 + ((fastingGlucose - 126) / 74) * 0.20);
    } else if (fastingGlucose >= 100) {
      score = Math.max(score + 0.16, 0.36 + ((fastingGlucose - 100) / 26) * 0.22);
    } else if (fastingGlucose >= 70) {
      score += ((fastingGlucose - 70) / 30) * 0.05;
    }
  }

  if (hba1c !== undefined && hba1c > 0) {
    if (hba1c >= 6.5) {
      score = Math.max(score, 0.78 + Math.min(0.18, (hba1c - 6.5) * 0.06));
    } else if (hba1c >= 5.7) {
      score = Math.max(score, 0.40 + ((hba1c - 5.7) / 0.8) * 0.22);
    }
  }

  return Math.min(0.98, Math.max(0.03, score));
}

export function predictWithTrainedModel(
  artifact: TrainedModelArtifact,
  input: PredictFeaturesInput
): {
  probability: number;
  riskCategory: 'low' | 'moderate' | 'high';
  modelVersion: string;
  predictionMode: 'trained_model';
} {
  const familyHistoryNum = input.familyHistory ? 1 : 0;
  const activityNum = encodePhysicalActivity(input.physicalActivity) ?? 1;
  const smokingNum = input.smokingStatus !== undefined ? encodeSmokingStatus(input.smokingStatus) : undefined;
  const heartNum = input.heartDisease !== undefined ? (input.heartDisease ? 1 : 0) : undefined;

  const featureMap: Record<string, number | undefined> = {
    age: input.age,
    bmi: input.bmi,
    family_history: familyHistoryNum,
    physical_activity: activityNum,
    systolic_bp: input.systolicBP,
    fasting_glucose: input.fastingGlucose,
    hba1c: input.hba1c,
    insulin: input.insulin,
    smoking_status: smokingNum,
    heart_disease: heartNum
  };

  let modelProb = 0.5;

  if (artifact.modelType === 'gbdt') {
    // Use clinical median fallback for unprovided optional labs so missingness never triggers cohort bias
    const vector = artifact.featureNames.map(fname => {
      const v = featureMap[fname];
      if (v !== undefined && Number.isFinite(v)) return v;
      // If glucose is provided without HbA1c, estimate physiological HbA1c via ADAG formula (Nathan et al., ADA)
      if (fname === 'hba1c' && typeof input.fastingGlucose === 'number' && Number.isFinite(input.fastingGlucose) && input.fastingGlucose >= 50) {
        return Math.min(14, Math.max(4.2, Math.round(((input.fastingGlucose + 46.7) / 28.7) * 10) / 10));
      }
      if (fname === 'fasting_glucose' && typeof input.hba1c === 'number' && Number.isFinite(input.hba1c) && input.hba1c >= 3.5) {
        return Math.min(450, Math.max(60, Math.round(28.7 * input.hba1c - 46.7)));
      }
      return artifact.featureMedians[fname] ?? Number.NaN;
    });

    let score = artifact.baseLogOdds ?? 0;
    const lr = artifact.learningRate ?? 0.08;
    for (const tree of artifact.trees) {
      score += lr * predictGbdtTree(tree, vector);
    }
    modelProb = sigmoid(score);
  } else {
    const vector = artifact.featureNames.map(fname => {
      const v = featureMap[fname];
      return v !== undefined && Number.isFinite(v) ? v : (artifact.featureMedians[fname] ?? 0);
    });

    let sum = 0;
    for (const tree of artifact.trees) {
      sum += predictTree(tree, vector);
    }
    modelProb = artifact.trees.length > 0 ? sum / artifact.trees.length : 0.5;
  }

  const clinicalProb = computeClinicalCalibrationScore(input);

  // Blend trained GBDT probability (70%) with ADA clinical calibration (30%)
  let combined = 0.70 * modelProb + 0.30 * clinicalProb;

  const fg = typeof input.fastingGlucose === 'number' && Number.isFinite(input.fastingGlucose)
    ? input.fastingGlucose
    : undefined;
  const a1c = typeof input.hba1c === 'number' && Number.isFinite(input.hba1c)
    ? input.hba1c
    : undefined;

  // Enforce strict ADA clinical safety guardrails
  if (fg !== undefined && fg > 0) {
    if (fg >= 350) {
      combined = Math.max(combined, 0.98);
    } else if (fg >= 250) {
      combined = Math.max(combined, 0.94 + ((fg - 250) / 100) * 0.04);
    } else if (fg >= 200) {
      combined = Math.max(combined, 0.86 + ((fg - 200) / 50) * 0.08);
    } else if (fg >= 126) {
      combined = Math.max(combined, 0.68 + ((fg - 126) / 74) * 0.18);
    } else if (fg >= 100) {
      combined = Math.max(combined, 0.36 + ((fg - 100) / 26) * 0.22);
    } else if (
      fg >= 70 && fg < 100 &&
      input.bmi < 25 &&
      input.age < 35 &&
      !input.familyHistory &&
      (!input.systolicBP || input.systolicBP < 130)
    ) {
      combined = Math.min(combined, 0.24);
    }
  }

  if (a1c !== undefined && a1c >= 6.5) {
    combined = Math.max(combined, 0.78 + Math.min(0.18, (a1c - 6.5) * 0.06));
  } else if (a1c !== undefined && a1c >= 5.7) {
    combined = Math.max(combined, 0.40);
  }

  const probability = Math.min(0.98, Math.max(0.03, Math.round(combined * 100) / 100));

  let riskCategory: 'low' | 'moderate' | 'high' = 'low';
  if (probability >= 0.6) riskCategory = 'high';
  else if (probability >= 0.3) riskCategory = 'moderate';

  return {
    probability,
    riskCategory,
    modelVersion: artifact.modelVersion,
    predictionMode: 'trained_model'
  };
}
