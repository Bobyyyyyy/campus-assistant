from fastapi import FastAPI
from sqlalchemy import text
from database import Base, engine
from models.poi import POI
from routers import poi

Base.metadata.create_all(bind=engine)

# indice spaziale GIST per query veloci sul raggio
#with engine.connect() as conn:
    #conn.execute(text("CREATE INDEX IF NOT EXISTS idx_poi_geom ON poi USING GIST (geom)"))
    #conn.commit()

app = FastAPI(title="Campus Assistant API")

app.include_router(poi.router)


    