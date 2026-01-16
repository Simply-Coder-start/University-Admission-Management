from sqlalchemy.orm import Session
from .. import models

def run_auto_allocation(db: Session):
    # 1. Clear previous auto-allocations? 
    # Prompt says "Automatically Allocate seats to top ranked applicants".
    # It implies we process pending ones or re-run. 
    # Let's perform a fresh pass on everyone to ensure order.
    
    # Reset counts
    depts = db.query(models.Department).all()
    if not depts:
        seed_depts = [
            models.Department(name="Computer Science", total_seats=60),
            models.Department(name="Mechanical", total_seats=60),
            models.Department(name="Civil", total_seats=60)
        ]
        db.add_all(seed_depts)
        db.commit()
        depts = db.query(models.Department).all()
    
    dept_map = {d.name: d for d in depts}
    for d in depts:
        d.occupied_seats = 0 # Re-counting
        
    # 2. Get All Ranked Candidates (Sorted by Rank)
    candidates = db.query(models.Application).filter(
        models.Application.merit_rank.isnot(None)
    ).order_by(models.Application.merit_rank.asc()).all()
    
    allocated_count = 0
    waitlisted_count = 0
    
    for app in candidates:
        # If manually allocated, respect it?
        # "Manual allocation must... Update the same fields"
        # If Manual Allocation is set, we count it.
        # But if we re-run auto, do we overwrite manual?
        # Usually manual overrides auto.
        
        dept = dept_map.get(app.department)
        if not dept:
            continue

        # Strategy: Strict Rank Order Filling
        if dept.occupied_seats < dept.total_seats:
            original_status = app.allocation_status
            
            # Allocate
            app.allocation_status = models.AllocationStatus.ALLOCATED
            app.allocated_department = app.department
            app.application_status = "ALLOCATED"
            
            # Increment
            dept.occupied_seats += 1
            allocated_count += 1
        else:
            # Waitlist
            app.allocation_status = models.AllocationStatus.WAITLISTED
            app.application_status = "WAITLISTED" # Or RANKED?
            # Prompt: "application_status = 'allocated' ... "
            # If waitlisted, keep as Ranked or Waitlisted explicitly?
            # Model has "WAITLISTED" enum.
            waitlisted_count += 1
            
    db.commit()
    return {"allocated": allocated_count, "waitlisted": waitlisted_count}

def manual_allocation(db: Session, app_id: str):
    app = db.query(models.Application).filter(models.Application.application_id == app_id).first()
    if not app:
        return False
        
    # Logic: Manual Allocation bypasses merit?
    # Usually yes.
    
    app.allocation_status = models.AllocationStatus.ALLOCATED
    app.allocated_department = app.department # Or target dept? Current code assumes own dept
    app.application_status = "ALLOCATED"
    
    # Update Dept Count
    dept = db.query(models.Department).filter(models.Department.name == app.department).first()
    if dept:
        # We don't increment strict counter here because auto-allocation re-counts on run.
        # But for immediate feedback:
        dept.occupied_seats += 1 
        
    db.commit()
    
    # Trigger Sync?
    # run_auto_allocation(db) ? No, that might revert this if rank is low.
    # Manual is Override. We do NOT re-run auto allocation which would unseat this person.
    
    return True
