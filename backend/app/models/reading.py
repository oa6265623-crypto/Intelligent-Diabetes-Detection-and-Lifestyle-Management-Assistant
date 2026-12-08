from sqlalchemy import Column, String, Integer, Float, DateTime, ForeignKey, Text, JSON
from sqlalchemy.orm import relationship
from datetime import datetime
import uuid
from app.database.session import Base

class Reading(Base):
    __tablename__ = "readings"

    id = Column(String, primary_key=True, default=lambda: f"rd_{uuid.uuid4().hex[:12]}")
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    glucose_value = Column(Float, nullable=False) # Normalized mg/dL
    glucose_unit = Column(String, default="mg/dL")
    measurement_timing = Column(String, nullable=False) # fasting, before_meal, after_meal, bedtime, random
    recorded_at = Column(DateTime, default=datetime.utcnow, index=True)
    weight = Column(Float, nullable=True)
    sleep_hours = Column(Float, nullable=True)
    stress_level = Column(String, nullable=True)
    notes = Column(Text, nullable=True)
    interpretation = Column(JSON, nullable=False) # category, summary, advice, isConcerning
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationship
    user = relationship("User", back_populates="readings")
