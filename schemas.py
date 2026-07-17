from pydantic import BaseModel, EmailStr, Field, validator
from typing import Optional
from datetime import datetime

# User schemas
class UserBase(BaseModel):
    email: EmailStr

class UserCreate(UserBase):
    password: str = Field(..., min_length=8)

class UserUpdate(BaseModel):
    password: Optional[str] = Field(None, min_length=8)

class UserResponse(UserBase):
    id: int
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True

# Token schemas
class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    email: Optional[str] = None

# URL schemas
class URLBase(BaseModel):
    original_url: str = Field(..., min_length=1)

    @validator('original_url')
    def validate_url(cls, v):
        if not v.startswith(('http://', 'https://')):
            raise ValueError('URL must start with http:// or https://')
        return v

class URLCreate(URLBase):
    custom_code: Optional[str] = Field(None, min_length=3, max_length=50)
    expires_in_days: Optional[int] = Field(None, ge=1, le=365)

class URLResponse(URLBase):
    id: int
    short_code: str
    created_at: datetime
    expires_at: Optional[datetime]
    click_count: int
    is_active: bool

    class Config:
        from_attributes = True

class URLStats(BaseModel):
    total_clicks: int
    clicks_by_day: dict
    recent_clicks: list

class ClickDetail(BaseModel):
    id: int
    timestamp: datetime
    ip_address: Optional[str]
    user_agent: Optional[str]
    referrer: Optional[str]

# Analytics schemas
class AnalyticsSummary(BaseModel):
    total_urls: int
    total_clicks: int
    top_urls: list