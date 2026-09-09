from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from database import get_db
from models.user import User
from utils import Category

router = APIRouter(prefix="/users", tags=["users"])


# JSON format of request/responses

class UserCreate(BaseModel):
    name: str
    preferred_category: Category | None = None  


class UserUpdate(BaseModel):
    preferred_category: Category | None = None


@router.post("/")
def create_user(payload: UserCreate, db: Session = Depends(get_db)):
    """Create a new user and return its id. No authentication."""
    user = User(
        name = payload.name,
        preferred_category=payload.preferred_category
    )
    db.add(user)
    db.commit()
    db.refresh(user)  
    return {"id": user.id, "name": user.name, "preferred_category": user.preferred_category}


@router.get("/{user_id}")
def get_user(user_id: str, db: Session = Depends(get_db)):
    """Read a user's profile."""
    user = db.query(User).filter(User.id == user_id).first()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    return {"id": user.id, "name": user.name, "preferred_category": user.preferred_category}


@router.put("/{user_id}")
def update_user(user_id: str, payload: UserUpdate, db: Session = Depends(get_db)):
    """Update a user's preferences."""
    user = db.query(User).filter(User.id == user_id).first()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    user.preferred_category = payload.preferred_category
    db.commit()
    db.refresh(user)
    return {"id": user.id, "preferred_category": user.preferred_category}