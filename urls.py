from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session
from typing import List
import secrets
from datetime import datetime, timedelta

from ..database import get_db
from ..models import URL, Click, User
from ..schemas import URLCreate, URLResponse, ClickDetail, URLStats
from ..auth import get_current_user

router = APIRouter(prefix="/urls", tags=["urls"])

def generate_short_code(length: int = 6) -> str:
    """Generate a random short code"""
    while True:
        code = secrets.token_urlsafe(length)[:length]
        # Check if code exists
        db = next(get_db())
        existing = db.query(URL).filter(URL.short_code == code, URL.is_active == True).first()
        db.close()
        if not existing:
            return code

@router.post("/", response_model=URLResponse, status_code=status.HTTP_201_CREATED)
def create_url(
    url_data: URLCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Generate short code
    short_code = url_data.custom_code or generate_short_code()
    
    # Check if custom code already exists
    if url_data.custom_code:
        existing = db.query(URL).filter(URL.short_code == short_code, URL.is_active == True).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Short code already in use"
            )
    
    # Calculate expiry if provided
    expires_at = None
    if url_data.expires_in_days:
        expires_at = datetime.utcnow() + timedelta(days=url_data.expires_in_days)
    
    # Create URL
    url = URL(
        short_code=short_code,
        original_url=url_data.original_url,
        user_id=current_user.id,
        expires_at=expires_at
    )
    db.add(url)
    db.commit()
    db.refresh(url)
    
    return url

@router.get("/", response_model=List[URLResponse])
def list_urls(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    urls = db.query(URL).filter(URL.user_id == current_user.id).order_by(URL.created_at.desc()).all()
    return urls

@router.get("/{url_id}", response_model=URLResponse)
def get_url(
    url_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    url = db.query(URL).filter(URL.id == url_id, URL.user_id == current_user.id).first()
    if not url:
        raise HTTPException(status_code=404, detail="URL not found")
    return url

@router.delete("/{url_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_url(
    url_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    url = db.query(URL).filter(URL.id == url_id, URL.user_id == current_user.id).first()
    if not url:
        raise HTTPException(status_code=404, detail="URL not found")
    
    url.is_active = False
    db.commit()
    return None

@router.get("/{url_id}/stats", response_model=URLStats)
def get_url_stats(
    url_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    url = db.query(URL).filter(URL.id == url_id, URL.user_id == current_user.id).first()
    if not url:
        raise HTTPException(status_code=404, detail="URL not found")
    
    clicks = db.query(Click).filter(Click.url_id == url.id).order_by(Click.timestamp.desc()).all()
    
    # Group clicks by day
    clicks_by_day = {}
    for click in clicks:
        day = click.timestamp.strftime("%Y-%m-%d")
        clicks_by_day[day] = clicks_by_day.get(day, 0) + 1
    
    return {
        "total_clicks": len(clicks),
        "clicks_by_day": clicks_by_day,
        "recent_clicks": [
            {
                "id": c.id,
                "timestamp": c.timestamp,
                "ip_address": c.ip_address,
                "referrer": c.referrer
            }
            for c in clicks[:10]
        ]
    }

# Public redirect endpoint - this one doesn't require auth
@router.get("/s/{short_code}")
def redirect_to_original(
    short_code: str,
    request: Request,
    db: Session = Depends(get_db)
):
    url = db.query(URL).filter(
        URL.short_code == short_code,
        URL.is_active == True
    ).first()
    
    if not url:
        raise HTTPException(status_code=404, detail="Short URL not found")
    
    # Check if URL expired
    if url.expires_at and url.expires_at < datetime.utcnow():
        raise HTTPException(status_code=410, detail="Short URL has expired")
    
    # Record click
    click = Click(
        url_id=url.id,
        ip_address=request.client.host if request.client else None,
        user_agent=request.headers.get("user-agent"),
        referrer=request.headers.get("referer")
    )
    db.add(click)
    
    # Increment click count
    url.click_count += 1
    db.commit()
    
    return RedirectResponse(url.original_url)