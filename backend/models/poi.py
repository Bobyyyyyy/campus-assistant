from sqlalchemy import Column, Integer, String, Text, JSON
from geoalchemy2 import Geography
from database import Base


class POI(Base):
    __tablename__ = "poi"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    category = Column(String, nullable=False, index=True)
    address = Column(String)         
    description = Column(Text)
    hours = Column(JSON)
    geom = Column(Geography(geometry_type="POINT", srid=4326), nullable=False)