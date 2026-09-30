from sqlalchemy import Column, Integer, String, Float, JSON, ForeignKey
from database import Base


class Geofence(Base):
    __tablename__ = "geofences"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    poi_id = Column(Integer, ForeignKey("poi.id", ondelete="SET NULL"), nullable=True)
    shape = Column(String, nullable=False)  # "circle" | "polygon"
    center_lat = Column(Float, nullable=True)
    center_lon = Column(Float, nullable=True)
    radius_m = Column(Float, nullable=True)
    points = Column(JSON, nullable=True)  # polygon only: list of [lat, lon]
