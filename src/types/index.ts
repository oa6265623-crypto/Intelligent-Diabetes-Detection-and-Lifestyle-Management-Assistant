export type Language = 'en' | 'ar';

export type UserRole = 'user' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  age: number;
  height: number; // in cm
  weight: number; // in kg
  familyHistory: boolean;
  physicalActivity: 'sedentary' | 'light' | 'moderate' | 'active';
  smokingStatus?: 'never' | 'former' | 'current';
  preferredLanguage: Language;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export type GlucoseUnit = 'mg/dL' | 'mmol/L';

export type MeasurementTiming = 
  | 'fasting' 
  | 'before_meal' 
  | 'after_meal' 
  | 'bedtime' 
  | 'random';

export type ReadingCategory = 
  | 'hypoglycemia' 
  | 'normal' 
  | 'elevated' 
  | 'high' 
  | 'critical_high';

export interface Reading {
  id: string;
  userId: string;
  glucoseValue: number; // Stored in mg/dL internally for consistency
  displayUnit: GlucoseUnit;
  measurementTiming: MeasurementTiming;
  recordedAt: string;
  weight?: number;
  sleepHours?: number;
  stressLevel?: 'low' | 'moderate' | 'high';
  notes?: string;
  interpretation: {
    category: ReadingCategory;
    summary: string;
    advice: string;
    isConcerning: boolean;
  };
  createdAt: string;
}

export interface RiskAssessment {
  id: string;
  userId: string;
  modelVersion: string;
  predictionMode: 'trained_model' | 'demonstration';
  probability: number; // 0 to 1
  riskCategory: 'low' | 'moderate' | 'high';
  clinicalStatus?: 'normal' | 'prediabetic' | 'diabetic';
  clinicalAlertAr?: string;
  clinicalAlertEn?: string;
  assessmentTimestamp: string;
  featuresUsed: {
    age: number;
    bmi: number;
    familyHistory: boolean;
    physicalActivity: string;
    systolicBP?: number;
    fastingGlucose?: number;
    hba1c?: number;
  };
  factorsExplanation: string[];
  recommendations: string[];
  disclaimer: string;
}

export interface MealRecommendation {
  id: string;
  category: 'breakfast' | 'lunch' | 'dinner';
  titleEn: string;
  titleAr: string;
  ingredientsEn: string[];
  ingredientsAr: string[];
  descriptionEn: string;
  descriptionAr: string;
  portionReminderEn: string;
  portionReminderAr: string;
  alternativesEn: string;
  alternativesAr: string;
  glycemicIndex: 'low' | 'moderate';
  culturalNoteEn?: string;
  culturalNoteAr?: string;
}

export interface HealthArticle {
  id: string;
  titleEn: string;
  titleAr: string;
  category: 'glucose' | 'lifestyle' | 'nutrition' | 'activity' | 'stress_sleep' | 'medical_guidance';
  categoryLabelEn: string;
  categoryLabelAr: string;
  summaryEn: string;
  summaryAr: string;
  contentEn: string;
  contentAr: string;
  author: string;
  sourceAttribution: string;
  readTimeMinutes: number;
  publishedStatus: 'published' | 'draft';
  createdAt: string;
  updatedAt: string;
}

export interface DailyTip {
  id: string;
  contentEn: string;
  contentAr: string;
  category: string;
  activeStatus: boolean;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  isEmergencyAlert?: boolean;
  quickActions?: { label: string; action: string }[];
}

export interface EmergencyActionFlow {
  id: string;
  condition: 'severe_low' | 'severe_high' | 'general_warning';
  titleEn: string;
  titleAr: string;
  symptomsEn: string[];
  symptomsAr: string[];
  immediateStepsEn: string[];
  immediateStepsAr: string[];
  warningsEn: string[];
  warningsAr: string[];
  whenToCallAmbulanceEn: string;
  whenToCallAmbulanceAr: string;
  configuredEmergencyNumber: string;
}
