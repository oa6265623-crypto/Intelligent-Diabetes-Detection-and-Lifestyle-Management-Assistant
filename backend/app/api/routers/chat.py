from fastapi import APIRouter, Depends
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime
from app.models.user import User
from app.api.deps import get_current_user

router = APIRouter(prefix="/chat", tags=["Bilingual Chatbot"])

class ChatRequest(BaseModel):
    message: str
    language: str = "en"

class ChatResponse(BaseModel):
    id: str
    sender: str
    content: str
    timestamp: datetime
    is_emergency_alert: bool = False
    quick_actions: Optional[List[Dict[str, str]]] = None

@router.post("/message", response_model=ChatResponse)
def handle_chat_message(
    chat_in: ChatRequest,
    current_user: Optional[User] = Depends(get_current_user)
):
    query = chat_in.message.lower().strip()
    is_ar = chat_in.language == "ar"

    if any(k in query for k in ['emergency', 'faint', 'unconscious', 'طوارئ', 'إغماء', 'إسعاف']):
        return ChatResponse(
            id=f"msg_{int(datetime.utcnow().timestamp())}",
            sender="assistant",
            content=(
                "🚨 تنبيه طوارئ فوري: إذا كان الشخص فاقداً للوعي أو غير قادر على البلع، اتصل بالإسعاف فوراً (997 أو 911) ولا تضع أي طعام أو شراب في فمه. إذا كان واعياً، اتبع قاعدة الـ 15 بتناول نصف كوب عصير أو ملعقة سكر في ماء."
                if is_ar else
                "🚨 IMMEDIATE EMERGENCY ALERT: If someone is unconscious, seizing, or unable to swallow, call emergency services (911/997) IMMEDIATELY. Never place liquids or food in an unconscious person's mouth. If awake and experiencing low blood sugar, follow the Rule of 15."
            ),
            timestamp=datetime.utcnow(),
            is_emergency_alert=True,
            quick_actions=[
                {"label": "بروتوكول هبوط السكر" if is_ar else "Low Sugar Protocol", "action": "show_hypo"},
                {"label": "بروتوكول ارتفاع السكر" if is_ar else "High Sugar Protocol", "action": "show_hyper"}
            ]
        )

    # General clinical guidance
    return ChatResponse(
        id=f"msg_{int(datetime.utcnow().timestamp())}",
        sender="assistant",
        content=(
            "أهلاً بك! أنا مساعدك الصحي الذكي. يمكنك الاستفسار عن قراءات سكر الدم، أو إرشادات الطوارئ لحالات الهبوط والارتفاع، أو خيارات الوجبات المتوازنة، أو نصائح التمارين الرياضية."
            if is_ar else
            "Hello! I am your Intelligent Diabetes Assistant. You can ask me about blood glucose readings, safe emergency steps, balanced meal options, or physical exercise recommendations."
        ),
        timestamp=datetime.utcnow(),
        quick_actions=[
            {"label": "إرشادات الطوارئ" if is_ar else "Emergency Safety", "action": "emergency"},
            {"label": "أفكار وجبات" if is_ar else "Meal Ideas", "action": "today_meals"}
        ]
    )
