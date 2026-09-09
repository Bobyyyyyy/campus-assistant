from sqlalchemy import Column, Integer, String, DateTime
from sqlalchemy.sql import func
from database import Base
import uuid


class User(Base):
    __tablename__ = "users"

    id = Column(
        String,
        primary_key=True,
        default=lambda: str(uuid.uuid4()),
    )
    name = Column(String, nullable = False)
    preferred_category = Column(String, nullable=True)   
    created_at = Column(DateTime(timezone=True), server_default=func.now())