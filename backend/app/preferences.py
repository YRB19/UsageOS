from sqlalchemy.orm import Session

from app.models import Setting

DEFAULTS = {
    "notify_minutes_before": "10",
    "notify_session": "true",
    "notify_weekly": "true",
    "default_telegram_chat_id": "",
}


def get_preferences(db: Session) -> dict:
    rows = db.query(Setting).filter(Setting.key.in_(list(DEFAULTS.keys()))).all()
    raw = {**DEFAULTS, **{r.key: r.value for r in rows}}
    try:
        minutes = int(raw["notify_minutes_before"])
    except ValueError:
        minutes = 10
    return {
        "notify_minutes_before": max(1, min(minutes, 120)),
        "notify_session": raw["notify_session"] == "true",
        "notify_weekly": raw["notify_weekly"] == "true",
        "default_telegram_chat_id": raw["default_telegram_chat_id"] or "",
    }


def save_preferences(db: Session, changes: dict) -> dict:
    for key, value in changes.items():
        if key not in DEFAULTS:
            continue
        if isinstance(value, bool):
            value = "true" if value else "false"
        value = str(value)
        row = db.query(Setting).filter(Setting.key == key).first()
        if row:
            row.value = value
        else:
            db.add(Setting(key=key, value=value))
    db.commit()
    return get_preferences(db)
