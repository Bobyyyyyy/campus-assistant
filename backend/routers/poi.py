from fastapi import APIRouter, Depends, Query, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from database import get_db
from models.poi import POI
from models.geofence import Geofence
from utils import Category, is_open_now

router = APIRouter(prefix="/poi", tags=["poi"])


class POICreate(BaseModel):
    name: str
    category: Category
    address: str | None = None
    hours: dict | None = None
    lat: float
    lon: float
    hidden: bool = False


class POIUpdate(BaseModel):
    name: str | None = None
    category: Category | None = None
    address: str | None = None
    hours: dict | None = None
    lat: float | None = None
    lon: float | None = None
    hidden: bool | None = None

@router.get("/getall")
def get_all_pois(db: Session = Depends(get_db)):
    """All the PoIs,"""
    query = text("""
        SELECT id, name, category, address, hidden, hours,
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
    """PoIs whose category contains the given keyword."""
    query = text("""
        SELECT id, name, category, address, hidden,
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
    """PoIs whose name contains the given text (case-insensitive)."""
    query = text("""
        SELECT id, name, category, address, hidden,
               ST_Y(geom::geometry) AS lat,
               ST_X(geom::geometry) AS lon
        FROM poi
        WHERE name ILIKE '%' || :name || '%'
    """)
    rows = db.execute(query, {"name": name}).mappings().all()
    return [dict(r) for r in rows]


@router.get("/nearby")
def poi_nearby(
    lat: float | None = Query(None, description="User latitude (not needed with geofence_id)"),
    lon: float | None = Query(None, description="User longitude (not needed with geofence_id)"),
    radius: float = Query(1000, description="Search radius in meters (ignored with geofence_id)"),
    preferred_category: str | None = Query(None, description="User's preferred category"),
    geofence_id: int | None = Query(None, description="Search inside this geofence (circle or polygon) instead of around lat/lon"),
    db: Session = Depends(get_db),
):
    """
    Return nearby POIs ranked by relevance.
    Relevance tiers (in order): preferred category first, then open POIs,
    then by ascending distance.
    """
    if geofence_id is not None:
        if db.query(Geofence).filter(Geofence.id == geofence_id).first() is None:
            raise HTTPException(status_code=404, detail="Geofence not found")

        query = text("""
            WITH area AS (
                SELECT geom, ST_Centroid(geom::geometry)::geography AS center
                FROM geofences
                WHERE id = :geofence_id
            )
            SELECT p.id, p.name, p.category, p.address, p.hours,
                   ST_Y(p.geom::geometry) AS lat,
                   ST_X(p.geom::geometry) AS lon,
                   ST_Distance(p.geom, area.center) AS distance_m
            FROM poi p, area
            WHERE p.hidden = false
              AND ST_Covers(area.geom, p.geom)
            ORDER BY distance_m
        """)
        rows = db.execute(query, {"geofence_id": geofence_id}).mappings().all()
    else:
        if lat is None or lon is None:
            raise HTTPException(status_code=422, detail="lat and lon are required without geofence_id")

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

    results.sort(key=lambda p: (
        not p["is_preferred"],   
        not p["open_now"],       
        p["distance_m"],         
    ))

    return results

@router.post("/")
def create_poi(payload: POICreate, db: Session = Depends(get_db)):
    """Create a PoI from its coordinates and metadata; the position is stored as a PostGIS point."""
    poi = POI(
        name=payload.name,
        category=payload.category,
        address=payload.address,
        hours=payload.hours,
        hidden=payload.hidden,
        geom=f"SRID=4326;POINT({payload.lon} {payload.lat})",
    )
    db.add(poi)
    db.commit()
    db.refresh(poi)
    return {"id": poi.id}


@router.put("/{poi_id}")
def update_poi(poi_id: int, payload: POIUpdate, db: Session = Depends(get_db)):
    """Update the given fields of a PoI; the position changes only if both lat and lon are given."""
    poi = db.query(POI).filter(POI.id == poi_id).first()
    if poi is None:
        raise HTTPException(status_code=404, detail="POI not found")

    if payload.name is not None:
        poi.name = payload.name
    if payload.category is not None:
        poi.category = payload.category
    if payload.address is not None:
        poi.address = payload.address
    if payload.hours is not None:
        poi.hours = payload.hours
    if payload.hidden is not None:
        poi.hidden = payload.hidden
    if payload.lat is not None and payload.lon is not None:
        poi.geom = f"SRID=4326;POINT({payload.lon} {payload.lat})"

    db.commit()
    db.refresh(poi)
    return {"id": poi.id}



@router.delete("/{poi_id}")
def delete_poi(poi_id: int, db: Session = Depends(get_db)):
    """Delete a PoI; the request is refused (409) if other data still refers to it."""
    poi = db.query(POI).filter(POI.id == poi_id).first()
    if poi is None:
        raise HTTPException(status_code=404, detail="POI not found")

    try:
        db.delete(poi)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Impossibile eliminare il PoI a causa di un vincolo di integrità del database.",
        )
    return {"ok": True}


@router.get("/{poi_id}")
def get_poi(poi_id: int, db: Session = Depends(get_db)):
    """Detail of a PoI with its opening hours."""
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
