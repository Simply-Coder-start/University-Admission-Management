from fastapi import FastAPI, Depends, HTTPException, BackgroundTasks, APIRouter
from sqlalchemy.orm import Session
from sqlalchemy import func, or_
from backend_python import models, schemas
from backend_python.database import engine, get_db
from backend_python.services import merit_engine, allocation_engine
from typing import List, Optional
from datetime import datetime
from fastapi.middleware.cors import CORSMiddleware

# Create DB Tables
models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="Pacific Admissions Backend")

# CORS (Frontend runs on live server, or file?)
# Allowing all for dev
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- HELPERS ---
def create_notification(db: Session, title: str, message: str, type: str = "info"):
    n = models.Notification(title=title, message=message, type=type)
    db.add(n)
    db.commit()

# --- APPLICANTS ---
@app.post("/api/applications/submit", response_model=schemas.ApplicationResponse)
@app.post("/api/applicants", response_model=schemas.ApplicationResponse) # Alias
def create_application(payload: dict, db: Session = Depends(get_db)):
    # ... (Keep existing extraction logic)
    personal = payload.get('personal', {})
    academic = payload.get('academic', {})
    entrance = payload.get('entrance', {})
    
    # Check duplicate
    email = personal.get('email')
    if not email:
        raise HTTPException(status_code=400, detail="Email required")
        
    existing = db.query(models.Application).filter(models.Application.email == email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Map Fields
    app_data = {
        "first_name": personal.get('firstName'),
        "last_name": personal.get('lastName'),
        "email": email,
        "phone": personal.get('phone'),
        "dob": personal.get('dob'), # Ensure format YYYY-MM-DD
        "gender": personal.get('gender'),
        "address": personal.get('address'), # simplistic
        "nationality": personal.get('nationality'),
        
        "department": academic.get('department'),
        "board_12th": academic.get('board12th'),
        "marks_12th": academic.get('marks12th'),
        "board_10th": academic.get('board10th'),
        "marks_10th": academic.get('marks10th'),
        
        "entrance_score": entrance.get('score')
    }
    
    # Generate ID
    import uuid
    new_id = str(uuid.uuid4())
    
    db_app = models.Application(
        **app_data, 
        application_id=new_id,
        application_status="SUBMITTED",
        allocation_status=models.AllocationStatus.PENDING
    )
    db.add(db_app)
    db.commit()
    db.refresh(db_app)
    
    # 3. Trigger Central Logic
    merit_engine.calculate_merit_and_rank(db)
    
    # Trigger Notification
    create_notification(db, "New Applicant", f"{db_app.first_name} {db_app.last_name} applied for {db_app.department}", "info")
    
    return db_app

# ... (Keep existing endpoints) ...

# --- MERIT LIST ---
@app.post("/api/merit-list/generate")
@app.post("/api/merit/generate")
def generate_merit(db: Session = Depends(get_db)):
    # Using the Central Function
    count = merit_engine.calculate_merit_and_rank(db)
    create_notification(db, "Merit List Generated", f"Merit list updated for {count} applicants.", "success")
    return {"success": True, "count": count}

# ... (Keep get_merit_list) ...

# --- ALLOCATION ---
@app.post("/api/allocation/run")
def run_allocation(db: Session = Depends(get_db)):
    # Ensure ranks are fresh first
    merit_engine.calculate_merit_and_rank(db) 
    stats = allocation_engine.run_auto_allocation(db)
    create_notification(db, "Allocation Run", f"Allocated: {stats['allocated']}, Waitlisted: {stats['waitlisted']}", "success")
    return {"success": True, "stats": stats}

@app.post("/api/admin/applicants/manual")
def create_manual_applicant(payload: dict, db: Session = Depends(get_db)):
    # Handle Offline Entry
    full_name = payload.get('fullName', 'Unknown')
    dept = payload.get('department', 'General')
    
    # ... (Keep existing split name logic)
    parts = full_name.split(' ')
    fname = parts[0]
    lname = " ".join(parts[1:]) if len(parts) > 1 else "."

    import uuid
    new_id = str(uuid.uuid4())
    email = f"offline_{new_id[:8]}@pacific.local" 

    app = models.Application(
        application_id=new_id,
        first_name=fname,
        last_name=lname,
        email=email,
        department=dept,
        application_status="SUBMITTED",
        doc_status=models.DocStatus.PENDING,
    )
    db.add(app)
    db.commit()
    db.refresh(app)
    
    # Trigger Logic & Notification
    merit_engine.calculate_merit_and_rank(db)
    create_notification(db, "Manual Entry", f"Manual applicant {full_name} added.", "info")
    
    return app

from sqlalchemy import or_

@app.get("/api/applicants")
@app.get("/api/admin/applicants")
def get_applicants(
    department: Optional[str] = None,
    search: Optional[str] = None,
    doc_status: Optional[str] = None,
    min_score: Optional[float] = None,
    page: int = 1,
    limit: int = 20,
    db: Session = Depends(get_db)
):
    query = db.query(models.Application)
    
    if search:
        search_filter = f"%{search}%"
        query = query.filter(or_(
            models.Application.first_name.ilike(search_filter),
            models.Application.last_name.ilike(search_filter),
            models.Application.email.ilike(search_filter),
            models.Application.application_id.ilike(search_filter)
        ))

    if department and department != "All Departments":
        query = query.filter(models.Application.department == department)
        
    if doc_status and doc_status != "Any Status" and doc_status != "":
        query = query.filter(models.Application.doc_status == doc_status)
        
    if min_score:
        query = query.filter(models.Application.merit_score >= min_score)
        
    total = query.count()
    offset = (page - 1) * limit
    # Sort by Created or Merit? User wants consistent view. 
    # Let's default to Created Desc for applicants list so they see new ones.
    apps = query.order_by(models.Application.created_at.desc()).offset(offset).limit(limit).all()
    
    return {
        "success": True,
        "data": apps,
        "meta": {
            "page": page,
            "limit": limit,
            "total": total,
            "pages": (total // limit) + 1
        }
    }

@app.get("/api/admin/applicants/{id}")
def get_applicant_by_id(id: str, db: Session = Depends(get_db)):
    app = db.query(models.Application).filter(models.Application.application_id == id).first()
    if not app:
        raise HTTPException(status_code=404, detail="Applicant not found")
    return app

@app.post("/api/admin/applicants/manual")
def create_manual_applicant(payload: dict, db: Session = Depends(get_db)):
    # Handle Offline Entry
    full_name = payload.get('fullName', 'Unknown')
    dept = payload.get('department', 'General')
    
    # Split Name
    parts = full_name.split(' ')
    fname = parts[0]
    lname = " ".join(parts[1:]) if len(parts) > 1 else "."

    import uuid
    new_id = str(uuid.uuid4())
    
    # Generate Placeholder Email for Offline entry
    email = f"offline_{new_id[:8]}@pacific.local" 

    app = models.Application(
        application_id=new_id,
        first_name=fname,
        last_name=lname,
        email=email,
        department=dept,
        application_status="SUBMITTED",
        doc_status=models.DocStatus.PENDING,
        # Flag as offline? Maybe reuse a field or just rely on email pattern/auth log
    )
    
    db.add(app)
    db.commit()
    db.refresh(app)
    return app


# --- MERIT LIST ---
@app.post("/api/merit-list/generate")
@app.post("/api/merit/generate")
def generate_merit(db: Session = Depends(get_db)):
    # Using the Central Function
    count = merit_engine.calculate_merit_and_rank(db)
    return {"success": True, "count": count}

@app.get("/api/merit-list", response_model=dict) # Returns wrapped format
def get_merit_list(db: Session = Depends(get_db)):
    # Fetch pre-calculated ranked list
    apps = db.query(models.Application).filter(models.Application.merit_rank.isnot(None))\
             .order_by(models.Application.merit_rank.asc()).all()
             
    # Map to frontend expected schema
    data = []
    for a in apps:
        data.append({
            "rank": a.merit_rank,
            "application_id": a.application_id,
            "name": f"{a.first_name} {a.last_name}",
            "department": a.department,
            "board_marks": a.marks_12th if a.marks_12th is not None else 0,
            "entrance_score": a.entrance_score if a.entrance_score is not None else 0,
            "age": merit_engine.MeritCalculator.calculate_age(a.dob), # Dynamic Age display
            "total_score": a.merit_score,
            "seat_status": a.allocation_status or "PENDING"
        })
        
    return {"success": True, "data": data}

# --- ALLOCATION ---
@app.post("/api/allocation/run")
def run_allocation(db: Session = Depends(get_db)):
    # Ensure ranks are fresh first
    merit_engine.calculate_merit_and_rank(db) 
    stats = allocation_engine.run_auto_allocation(db)
    return {"success": True, "stats": stats}

@app.get("/api/admin/allocations/list")
def get_allocation_list(db: Session = Depends(get_db)):
    # Return ALL ranked candidates (to show buttons for unallocated ones)
    apps = db.query(models.Application).filter(models.Application.merit_rank.isnot(None))\
             .order_by(models.Application.merit_rank.asc()).all()
    
    data = []
    for a in apps:
        data.append({
            "id": a.application_id, # Frontend expects 'id'
            "rank": a.merit_rank,
            "full_name": f"{a.first_name} {a.last_name}",
            "department_name": a.department,
            "merit_score": a.merit_score,
            "status": a.allocation_status or "PENDING"
        })
    return data

@app.get("/api/admin/allocations/stats")
def get_allocation_stats(db: Session = Depends(get_db)):
    # Return Dept Stats from DB
    depts = db.query(models.Department).all()
    # If empty, seed
    if not depts:
        allocation_engine.run_auto_allocation(db) # Trigger seed
        depts = db.query(models.Department).all()
        
    data = []
    for d in depts:
        filled = d.occupied_seats
        total = d.total_seats
        pct = int((filled/total)*100) if total > 0 else 0
        
        waiting = db.query(models.Application).filter(
            models.Application.department == d.name, 
            models.Application.allocation_status == models.AllocationStatus.WAITLISTED
        ).count()
        
        data.append({
            "department": d.name,
            "totalSeats": total,
            "allocated": filled,
            "waitingList": waiting,
            "available": total - filled,
            "fillPercentage": pct,
            "progressWidth": f"{pct}%"
        })
    return data

@app.post("/api/admin/allocations/manual")
@app.post("/api/allocation/manual") # Alias
def manual_allocation(payload: dict, db: Session = Depends(get_db)):
    app_id = payload.get("applicantId")
    success = allocation_engine.manual_allocation(db, app_id)
    if not success:
        raise HTTPException(status_code=400, detail="Failed to allocate")
    return {"success": True}

# --- DASHBOARD ---
# --- DASHBOARD ---
@app.get("/api/dashboard/kpis")
@app.get("/api/admin/dashboard") # Keep legacy support if needed
def get_dashboard_kpis(db: Session = Depends(get_db)):
    total = db.query(models.Application).count()
    allocated = db.query(models.Application).filter(models.Application.allocation_status == 'ALLOCATED').count()
    pending = db.query(models.Application).filter(models.Application.doc_status == 'PENDING').count()
    rejected = db.query(models.Application).filter(models.Application.application_status == 'REJECTED').count()
    
    fill_rate_val = (allocated / 180) * 100 if 180 > 0 else 0
    
    return {
        "applicants": {"value": total, "trend": "+12% vs last week"},
        "allocation": {"value": allocated, "percentage": f"{fill_rate_val:.1f}%"},
        "documents": {"value": pending, "status": "Action Required" if pending > 0 else "All Clear"},
        "rejected": {"rate": f"{(rejected/total)*100:.1f}%" if total > 0 else "0%"}
    }

@app.get("/api/dashboard/charts/demand")
def get_dashboard_chart_demand(db: Session = Depends(get_db)):
    depts = db.query(models.Department).all()
    # If empty, seed
    if not depts:
        depts = [
            models.Department(name="Computer Science", total_seats=60),
            models.Department(name="Mechanical", total_seats=60),
            models.Department(name="Civil", total_seats=60)
        ]
        db.add_all(seed_depts)
        db.commit()

    data = []
    for d in depts:
        app_count = db.query(models.Application).filter(models.Application.department == d.name).count()
        data.append({"name": d.name, "applicants": app_count, "seats": d.total_seats})
    return data

@app.get("/api/dashboard/charts/allocation")
def get_dashboard_chart_allocation(db: Session = Depends(get_db)):
    allocated = db.query(models.Application).filter(models.Application.allocation_status == 'ALLOCATED').count()
    waitlisted = db.query(models.Application).filter(models.Application.allocation_status == 'WAITLISTED').count()
    
    # Calculate available
    total_seats = db.query(models.Department).with_entities(func.sum(models.Department.total_seats)).scalar() or 180
    available = total_seats - allocated
    if available < 0: available = 0
    
    return {
        "labels": ["Allocated", "Available", "Waitlisted"],
        "datasets": [allocated, available, waitlisted]
    }

@app.get("/api/dashboard/activity")
def get_dashboard_activity(db: Session = Depends(get_db)):
    # Mock activity for now, or fetch from Audit Log if exists
    # If using notifications as proxy:
    notifs = db.query(models.Notification).order_by(models.Notification.created_at.desc()).limit(5).all()
    
    logs = []
    if notifs:
        for n in notifs:
            logs.append({
                "text": n.title,
                "time": n.created_at.strftime("%H:%M"),
                "user": "System"
            })
    else:
        # Default mock
        logs = [
            {"text": "System started", "time": datetime.now().strftime("%H:%M"), "user": "System Admin"},
            {"text": "Merit list generated", "time": "09:00", "user": "System"}
        ]
    return logs

# --- NOTIFICATIONS ---
@app.get("/api/notifications")
def get_notifications(limit: int = 20, db: Session = Depends(get_db)):
    notifs = db.query(models.Notification).order_by(models.Notification.created_at.desc()).limit(limit).all()
    # Pydantic conversion automatic? need simple dict to match keys
    return {
        "success": True, 
        "data": [{"_id": n.id, "title": n.title, "message": n.message, "is_read": n.is_read, "created_at": n.created_at, "link": n.link, "type": n.type} for n in notifs],
        "unread": db.query(models.Notification).filter(models.Notification.is_read == False).count()
    }

@app.patch("/api/notifications/{id}/read")
def mark_read(id: int, db: Session = Depends(get_db)):
    n = db.query(models.Notification).filter(models.Notification.id == id).first()
    if n:
        n.is_read = True
        db.commit()
    return {"success": True}

@app.patch("/api/notifications/read-all")
def mark_all_read(db: Session = Depends(get_db)):
    db.query(models.Notification).filter(models.Notification.is_read == False).update({"is_read": True})
    db.commit()
    return {"success": True}

# --- DOCUMENT VERIFICATION ---
@app.get("/api/verification/list")
def get_verification_list(db: Session = Depends(get_db)):
    # Fetch all allocated or relevant applicants?
    # Usually verification happens for all, or checks eligibility.
    # Frontend logic implies listing everyone?
    apps = db.query(models.Application).all()
    
    data = []
    for a in apps:
        data.append({
            "app_id": a.application_id,
            "full_name": f"{a.first_name} {a.last_name}",
            "dept_name": a.department,
            "doc_summary_status": a.doc_status,
            "seat_status": a.allocation_status,
            "email_status": a.email_status,
            "email": a.email
        })
    return data

@app.post("/api/verification/approve")
def verify_docs(payload: dict, db: Session = Depends(get_db)):
    app_id = payload.get("appId")
    app = db.query(models.Application).filter(models.Application.application_id == app_id).first()
    if not app:
        raise HTTPException(status_code=404, detail="Applicant not found")
        
    app.doc_status = models.DocStatus.VERIFIED
    db.commit()
    return {"success": True}

@app.post("/api/verification/reject")
def reject_docs(payload: dict, db: Session = Depends(get_db)):
    app_id = payload.get("appId")
    app = db.query(models.Application).filter(models.Application.application_id == app_id).first()
    if not app:
        raise HTTPException(status_code=404, detail="Applicant not found")
        
    app.doc_status = models.DocStatus.REJECTED
    # Logic: If rejected, revoke seat?
    if app.allocation_status == models.AllocationStatus.ALLOCATED:
        app.allocation_status = models.AllocationStatus.REVOKED # Add enum or just string?
        # If enum doesn't support REVOKED, wait. Model has WAITLISTED, ALLOCATED.
        # Check models.py
        # Assuming REJECTED implies seat loss. We set status to NULL or specific.
        app.allocation_status = None 
        # Also free up seat in Dept?
        dept = db.query(models.Department).filter(models.Department.name == app.allocated_department).first()
        if dept and dept.occupied_seats > 0:
            dept.occupied_seats -= 1
            
    db.commit()
    return {"success": True}

# --- COMMUNICATION ---
@app.post("/api/communication/send-offer")
def send_offer(payload: dict, db: Session = Depends(get_db)):
    app_id = payload.get("appId")
    app = db.query(models.Application).filter(models.Application.application_id == app_id).first()
    if not app:
        raise HTTPException(status_code=404, detail="Applicant not found")
    
    # Validation
    if app.doc_status != models.DocStatus.VERIFIED:
        raise HTTPException(status_code=400, detail="Documents not verified")
    if app.allocation_status != models.AllocationStatus.ALLOCATED:
        raise HTTPException(status_code=400, detail="No seat allocated")
        
    # Simulate Email Sending
    print(f"Sending Email to {app.email}...")
    
    app.email_status = "SENT"
    db.commit()
    return {"success": True}

if __name__ == "__main__":
    import uvicorn
    # Serve Static Files (MOVED TO END to avoid shadowing API routes)
    from fastapi.staticfiles import StaticFiles
    # Mount the root directory
    app.mount("/", StaticFiles(directory=".", html=True), name="static")
    
    uvicorn.run(app, host="0.0.0.0", port=5000)
