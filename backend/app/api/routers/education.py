from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.database.session import get_db
from app.models.content import Article, DailyTip

router = APIRouter(prefix="/education", tags=["Health Education"])

@router.get("/articles")
def list_articles(db: Session = Depends(get_db)):
    return db.query(Article).filter(Article.published_status == "published").all()

@router.get("/articles/{article_id}")
def get_article(article_id: str, db: Session = Depends(get_db)):
    art = db.query(Article).filter(Article.id == article_id).first()
    if not art:
        raise HTTPException(status_code=404, detail="Article not found.")
    return art

@router.get("/tips/daily")
def get_daily_tip(db: Session = Depends(get_db)):
    tip = db.query(DailyTip).filter(DailyTip.active_status == True).first()
    if not tip:
        return {
            "content_en": "Pair your complex carbohydrates with dietary fiber and lean proteins to blunt rapid post-prandial glucose excursions.",
            "content_ar": "احرص على تناول الألياف والبروتين مع النشويات لتخفيف ارتفاع السكر بعد الوجبة."
        }
    return tip
