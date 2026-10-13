from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, model_validator
from sqlalchemy import cast, func
from sqlalchemy.orm import Session
from geoalchemy2 import Geography
from database import get_db
from models.geofence import Geofence
from models.poi import POI

router = APIRouter(prefix="/geofences", tags=["geofences"])


class GeofenceCreate(BaseModel):
    name: str
    poi_id: int | None = None
    shape: str  # "circle" | "polygon"
    center_lat: float | None = None
    center_lon: float | None = None
    radius_m: float | None = None
    points: list[list[float]] | None = None

    @model_validator(mode="after")
    def validate_shape(self):
        if self.shape == "circle":
            if self.center_lat is None or self.center_lon is None or self.radius_m is None:
                raise ValueError("circle geofences require center_lat, center_lon and radius_m")
        elif self.shape == "polygon":
            if not self.points or len(self.points) < 3:
                raise ValueError("polygon geofences require at least 3 points")
        else:
            raise ValueError("shape must be 'circle' or 'polygon'")
        return self


def build_area(payload: GeofenceCreate):
    """
    SQL expression of the area of a geofence, stored in its geom column.
    A circle becomes a buffer of radius_m meters around the center; a polygon becomes a ring
    made with its points [lat, lon], closed on the first point (WKT wants lon first, then lat).
    """
    if payload.shape == "circle":
        center = func.ST_SetSRID(func.ST_MakePoint(payload.center_lon, payload.center_lat), 4326)
        return func.ST_Buffer(cast(center, Geography), payload.radius_m)

    ring = payload.points + [payload.points[0]]
    coordinates = ", ".join(f"{lon} {lat}" for lat, lon in ring)
    return func.ST_GeogFromText(f"SRID=4326;POLYGON(({coordinates}))")


def to_dict(g: Geofence) -> dict:
    return {
        "id": g.id,
        "name": g.name,
        "poi_id": g.poi_id,
        "shape": g.shape,
        "center_lat": g.center_lat,
        "center_lon": g.center_lon,
        "radius_m": g.radius_m,
        "points": g.points,
    }


@router.get("/getall")
def get_all_geofences(db: Session = Depends(get_db)):
    return [to_dict(g) for g in db.query(Geofence).all()]


@router.post("/")
def create_geofence(payload: GeofenceCreate, db: Session = Depends(get_db)):
    if payload.poi_id is not None:
        poi = db.query(POI).filter(POI.id == payload.poi_id).first()
        if poi is None:
            raise HTTPException(status_code=404, detail="POI not found")

    geofence = Geofence(
        name=payload.name,
        poi_id=payload.poi_id,
        shape=payload.shape,
        center_lat=payload.center_lat,
        center_lon=payload.center_lon,
        radius_m=payload.radius_m,
        points=payload.points,
        geom=build_area(payload),
    )
    db.add(geofence)
    db.commit()
    db.refresh(geofence)
    return to_dict(geofence)


@router.delete("/{geofence_id}")
def delete_geofence(geofence_id: int, db: Session = Depends(get_db)):
    geofence = db.query(Geofence).filter(Geofence.id == geofence_id).first()
    if geofence is None:
        raise HTTPException(status_code=404, detail="Geofence not found")
    db.delete(geofence)
    db.commit()
    return {"ok": True}
