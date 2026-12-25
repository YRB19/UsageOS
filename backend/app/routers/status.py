from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.auth import require_dashboard_auth
from app.database import get_sync_db
from app.models import SyncEvent

router = APIRouter(
    prefix="/api/v1/status",
    tags=["status"],
    dependencies=[Depends(require_dashboard_auth)],
)


class ActivityBucket(BaseModel):
    hour: datetime
    count: int


class ActivityOut(BaseModel):
    buckets: list[ActivityBucket]
    last_sync_at: Optional[datetime] = None


@router.get("/activity", response_model=ActivityOut)
async def sync_activity(hours: int = 24, db: Session = Depends(get_sync_db)):
    hours = max(1, min(hours, 168))
    now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    start = now - timedelta(hours=hours - 1)

    hour_col = func.date_trunc("hour", SyncEvent.timestamp)
    rows = (
        db.query(hour_col.label("h"), func.count(SyncEvent.id))
        .filter(SyncEvent.timestamp >= start)
        .group_by(hour_col)
        .all()
    )
    counts = {r[0].astimezone(timezone.utc): r[1] for r in rows}
    buckets = [
        {"hour": start + timedelta(hours=i), "count": counts.get(start + timedelta(hours=i), 0)}
        for i in range(hours)
    ]
    last = db.query(func.max(SyncEvent.timestamp)).scalar()
    return {"buckets": buckets, "last_sync_at": last}
