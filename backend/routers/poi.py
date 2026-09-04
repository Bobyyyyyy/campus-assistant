from fastapi import APIRouter, Depends, Query
from sqlalchemy import text
from sqlalchemy.orm import Session
from database import get_db

router = APIRouter(prefix="/poi", tags=["poi"])

@router.get("/getall")
def get_all_pois(db: Session = Depends(get_db)):
    query = text("""
        SELECT id, name, category, address,
               ST_Y(geom::geometry) AS lat,
               ST_X(geom::geometry) AS lon
        FROM poi
    """)
    rows = db.execute(query).mappings().all()
    return [dict(r) for r in rows]