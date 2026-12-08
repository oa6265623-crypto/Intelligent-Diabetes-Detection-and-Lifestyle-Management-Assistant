from pydantic import BaseModel, Field
from typing import Optional, Dict, Any
from datetime import datetime

class ReadingCreate(BaseModel):
    glucose_value: float = Field(..., gt=15, lt=800)
    glucose_unit: str = "mg/dL"
    measurement_timing: str # fasting, before_meal, after_meal, bedtime, random
    recorded_at: Optional[datetime] = None
    weight: Optional[float] = None
    sleep_hours: Optional[float] = None
    stress_level: Optional[str] = None
    notes: Optional[str] = None

class ReadingUpdate(BaseModel):
    glucose_value: Optional[float] = None
    measurement_timing: Optional[str] = None
    notes: Optional[str] = None

class ReadingResponse(BaseModel):
    id: str
    user_id: str
    glucose_value: float
    glucose_unit: str
    measurement_timing: str
    recorded_at: datetime
    weight: Optional[float] = None
    sleep_hours: Optional[float] = None
    stress_level: Optional[str] = None
    notes: Optional[str] = None
    interpretation: Dict[str, Any]
    created_at: datetime

    class Config:
        from_attributes = True
