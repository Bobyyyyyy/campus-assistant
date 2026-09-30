from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from database import Base, engine
from models.poi import POI
from models.event import Event
from models.user import User
from models.calendar_event import CalendarEvent
from models.geofence import Geofence
from routers import poi, user, event, calendar_event, geofence

Base.metadata.create_all(bind=engine)

# indice spaziale GIST per query veloci sul raggio
#with engine.connect() as conn:
    #conn.execute(text("CREATE INDEX IF NOT EXISTS idx_poi_geom ON poi USING GIST (geom)"))
    #conn.commit()

app = FastAPI(title="Campus Assistant API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(poi.router)
app.include_router(user.router)
app.include_router(event.router)
app.include_router(calendar_event.router)
app.include_router(geofence.router)
    