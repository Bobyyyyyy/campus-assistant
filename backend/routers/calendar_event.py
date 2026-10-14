from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session
from database import get_db
from models.calendar_event import CalendarEvent
from models.poi import POI
from models.user import User

router = APIRouter(prefix="/calendar", tags=["calendar"])

class CalendarEventCreate(BaseModel):
    user_id: str
    title: str
    room: str | None = None
    poi_id: int | None = None
    start_time: datetime
    end_time: datetime | None = None


@router.post("/")
def create_event(payload: CalendarEventCreate, db: Session = Depends(get_db)):
    """Add an event to the agenda of a user, optionally linked to a PoI."""
    user = db.query(User).filter(User.id == payload.user_id).first()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")

    if payload.poi_id is not None and db.query(POI).filter(POI.id == payload.poi_id).first() is None:
        raise HTTPException(status_code=404, detail="POI not found")

    event = CalendarEvent(
        user_id=payload.user_id,
        title=payload.title,
        room=payload.room,
        poi_id=payload.poi_id,
        start_time=payload.start_time,
        end_time=payload.end_time,
    )
    db.add(event)
    db.commit()
    db.refresh(event)
    return {"id": event.id}


@router.delete("/{event_id}")
def delete_event(event_id: int, db: Session = Depends(get_db)):
    """Remove an event from the agenda."""
    event = db.query(CalendarEvent).filter(CalendarEvent.id == event_id).first()
    if event is None:
        raise HTTPException(status_code=404, detail="Calendar event not found")
    db.delete(event)
    db.commit()
    return {"ok": True}


@router.get("/user/{user_id}")
def list_events(user_id: str, db: Session = Depends(get_db)):
    """All the events of a user, ordered by start time, with the name and category of the linked PoI."""
    query = text("""
        SELECT c.id, c.title, c.room, c.poi_id, p.name AS poi_name, p.category AS poi_category,
               c.start_time, c.end_time
        FROM calendar_events c
        LEFT JOIN poi p ON c.poi_id = p.id
        WHERE c.user_id = :user_id
        ORDER BY c.start_time ASC
    """)
    rows = db.execute(query, {"user_id": user_id}).mappings().all()
    return [dict(r) for r in rows]


@router.get("/user/{user_id}/next")
def next_event(user_id: str, db: Session = Depends(get_db)):
    """Return the user's next upcoming event, including the building's
    coordinates
    """
    query = text("""
        SELECT c.id, c.title, c.room, c.poi_id,
               c.start_time, c.end_time,
               p.name AS poi_name, p.category AS poi_category,
               ST_Y(p.geom::geometry) AS lat,
               ST_X(p.geom::geometry) AS lon
        FROM calendar_events c
        LEFT JOIN poi p ON c.poi_id = p.id
        WHERE c.user_id = :user_id
          AND c.start_time > :now
        ORDER BY c.start_time ASC
        LIMIT 1
    """)
    row = db.execute(query, {"user_id": user_id, "now": datetime.now()}).mappings().first()
    if row is None:
        return None
    return dict(row)
