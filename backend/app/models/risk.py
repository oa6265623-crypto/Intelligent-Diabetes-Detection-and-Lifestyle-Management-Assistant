from sqlalchemy import Column, String, Float, DateTime, ForeignKey, JSON
from sqlalchemy.orm import relationship
from datetime import datetime
import uuid
from app.database.session import Base

class RiskAssessment(Base):
    __tablename__ = "risk_assessments"

    id = Column(String, primary_key=True, default=lambda: f"risk_{uuid.uuid4().hex[:12]}")
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    model_version = Column(String, default="Random Forest v1.4.2 (scikit-learn)")
    prediction_mode = Column(String, default="trained_model") # trained_model, demonstration
    probability = Column(Float, nullable=False)
    risk_category = Column(String, nullable=False) # low, moderate, high
    assessment_timestamp = Column(DateTime, default=datetime.utcnow)
    features_used = Column(JSON, nullable=False)
    factors_explanation = Column(JSON, nullable=False)
    recommendations = Column(JSON, nullable=False)
    disclaimer = Column(String, nullable=False)

    # Relationship
    user = relationship("User", back_populates="risk_assessments")
