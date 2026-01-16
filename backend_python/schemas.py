from pydantic import BaseModel, EmailStr, Field, validator
from typing import Optional
from datetime import date, datetime
from enum import Enum

class DocStatus(str, Enum):
    PENDING = "PENDING"
    VERIFIED = "VERIFIED"
    REJECTED = "REJECTED"

class ApplicationBase(BaseModel):
    first_name: str
    last_name: Optional[str] = "." # Handle mononyms
    email: EmailStr
    phone: Optional[str] = None
    department: str
    dob: Optional[date] = None
    gender: Optional[str] = None
    address: Optional[str] = None
    nationality: Optional[str] = None
    
    board_12th: Optional[str] = None
    marks_12th: Optional[float] = None
    board_10th: Optional[str] = None
    marks_10th: Optional[float] = None
    
    entrance_score: Optional[float] = None # IMPORTANT: Nullable

class ApplicationCreate(ApplicationBase):
    pass

class ApplicationResponse(ApplicationBase):
    application_id: str
    application_status: str
    doc_status: DocStatus
    merit_rank: Optional[int]
    merit_score: Optional[float]
    allocation_status: str
    allocated_department: Optional[str]
    email_status: str
    created_at: datetime

    class Config:
        from_attributes = True

class MeritListItem(BaseModel):
    rank: int
    application_id: str
    name: str
    department: str
    board_marks: float
    entrance_score: Optional[float] # Can be None ("Not Attempted")
    age: int
    total_score: float
    seat_status: str

    class Config:
        from_attributes = True

class NotificationCreate(BaseModel):
    title: str
    message: str
    type: str = "info"
    link: Optional[str] = None
