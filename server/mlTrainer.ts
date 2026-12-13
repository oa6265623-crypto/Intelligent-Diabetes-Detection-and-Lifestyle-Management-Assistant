import fs from 'fs';
import path from 'path';

export type PhysicalActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active';

export interface RawTrainingRecord {
  [key: string]: unknown;
}

export interface DatasetSourceInfo {
  name: string;
  file?: string;
  url: string;
  rows: number;
  region?: string;
}

export interface PerSourceMetrics {
  source: string;
  nTestSamples: number;
  nPositive: number;
  nNegative: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  rocAuc: number;
  confusionMatrix: [[number, number], [number, number]];
}

export interface EngineeredFeatureTrial {
  feature: string;
  kept: boolean;
  valRocAuc: number;
  valF1: number;
  deltaValObjective: number;
}

export interface TuningCandidateSummary {
  maxDepth: number;
  learningRate: number;
  l2Lambda: number;
  subsample: number;
  nTrees: number;
  decisionThreshold: number;
  valLoss: number;
  valRocAuc: number;
  valF1: number;
  valRecall: number;
  valAccuracy: number;
  valObjective: number;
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
  defaultLeft?: boolean;  // Fallback split direction if NaN appears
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
  baseFeatureNames?: string[];
  engineeredFeatureNames?: string[];
  featureNames: string[];
  featureMedians: Record<string, number>;
  featureImportances: Record<string, number>;
  baseLogOdds?: number;
  learningRate?: number;
  decisionThreshold?: number;
  preprocessing?: {
    deduplication: boolean;
    duplicatesRemoved: number;
    imputationStrategy: 'fit_only_median';
    stratifiedBySourceAndOutcome: boolean;
    oversamplingUsed: boolean;
    syntheticDataUsed: boolean;
  };
  featureEngineeringSummary?: EngineeredFeatureTrial[];
  tuningSummary?: {
    trialsEvaluated: number;
    bestCandidate: TuningCandidateSummary;
  };
  metrics: {
    accuracy: number;
    precision: number;
    recall: number;
    f1Score: number;
    rocAuc: number;
    nTotalSamples: number;
    nTrainSamples: number;
    nFitSamples?: number;
    nValSamples?: number;
    nTestSamples: number;
    positiveRate: number;
    confusionMatrix: [[number, number], [number, number]];
    perSource?: PerSourceMetrics[];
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
      aliases: ['Age', 'AGE', 'patient_age', 'RIDAGEYR'],
      type: 'number',
      range: '0 - 120',
      unit: 'years',
      descriptionEn: 'Patient age in years',
      descriptionAr: 'عمر المريض بالسنوات'
    },
    {
      name: 'bmi',
      aliases: ['BMI', 'body_mass_index', 'BMXBMI'],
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
      descriptionAr: 'النتيجة الفعلية للتدريب (0 = غير مصاب، 1 = مصاب بالسكري)'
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
      aliases: ['fastingGlucose', 'Glucose', 'glucose', 'fpg', 'fbs', 'FBS', 'LBXGLU', 'blood_glucose_level'],
      type: 'number',
      range: '35 - 600',
      unit: 'mg/dL',
      descriptionEn: 'Fasting plasma glucose / blood glucose level',
      descriptionAr: 'نسبة سكر الدم الصائم أو العشوائي'
    },
    {
      name: 'hba1c',
      aliases: ['HbA1c', 'HbA1c_level', 'a1c', 'glycohemoglobin', 'LBXGH'],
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
  csvHeaderExample: 'age,bmi,systolic_bp,fasting_glucose,hba1c,outcome',
  jsonPayloadExample: {
    datasetName: 'Multi-Cohort Clinical Lab Diabetes Dataset',
    testSplitRatio: 0.2,
    nTrees: 160,
    records: [
      {
        age: 45,
        bmi: 28.4,
        systolic_bp: 132,
        fasting_glucose: 145,
        hba1c: 6.8,
        outcome: 1
      },
      {
        age: 29,
        bmi: 22.1,
        systolic_bp: 114,
        fasting_glucose: 86,
        hba1c: 5.1,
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

const KNOWN_SOURCE_CATALOG: Record<string, { name: string; url: string; region: string }> = {
  'cdc_nhanes_2011_2012_diabetes.csv': {
    name: 'CDC NHANES 2011-2012 Official Clinical Lab Cohort (DEMO_G/BMX_G/BPX_G/GLU_G/GHB_G/DIQ_G)',
    url: 'https://wwwn.cdc.gov/nchs/nhanes/continuousnhanes/default.aspx?BeginYear=2011',
    region: 'United States (CDC)'
  },
  'cdc_nhanes_2013_2014_diabetes.csv': {
    name: 'CDC NHANES 2013-2014 Official Clinical Lab Cohort (DEMO_H/BMX_H/BPX_H/GLU_H/GHB_H/DIQ_H)',
    url: 'https://wwwn.cdc.gov/nchs/nhanes/continuousnhanes/default.aspx?BeginYear=2013',
    region: 'United States (CDC)'
  },
  'cdc_nhanes_2015_2016_diabetes.csv': {
    name: 'CDC NHANES 2015-2016 Official Clinical Lab Cohort (DEMO_I/BMX_I/BPX_I/GLU_I/GHB_I/DIQ_I)',
    url: 'https://wwwn.cdc.gov/nchs/nhanes/continuousnhanes/default.aspx?BeginYear=2015',
    region: 'United States (CDC)'
  },
  'cdc_nhanes_2017_2020_diabetes.csv': {
    name: 'CDC NHANES 2017-2020 Pre-Pandemic Official Clinical Lab Cohort (P_DEMO/P_BMX/P_BPXO/P_GLU/P_GHB/P_DIQ)',
    url: 'https://wwwn.cdc.gov/nchs/nhanes/continuousnhanes/default.aspx?Cycle=2017-2020',
    region: 'United States (CDC)'
  },
  'cdc_nhanes_2021_2023_diabetes.csv': {
    name: 'CDC NHANES 2021-2023 Official Clinical Lab Cohort (DEMO_L/BMX_L/BPXO_L/GLU_L/GHB_L/DIQ_L)',
    url: 'https://wwwn.cdc.gov/nchs/nhanes/continuousnhanes/default.aspx?Cycle=2021-2023',
    region: 'United States (CDC)'
  },
  'mendeley_iraqi_hospital_diabetes.csv': {
    name: 'Iraqi Medical City & Al-Kindy Teaching Hospital Lab Dataset (Mendeley Data)',
    url: 'https://data.mendeley.com/datasets/wj9rwkp9c2/1',
    region: 'Middle East (Iraq)'
  }
};

// Datasets excluded by default because they lack HbA1c, use non-fasting discretized EHR glucose buckets, or duplicate Pima
const DEFAULT_EXCLUDED_CSV_FILES = new Set([
  'kaggle_diabetes_prediction_100k.csv',
  'frankfurt_hospital_diabetes.csv',
  'kaggle_pima_diabetes.csv'
]);

/**
 * Automatically discover and load all compatible real clinical CSV datasets from `data/`.
 * Any new clinical CSV placed into `data/` (with age, bmi, outcome, and lab biomarkers)
 * is automatically discovered, unit-standardized, and tagged with `_source`.
 */
export function loadClinicalDatasetsFromDataDir(options?: {
  includeFiles?: string[];
  excludeFiles?: string[];
}): { records: RawTrainingRecord[]; datasetSources: DatasetSourceInfo[] } {
  if (!fs.existsSync(DATA_DIR)) {
    throw new Error(`Data directory not found: ${DATA_DIR}`);
  }

  const excludeSet = new Set(options?.excludeFiles ?? Array.from(DEFAULT_EXCLUDED_CSV_FILES));
  const includeSet = options?.includeFiles ? new Set(options.includeFiles) : null;

  const csvFiles = fs
    .readdirSync(DATA_DIR)
    .filter(f => f.toLowerCase().endsWith('.csv'))
    .filter(f => (includeSet ? includeSet.has(f) : !excludeSet.has(f)))
    .sort();

  const allRecords: RawTrainingRecord[] = [];
  const datasetSources: DatasetSourceInfo[] = [];

  for (const file of csvFiles) {
    const fullPath = path.resolve(DATA_DIR, file);
    assertInsideDataDir(fullPath);
    const csvText = fs.readFileSync(fullPath, 'utf-8');
    const parsedRows = parseCsvToRecords(csvText);
    if (parsedRows.length === 0) continue;

    // Verify compatibility: must contain at least age, bmi, outcome, and hba1c (or explicit include)
    const headerKeys = Object.keys(parsedRows[0]).map(k => k.trim().toLowerCase());
    const hasHbA1c = headerKeys.some(k => ['hba1c', 'hba1c_level', 'a1c', 'glycohemoglobin', 'lbxgh'].includes(k));
    if (!includeSet && !hasHbA1c) {
      continue;
    }

    const catalog = KNOWN_SOURCE_CATALOG[file];
    const sourceLabel = file;
    for (const row of parsedRows) {
      row._source = sourceLabel;
      allRecords.push(row);
    }

    datasetSources.push({
      name: catalog?.name || file.replace(/\.csv$/i, '').replace(/_/g, ' '),
      file,
      url: catalog?.url || `local://data/${file}`,
      rows: parsedRows.length,
      region: catalog?.region || 'Clinical CSV'
    });
  }

  return { records: allRecords, datasetSources };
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
  source: string;
  seqn?: string;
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

function parseRawRecords(rawRecords: RawTrainingRecord[]): {
  parsed: ParsedRow[];
  skippedRows: number;
  duplicatesRemoved: number;
} {
  const parsed: ParsedRow[] = [];
  let skippedRows = 0;
  let duplicatesRemoved = 0;

  const seenSeqn = new Set<string>();
  const seenSignatures = new Set<string>();

  for (const rec of rawRecords) {
    if (!rec || typeof rec !== 'object') {
      skippedRows++;
      continue;
    }

    const source = typeof rec._source === 'string' && rec._source.trim()
      ? rec._source.trim()
      : 'uploaded_dataset';

    const seqnRaw = getField(rec, ['SEQN', 'seqn', 'participant_id']);
    const seqnNum = parseNumber(seqnRaw);
    const seqnKey = seqnNum !== undefined ? `seqn:${Math.round(seqnNum)}` : undefined;

    const age = parseNumber(getField(rec, ['age', 'Age', 'AGE', 'patient_age', 'RIDAGEYR']));
    const bmi = parseNumber(getField(rec, ['bmi', 'BMI', 'body_mass_index', 'BMXBMI']));
    const fhRaw = getField(rec, ['family_history', 'familyHistory', 'FamilyHistory', 'diabetes_pedigree', 'DiabetesPedigreeFunction']);
    const familyHistory = fhRaw !== undefined ? parseBinary(fhRaw) : undefined;
    const actRaw = getField(rec, ['physical_activity', 'physicalActivity', 'PhysicalActivity', 'activity']);
    const physicalActivity = actRaw !== undefined ? encodePhysicalActivity(actRaw) : undefined;

    const outcome = parseBinary(
      getField(rec, ['outcome', 'Outcome', 'diabetes', 'diabetes_status', 'CLASS', 'class', 'target', 'label'])
    );

    const bpHit = getFieldWithKey(rec, ['systolic_bp', 'systolicBP', 'systolic', 'Systolic', 'BloodPressure', 'blood_pressure', 'bp']);
    let systolicBP = bpHit ? parseNumber(bpHit.value) : undefined;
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

    const fgHit = getFieldWithKey(rec, [
      'fasting_glucose',
      'fastingGlucose',
      'Glucose',
      'glucose',
      'fpg',
      'fbs',
      'FBS',
      'LBXGLU',
      'fasting_glucose_mmol',
      'glucose_mmol',
      'blood_glucose_level'
    ]);
    let fastingGlucose = fgHit ? parseNumber(fgHit.value) : undefined;
    // Standardize mmol/L glucose columns to mg/dL automatically
    if (fastingGlucose !== undefined && fgHit && fgHit.key.toLowerCase().includes('mmol') && fastingGlucose > 0 && fastingGlucose < 40) {
      fastingGlucose = Number((fastingGlucose * 18.0182).toFixed(1));
    }

    const hba1c = parseNumber(getField(rec, ['hba1c', 'HbA1c', 'HbA1c_level', 'a1c', 'glycohemoglobin', 'LBXGH']));
    const insulin = parseNumber(getField(rec, ['insulin', 'Insulin', 'serum_insulin']));
    const smokingRaw = getField(rec, ['smoking_history', 'smoking_status', 'smokingStatus', 'Smoking']);
    const smokingStatus = smokingRaw !== undefined ? encodeSmokingStatus(smokingRaw) : undefined;
    const heartRaw = getField(rec, ['heart_disease', 'heartDisease', 'HeartDisease']);
    const heartDisease = heartRaw !== undefined ? parseBinary(heartRaw) : undefined;

    if (
      age === undefined || age < 0 || age > 120 ||
      bmi === undefined || bmi < 10 || bmi > 100 ||
      outcome === undefined
    ) {
      skippedRows++;
      continue;
    }

    const cleanRow: ParsedRow = {
      source,
      seqn: seqnKey,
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
    };

    // Strict Deduplication before train/test split (prevents cross-split duplicate leakage)
    if (seqnKey && seenSeqn.has(seqnKey)) {
      duplicatesRemoved++;
      continue;
    }
    const sig = [
      cleanRow.age.toFixed(1),
      cleanRow.bmi.toFixed(2),
      cleanRow.systolic_bp !== undefined ? cleanRow.systolic_bp.toFixed(1) : 'NA',
      cleanRow.fasting_glucose !== undefined ? cleanRow.fasting_glucose.toFixed(1) : 'NA',
      cleanRow.hba1c !== undefined ? cleanRow.hba1c.toFixed(2) : 'NA',
      cleanRow.outcome
    ].join('|');

    if (seenSignatures.has(sig)) {
      duplicatesRemoved++;
      continue;
    }

    if (seqnKey) seenSeqn.add(seqnKey);
    seenSignatures.add(sig);
    parsed.push(cleanRow);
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

  return { parsed, skippedRows, duplicatesRemoved };
}

/**
 * Medically grounded engineered features computed strictly AFTER fit-only median imputation.
 * Identical logic is executed both during training and live inference.
 */
export type EngineeredFeatureName =
  | 'bmi_x_age'
  | 'hba1c_fpg_ratio'
  | 'glycemic_load_index'
  | 'cardiometabolic_index';

const CANDIDATE_ENGINEERED_FEATURES: EngineeredFeatureName[] = [
  'bmi_x_age',
  'hba1c_fpg_ratio',
  'glycemic_load_index',
  'cardiometabolic_index'
];

export function computeEngineeredFeatureValue(
  fname: string,
  baseValues: Record<string, number>
): number {
  const age = baseValues.age ?? 40;
  const bmi = baseValues.bmi ?? 26;
  const systolicBp = baseValues.systolic_bp ?? 120;
  const fastingGlucose = baseValues.fasting_glucose ?? 100;
  const hba1c = baseValues.hba1c ?? 5.7;

  switch (fname) {
    case 'bmi_x_age':
      return Number((bmi * age).toFixed(3));
    case 'hba1c_fpg_ratio':
      // Ratio of chronic HbA1c (%) to fasting-glucose-equivalent (FPG / 28.7)
      return Number((hba1c / Math.max(1.0, fastingGlucose / 28.7)).toFixed(4));
    case 'glycemic_load_index':
      // Combined fasting + 3-month chronic glycemic burden
      return Number(((fastingGlucose / 100) * hba1c).toFixed(4));
    case 'cardiometabolic_index':
      // Combined obesity + systolic hypertension load
      return Number(((bmi / 25) * (systolicBp / 120)).toFixed(4));
    default:
      return baseValues[fname] ?? 0;
  }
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

function evaluatePredictions(
  yTrue: number[],
  yProbs: number[],
  threshold: number
): {
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  rocAuc: number;
  tn: number;
  fp: number;
  fn: number;
  tp: number;
} {
  let tn = 0;
  let fp = 0;
  let fn = 0;
  let tp = 0;
  for (let i = 0; i < yTrue.length; i++) {
    const actual = yTrue[i];
    const pred = yProbs[i] >= threshold ? 1 : 0;
    if (actual === 0 && pred === 0) tn++;
    else if (actual === 0 && pred === 1) fp++;
    else if (actual === 1 && pred === 0) fn++;
    else tp++;
  }
  const total = Math.max(1, yTrue.length);
  const accuracy = (tp + tn) / total;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1Score = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const rocAuc = computeRocAuc(yTrue, yProbs);
  return { accuracy, precision, recall, f1Score, rocAuc, tn, fp, fn, tp };
}

// =========================================================================
// Histogram-Based Second-Order Newton-Raphson GBDT (XGBoost / LightGBM Style)
// =========================================================================

const MISSING_BIN = 255;
const MAX_BINS = 128;

interface FeatureBinning {
  thresholds: number[];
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

    const colBins = new Uint8Array(nTotal);
    for (let r = 0; r < nTotal; r++) {
      const v = X[r][f];
      if (!Number.isFinite(v)) {
        colBins[r] = MISSING_BIN;
        continue;
      }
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

interface FitGbdtResult {
  trees: TreeNode[];
  gainAcc: number[];
  baseLogOdds: number;
  decisionThreshold: number;
  valLoss: number;
  valRocAuc: number;
  valF1: number;
  valRecall: number;
  valAccuracy: number;
  valObjective: number;
  minSamplesLeaf: number;
}

function fitSingleGbdtConfig(params: {
  X: number[][];
  y: number[];
  fitIndices: number[];
  valIndices: number[];
  binnings: FeatureBinning[];
  binnedX: Uint8Array[];
  nFeatures: number;
  maxTrees: number;
  maxDepth: number;
  learningRate: number;
  l2Lambda: number;
  subsample: number;
  colsampleRatio: number;
  minSamplesLeaf: number;
  minChildWeight: number;
  minSplitGain: number;
  seed: number;
}): FitGbdtResult {
  const {
    X,
    y,
    fitIndices,
    valIndices,
    binnings,
    binnedX,
    nFeatures,
    maxTrees,
    maxDepth,
    learningRate,
    l2Lambda,
    subsample,
    colsampleRatio,
    minSamplesLeaf,
    minChildWeight,
    minSplitGain,
    seed
  } = params;

  const rng = createRng(seed);

  // Initial log-odds prior strictly from fitIndices
  let fitPos = 0;
  for (let i = 0; i < fitIndices.length; i++) fitPos += y[fitIndices[i]];
  const prior = Math.min(0.99, Math.max(0.01, fitPos / Math.max(1, fitIndices.length)));
  const baseLogOdds = Math.round(Math.log(prior / (1 - prior)) * 100000) / 100000;

  const rawMargins = new Float64Array(X.length);
  rawMargins.fill(baseLogOdds);

  const grad = new Float64Array(X.length);
  const hess = new Float64Array(X.length);

  const trees: TreeNode[] = [];
  const gainAcc = new Array(nFeatures).fill(0);
  const perRoundGains: number[][] = [];

  let bestValLoss = Infinity;
  let bestIteration = 0;
  const earlyStoppingRounds = 25;

  for (let m = 0; m < maxTrees; m++) {
    for (let i = 0; i < fitIndices.length; i++) {
      const idx = fitIndices[i];
      const p = sigmoid(rawMargins[idx]);
      grad[idx] = p - y[idx];
      hess[idx] = Math.max(p * (1 - p), 1e-6);
    }

    const roundIndices: number[] = [];
    for (let i = 0; i < fitIndices.length; i++) {
      if (subsample >= 0.999 || rng() <= subsample) {
        roundIndices.push(fitIndices[i]);
      }
    }
    const activeIndices = roundIndices.length >= minSamplesLeaf * 2 ? roundIndices : fitIndices;

    const roundGain = new Array(nFeatures).fill(0);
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
      nFeatures,
      rng,
      roundGain
    );
    trees.push(tree);
    perRoundGains.push(roundGain);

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

  const finalCount = bestIteration > 0 ? bestIteration : trees.length;
  const finalTrees = trees.slice(0, finalCount);
  for (let m = 0; m < finalCount; m++) {
    for (let f = 0; f < nFeatures; f++) {
      gainAcc[f] += perRoundGains[m][f];
    }
  }

  // Calibrate decision threshold strictly on validation split (maximizing F1 + Recall + Accuracy, penalizing FN)
  const yValTrue = valIndices.map(idx => y[idx]);
  const valProbs = valIndices.map(idx => {
    let score = baseLogOdds;
    for (const t of finalTrees) score += learningRate * predictGbdtTree(t, X[idx]);
    return sigmoid(score);
  });

  const valRocAuc = computeRocAuc(yValTrue, valProbs);

  let bestThreshold = 0.5;
  let bestThScore = -1;
  let bestValEval = evaluatePredictions(yValTrue, valProbs, 0.5);

  for (let th = 0.25; th <= 0.7501; th += 0.01) {
    const roundedTh = Math.round(th * 100) / 100;
    const ev = evaluatePredictions(yValTrue, valProbs, roundedTh);
    // Favor high F1, high Recall (fewer False Negatives), and strong Accuracy simultaneously
    const thScore = 0.50 * ev.f1Score + 0.30 * ev.accuracy + 0.20 * ev.recall;
    if (thScore > bestThScore) {
      bestThScore = thScore;
      bestThreshold = roundedTh;
      bestValEval = ev;
    }
  }

  // Overall model selection objective on Validation: ROC-AUC + F1 + Recall (with slight log-loss tie-breaker)
  const valObjective =
    0.45 * valRocAuc +
    0.35 * bestValEval.f1Score +
    0.15 * bestValEval.recall +
    0.05 * bestValEval.accuracy -
    0.02 * bestValLoss;

  return {
    trees: finalTrees,
    gainAcc,
    baseLogOdds,
    decisionThreshold: bestThreshold,
    valLoss: Math.round(bestValLoss * 100000) / 100000,
    valRocAuc,
    valF1: Math.round(bestValEval.f1Score * 10000) / 10000,
    valRecall: Math.round(bestValEval.recall * 10000) / 10000,
    valAccuracy: Math.round(bestValEval.accuracy * 10000) / 10000,
    valObjective: Math.round(valObjective * 100000) / 100000,
    minSamplesLeaf
  };
}

/**
 * Train an XGBoost-style Regularized Gradient Boosted Decision Tree (GBDT) classifier
 * with:
 *   1. Deduplication & unit normalization
 *   2. Stratified (source, outcome) 80/20 Train-Dev/Test + 90/10 Fit/Validation split BEFORE any preprocessing
 *   3. Zero-leakage Fit-Only Median Imputation (eliminating missingness/source leakage)
 *   4. Validation-gated Medical Feature Engineering
 *   5. Systematic Validation Hyperparameter & Threshold Tuning
 *   6. Single untouched Held-Out Test Evaluation + Per-Source Breakdown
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
  tuneHyperparameters?: boolean;
  enableFeatureEngineering?: boolean;
  saveToDisk?: boolean;
}): { artifact: TrainedModelArtifact; skippedRows: number; duplicatesRemoved: number } {
  const rawRecords = options.records;
  if (!Array.isArray(rawRecords) || rawRecords.length === 0) {
    throw new Error('Training records array is empty.');
  }
  if (rawRecords.length > 250000) {
    throw new Error('Dataset exceeds 250,000 rows limit per training request.');
  }

  // 1. Clean, unify units, and deduplicate BEFORE splitting
  const { parsed, skippedRows, duplicatesRemoved } = parseRawRecords(rawRecords);

  if (parsed.length < 20) {
    throw new Error(
      `Not enough valid samples for training. Found ${parsed.length} valid rows (skipped ${skippedRows}, duplicates ${duplicatesRemoved}); minimum required is 20 rows with age, bmi, and outcome (0/1).`
    );
  }

  let totalPosCount = 0;
  let totalNegCount = 0;
  for (const row of parsed) {
    if (row.outcome === 1) totalPosCount++;
    else totalNegCount++;
  }

  if (totalPosCount < 3 || totalNegCount < 3) {
    throw new Error(
      `Dataset must contain both classes (outcome=0 and outcome=1) with at least 3 samples each. Found positive=${totalPosCount}, negative=${totalNegCount}.`
    );
  }

  // 2. Stratified Split by (source, outcome) BEFORE ANY imputation, feature engineering, or binning
  const rng = createRng(202604);
  const shuffle = (arr: number[]) => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const strata = new Map<string, number[]>();
  parsed.forEach((row, idx) => {
    const key = `${row.source}::${row.outcome}`;
    const list = strata.get(key) || [];
    list.push(idx);
    strata.set(key, list);
  });

  const testSplitRatio = Math.min(0.4, Math.max(0.1, options.testSplitRatio ?? 0.2));
  const valRatio = parsed.length >= 200 ? 0.1 : 0.15;

  const testIndices: number[] = [];
  const valIndices: number[] = [];
  const fitIndices: number[] = [];

  for (const key of Array.from(strata.keys()).sort()) {
    const shuf = shuffle(strata.get(key)!);
    const nStratum = shuf.length;
    const nTest = nStratum >= 5 ? Math.max(1, Math.round(nStratum * testSplitRatio)) : 0;
    const testPart = shuf.slice(0, nTest);
    const trainDevPart = shuf.slice(nTest);
    const nVal = trainDevPart.length >= 5 ? Math.max(1, Math.round(trainDevPart.length * valRatio)) : 0;
    const valPart = trainDevPart.slice(0, nVal);
    const fitPart = trainDevPart.slice(nVal);

    testIndices.push(...testPart);
    valIndices.push(...valPart);
    fitIndices.push(...fitPart);
  }

  const allTrainDevCount = fitIndices.length + valIndices.length;

  // 3. Select base clinical features strictly using fitIndices (>= 50% present & non-zero variance)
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
  const baseFeatureNames: CandidateFeature[] = [];
  for (const fname of candidateFeatureOrder) {
    const presentFitVals: number[] = [];
    for (const idx of fitIndices) {
      const v = parsed[idx][fname];
      if (v !== undefined && Number.isFinite(v)) presentFitVals.push(v);
    }
    if (presentFitVals.length < fitIndices.length * 0.5 && fname !== 'age' && fname !== 'bmi') continue;
    let minV = Infinity;
    let maxV = -Infinity;
    for (let i = 0; i < presentFitVals.length; i++) {
      if (presentFitVals[i] < minV) minV = presentFitVals[i];
      if (presentFitVals[i] > maxV) maxV = presentFitVals[i];
    }
    if (maxV > minV || fname === 'age' || fname === 'bmi') {
      baseFeatureNames.push(fname);
    }
  }

  // 4. ZERO-LEAKAGE FIT-ONLY MEDIAN IMPUTATION
  // Compute medians strictly on fitIndices ONLY, then apply to fit, val, and test identically
  const fitValsFor = (fname: CandidateFeature): number[] => {
    const out: number[] = [];
    for (const idx of fitIndices) {
      const v = parsed[idx][fname];
      if (v !== undefined && Number.isFinite(v)) out.push(v);
    }
    return out;
  };

  const featureMedians: Record<string, number> = {
    age: median(fitValsFor('age'), 40),
    bmi: median(fitValsFor('bmi'), 26),
    family_history: 0,
    physical_activity: 1,
    systolic_bp: median(fitValsFor('systolic_bp'), 120),
    fasting_glucose: median(fitValsFor('fasting_glucose'), 100),
    hba1c: median(fitValsFor('hba1c'), 5.7),
    insulin: median(fitValsFor('insulin'), 80),
    smoking_status: 0,
    heart_disease: 0
  };

  // Build imputed base rows (no NaN / MISSING_BIN = 255 source leakage!)
  const imputedBaseRows: Record<string, number>[] = parsed.map(row => {
    const obj: Record<string, number> = {};
    for (const fname of candidateFeatureOrder) {
      const v = row[fname];
      obj[fname] = v !== undefined && Number.isFinite(v) ? v : featureMedians[fname];
    }
    return obj;
  });

  const y: number[] = parsed.map(r => r.outcome);

  const buildMatrix = (featureList: string[]): number[][] =>
    imputedBaseRows.map(baseObj =>
      featureList.map(fname =>
        fname in baseObj ? baseObj[fname] : computeEngineeredFeatureValue(fname, baseObj)
      )
    );

  const isLargeDataset = fitIndices.length >= 8000;
  const baseMinSamplesLeaf = isLargeDataset
    ? Math.max(12, Math.min(30, Math.floor(fitIndices.length * 0.0015)))
    : Math.max(4, Math.min(12, Math.floor(fitIndices.length * 0.01)));
  const minChildWeight = isLargeDataset ? 2.0 : 1.0;
  const minSplitGain = isLargeDataset ? 0.02 : 0.01;
  const colsampleRatio = 0.85;

  // 5. Validation-Guided Feature Engineering (Forward Selection strictly on valIndices)
  const enableFE = options.enableFeatureEngineering ?? true;
  const selectedEngineeredFeatures: string[] = [];
  const feTrials: EngineeredFeatureTrial[] = [];

  const canComputeEng = (ef: EngineeredFeatureName): boolean => {
    if (ef === 'bmi_x_age') return baseFeatureNames.includes('bmi') && baseFeatureNames.includes('age');
    if (ef === 'hba1c_fpg_ratio') return baseFeatureNames.includes('hba1c') && baseFeatureNames.includes('fasting_glucose');
    if (ef === 'glycemic_load_index') return baseFeatureNames.includes('hba1c') && baseFeatureNames.includes('fasting_glucose');
    if (ef === 'cardiometabolic_index') return baseFeatureNames.includes('bmi') && baseFeatureNames.includes('systolic_bp');
    return false;
  };

  if (enableFE && valIndices.length >= 20) {
    // Evaluate baseline baseFeatureNames on Validation
    const baseX = buildMatrix([...baseFeatureNames]);
    const baseBin = buildFeatureBinning(baseX, fitIndices, baseFeatureNames.length);
    const baselineFit = fitSingleGbdtConfig({
      X: baseX,
      y,
      fitIndices,
      valIndices,
      binnings: baseBin.binnings,
      binnedX: baseBin.binnedX,
      nFeatures: baseFeatureNames.length,
      maxTrees: 160,
      maxDepth: 5,
      learningRate: 0.06,
      l2Lambda: 2.0,
      subsample: 0.85,
      colsampleRatio,
      minSamplesLeaf: baseMinSamplesLeaf,
      minChildWeight,
      minSplitGain,
      seed: 202604
    });

    let currentBestObj = baselineFit.valObjective;
    let currentFeatures: string[] = [...baseFeatureNames];

    for (const candidate of CANDIDATE_ENGINEERED_FEATURES) {
      if (!canComputeEng(candidate)) continue;
      const trialFeatures = [...currentFeatures, candidate];
      const trialX = buildMatrix(trialFeatures);
      const trialBin = buildFeatureBinning(trialX, fitIndices, trialFeatures.length);
      const trialFit = fitSingleGbdtConfig({
        X: trialX,
        y,
        fitIndices,
        valIndices,
        binnings: trialBin.binnings,
        binnedX: trialBin.binnedX,
        nFeatures: trialFeatures.length,
        maxTrees: 160,
        maxDepth: 5,
        learningRate: 0.06,
        l2Lambda: 2.0,
        subsample: 0.85,
        colsampleRatio,
        minSamplesLeaf: baseMinSamplesLeaf,
        minChildWeight,
        minSplitGain,
        seed: 202604
      });

      const delta = Math.round((trialFit.valObjective - currentBestObj) * 100000) / 100000;
      const improved = trialFit.valObjective > currentBestObj + 1e-4;
      feTrials.push({
        feature: candidate,
        kept: improved,
        valRocAuc: trialFit.valRocAuc,
        valF1: trialFit.valF1,
        deltaValObjective: delta
      });

      if (improved) {
        currentBestObj = trialFit.valObjective;
        currentFeatures = trialFeatures;
        selectedEngineeredFeatures.push(candidate);
      }
    }
  }

  const featureNames: string[] = [...baseFeatureNames, ...selectedEngineeredFeatures];
  const X = buildMatrix(featureNames);
  const { binnings, binnedX } = buildFeatureBinning(X, fitIndices, featureNames.length);

  // 6. Systematic Hyperparameter Tuning strictly on Validation Set
  const doTuning = options.tuneHyperparameters ?? (options.maxDepth === undefined && options.learningRate === undefined);

  const searchGrid: Array<{
    maxDepth: number;
    learningRate: number;
    l2Lambda: number;
    subsample: number;
    maxTrees: number;
  }> = doTuning
    ? [
        { maxDepth: 3, learningRate: 0.06, l2Lambda: 2.0, subsample: 0.85, maxTrees: 220 },
        { maxDepth: 4, learningRate: 0.05, l2Lambda: 2.0, subsample: 0.85, maxTrees: 220 },
        { maxDepth: 4, learningRate: 0.06, l2Lambda: 3.0, subsample: 0.80, maxTrees: 220 },
        { maxDepth: 5, learningRate: 0.04, l2Lambda: 2.0, subsample: 0.85, maxTrees: 240 },
        { maxDepth: 5, learningRate: 0.06, l2Lambda: 2.5, subsample: 0.85, maxTrees: 220 },
        { maxDepth: 5, learningRate: 0.08, l2Lambda: 4.0, subsample: 0.90, maxTrees: 200 },
        { maxDepth: 6, learningRate: 0.04, l2Lambda: 3.0, subsample: 0.85, maxTrees: 240 },
        { maxDepth: 6, learningRate: 0.06, l2Lambda: 4.0, subsample: 0.80, maxTrees: 220 }
      ]
    : [
        {
          maxDepth: Math.min(8, Math.max(3, Math.round(options.maxDepth ?? 5))),
          learningRate: Math.min(0.3, Math.max(0.02, options.learningRate ?? 0.06)),
          l2Lambda: Math.max(0.5, options.l2Lambda ?? 2.5),
          subsample: Math.min(1.0, Math.max(0.6, options.subsample ?? 0.85)),
          maxTrees: Math.min(250, Math.max(20, Math.round(options.nTrees ?? 200)))
        }
      ];

  let winningFit: FitGbdtResult | null = null;
  let winningConfig = searchGrid[0];
  let winningSummary: TuningCandidateSummary | null = null;

  for (const cfg of searchGrid) {
    const res = fitSingleGbdtConfig({
      X,
      y,
      fitIndices,
      valIndices,
      binnings,
      binnedX,
      nFeatures: featureNames.length,
      maxTrees: cfg.maxTrees,
      maxDepth: cfg.maxDepth,
      learningRate: cfg.learningRate,
      l2Lambda: cfg.l2Lambda,
      subsample: cfg.subsample,
      colsampleRatio,
      minSamplesLeaf: baseMinSamplesLeaf,
      minChildWeight,
      minSplitGain,
      seed: 202604
    });

    const summary: TuningCandidateSummary = {
      maxDepth: cfg.maxDepth,
      learningRate: cfg.learningRate,
      l2Lambda: cfg.l2Lambda,
      subsample: cfg.subsample,
      nTrees: res.trees.length,
      decisionThreshold: res.decisionThreshold,
      valLoss: res.valLoss,
      valRocAuc: res.valRocAuc,
      valF1: res.valF1,
      valRecall: res.valRecall,
      valAccuracy: res.valAccuracy,
      valObjective: res.valObjective
    };

    if (!winningFit || res.valObjective > winningFit.valObjective) {
      winningFit = res;
      winningConfig = cfg;
      winningSummary = summary;
    }
  }

  const finalFit = winningFit!;
  const finalTrees = finalFit.trees;
  const bestThreshold = finalFit.decisionThreshold;
  const baseLogOdds = finalFit.baseLogOdds;
  const learningRate = winningConfig.learningRate;
  const maxDepth = winningConfig.maxDepth;
  const l2Lambda = winningConfig.l2Lambda;
  const subsample = winningConfig.subsample;

  // 7. Evaluate ONCE on completely untouched Held-Out 20% Test Set (Overall + Per-Source)
  const yTestTrue: number[] = [];
  const yTestProbs: number[] = [];
  const perSourceBuckets = new Map<string, { yTrue: number[]; yProbs: number[] }>();

  for (const idx of testIndices) {
    const rowX = X[idx];
    let score = baseLogOdds;
    for (const tree of finalTrees) {
      score += learningRate * predictGbdtTree(tree, rowX);
    }
    const prob = sigmoid(score);
    const actual = y[idx];
    const src = parsed[idx].source;

    yTestTrue.push(actual);
    yTestProbs.push(prob);

    const bucket = perSourceBuckets.get(src) || { yTrue: [], yProbs: [] };
    bucket.yTrue.push(actual);
    bucket.yProbs.push(prob);
    perSourceBuckets.set(src, bucket);
  }

  const overallTest = evaluatePredictions(yTestTrue, yTestProbs, bestThreshold);

  const perSourceMetrics: PerSourceMetrics[] = Array.from(perSourceBuckets.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([source, bucket]) => {
      const ev = evaluatePredictions(bucket.yTrue, bucket.yProbs, bestThreshold);
      const nPos = bucket.yTrue.filter(v => v === 1).length;
      return {
        source,
        nTestSamples: bucket.yTrue.length,
        nPositive: nPos,
        nNegative: bucket.yTrue.length - nPos,
        accuracy: Math.round(ev.accuracy * 10000) / 10000,
        precision: Math.round(ev.precision * 10000) / 10000,
        recall: Math.round(ev.recall * 10000) / 10000,
        f1Score: Math.round(ev.f1Score * 10000) / 10000,
        rocAuc: ev.rocAuc,
        confusionMatrix: [
          [ev.tn, ev.fp],
          [ev.fn, ev.tp]
        ]
      };
    });

  const totalGain = finalFit.gainAcc.reduce((a, b) => a + b, 0) || 1;
  const featureImportances: Record<string, number> = {};
  featureNames.forEach((fname, i) => {
    featureImportances[fname] = Math.round((finalFit.gainAcc[i] / totalGain) * 1000) / 1000;
  });

  const artifact: TrainedModelArtifact = {
    modelVersion: `GBDT-XGBoost v${new Date().toISOString().slice(0, 10)} (${finalTrees.length} boosted trees, depth ${maxDepth})`,
    modelType: 'gbdt',
    algorithm: 'Histogram Gradient Boosted Decision Trees (XGBoost-Style 2nd-Order Newton Log-Loss, Fit-Only Imputation)',
    datasetName: (options.datasetName || 'Multi-Cohort Clinical Lab Fusion').slice(0, 180),
    datasetSourceUrl: options.datasetSourceUrl,
    datasetSources: options.datasetSources,
    trainedAt: new Date().toISOString(),
    baseFeatureNames: [...baseFeatureNames],
    engineeredFeatureNames: [...selectedEngineeredFeatures],
    featureNames,
    featureMedians,
    featureImportances,
    baseLogOdds,
    learningRate,
    decisionThreshold: bestThreshold,
    preprocessing: {
      deduplication: true,
      duplicatesRemoved,
      imputationStrategy: 'fit_only_median',
      stratifiedBySourceAndOutcome: true,
      oversamplingUsed: false,
      syntheticDataUsed: false
    },
    featureEngineeringSummary: feTrials,
    tuningSummary: winningSummary
      ? {
          trialsEvaluated: searchGrid.length,
          bestCandidate: winningSummary
        }
      : undefined,
    metrics: {
      accuracy: Math.round(overallTest.accuracy * 10000) / 10000,
      precision: Math.round(overallTest.precision * 10000) / 10000,
      recall: Math.round(overallTest.recall * 10000) / 10000,
      f1Score: Math.round(overallTest.f1Score * 10000) / 10000,
      rocAuc: overallTest.rocAuc,
      nTotalSamples: parsed.length,
      nTrainSamples: allTrainDevCount,
      nFitSamples: fitIndices.length,
      nValSamples: valIndices.length,
      nTestSamples: testIndices.length,
      positiveRate: Math.round((totalPosCount / parsed.length) * 1000) / 1000,
      confusionMatrix: [
        [overallTest.tn, overallTest.fp],
        [overallTest.fn, overallTest.tp]
      ],
      perSource: perSourceMetrics
    },
    hyperparameters: {
      nTrees: finalTrees.length,
      maxDepth,
      minSamplesLeaf: finalFit.minSamplesLeaf,
      testSplitRatio,
      learningRate,
      l2Lambda,
      subsample
    },
    trees: finalTrees
  };

  if (options.saveToDisk !== false) {
    saveModelArtifact(artifact);
  }
  return { artifact, skippedRows, duplicatesRemoved };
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
  const { artifact, skippedRows } = trainGradientBoostedModel({
    ...options,
    tuneHyperparameters: false
  });
  return { artifact, skippedRows };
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
      score = Math.max(score, 0.38 + ((hba1c - 5.7) / 0.8) * 0.20);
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
  clinicalStatus: 'normal' | 'prediabetic' | 'diabetic';
  clinicalAlertAr?: string;
  clinicalAlertEn?: string;
  modelVersion: string;
  predictionMode: 'trained_model';
} {
  const familyHistoryNum = input.familyHistory ? 1 : 0;
  const activityNum = encodePhysicalActivity(input.physicalActivity) ?? 1;
  const smokingNum = input.smokingStatus !== undefined ? encodeSmokingStatus(input.smokingStatus) : undefined;
  const heartNum = input.heartDisease !== undefined ? (input.heartDisease ? 1 : 0) : undefined;

  const fg = typeof input.fastingGlucose === 'number' && Number.isFinite(input.fastingGlucose)
    ? input.fastingGlucose
    : undefined;
  const a1c = typeof input.hba1c === 'number' && Number.isFinite(input.hba1c)
    ? input.hba1c
    : undefined;

  // Resolve base features using exact fit-only medians + ADAG physiological cross-estimation when one lab is omitted
  const resolvedBase: Record<string, number> = {
    age: Number.isFinite(input.age) ? input.age : (artifact.featureMedians.age ?? 40),
    bmi: Number.isFinite(input.bmi) ? input.bmi : (artifact.featureMedians.bmi ?? 26),
    family_history: familyHistoryNum,
    physical_activity: activityNum,
    systolic_bp:
      typeof input.systolicBP === 'number' && Number.isFinite(input.systolicBP)
        ? input.systolicBP
        : (artifact.featureMedians.systolic_bp ?? 120),
    fasting_glucose:
      fg !== undefined
        ? fg
        : a1c !== undefined && a1c >= 3.5
          ? Math.min(450, Math.max(60, Math.round(28.7 * a1c - 46.7)))
          : (artifact.featureMedians.fasting_glucose ?? 100),
    hba1c:
      a1c !== undefined
        ? a1c
        : fg !== undefined && fg >= 50
          ? Math.min(14, Math.max(4.2, Math.round(((fg + 46.7) / 28.7) * 10) / 10))
          : (artifact.featureMedians.hba1c ?? 5.7),
    insulin:
      typeof input.insulin === 'number' && Number.isFinite(input.insulin)
        ? input.insulin
        : (artifact.featureMedians.insulin ?? 80),
    smoking_status: smokingNum ?? (artifact.featureMedians.smoking_status ?? 0),
    heart_disease: heartNum ?? (artifact.featureMedians.heart_disease ?? 0)
  };

  let modelProb = 0.5;

  if (artifact.modelType === 'gbdt') {
    const vector = artifact.featureNames.map(fname =>
      fname in resolvedBase ? resolvedBase[fname] : computeEngineeredFeatureValue(fname, resolvedBase)
    );

    let score = artifact.baseLogOdds ?? 0;
    const lr = artifact.learningRate ?? 0.06;
    for (const tree of artifact.trees) {
      score += lr * predictGbdtTree(tree, vector);
    }
    modelProb = sigmoid(score);
  } else {
    const vector = artifact.featureNames.map(fname =>
      fname in resolvedBase ? resolvedBase[fname] : computeEngineeredFeatureValue(fname, resolvedBase)
    );

    let sum = 0;
    for (const tree of artifact.trees) {
      sum += predictTree(tree, vector);
    }
    modelProb = artifact.trees.length > 0 ? sum / artifact.trees.length : 0.5;
  }

  const clinicalProb = computeClinicalCalibrationScore(input);

  // Blend trained GBDT probability (70%) with ADA clinical calibration (30%)
  let combined = 0.70 * modelProb + 0.30 * clinicalProb;

  const isDiabeticByLab = (fg !== undefined && fg >= 126) || (a1c !== undefined && a1c >= 6.5);
  const isPrediabeticByLab =
    !isDiabeticByLab &&
    ((fg !== undefined && fg >= 100 && fg < 126) || (a1c !== undefined && a1c >= 5.7 && a1c < 6.5));

  // Enforce strict ADA clinical safety guardrails (Diabetic & Pre-diabetic ranges)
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
      // Pre-diabetic fasting glucose (100–125 mg/dL): guaranteed Moderate Risk (never Low)
      combined = Math.max(combined, 0.36 + ((fg - 100) / 26) * 0.22);
    } else if (
      !isPrediabeticByLab &&
      !isDiabeticByLab &&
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
    // Pre-diabetic HbA1c (5.7%–6.4%): guaranteed Moderate Risk (never Low)
    combined = Math.max(combined, 0.38 + ((a1c - 5.7) / 0.8) * 0.20);
  }

  const probability = Math.min(0.98, Math.max(0.03, Math.round(combined * 100) / 100));

  let riskCategory: 'low' | 'moderate' | 'high' = 'low';
  if (probability >= 0.6) riskCategory = 'high';
  else if (probability >= 0.3 || isPrediabeticByLab) riskCategory = 'moderate';

  let clinicalStatus: 'normal' | 'prediabetic' | 'diabetic' = 'normal';
  let clinicalAlertAr: string | undefined;
  let clinicalAlertEn: string | undefined;

  if (isDiabeticByLab || riskCategory === 'high') {
    clinicalStatus = 'diabetic';
    if (isDiabeticByLab) {
      clinicalAlertAr =
        'تنبيه سريري (ADA): القيم المعملية تقع في نطاق مؤشر السكري (سكر صائم ≥ 126 mg/dL أو تراكمي HbA1c ≥ 6.5%). يُرجى مراجعة الطبيب لتأكيد التشخيص.';
      clinicalAlertEn =
        'ADA Clinical Alert: Lab markers fall in the diabetic threshold (FPG ≥ 126 mg/dL or HbA1c ≥ 6.5%). Consult a physician for clinical confirmation.';
    }
  } else if (isPrediabeticByLab) {
    clinicalStatus = 'prediabetic';
    clinicalAlertAr =
      'تنبيه ما قبل السكري (Pre-diabetic — خطورة متوسطة): القيم المدخلة تقع في نطاق ما قبل السكري وفقاً لمعايير جمعية السكري الأمريكية (ADA: سكر صائم 100–125 mg/dL أو تراكمي HbA1c بين 5.7% و 6.4%). التدخل الغذائي والرياضي المبكر يقلل خطر التطور للسكري بشكل كبير.';
    clinicalAlertEn =
      'ADA Pre-Diabetes Alert (Moderate Risk): Values fall in the Pre-diabetic range (FPG 100–125 mg/dL or HbA1c 5.7%–6.4%). Early lifestyle intervention significantly lowers progression risk.';
  }

  return {
    probability,
    riskCategory,
    clinicalStatus,
    clinicalAlertAr,
    clinicalAlertEn,
    modelVersion: artifact.modelVersion,
    predictionMode: 'trained_model'
  };
}
