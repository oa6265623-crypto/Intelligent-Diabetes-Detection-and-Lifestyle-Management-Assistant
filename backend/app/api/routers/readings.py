from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime
from app.database.session import get_db
from app.models.user import User
from app.models.reading import Reading
from app.schemas.reading import ReadingCreate, ReadingUpdate, ReadingResponse
from app.api.deps import get_current_user

router = APIRouter(prefix="/readings", tags=["Readings"])

def calculate_reading_interpretation(glucose_val_mgdl: float, timing: str) -> dict:
    if glucose_val_mgdl < 70:
        return {
            "category": "hypoglycemia",
            "summary": f"Blood glucose ({glucose_val_mgdl:.0f} mg/dL) is below normal (<70 mg/dL).",
            "advice": "Promptly follow the Rule of 15: consume 15g of fast carbohydrates if awake and able to swallow.",
            "isConcerning": True
        }
    if glucose_val_mgdl >= 250:
        return {
            "category": "critical_high",
            "summary": f"Significantly elevated glucose level ({glucose_val_mgdl:.0f} mg/dL).",
            "advice": "Stay hydrated with plain water. Rest and avoid intense exercise. Contact healthcare provider.",
            "isConcerning": True
        }
    if timing in ("fasting", "before_meal"):
        if glucose_val_mgdl <= 99:
            return {
                "category": "normal",
                "summary": f"Normal fasting range ({glucose_val_mgdl:.0f} mg/dL).",
                "advice": "Optimal baseline metabolic stability.",
                "isConcerning": False
            }
        elif glucose_val_mgdl <= 125:
            return {
                "category": "elevated",
                "summary": f"Impaired fasting glucose ({glucose_val_mgdl:.0f} mg/dL).",
                "advice": "Pre-diabetic fasting range. Review late-night carbs.",
                "isConcerning": False
            }
        else:
            return {
                "category": "high",
                "summary": f"High fasting glucose ({glucose_val_mgdl:.0f} mg/dL).",
                "advice": "Sustained levels warrant clinical review with your doctor.",
                "isConcerning": True
            }
    # post_meal
    if timing == "after_meal":
        if glucose_val_mgdl <= 140:
            return {
                "category": "normal",
                "summary": f"Normal post-meal response ({glucose_val_mgdl:.0f} mg/dL).",
                "advice": "Good post-prandial glycemic clearance.",
                "isConcerning": False
            }
        elif glucose_val_mgdl <= 199:
            return {
                "category": "elevated",
                "summary": f"Elevated post-meal reading ({glucose_val_mgdl:.0f} mg/dL).",
                "advice": "Consider pairing future meals with extra fiber and light walking.",
                "isConcerning": False
            }
        else:
            return {
                "category": "high",
                "summary": f"High post-meal glucose spike ({glucose_val_mgdl:.0f} mg/dL).",
                "advice": "Keep well hydrated and review with care team.",
                "isConcerning": True
            }
    # random / bedtime
    if glucose_val_mgdl <= 140:
        return {
            "category": "normal",
            "summary": f"Standard baseline level ({glucose_val_mgdl:.0f} mg/dL).",
            "advice": "Stable glucose clearance.",
            "isConcerning": False
        }
    else:
        return {
            "category": "elevated",
            "summary": f"Elevated baseline reading ({glucose_val_mgdl:.0f} mg/dL).",
            "advice": "Monitor trends and follow whole-food dietary guidelines.",
            "isConcerning": False
        }

@router.post("", response_model=ReadingResponse)
def create_reading(
    reading_in: ReadingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Convert mmol/L to mg/dL if needed
    val_mgdl = reading_in.glucose_value
    if reading_in.glucose_unit == "mmol/L":
        val_mgdl = round(reading_in.glucose_value * 18.0182, 1)

    interpretation = calculate_reading_interpretation(val_mgdl, reading_in.measurement_timing)

    new_reading = Reading(
        user_id=current_user.id,
        glucose_value=val_mgdl,
        glucose_unit=reading_in.glucose_unit,
        measurement_timing=reading_in.measurement_timing,
        recorded_at=reading_in.recorded_at or datetime.utcnow(),
        weight=reading_in.weight,
        sleep_hours=reading_in.sleep_hours,
        stress_level=reading_in.stress_level,
        notes=reading_in.notes,
        interpretation=interpretation
    )
    db.add(new_reading)
    db.commit()
    db.refresh(new_reading)
    return new_reading

@router.get("", response_model=List[ReadingResponse])
def get_user_readings(
    skip: int = 0,
    limit: int = 100,
    timing: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(Reading).filter(Reading.user_id == current_user.id)
    if timing:
        query = query.filter(Reading.measurement_timing == timing)
    return query.order_by(Reading.recorded_at.desc()).offset(skip).limit(limit).all()

@router.get("/{reading_id}", response_model=ReadingResponse)
def get_reading(
    reading_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    reading = db.query(Reading).filter(Reading.id == reading_id).first()
    if not reading:
        raise HTTPException(status_code=404, detail="Reading record not found.")
    if reading.user_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Unauthorized access to this health record.")
    return reading

@router.delete("/{reading_id}")
def delete_reading(
    reading_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    reading = db.query(Reading).filter(Reading.id == reading_id).first()
    if not reading:
        raise HTTPException(status_code=404, detail="Reading not found.")
    if reading.user_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Unauthorized.")
    db.delete(reading)
    db.commit()
    return {"message": "Reading deleted successfully."}
