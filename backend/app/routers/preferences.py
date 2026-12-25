from typing import Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.auth import require_dashboard_auth
from app.database import get_sync_db
from app.preferences import get_preferences, save_preferences

router = APIRouter(
    prefix="/api/v1/settings",
    tags=["settings"],
    dependencies=[Depends(require_dashboard_auth)],
)


class PreferencesOut(BaseModel):
    notify_minutes_before: int
    notify_session: bool
    notify_weekly: bool
    default_telegram_chat_id: str


class PreferencesPatch(BaseModel):
    notify_minutes_before: Optional[int] = Field(default=None, ge=1, le=120)
    notify_session: Optional[bool] = None
    notify_weekly: Optional[bool] = None
    default_telegram_chat_id: Optional[str] = Field(default=None, max_length=64)


@router.get("", response_model=PreferencesOut)
async def read_preferences(db: Session = Depends(get_sync_db)):
    return get_preferences(db)


@router.patch("", response_model=PreferencesOut)
async def update_preferences(patch: PreferencesPatch, db: Session = Depends(get_sync_db)):
    changes = patch.model_dump(exclude_unset=True, exclude_none=True)
    if "default_telegram_chat_id" in changes:
        changes["default_telegram_chat_id"] = changes["default_telegram_chat_id"].strip()
    return save_preferences(db, changes)
