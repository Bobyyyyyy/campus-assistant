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
    geofence_id: int | None = Query(None, description="Area filter: id of a geofence (circle or polygon), used instead of lat/lon/radius"),
    db: Session = Depends(get_db),
):
    """
    Aggregated stats over contextual events, for the analytics dashboard.
    category/start_date/end_date and the area (lat+lon+radius or geofence_id) are all optional filters.
    When an area is given, area_comparison tells how many located events are inside and outside it.
    """
    start_ts = datetime.combine(start_date, time.min) if start_date else None
    end_ts = datetime.combine(end_date, time.max) if end_date else None
    # A geofence replaces the circle given by lat/lon/radius
    area_lat = lat if (lat is not None and lon is not None and geofence_id is None) else None
    area_lon = lon if (lat is not None and lon is not None and geofence_id is None) else None

    params = {
        "category": category,
        "start_ts": start_ts,
        "end_ts": end_ts,
        "lat": area_lat,
        "lon": area_lon,
        "radius": radius,
        "geofence_id": geofence_id,
    }

    date_filters = """
        (:start_ts IS NULL OR e.timestamp >= :start_ts)
        AND (:end_ts IS NULL OR e.timestamp <= :end_ts)
    """
    area_filter = f"""
        CASE
            WHEN :geofence_id IS NOT NULL THEN (
                e.lat IS NOT NULL AND e.lon IS NOT NULL
                AND EXISTS (
                    SELECT 1 FROM geofences g
                    WHERE g.id = :geofence_id
                      AND ST_Covers(g.geom, ST_SetSRID(ST_MakePoint(e.lon, e.lat), 4326)::geography)
                )
            )
            WHEN :lat IS NOT NULL THEN (
                e.lat IS NOT NULL AND e.lon IS NOT NULL
                AND ST_DWithin(
                    ST_MakePoint(e.lon, e.lat)::geography,
                    ST_MakePoint(:lon, :lat)::geography,
                    :radius
                )
            )
            ELSE TRUE
        END
    """
    common_filters = f"{date_filters} AND {area_filter}"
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

    # The hour is taken in the campus time zone, not in UTC, so that it matches the opening hours.
    by_hour_query = text(f"""
        SELECT EXTRACT(HOUR FROM e.timestamp AT TIME ZONE 'Europe/Rome')::int AS hour,
               COALESCE(p.category, 'altro') AS category,
               COUNT(*) AS count
        FROM events e
        LEFT JOIN poi p ON e.poi_id = p.id
        WHERE {common_filters}
        {category_filter}
        GROUP BY hour, COALESCE(p.category, 'altro')
        ORDER BY hour
    """)
    by_hour = [dict(r) for r in db.execute(by_hour_query, params).mappings().all()]

    by_feedback_query = text(f"""
        SELECT e.feedback,
               COALESCE(p.category, 'altro') AS category,
               COUNT(*) AS count
        FROM events e
        LEFT JOIN poi p ON e.poi_id = p.id
        WHERE e.feedback IS NOT NULL AND {common_filters}
        {category_filter}
        GROUP BY e.feedback, COALESCE(p.category, 'altro')
        ORDER BY count DESC
    """)
    by_feedback = [dict(r) for r in db.execute(by_feedback_query, params).mappings().all()]

    area_comparison = None
    if geofence_id is not None or area_lat is not None:
        located_query = text(f"""
            SELECT COUNT(*)
            FROM events e
            LEFT JOIN poi p ON e.poi_id = p.id
            WHERE e.lat IS NOT NULL AND e.lon IS NOT NULL
              AND {date_filters}
            {category_filter}
        """)
        located = db.execute(located_query, params).scalar()
        area_comparison = {"inside": totals["total_events"], "outside": located - totals["total_events"]}

    return {
        **totals,
        "area_comparison": area_comparison,
        "top_pois": top_pois,
        "by_category": by_category,
        "by_reason": by_reason,
        "timeline": timeline,
        "by_hour": by_hour,
        "by_feedback": by_feedback,
    }


@router.get("/")
def list_events(
    event_type: EventType | None = Query(None, description="Filter by event type"),
    category: str | None = Query(None, description="Filter by POI category"),
    reason: Reason | None = Query(None, description="Filter by reason of the suggestion"),
    feedback: Feedback | None = Query(None, description="Filter by feedback given by the user"),
    start_date: date | None = Query(None, description="Include events from this date (inclusive)"),
    end_date: date | None = Query(None, description="Include events up to this date (inclusive)"),
    limit: int = Query(50, ge=1, le=500, description="Max number of events to return, most recent first"),
    offset: int = Query(0, ge=0, description="Number of events to skip, for pagination"),
    db: Session = Depends(get_db),
):
    """
    Log of the contextual events of all users, for the dashboard: when, who, which POI,
    in which context and why. Returns the requested page and the total number of matching events.
    """
    start_ts = datetime.combine(start_date, time.min) if start_date else None
    end_ts = datetime.combine(end_date, time.max) if end_date else None

    params = {
        "event_type": event_type.value if event_type else None,
        "category": category,
        "reason": reason.value if reason else None,
        "feedback": feedback.value if feedback else None,
        "start_ts": start_ts,
        "end_ts": end_ts,
    }

    filters = """
        (:event_type IS NULL OR e.event_type = :event_type)
        AND (:category IS NULL OR p.category = :category)
        AND (:reason IS NULL OR e.reason = :reason)
        AND (:feedback IS NULL OR e.feedback = :feedback)
        AND (:start_ts IS NULL OR e.timestamp >= :start_ts)
        AND (:end_ts IS NULL OR e.timestamp <= :end_ts)
    """

    total = db.execute(
        text(f"""
            SELECT COUNT(*) FROM events e
            LEFT JOIN poi p ON e.poi_id = p.id
            WHERE {filters}
        """),
        params,
    ).scalar()

    rows = db.execute(
        text(f"""
            SELECT e.id, e.timestamp, e.event_type, e.reason, e.feedback, e.lat, e.lon,
                   e.user_id, u.name AS user_name,
                   e.poi_id, p.name AS poi_name, p.category AS poi_category
            FROM events e
            LEFT JOIN poi p ON e.poi_id = p.id
            LEFT JOIN users u ON e.user_id = u.id
            WHERE {filters}
            ORDER BY e.timestamp DESC
            LIMIT :limit OFFSET :offset
        """),
        {**params, "limit": limit, "offset": offset},
    ).mappings().all()

    return {"total": total, "items": [dict(r) for r in rows]}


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


@router.get("/clusters")
def get_clusters(
    category: str | None = Query(None, description="Filter by POI category"),
    event_type: EventType | None = Query(None, description="Filter by event type"),
    start_date: date | None = Query(None, description="Include events from this date (inclusive)"),
    end_date: date | None = Query(None, description="Include events up to this date (inclusive)"),
    eps: float = Query(150, gt=0, le=5000, description="DBSCAN: maximum distance in meters between neighbouring events"),
    min_points: int = Query(5, ge=1, le=1000, description="DBSCAN: minimum number of events (itself included) to form a dense area"),
    db: Session = Depends(get_db),
):
    """
    Dense areas of the located events, found with DBSCAN (ST_ClusterDBSCAN of PostGIS).
    Positions are projected to UTM 32N (meters), so that eps is a real distance.
    Events that belong to no dense area are counted as noise. Each cluster has its
    center, the radius that contains all its events and the closest POI.
    """
    start_ts = datetime.combine(start_date, time.min) if start_date else None
    end_ts = datetime.combine(end_date, time.max) if end_date else None

    query = text("""
        WITH pts AS (
            SELECT e.lat, e.lon,
                   ST_Transform(ST_SetSRID(ST_MakePoint(e.lon, e.lat), 4326), 32632) AS g
            FROM events e
            LEFT JOIN poi p ON e.poi_id = p.id
            WHERE e.lat IS NOT NULL AND e.lon IS NOT NULL
              AND (:event_type IS NULL OR e.event_type = :event_type)
              AND (:category IS NULL OR p.category = :category)
              AND (:start_ts IS NULL OR e.timestamp >= :start_ts)
              AND (:end_ts IS NULL OR e.timestamp <= :end_ts)
            LIMIT 20000
        ),
        labeled AS (
            SELECT lat, lon, g, ST_ClusterDBSCAN(g, :eps, :min_points) OVER () AS cid
            FROM pts
        ),
        centers AS (
            SELECT cid, COUNT(*) AS count, AVG(lat) AS lat, AVG(lon) AS lon,
                   ST_Centroid(ST_Collect(g)) AS center
            FROM labeled
            WHERE cid IS NOT NULL
            GROUP BY cid
        )
        SELECT c.count, c.lat, c.lon,
               (SELECT MAX(ST_Distance(l.g, c.center)) FROM labeled l WHERE l.cid = c.cid) AS radius_m,
               (SELECT p.name FROM poi p
                WHERE NOT p.hidden
                ORDER BY p.geom <-> ST_SetSRID(ST_MakePoint(c.lon, c.lat), 4326)::geography
                LIMIT 1) AS nearest_poi,
               (SELECT COUNT(*) FROM labeled WHERE cid IS NULL) AS noise,
               (SELECT COUNT(*) FROM labeled) AS total
        FROM centers c
        ORDER BY c.count DESC
    """)
    params = {
        "event_type": event_type.value if event_type else None,
        "category": category,
        "start_ts": start_ts,
        "end_ts": end_ts,
        "eps": eps,
        "min_points": min_points,
    }
    rows = db.execute(query, params).mappings().all()

    if rows:
        noise, total = rows[0]["noise"], rows[0]["total"]
    else:
        # No cluster: every located event is noise
        noise = db.execute(
            text("""
                SELECT COUNT(*) FROM events e
                LEFT JOIN poi p ON e.poi_id = p.id
                WHERE e.lat IS NOT NULL AND e.lon IS NOT NULL
                  AND (:event_type IS NULL OR e.event_type = :event_type)
                  AND (:category IS NULL OR p.category = :category)
                  AND (:start_ts IS NULL OR e.timestamp >= :start_ts)
                  AND (:end_ts IS NULL OR e.timestamp <= :end_ts)
            """),
            {k: params[k] for k in ("event_type", "category", "start_ts", "end_ts")},
        ).scalar()
        total = noise

    clusters = [
        {
            "count": r["count"],
            "lat": r["lat"],
            "lon": r["lon"],
            "radius_m": round(r["radius_m"] or 0),
            "nearest_poi": r["nearest_poi"],
        }
        for r in rows
    ]
    return {"eps": eps, "min_points": min_points, "total": total, "noise": noise, "clusters": clusters}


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