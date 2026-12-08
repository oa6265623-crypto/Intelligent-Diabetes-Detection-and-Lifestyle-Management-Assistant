from pydantic import BaseModel, EmailStr, Field
from typing import Optional
from datetime import datetime

class UserBase(BaseModel):
    name: str
    email: EmailStr
    age: int = Field(..., ge=15, le=115)
    height: float = Field(..., ge=80, le=250)
    weight: float = Field(..., ge=25, le=300)
    family_history: bool = False
    physical_activity: str = "moderate"
    smoking_status: Optional[str] = "never"
    preferred_language: str = "en"

class UserCreate(UserBase):
    password: str = Field(..., min_length=8)

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserUpdate(BaseModel):
    name: Optional[str] = None
    age: Optional[int] = None
    height: Optional[float] = None
    weight: Optional[float] = None
    family_history: Optional[bool] = None
    physical_activity: Optional[str] = None
    smoking_status: Optional[str] = None
    preferred_language: Optional[str] = None

class UserResponse(UserBase):
    id: str
    role: str
    email_verified: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse
