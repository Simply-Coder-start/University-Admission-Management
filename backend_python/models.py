from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Date, Enum, ForeignKey, Text
from sqlalchemy.orm import relationship
from datetime import datetime
from .database import Base
import enum

class AllocationStatus(str, enum.Enum):
    PENDING = "PENDING"
    ALLOCATED = "ALLOCATED"
    WAITLISTED = "WAITLISTED"
    REJECTED = "REJECTED"

class DocStatus(str, enum.Enum):
    PENDING = "PENDING"
    VERIFIED = "VERIFIED"
    REJECTED = "REJECTED"

class Application(Base):
    __tablename__ = "applications"

    id = Column(Integer, primary_key=True, index=True)
    application_id = Column(String(50), unique=True, index=True, nullable=False)
    
    # Personal Details
    first_name = Column(String(100), nullable=False)
    last_name = Column(String(100), nullable=False) # Handled monolithic names in frontend logic? Yes backend must allow missing.
    email = Column(String(100), unique=True, index=True, nullable=False)
    phone = Column(String(20), nullable=True)
    dob = Column(Date, nullable=True)
    gender = Column(String(20), nullable=True)
    address = Column(Text, nullable=True)
    nationality = Column(String(50), nullable=True)

    # Academic
    department = Column(String(50), nullable=False)
    board_12th = Column(String(50), nullable=True)
    marks_12th = Column(Float, nullable=True) # Stored as number ex: 85.5
    board_10th = Column(String(50), nullable=True)
    marks_10th = Column(Float, nullable=True)
    
    # Entrance
    # Nullable to support "Not Attempted"
    entrance_score = Column(Float, nullable=True) 
    
    # System Status
    application_status = Column(String(50), default="SUBMITTED") # SUBMITTED, RANKED, ALLOCATED
    doc_status = Column(Enum(DocStatus), default=DocStatus.PENDING)
    
    # Allocation & Merit
    merit_rank = Column(Integer, nullable=True)
    merit_score = Column(Float, nullable=True)
    
    # Allocated Seat Info (Single Source of Truth)
    # If allocated, these fields are populated.
    allocated_department = Column(String(50), nullable=True)
    allocation_status = Column(Enum(AllocationStatus), default=AllocationStatus.PENDING)
    
    # Meta
    email_status = Column(String(20), default="PENDING") # PENDING, SENT, FAILED
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class Department(Base):
    __tablename__ = "departments"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(50), unique=True, nullable=False)
    total_seats = Column(Integer, default=60)
    occupied_seats = Column(Integer, default=0)

class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(100), nullable=False)
    message = Column(Text, nullable=False)
    type = Column(String(20), default="info") # info, success, warning
    recipient_role = Column(String(20), default="admin")
    link = Column(String(200), nullable=True)
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
