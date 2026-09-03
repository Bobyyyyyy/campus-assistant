from fastapi import APIRouter, Depends, Query
from sqlalchemy import text
from sqlalchemy.orm import Session
from database import get_db

router = APIRouter(prefix="/poi", tags=["poi"])

@router.get("/getall")
def get_all_poi(
    db: Session = Depends(get_db)
):

    query = text("""
                    SELECT *
                    FROM poi
                    """)

    rows = db.execute(query).mappings().all()
    return [dict(r) for r in rows]


