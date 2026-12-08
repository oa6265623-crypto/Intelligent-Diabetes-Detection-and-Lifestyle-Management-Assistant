from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime

class RiskAssessmentInput(BaseModel):
    age: int = Field(..., ge=18, le=105)
    bmi: float = Field(..., ge=12.0, le=65.0)
    family_history: bool
    physical_activity: str
    systolic_bp: Optional[float] = None
    fasting_glucose: Optional[float] = None

class RiskAssessmentResponse(BaseModel):
    id: str
    user_id: str
    model_version: str
    prediction_mode: str
    probability: float
    risk_category: str
    assessment_timestamp: datetime
    features_used: Dict[str, Any]
    factors_explanation: List[str]
    recommendations: List[str]
    disclaimer: str

    class Config:
        from_attributes = True
