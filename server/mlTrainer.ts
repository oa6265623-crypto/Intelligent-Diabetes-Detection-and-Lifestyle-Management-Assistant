import fs from 'fs';
import path from 'path';

export type PhysicalActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active';

export interface RawTrainingRecord {
  [key: string]: unknown;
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
}

interface TreeNode {
  leaf: boolean;
  prob?: number;          // Probability of class 1 at leaf
  samples?: number;
  featureIndex?: number;
  threshold?: number;
  left?: TreeNode;
  right?: TreeNode;
}

export interface TrainedModelArtifact {
  modelVersion: string;
  algorithm: string;
  datasetName: string;
  trainedAt: string;
  featureNames: string[];
  featureMedians: Record<string, number>;
  featureImportances: Record<string, number>;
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
      aliases: ['Age', 'patient_age'],
      type: 'number',
      range: '10 - 120',
      unit: 'years',
      descriptionEn: 'Patient age in years',
      descriptionAr: 'عمر المريض بالسنوات'
    },
    {
      name: 'bmi',
      aliases: ['BMI', 'body_mass_index'],
      type: 'number',
      range: '12 - 70',
      unit: 'kg/m²',
      descriptionEn: 'Body Mass Index (weight_kg / height_m^2)',
      descriptionAr: 'مؤشر كتلة الجسم (الوزن ÷ مربع الطول بالمتر)'
    },
    {
      name: 'family_history',
      aliases: ['familyHistory', 'FamilyHistory', 'diabetes_pedigree', 'DiabetesPedigreeFunction'],
      type: 'binary (0 | 1 | true | false | pedigree >= 0.5)',
      range: '0 or 1',
      unit: 'boolean',
      descriptionEn: 'First-degree family history of diabetes (1 = yes, 0 = no, or Kaggle DiabetesPedigreeFunction >= 0.5)',
      descriptionAr: 'وجود تاريخ عائلي من الدرجة الأولى للسكري (1 = نعم، 0 = لا، أو DiabetesPedigreeFunction من كاجل)'
    },
    {
      name: 'physical_activity',
      aliases: ['physicalActivity', 'PhysicalActivity', 'activity'],
      type: 'categorical (0-3 or text)',
      range: '0=sedentary, 1=light, 2=moderate, 3=active',
      unit: 'level',
      descriptionEn: 'Daily physical activity level',
      descriptionAr: 'مستوى النشاط البدني (0 خامل، 1 خفيف، 2 متوسط، 3 نشط)'
    },
    {
      name: 'outcome',
      aliases: ['Outcome', 'diabetes', 'target', 'label', 'class'],
      type: 'binary (0 | 1)',
      range: '0 (No Diabetes) or 1 (Diabetes / High Risk)',
      unit: 'target label',
      descriptionEn: 'Ground-truth target label for supervised training',
      descriptionAr: 'النتيجة الفعلية للتدريب (0 = سليم / غير مصاب، 1 = مصاب بالسكري)'
    }
  ],
  optionalColumns: [
    {
      name: 'systolic_bp',
      aliases: ['systolicBP', 'BloodPressure', 'blood_pressure', 'bp'],
      type: 'number',
      range: '70 - 250',
      unit: 'mmHg',
      descriptionEn: 'Resting blood pressure (highly recommended)',
      descriptionAr: 'ضغط الدم وقت الراحة (موصى به بشدة)'
    },
    {
      name: 'fasting_glucose',
      aliases: ['fastingGlucose', 'Glucose', 'glucose', 'fpg', 'blood_glucose_level'],
      type: 'number',
      range: '40 - 500',
      unit: 'mg/dL',
      descriptionEn: 'Fasting plasma glucose level (highly recommended)',
      descriptionAr: 'نسبة سكر الدم الصائم (موصى به بشدة)'
    },
    {
      name: 'hba1c',
      aliases: ['HbA1c', 'HbA1c_level', 'a1c', 'glycohemoglobin'],
      type: 'number',
      range: '3.5 - 18.0',
      unit: '%',
      descriptionEn: 'Hemoglobin A1c 3-month average (optional)',
      descriptionAr: 'السكر التراكمي HbA1c (اختياري)'
    },
    {
      name: 'insulin',
      aliases: ['Insulin', 'serum_insulin'],
      type: 'number',
      range: '1 - 900',
      unit: 'µU/mL',
      descriptionEn: '2-Hour serum insulin (optional)',
      descriptionAr: 'مستوى الأنسولين في الدم (اختياري)'
    }
  ],
  csvHeaderExample: 'age,bmi,family_history,physical_activity,systolic_bp,fasting_glucose,outcome',
  jsonPayloadExample: {
    datasetName: 'My Clinical Diabetes Dataset v1',
    testSplitRatio: 0.2,
    nTrees: 60,
    records: [
      {
        age: 45,
        bmi: 28.4,
        family_history: 1,
        physical_activity: 'light',
        systolic_bp: 132,
        fasting_glucose: 118,
        outcome: 1
      },
      {
        age: 29,
        bmi: 22.1,
        family_history: 0,
        physical_activity: 'active',
        systolic_bp: 114,
        fasting_glucose: 86,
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

// Seeded PRNG (Mulberry32) for deterministic train/test split and forest training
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
  // Case-insensitive lookup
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
    if (['0', 'false', 'no', 'n', 'negative', 'healthy', 'non-diabetic', 'لا'].includes(v)) return 0;
    const asNum = Number(v);
    if (Number.isFinite(asNum)) return asNum >= 0.5 ? 1 : 0;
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
    if (v === '0' || v === 'sedentary' || v === 'none' || v === 'خامل') return 0;
    if (v === '1' || v === 'light' || v === 'low' || v === 'خفيف') return 1;
    if (v === '2' || v === 'moderate' || v === 'medium' || v === 'متوسط') return 2;
    if (v === '3' || v === 'active' || v === 'high' || v === 'vigorous' || v === 'نشط') return 3;
  }
  return undefined;
}

/**
 * Simple RFC-4180 compatible CSV parser (handles quoted commas and CRLF/LF)
 */
export function parseCsvToRecords(csvText: string): RawTrainingRecord[] {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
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

function giniImpurity(labels: number[]): number {
  const n = labels.length;
  if (n === 0) return 0;
  let pos = 0;
  for (let i = 0; i < n; i++) pos += labels[i];
  const p = pos / n;
  return 1 - p * p - (1 - p) * (1 - p);
}

function buildDecisionTree(
  X: number[][],
  y: number[],
  indices: number[],
  depth: number,
  maxDepth: number,
  minSamplesLeaf: number,
  nFeaturesPerSplit: number,
  nFeatures: number,
  rng: () => number,
  featureGainAccumulator: number[]
): TreeNode {
  const n = indices.length;
  let posCount = 0;
  for (let i = 0; i < n; i++) posCount += y[indices[i]];
  const prob = n > 0 ? posCount / n : 0.5;

  // Stopping conditions
  if (depth >= maxDepth || n < minSamplesLeaf * 2 || posCount === 0 || posCount === n) {
    return { leaf: true, prob, samples: n };
  }

  const parentGini = giniImpurity(indices.map(idx => y[idx]));

  // Randomly select subset of feature indices
  const allFeat = Array.from({ length: nFeatures }, (_, i) => i);
  for (let i = allFeat.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [allFeat[i], allFeat[j]] = [allFeat[j], allFeat[i]];
  }
  const candidateFeatures = allFeat.slice(0, Math.max(1, nFeaturesPerSplit));

  let bestGain = 0;
  let bestFeature = -1;
  let bestThreshold = 0;
  let bestLeft: number[] = [];
  let bestRight: number[] = [];

  for (const fIdx of candidateFeatures) {
    // Collect unique sorted values for this feature
    const pairs = indices.map(idx => ({ val: X[idx][fIdx], idx }));
    pairs.sort((a, b) => a.val - b.val);

    // Evaluate candidate thresholds (subsample up to 24 quantiles for speed on large datasets)
    const step = Math.max(1, Math.floor(pairs.length / 24));
    for (let i = minSamplesLeaf - 1; i < pairs.length - minSamplesLeaf; i += step) {
      if (pairs[i].val === pairs[i + 1].val) continue;
      const threshold = (pairs[i].val + pairs[i + 1].val) / 2;

      const leftIdx: number[] = [];
      const rightIdx: number[] = [];
      for (let k = 0; k < indices.length; k++) {
        const rowIdx = indices[k];
        if (X[rowIdx][fIdx] <= threshold) leftIdx.push(rowIdx);
        else rightIdx.push(rowIdx);
      }

      if (leftIdx.length < minSamplesLeaf || rightIdx.length < minSamplesLeaf) continue;

      const leftGini = giniImpurity(leftIdx.map(idx => y[idx]));
      const rightGini = giniImpurity(rightIdx.map(idx => y[idx]));
      const weightedGini = (leftIdx.length / n) * leftGini + (rightIdx.length / n) * rightGini;
      const gain = parentGini - weightedGini;

      if (gain > bestGain) {
        bestGain = gain;
        bestFeature = fIdx;
        bestThreshold = threshold;
        bestLeft = leftIdx;
        bestRight = rightIdx;
      }
    }
  }

  if (bestFeature === -1 || bestGain <= 1e-6) {
    return { leaf: true, prob, samples: n };
  }

  // Record weighted Gini decrease for feature importance
  featureGainAccumulator[bestFeature] += bestGain * n;

  return {
    leaf: false,
    featureIndex: bestFeature,
    threshold: bestThreshold,
    samples: n,
    left: buildDecisionTree(
      X, y, bestLeft, depth + 1, maxDepth, minSamplesLeaf, nFeaturesPerSplit, nFeatures, rng, featureGainAccumulator
    ),
    right: buildDecisionTree(
      X, y, bestRight, depth + 1, maxDepth, minSamplesLeaf, nFeaturesPerSplit, nFeatures, rng, featureGainAccumulator
    )
  };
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
      auc += (fpr - prevFpr) * (tpr + prevTpr) / 2;
      prevTp = tp;
      prevFp = fp;
    }
  }
  return Math.round(auc * 10000) / 10000;
}

export function trainRandomForestModel(options: {
  records: RawTrainingRecord[];
  datasetName?: string;
  nTrees?: number;
  maxDepth?: number;
  testSplitRatio?: number;
}): { artifact: TrainedModelArtifact; skippedRows: number } {
  const rawRecords = options.records;
  if (!Array.isArray(rawRecords) || rawRecords.length === 0) {
    throw new Error('Training records array is empty.');
  }
  if (rawRecords.length > 50000) {
    throw new Error('Dataset exceeds 50,000 rows limit per training request.');
  }

  const parsed: Array<{
    age: number;
    bmi: number;
    family_history: number;
    physical_activity: number;
    systolic_bp?: number;
    fasting_glucose?: number;
    hba1c?: number;
    insulin?: number;
    outcome: 0 | 1;
  }> = [];

  let skippedRows = 0;

  for (const rec of rawRecords) {
    if (!rec || typeof rec !== 'object') {
      skippedRows++;
      continue;
    }

    const age = parseNumber(getField(rec, ['age', 'Age', 'patient_age']));
    const bmi = parseNumber(getField(rec, ['bmi', 'BMI', 'body_mass_index']));
    const fhRaw = getField(rec, ['family_history', 'familyHistory', 'FamilyHistory', 'diabetes_pedigree', 'DiabetesPedigreeFunction']);
    const familyHistory = fhRaw !== undefined ? parseBinary(fhRaw) : 0;
    const actRaw = getField(rec, ['physical_activity', 'physicalActivity', 'PhysicalActivity', 'activity']);
    const physicalActivity = actRaw !== undefined ? encodePhysicalActivity(actRaw) : 1;
    const outcome = parseBinary(getField(rec, ['outcome', 'Outcome', 'diabetes', 'target', 'label', 'class']));

    const systolicBP = parseNumber(getField(rec, ['systolic_bp', 'systolicBP', 'BloodPressure', 'blood_pressure', 'bp']));
    const fastingGlucose = parseNumber(getField(rec, ['fasting_glucose', 'fastingGlucose', 'Glucose', 'glucose', 'fpg', 'blood_glucose_level']));
    const hba1c = parseNumber(getField(rec, ['hba1c', 'HbA1c', 'HbA1c_level', 'a1c', 'glycohemoglobin']));
    const insulin = parseNumber(getField(rec, ['insulin', 'Insulin', 'serum_insulin']));

    // Validate required fields & clinical ranges
    if (
      age === undefined || age < 10 || age > 120 ||
      bmi === undefined || bmi < 10 || bmi > 80 ||
      familyHistory === undefined ||
      physicalActivity === undefined ||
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
      outcome
    });
  }

  if (parsed.length < 20) {
    throw new Error(
      `Not enough valid samples for training. Found ${parsed.length} valid rows (skipped ${skippedRows}); minimum required is 20 rows with age, bmi, family_history, physical_activity, and outcome (0/1).`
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

  // Decide active feature list (always include the 6 core features; include hba1c / insulin if >= 30% present)
  const featureNames = ['age', 'bmi', 'family_history', 'physical_activity', 'systolic_bp', 'fasting_glucose'];
  const hba1cVals = parsed.map(r => r.hba1c).filter((v): v is number => v !== undefined);
  const insulinVals = parsed.map(r => r.insulin).filter((v): v is number => v !== undefined);
  if (hba1cVals.length >= parsed.length * 0.3) featureNames.push('hba1c');
  if (insulinVals.length >= parsed.length * 0.3) featureNames.push('insulin');

  // If source dataset recorded Diastolic BP (median < 95, e.g., Kaggle Pima median 72),
  // convert training BP values to equivalent Systolic BP scale (systolic ≈ diastolic * 1.45 + 15)
  // so model splits align accurately with real patient Systolic BP inputs.
  const rawBpVals = parsed.map(r => r.systolic_bp).filter((v): v is number => v !== undefined);
  const rawBpMedian = median(rawBpVals, 120);
  if (rawBpVals.length > 0 && rawBpMedian < 95) {
    for (const row of parsed) {
      if (row.systolic_bp !== undefined) {
        row.systolic_bp = Math.min(240, Math.max(85, Math.round(row.systolic_bp * 1.45 + 15)));
      }
    }
  }

  const featureMedians: Record<string, number> = {
    age: median(parsed.map(r => r.age), 40),
    bmi: median(parsed.map(r => r.bmi), 26),
    family_history: 0,
    physical_activity: 1,
    systolic_bp: median(parsed.map(r => r.systolic_bp).filter((v): v is number => v !== undefined), 120),
    fasting_glucose: median(parsed.map(r => r.fasting_glucose).filter((v): v is number => v !== undefined), 100),
    hba1c: median(hba1cVals, 5.7),
    insulin: median(insulinVals, 80)
  };

  // Build numeric matrix X and labels y
  const X: number[][] = parsed.map(row =>
    featureNames.map(fname => {
      const v = (row as Record<string, number | undefined>)[fname];
      return v !== undefined ? v : featureMedians[fname];
    })
  );
  const y: number[] = parsed.map(r => r.outcome);

  const rng = createRng(42);
  const shuffle = (arr: number[]) => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const testSplitRatio = Math.min(0.4, Math.max(0.1, options.testSplitRatio ?? 0.2));
  const shufPos = shuffle(posIndices);
  const shufNeg = shuffle(negIndices);

  const posTestCount = Math.max(1, Math.round(shufPos.length * testSplitRatio));
  const negTestCount = Math.max(1, Math.round(shufNeg.length * testSplitRatio));

  const testIndices = [...shufPos.slice(0, posTestCount), ...shufNeg.slice(0, negTestCount)];
  const trainIndices = [...shufPos.slice(posTestCount), ...shufNeg.slice(negTestCount)];

  const nTrees = Math.min(150, Math.max(10, Math.round(options.nTrees ?? 60)));
  const maxDepth = Math.min(10, Math.max(3, Math.round(options.maxDepth ?? 6)));
  const minSamplesLeaf = Math.max(2, Math.min(10, Math.floor(trainIndices.length * 0.015)));
  const nFeaturesPerSplit = Math.max(2, Math.round(Math.sqrt(featureNames.length)));

  const trees: TreeNode[] = [];
  const gainAcc = new Array(featureNames.length).fill(0);

  for (let t = 0; t < nTrees; t++) {
    // Bootstrap sample from trainIndices
    const bootstrapIndices: number[] = new Array(trainIndices.length);
    for (let i = 0; i < trainIndices.length; i++) {
      bootstrapIndices[i] = trainIndices[Math.floor(rng() * trainIndices.length)];
    }

    const tree = buildDecisionTree(
      X,
      y,
      bootstrapIndices,
      0,
      maxDepth,
      minSamplesLeaf,
      nFeaturesPerSplit,
      featureNames.length,
      rng,
      gainAcc
    );
    trees.push(tree);
  }

  // Evaluate on held-out test set
  let tn = 0;
  let fp = 0;
  let fn = 0;
  let tp = 0;
  const yTestTrue: number[] = [];
  const yTestProbs: number[] = [];

  for (const idx of testIndices) {
    const rowX = X[idx];
    let probSum = 0;
    for (const tree of trees) {
      probSum += predictTree(tree, rowX);
    }
    const prob = probSum / trees.length;
    const pred = prob >= 0.5 ? 1 : 0;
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
    modelVersion: `Custom Random Forest v${new Date().toISOString().slice(0, 10)} (${nTrees} trees)`,
    algorithm: 'RandomForestClassifier (CART Gini Bootstrap Ensemble)',
    datasetName: (options.datasetName || 'User Uploaded Clinical Dataset').slice(0, 120),
    trainedAt: new Date().toISOString(),
    featureNames,
    featureMedians,
    featureImportances,
    metrics: {
      accuracy: Math.round(accuracy * 10000) / 10000,
      precision: Math.round(precision * 10000) / 10000,
      recall: Math.round(recall * 10000) / 10000,
      f1Score: Math.round(f1Score * 10000) / 10000,
      rocAuc,
      nTotalSamples: parsed.length,
      nTrainSamples: trainIndices.length,
      nTestSamples: testIndices.length,
      positiveRate: Math.round((posIndices.length / parsed.length) * 1000) / 1000,
      confusionMatrix: [
        [tn, fp],
        [fn, tp]
      ]
    },
    hyperparameters: {
      nTrees,
      maxDepth,
      minSamplesLeaf,
      testSplitRatio
    },
    trees
  };

  saveModelArtifact(artifact);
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

  // Age contribution (smooth monotonic)
  if (age >= 60) score += 0.18;
  else if (age >= 45) score += 0.08 + ((age - 45) / 15) * 0.10;
  else if (age >= 30) score += 0.02 + ((age - 30) / 15) * 0.06;

  // BMI contribution (WHO thresholds)
  if (bmi >= 35) score += 0.24;
  else if (bmi >= 30) score += 0.14 + ((bmi - 30) / 5) * 0.10;
  else if (bmi >= 25) score += 0.05 + ((bmi - 25) / 5) * 0.09;

  // Genetic / family history
  if (familyHistory) score += 0.10;

  // Physical activity
  if (activityNum === 0) score += 0.07;      // sedentary
  else if (activityNum === 1) score += 0.03; // light
  else if (activityNum === 2) score -= 0.02; // moderate
  else if (activityNum === 3) score -= 0.05; // active

  // Systolic blood pressure (AHA/ACC thresholds)
  if (systolicBP !== undefined && systolicBP > 0) {
    if (systolicBP >= 160) score += 0.13;
    else if (systolicBP >= 140) score += 0.09 + ((systolicBP - 140) / 20) * 0.04;
    else if (systolicBP >= 130) score += 0.05 + ((systolicBP - 130) / 10) * 0.04;
    else if (systolicBP >= 120) score += 0.02;
  }

  // Fasting glucose contribution (ADA Standards of Care 2024)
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
      // Healthy normal fasting glucose
      score += ((fastingGlucose - 70) / 30) * 0.05;
    }
  }

  // HbA1c contribution if provided (ADA diagnostic threshold >= 6.5%)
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

  const featureMap: Record<string, number | undefined> = {
    age: input.age,
    bmi: input.bmi,
    family_history: familyHistoryNum,
    physical_activity: activityNum,
    systolic_bp: input.systolicBP,
    fasting_glucose: input.fastingGlucose,
    hba1c: input.hba1c,
    insulin: input.insulin
  };

  const vector = artifact.featureNames.map(fname => {
    const v = featureMap[fname];
    return v !== undefined && Number.isFinite(v) ? v : (artifact.featureMedians[fname] ?? 0);
  });

  let sum = 0;
  for (const tree of artifact.trees) {
    sum += predictTree(tree, vector);
  }
  const rfProb = artifact.trees.length > 0 ? sum / artifact.trees.length : 0.5;
  const clinicalProb = computeClinicalCalibrationScore(input);

  // Blend trained Random Forest probability with ADA clinical calibration
  let combined = 0.65 * rfProb + 0.35 * clinicalProb;

  const fg = typeof input.fastingGlucose === 'number' && Number.isFinite(input.fastingGlucose)
    ? input.fastingGlucose
    : undefined;
  const a1c = typeof input.hba1c === 'number' && Number.isFinite(input.hba1c)
    ? input.hba1c
    : undefined;

  // Enforce strict ADA clinical safety guardrails so diabetic/extreme fasting glucose
  // can NEVER be under-classified by decision-tree extrapolation or feature subsampling.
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
      // Healthy normal fasting glucose + healthy BMI/age/BP stays accurately Low Risk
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
