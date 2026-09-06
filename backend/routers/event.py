from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from database import get_db
from models.event import Event
from models.user import User
from utils import EventType, Reason

router = APIRouter(prefix="/events", tags=["events"])

class EventCreate(BaseModel):
    user_id: int
    event_type: EventType
    poi_id: int | None = None
    reason: Reason | None = None
    lat: float | None = None
    lon: float | None = None


@router.post("/")
def create_event(payload: EventCreate, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == payload.user_id).first()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")

    event = Event(
        user_id=payload.user_id,
        event_type=payload.event_type,
        poi_id=payload.poi_id,
        reason=payload.reason,
        lat=payload.lat,
        lon=payload.lon,
    )
    db.add(event)
    db.commit()
    db.refresh(event)
    return {"id": event.id}


@router.get("/user/{user_id}")
def get_user_history(user_id: int, db: Session = Depends(get_db)):
    events = (
        db.query(Event)
        .filter(Event.user_id == user_id)
        .order_by(Event.timestamp.desc())
        .all()
    )
    return [
        {
            "id": e.id,
            "event_type": e.event_type,
            "poi_id": e.poi_id,
            "reason": e.reason,
            "lat": e.lat,
            "lon": e.lon,
            "timestamp": e.timestamp,
        }
        for e in events
    ]