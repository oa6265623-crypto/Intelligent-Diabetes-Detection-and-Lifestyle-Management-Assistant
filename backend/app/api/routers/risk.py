from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime
from app.database.session import get_db
from app.models.user import User
from app.models.risk import RiskAssessment
from app.schemas.risk import RiskAssessmentInput, RiskAssessmentResponse
from app.ml.predict import predictor
from app.api.deps import get_current_user

router = APIRouter(prefix="/risk-assessment", tags=["Risk Assessment"])

@router.post("", response_model=RiskAssessmentResponse)
def evaluate_risk(
    risk_in: RiskAssessmentInput,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    features = {
        'age': risk_in.age,
        'bmi': risk_in.bmi,
        'family_history': risk_in.family_history,
        'physical_activity': risk_in.physical_activity,
        'systolic_bp': risk_in.systolic_bp,
        'fasting_glucose': risk_in.fasting_glucose
    }

    prob, category, mode, factors, recs = predictor.predict(features)

    assessment = RiskAssessment(
        user_id=current_user.id,
        model_version="Random Forest v1.4.2 (scikit-learn)",
        prediction_mode=mode,
        probability=prob,
        risk_category=category,
        assessment_timestamp=datetime.utcnow(),
        features_used=features,
        factors_explanation=factors,
        recommendations=recs,
        disclaimer="Non-Diagnostic Educational Tool: Risk probability is an algorithmic estimation based on statistical regression on standard population datasets."
    )
    db.add(assessment)
    db.commit()
    db.refresh(assessment)
    return assessment

@router.get("/history", response_model=List[RiskAssessmentResponse])
def get_risk_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return db.query(RiskAssessment).filter(RiskAssessment.user_id == current_user.id).order_by(RiskAssessment.assessment_timestamp.desc()).all()
