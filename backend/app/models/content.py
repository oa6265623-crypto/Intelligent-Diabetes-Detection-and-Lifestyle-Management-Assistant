from sqlalchemy import Column, String, Integer, DateTime, Text, Boolean
from datetime import datetime
import uuid
from app.database.session import Base

class Article(Base):
    __tablename__ = "articles"

    id = Column(String, primary_key=True, default=lambda: f"art_{uuid.uuid4().hex[:12]}")
    title_en = Column(String, nullable=False)
    title_ar = Column(String, nullable=False)
    category = Column(String, nullable=False)
    category_label_en = Column(String, nullable=False)
    category_label_ar = Column(String, nullable=False)
    summary_en = Column(Text, nullable=False)
    summary_ar = Column(Text, nullable=False)
    content_en = Column(Text, nullable=False)
    content_ar = Column(Text, nullable=False)
    author = Column(String, nullable=False)
    source_attribution = Column(String, nullable=False)
    read_time_minutes = Column(Integer, default=5)
    published_status = Column(String, default="published")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class DailyTip(Base):
    __tablename__ = "daily_tips"

    id = Column(String, primary_key=True, default=lambda: f"tip_{uuid.uuid4().hex[:12]}")
    content_en = Column(Text, nullable=False)
    content_ar = Column(Text, nullable=False)
    category = Column(String, default="Metabolic Health")
    active_status = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
