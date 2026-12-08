from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from app.database.session import get_db
from app.models.user import User
from app.models.reading import Reading
from app.models.risk import RiskAssessment
from app.schemas.user import UserResponse
from app.api.deps import get_current_active_admin
from app.core.config import settings

router = APIRouter(prefix="/admin", tags=["Administration"])

@router.get("/users", response_model=List[UserResponse])
def get_all_users(
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_active_admin)
):
    return db.query(User).order_by(User.created_at.desc()).all()

@router.put("/users/{user_id}/role")
def update_user_role(
    user_id: str,
    role: str,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_active_admin)
):
    if role not in ("user", "admin"):
        raise HTTPException(status_code=400, detail="Invalid role specified.")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    user.role = role
    db.commit()
    return {"message": f"User role updated to {role}."}

@router.delete("/users/{user_id}")
def delete_user(
    user_id: str,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_active_admin)
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    db.delete(user)
    db.commit()
    return {"message": "User and associated records deleted."}

@router.get("/stats")
def get_admin_stats(
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_active_admin)
):
    total_users = db.query(User).count()
    total_readings = db.query(Reading).count()
    total_assessments = db.query(RiskAssessment).count()
    return {
        "total_users": total_users,
        "total_readings": total_readings,
        "total_risk_assessments": total_assessments,
        "model_artifact": settings.MODEL_PATH
    }
