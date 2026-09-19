from datetime import date, datetime, time
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session
from database import get_db
from models.event import Event
from models.user import User
from utils import EventType, Feedback, Reason

router = APIRouter(prefix="/events", tags=["events"])

class EventCreate(BaseModel):
    user_id: str
    event_type: EventType
    poi_id: int | None = None
    reason: Reason | None = None
    lat: float | None = None
    lon: float | None = None


class FeedbackUpdate(BaseModel):
    feedback: Feedback | None = None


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


@router.get("/stats")
def get_stats(
    category: str | None = Query(None, description="Filter by POI category"),
    start_date: date | None = Query(None, description="Include events from this date (inclusive)"),
    end_date: date | None = Query(None, description="Include events up to this date (inclusive)"),
    lat: float | None = Query(None, description="Area filter: center latitude"),
    lon: float | None = Query(None, description="Area filter: center longitude"),
    radius: float = Query(1000, description="Area filter: radius in meters around lat/lon"),
    db: Session = Depends(get_db),
):
    """
    Aggregated stats over contextual events, for the analytics dashboard.
    category/start_date/end_date/lat+lon+radius are all optional filters.
    """
    start_ts = datetime.combine(start_date, time.min) if start_date else None
    end_ts = datetime.combine(end_date, time.max) if end_date else None
    area_lat = lat if (lat is not None and lon is not None) else None
    area_lon = lon if (lat is not None and lon is not None) else None

    params = {
        "category": category,
        "start_ts": start_ts,
        "end_ts": end_ts,
        "lat": area_lat,
        "lon": area_lon,
        "radius": radius,
    }

    common_filters = """
        (:start_ts IS NULL OR e.timestamp >= :start_ts)
        AND (:end_ts IS NULL OR e.timestamp <= :end_ts)
        AND (
            :lat IS NULL
            OR (e.lat IS NOT NULL AND e.lon IS NOT NULL
                AND ST_DWithin(
                    ST_MakePoint(e.lon, e.lat)::geography,
                    ST_MakePoint(:lon, :lat)::geography,
                    :radius
                ))
        )
    """
    category_filter = "AND (:category IS NULL OR p.category = :category)"

    totals_query = text(f"""
        SELECT
            COUNT(*) AS total_events,
            COUNT(*) FILTER (WHERE e.event_type = 'suggestion_shown') AS total_suggestions,
            COUNT(*) FILTER (WHERE e.event_type = 'poi_selected') AS total_selections
        FROM events e
        LEFT JOIN poi p ON e.poi_id = p.id
        WHERE {common_filters}
        {category_filter}
    """)
    totals = dict(db.execute(totals_query, params).mappings().first())

    top_pois_query = text(f"""
        SELECT p.id, p.name, p.category, COUNT(*) AS count
        FROM events e
        JOIN poi p ON e.poi_id = p.id
        WHERE e.event_type = 'poi_selected' AND {common_filters}
        {category_filter}
        GROUP BY p.id, p.name, p.category
        ORDER BY count DESC
        LIMIT 10
    """)
    top_pois = [dict(r) for r in db.execute(top_pois_query, params).mappings().all()]

    by_category_query = text(f"""
        SELECT p.category, COUNT(*) AS count
        FROM events e
        JOIN poi p ON e.poi_id = p.id
        WHERE {common_filters}
        GROUP BY p.category
        ORDER BY count DESC
    """)
    by_category = [dict(r) for r in db.execute(by_category_query, params).mappings().all()]

    by_reason_query = text(f"""
        SELECT e.reason, COUNT(*) AS count
        FROM events e
        LEFT JOIN poi p ON e.poi_id = p.id
        WHERE e.reason IS NOT NULL AND {common_filters}
        {category_filter}
        GROUP BY e.reason
        ORDER BY count DESC
    """)
    by_reason = [dict(r) for r in db.execute(by_reason_query, params).mappings().all()]

    timeline_query = text(f"""
        SELECT DATE(e.timestamp) AS day, COUNT(*) AS count
        FROM events e
        LEFT JOIN poi p ON e.poi_id = p.id
        WHERE {common_filters}
        {category_filter}
        GROUP BY DATE(e.timestamp)
        ORDER BY day
    """)
    timeline = [dict(r) for r in db.execute(timeline_query, params).mappings().all()]

    return {
        **totals,
        "top_pois": top_pois,
        "by_category": by_category,
        "by_reason": by_reason,
        "timeline": timeline,
    }


@router.get("/heatmap")
def get_heatmap_points(
    category: str | None = Query(None, description="Filter by POI category"),
    event_type: EventType | None = Query(None, description="Filter by event type"),
    start_date: date | None = Query(None, description="Include events from this date (inclusive)"),
    end_date: date | None = Query(None, description="Include events up to this date (inclusive)"),
    db: Session = Depends(get_db),
):
    """
    Raw located events (lat/lon), for a spatial heatmap of where suggestions are
    generated / POIs get selected. Points without a location are excluded.
    """
    start_ts = datetime.combine(start_date, time.min) if start_date else None
    end_ts = datetime.combine(end_date, time.max) if end_date else None

    query = text("""
        SELECT e.lat, e.lon
        FROM events e
        LEFT JOIN poi p ON e.poi_id = p.id
        WHERE e.lat IS NOT NULL AND e.lon IS NOT NULL
          AND (:event_type IS NULL OR e.event_type = :event_type)
          AND (:category IS NULL OR p.category = :category)
          AND (:start_ts IS NULL OR e.timestamp >= :start_ts)
          AND (:end_ts IS NULL OR e.timestamp <= :end_ts)
        LIMIT 5000
    """)
    rows = db.execute(
        query,
        {
            "event_type": event_type,
            "category": category,
            "start_ts": start_ts,
            "end_ts": end_ts,
        },
    ).mappings().all()
    return [dict(r) for r in rows]


@router.get("/user/{user_id}")
def get_user_history(
    user_id: str,
    limit: int = Query(200, description="Max number of events to return, most recent first"),
    db: Session = Depends(get_db),
):
    query = text("""
        SELECT e.id, e.event_type, e.poi_id, p.name AS poi_name, p.category AS poi_category,
               e.reason, e.lat, e.lon, e.feedback, e.timestamp
        FROM events e
        LEFT JOIN poi p ON e.poi_id = p.id
        WHERE e.user_id = :user_id
        ORDER BY e.timestamp DESC
        LIMIT :limit
    """)
    rows = db.execute(query, {"user_id": user_id, "limit": limit}).mappings().all()
    return [dict(r) for r in rows]


@router.put("/{event_id}/feedback")
def set_event_feedback(event_id: int, payload: FeedbackUpdate, db: Session = Depends(get_db)):
    event = db.query(Event).filter(Event.id == event_id).first()
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    event.feedback = payload.feedback
    db.commit()
    return {"id": event.id, "feedback": event.feedback}