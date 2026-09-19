from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Float
from sqlalchemy.sql import func
from database import Base


class Event(Base):
    __tablename__ = "events"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    event_type = Column(String, nullable=False)   # "suggestion_shown", "poi_selected", 
    poi_id = Column(Integer, ForeignKey("poi.id", ondelete="SET NULL"), nullable=True)
    reason = Column(String, nullable=True)         # "nearby", "open", "preferred_category"
    lat = Column(Float, nullable=True)
    lon = Column(Float, nullable=True)
    feedback = Column(String, nullable=True)       # "useful", "not_useful"
    timestamp = Column(DateTime(timezone=True), server_default=func.now(), index=True)