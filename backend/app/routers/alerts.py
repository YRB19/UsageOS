from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.auth import require_dashboard_auth
from app.database import get_sync_db
from app.models import Account, NotificationLog

router = APIRouter(
    prefix="/api/v1/alerts",
    tags=["alerts"],
    dependencies=[Depends(require_dashboard_auth)],
)


class AlertOut(BaseModel):
    id: str
    account_id: str
    account_name: str
    account_color: str
    limit_type: str
    notification_type: str
    resets_at: datetime
    notified_at: datetime
    minutes_before: int


class AlertStats(BaseModel):
    last_24h: int
    last_30d: int


@router.get("", response_model=list[AlertOut])
async def list_alerts(
    limit: int = 50,
    account_id: Optional[str] = None,
    db: Session = Depends(get_sync_db),
):
    limit = max(1, min(limit, 500))
    query = (
        db.query(NotificationLog, Account)
        .join(Account, Account.id == NotificationLog.account_id)
        .order_by(NotificationLog.notified_at.desc())
    )
    if account_id:
        query = query.filter(NotificationLog.account_id == account_id)
    out = []
    for log, account in query.limit(limit).all():
        delta = (log.resets_at - log.notified_at).total_seconds() if log.notified_at else 0
        out.append(
            AlertOut(
                id=str(log.id),
                account_id=str(account.id),
                account_name=account.nickname or account.email or "Unknown account",
                account_color=account.color,
                limit_type=log.limit_type,
                notification_type=log.notification_type,
                resets_at=log.resets_at,
                notified_at=log.notified_at,
                minutes_before=max(0, round(delta / 60)),
            )
        )
    return out


@router.get("/stats", response_model=AlertStats)
async def alert_stats(db: Session = Depends(get_sync_db)):
    now = datetime.now(timezone.utc)

    def count_since(delta: timedelta) -> int:
        return (
            db.query(func.count(NotificationLog.id))
            .filter(NotificationLog.notified_at >= now - delta)
            .scalar()
            or 0
        )

    return {"last_24h": count_since(timedelta(hours=24)), "last_30d": count_since(timedelta(days=30))}
