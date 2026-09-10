from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session
from database import get_db
from utils import is_open_now

router = APIRouter(prefix="/poi", tags=["poi"])

@router.get("/getall")
def get_all_pois(db: Session = Depends(get_db)):
    query = text("""
        SELECT id, name, category, address, hidden,
               ST_Y(geom::geometry) AS lat,
               ST_X(geom::geometry) AS lon
        FROM poi
    """)
    rows = db.execute(query).mappings().all()
    return [dict(r) for r in rows]


@router.get("/by-category")
def get_pois_by_category(
    category: str = Query(..., description="Category keyword to filter by"),
    db: Session = Depends(get_db),
):
    query = text("""
        SELECT id, name, category, address,
               ST_Y(geom::geometry) AS lat,
               ST_X(geom::geometry) AS lon
        FROM poi
        WHERE category ILIKE '%' || :category || '%'
    """)
    rows = db.execute(query, {"category": category}).mappings().all()
    return [dict(r) for r in rows]



@router.get("/by-name")
def get_pois_by_name(
    name: str = Query(..., description="Name to filter by"),
    db: Session = Depends(get_db),
):
    query = text("""
        SELECT id, name, category, address,
               ST_Y(geom::geometry) AS lat,
               ST_X(geom::geometry) AS lon
        FROM poi
        WHERE name ILIKE '%' || :name || '%'
    """)
    rows = db.execute(query, {"name": name}).mappings().all()
    return [dict(r) for r in rows]



@router.get("/by-address")
def get_pois_by_address(
    address: str = Query(..., description="Address to filter by"),
    db: Session = Depends(get_db),
):
    query = text("""
        SELECT id, name, category, address,
               ST_Y(geom::geometry) AS lat,
               ST_X(geom::geometry) AS lon
        FROM poi
        WHERE address ILIKE '%' || :address || '%'
    """)
    rows = db.execute(query, {"category": address}).mappings().all()
    return [dict(r) for r in rows]



@router.get("/nearby")
def poi_nearby(
    lat: float = Query(..., description="User latitude"),
    lon: float = Query(..., description="User longitude"),
    radius: float = Query(1000, description="Search radius in meters"),
    preferred_category: str | None = Query(None, description="User's preferred category"),
    db: Session = Depends(get_db),
):
    """
    Return nearby POIs ranked by relevance.
    Relevance tiers (in order): preferred category first, then open POIs,
    then by ascending distance.
    """
    query = text("""
        SELECT id, name, category, address, hours,
               ST_Y(geom::geometry) AS lat,
               ST_X(geom::geometry) AS lon,
               ST_Distance(geom, ST_MakePoint(:lon, :lat)::geography) AS distance_m
        FROM poi
        WHERE hidden = false
          AND ST_DWithin(geom, ST_MakePoint(:lon, :lat)::geography, :radius)
        ORDER BY distance_m
    """)
    rows = db.execute(query, {"lat": lat, "lon": lon, "radius": radius}).mappings().all()

    results = []
    for r in rows:
        d = dict(r)
        d["open_now"] = is_open_now(r["hours"])
        # Is this POI in the user's preferred category?
        d["is_preferred"] = (
            preferred_category is not None and r["category"] == preferred_category
        )
       
        reasons = []
        if d["is_preferred"]:
            reasons.append("preferred_category")
        if d["open_now"]:
            reasons.append("open")
        reasons.append("nearby")
        d["reason"] = reasons[0] 
        results.append(d)

    # Three-tier ordering: preferred first, then open, then by distance
    results.sort(key=lambda p: (
        not p["is_preferred"],   # preferred category first
        not p["open_now"],       # open before closed
        p["distance_m"],         # nearest first
    ))

    return results

@router.get("/{poi_id}")
def get_poi(poi_id: int, db: Session = Depends(get_db)):
    query = text("""
        SELECT id, name, category, address, hours, hidden,
               ST_Y(geom::geometry) AS lat,
               ST_X(geom::geometry) AS lon
        FROM poi
        WHERE id = :poi_id
    """)
    row = db.execute(query, {"poi_id": poi_id}).mappings().first()
    if row is None:
        raise HTTPException(status_code=404, detail="POI not found")
    return dict(row)