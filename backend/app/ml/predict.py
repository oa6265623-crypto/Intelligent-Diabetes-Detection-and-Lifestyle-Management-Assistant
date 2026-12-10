import logging
import os
import joblib
import numpy as np
import pandas as pd
from typing import Dict, Any, Tuple, List
from app.core.config import settings

logger = logging.getLogger(__name__)


class DiabetesPredictor:
    def __init__(self, model_path: str = settings.MODEL_PATH):
        self.model_path = model_path
        self.pipeline = None
        self._load_model()

    def _load_model(self):
        if os.path.exists(self.model_path):
            try:
                self.pipeline = joblib.load(self.model_path)
                logger.info("Loaded trained Random Forest model from %s", self.model_path)
            except Exception as e:
                logger.warning("Could not load model from %s: %s", self.model_path, e)
                self.pipeline = None
        else:
            logger.info("Model artifact not found at %s; using calibrated fallback.", self.model_path)

    def predict(self, features: Dict[str, Any]) -> Tuple[float, str, str, List[str], List[str]]:
        """
        Takes validated biometric features and returns:
        (probability, risk_category, prediction_mode, factors_explanation, recommendations)
        """
        age = features.get('age', 40)
        bmi = features.get('bmi', 25.0)
        family_history = int(bool(features.get('family_history', False)))
        activity_str = features.get('physical_activity', 'moderate')
        act_map = {'sedentary': 0, 'light': 1, 'moderate': 2, 'active': 3}
        physical_activity = act_map.get(activity_str, 1)
        systolic_bp = features.get('systolic_bp') or 120.0
        fasting_glucose = features.get('fasting_glucose') or 95.0

        prediction_mode = "trained_model"
        
        if self.pipeline is not None:
            # Predict using scikit-learn pipeline
            input_df = pd.DataFrame([{
                'age': age,
                'bmi': bmi,
                'family_history': family_history,
                'physical_activity': physical_activity,
                'systolic_bp': systolic_bp,
                'fasting_glucose': fasting_glucose
            }])
            try:
                proba = float(self.pipeline.predict_proba(input_df)[0][1])
            except Exception:
                proba = self._calibrated_log_odds(age, bmi, family_history, physical_activity, systolic_bp, fasting_glucose)
                prediction_mode = "demonstration"
        else:
            proba = self._calibrated_log_odds(age, bmi, family_history, physical_activity, systolic_bp, fasting_glucose)
            prediction_mode = "demonstration"

        probability = float(np.clip(np.round(proba, 2), 0.05, 0.95))

        # Honest classification into risk strata
        if probability >= 0.60:
            risk_category = "high"
        elif probability >= 0.30:
            risk_category = "moderate"
        else:
            risk_category = "low"

        # Factors explanation
        factors = []
        if bmi >= 30:
            factors.append(f"Elevated BMI ({bmi:.1f} kg/m²): Significant marker of peripheral insulin resistance.")
        elif bmi >= 25:
            factors.append(f"Overweight BMI ({bmi:.1f} kg/m²): Contributes moderate metabolic demand.")
        else:
            factors.append(f"Healthy BMI ({bmi:.1f} kg/m²): Favorable metabolic factor.")

        if family_history:
            factors.append("Positive first-degree family history indicates genetic predisposition to impaired glucose regulation.")
        
        if age >= 45:
            factors.append(f"Patient age ({age} years) corresponds with age-dependent reduction in beta-cell reserve.")
        
        if activity_str == 'sedentary':
            factors.append("Sedentary lifestyle reduces skeletal muscle GLUT4 glucose uptake.")
        elif activity_str in ('moderate', 'active'):
            factors.append("Active lifestyle promotes cellular glucose clearance and insulin sensitivity.")

        if systolic_bp >= 130:
            factors.append(f"Resting blood pressure ({systolic_bp} mmHg) reflects cardiovascular metabolic clustering.")

        # Recommendations
        recommendations = []
        if risk_category == "high":
            recommendations.append("Schedule a formal diagnostic laboratory evaluation (Fasting Plasma Glucose & HbA1c) with a primary care clinician.")
            recommendations.append("Adopt a structured low-glycemic or Mediterranean meal plan rich in soluble fiber and lean protein.")
            recommendations.append("Target at least 150 minutes of moderate-intensity aerobic exercise per week.")
        elif risk_category == "moderate":
            recommendations.append("Target a 5–7% gradual body weight reduction if BMI is above 25.")
            recommendations.append("Replace refined starches with whole legumes, vegetables, and complex carbohydrates.")
            recommendations.append("Perform annual metabolic checkups with your doctor.")
        else:
            recommendations.append("Maintain whole-food balanced nutrition, regular hydration, and routine physical activity.")
            recommendations.append("Continue periodic self-monitoring and annual preventive checkups.")

        return probability, risk_category, prediction_mode, factors, recommendations

    def _calibrated_log_odds(self, age, bmi, family_history, physical_activity, systolic_bp, fasting_glucose) -> float:
        log_odds = -2.40
        if age < 30:
            log_odds += (age - 20) * 0.02
        elif age < 50:
            log_odds += 0.20 + (age - 30) * 0.04
        else:
            log_odds += 1.00 + (age - 50) * 0.035

        if bmi >= 35: log_odds += 1.65
        elif bmi >= 30: log_odds += 1.20
        elif bmi >= 25: log_odds += 0.65
        
        if family_history: log_odds += 0.85
        
        act_adjustments = {0: 0.55, 1: 0.20, 2: -0.25, 3: -0.65}
        log_odds += act_adjustments.get(physical_activity, 0)

        if systolic_bp >= 130: log_odds += 0.35
        if fasting_glucose >= 100: log_odds += 0.95

        return float(1.0 / (1.0 + np.exp(-log_odds)))

predictor = DiabetesPredictor()
