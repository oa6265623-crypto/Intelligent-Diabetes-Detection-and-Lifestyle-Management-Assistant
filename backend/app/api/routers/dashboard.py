from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from app.database.session import get_db
from app.models.user import User
from app.models.reading import Reading
from app.models.risk import RiskAssessment
from app.api.deps import get_current_user

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

@router.get("/summary")
def get_dashboard_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    readings = db.query(Reading).filter(Reading.user_id == current_user.id).order_by(Reading.recorded_at.desc()).all()
    latest_reading = readings[0] if readings else None
    
    latest_risk = db.query(RiskAssessment).filter(RiskAssessment.user_id == current_user.id).order_by(RiskAssessment.assessment_timestamp.desc()).first()

    today_str = datetime.utcnow().strftime("%Y-%m-%d")
    logged_today = any(r.recorded_at.strftime("%Y-%m-%d") == today_str for r in readings) if readings else False

    # 7-day average
    seven_days_ago = datetime.utcnow() - timedelta(days=7)
    recent_readings = [r for r in readings if r.recorded_at >= seven_days_ago]
    avg_7_days = round(sum(r.glucose_value for r in recent_readings) / len(recent_readings), 1) if recent_readings else None

    return {
        "latest_reading": latest_reading,
        "latest_risk": latest_risk,
        "total_readings": len(readings),
        "logged_today": logged_today,
        "average_7_days": avg_7_days
    }
