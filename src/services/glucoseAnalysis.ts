import { GlucoseUnit, MeasurementTiming, ReadingCategory } from '../types';

export const MMOL_TO_MGDL_FACTOR = 18.0182;

export function convertGlucose(value: number, fromUnit: GlucoseUnit, toUnit: GlucoseUnit): number {
  if (fromUnit === toUnit) return value;
  if (fromUnit === 'mmol/L' && toUnit === 'mg/dL') {
    return Math.round(value * MMOL_TO_MGDL_FACTOR);
  }
  // mg/dL to mmol/L
  return Math.round((value / MMOL_TO_MGDL_FACTOR) * 10) / 10;
}

export interface ClinicalThresholds {
  hypoWarning: number; // typically < 70 mg/dL
  fastingNormalMax: number; // 99 mg/dL
  fastingElevatedMax: number; // 125 mg/dL
  postMealNormalMax: number; // 140 mg/dL
  postMealElevatedMax: number; // 199 mg/dL
  hyperglycemiaCritical: number; // > 250 mg/dL
}

export const DEFAULT_THRESHOLDS: ClinicalThresholds = {
  hypoWarning: 70,
  fastingNormalMax: 99,
  fastingElevatedMax: 125,
  postMealNormalMax: 140,
  postMealElevatedMax: 199,
  hyperglycemiaCritical: 250,
};

export interface GlucoseInterpretationResult {
  category: ReadingCategory;
  summary: string;
  advice: string;
  isConcerning: boolean;
  categoryLabelEn: string;
  categoryLabelAr: string;
}

export function interpretGlucoseReading(
  glucoseInMgDl: number,
  timing: MeasurementTiming,
  customThresholds: ClinicalThresholds = DEFAULT_THRESHOLDS
): GlucoseInterpretationResult {
  // 1. Severe Hypoglycemia check
  if (glucoseInMgDl < customThresholds.hypoWarning) {
    return {
      category: 'hypoglycemia',
      summary: `Blood glucose (${glucoseInMgDl} mg/dL) is below normal (<${customThresholds.hypoWarning} mg/dL).`,
      advice: 'Promptly follow hypoglycemia recovery guidance: consume 15g of fast-acting carbohydrates (e.g. 1/2 cup fruit juice) if conscious and able to swallow. Recheck in 15 minutes. If symptoms persist or worsen, seek immediate medical aid.',
      isConcerning: true,
      categoryLabelEn: 'Hypoglycemia (Low)',
      categoryLabelAr: 'هبوط سكر الدم (منخفض)'
    };
  }

  // 2. Critically High
  if (glucoseInMgDl >= customThresholds.hyperglycemiaCritical) {
    return {
      category: 'critical_high',
      summary: `Significantly elevated glucose level (${glucoseInMgDl} mg/dL).`,
      advice: 'Drink water to remain well hydrated. Rest and avoid intense physical exertion. Contact your doctor or healthcare provider for instructions. Seek emergency attention if accompanied by nausea, vomiting, confusion, or rapid breathing.',
      isConcerning: true,
      categoryLabelEn: 'Critically High',
      categoryLabelAr: 'ارتفاع حاد وحرج'
    };
  }

  // 3. Timing-specific interpretation: Fasting or Pre-prandial
  if (timing === 'fasting' || timing === 'before_meal') {
    if (glucoseInMgDl <= customThresholds.fastingNormalMax) {
      return {
        category: 'normal',
        summary: `Normal fasting range (${glucoseInMgDl} mg/dL). Standard target is 70–99 mg/dL.`,
        advice: 'Excellent baseline metabolic stability. Continue your balanced nutritional and sleep habits.',
        isConcerning: false,
        categoryLabelEn: 'Normal (Fasting)',
        categoryLabelAr: 'طبيعي (صيام)'
      };
    } else if (glucoseInMgDl <= customThresholds.fastingElevatedMax) {
      return {
        category: 'elevated',
        summary: `Impaired fasting glucose (${glucoseInMgDl} mg/dL). Standard range is 100–125 mg/dL.`,
        advice: 'Indicates elevated fasting glucose (pre-diabetic threshold). Review late-night carbohydrate intake and discuss with your clinician.',
        isConcerning: false,
        categoryLabelEn: 'Elevated (Pre-Diabetic Range)',
        categoryLabelAr: 'مرتفع نوعاً ما (صيام)'
      };
    } else {
      return {
        category: 'high',
        summary: `High fasting glucose (${glucoseInMgDl} mg/dL). Fasting levels above 126 mg/dL warrant clinical review.`,
        advice: 'Consistent fasting readings in this range suggest insulin resistance. Ensure hydration and consult your physician for confirmation.',
        isConcerning: true,
        categoryLabelEn: 'High Fasting',
        categoryLabelAr: 'صيام مرتفع'
      };
    }
  }

  // 4. Timing-specific: Post-prandial (After meal)
  if (timing === 'after_meal') {
    if (glucoseInMgDl <= customThresholds.postMealNormalMax) {
      return {
        category: 'normal',
        summary: `Normal post-meal response (${glucoseInMgDl} mg/dL). Standard target is under 140 mg/dL.`,
        advice: 'Good post-prandial glycemic clearance. The meal had balanced glycemic impact.',
        isConcerning: false,
        categoryLabelEn: 'Normal Post-Meal',
        categoryLabelAr: 'طبيعي بعد الوجبة'
      };
    } else if (glucoseInMgDl <= customThresholds.postMealElevatedMax) {
      return {
        category: 'elevated',
        summary: `Elevated post-meal reading (${glucoseInMgDl} mg/dL). Range 140–199 mg/dL indicates glucose intolerance.`,
        advice: 'Consider pairing future meals with extra dietary fiber (vegetables/salad) and light post-meal walking to assist muscle glucose uptake.',
        isConcerning: false,
        categoryLabelEn: 'Elevated Post-Meal',
        categoryLabelAr: 'مرتفع بعد الوجبة'
      };
    } else {
      return {
        category: 'high',
        summary: `High post-meal glucose spike (${glucoseInMgDl} mg/dL ≥ 200 mg/dL).`,
        advice: 'Noted glycemic excursion. Keep well hydrated with water, log the meal components in your notes, and review with your care team.',
        isConcerning: true,
        categoryLabelEn: 'High Post-Meal Spike',
        categoryLabelAr: 'ارتفاع حاد بعد الوجبة'
      };
    }
  }

  // 5. Bedtime or Random
  if (glucoseInMgDl <= 140) {
    return {
      category: 'normal',
      summary: `Standard random/bedtime level (${glucoseInMgDl} mg/dL). Typical target is 100–140 mg/dL before sleep.`,
      advice: 'Stable glucose clearance. Low risk of overnight hypoglycemia.',
      isConcerning: false,
      categoryLabelEn: 'Normal Baseline',
      categoryLabelAr: 'طبيعي'
    };
  } else if (glucoseInMgDl <= 180) {
    return {
      category: 'elevated',
      summary: `Mildly elevated reading (${glucoseInMgDl} mg/dL).`,
      advice: 'Slightly above relaxed targets. Avoid high-sugar bedtime snacks.',
      isConcerning: false,
      categoryLabelEn: 'Mildly Elevated',
      categoryLabelAr: 'مرتفع باعتدال'
    };
  } else {
    return {
      category: 'high',
      summary: `Elevated reading (${glucoseInMgDl} mg/dL).`,
      advice: 'Above target range. Monitor closely and follow lifestyle guidelines.',
      isConcerning: true,
      categoryLabelEn: 'High',
      categoryLabelAr: 'مرتفع'
    };
  }
}
