from sqlalchemy.orm import Session
from backend_python import models
from datetime import datetime, date

class MeritCalculator:
    @staticmethod
    def calculate_age(dob: date) -> int:
        if not dob:
            return 18 # Default if missing
        today = datetime.now().date()
        return today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))

    @staticmethod
    def calculate_score(app: models.Application) -> float:
        # Components
        # 1. Entrance Score (Max 100)
        c_entrance = float(app.entrance_score) if app.entrance_score else 0.0
        
        # 2. 12th Marks (Max 100)
        c_12th = float(app.marks_12th) if app.marks_12th else 0.0
        
        # 3. Age Bonus (Standard Rule: Younger gets bonus)
        # <= 18: 5 points
        # 19: 3 points
        # >= 20: 1 points
        age = MeritCalculator.calculate_age(app.dob)
        
        if age <= 18:
            age_bonus = 5
        elif age == 19:
            age_bonus = 3
        else:
            age_bonus = 1
            
        c_age_factor = float(age_bonus)
        
        # Formula: (entrance * 0.6) + (class12 * 0.3) + (age_bonus * 0.1)
        score = (c_entrance * 0.6) + (c_12th * 0.3) + (c_age_factor * 0.1)
        
        return round(score, 2)

def calculate_merit_and_rank(db: Session):
    """
    Central function to calculate score and rank for ALL valid applications.
    Single Source of Truth algorithm.
    """
    # 1. Fetch all non-rejected applications
    # We rank everyone who is SUBMITTED, RANKED, or ALLOCATED.
    apps = db.query(models.Application).filter(
        models.Application.application_status.in_(['SUBMITTED', 'RANKED', 'ALLOCATED', 'WAITLISTED', 'UNDER_REVIEW'])
    ).all()
    
    scored_apps = []
    
    # 2. Calculate Merit Score
    for app in apps:
        # Calculate Age
        age = MeritCalculator.calculate_age(app.dob)
        
        # Calculate Score
        score = MeritCalculator.calculate_score(app)
        
        # Update Model
        app.merit_score = score
        # Store age for reference if needed, but model doesn't have it. We use DOB.
        
        scored_apps.append({
            "app": app,
            "merit": score,
            "entrance": app.entrance_score if app.entrance_score else 0.0,
            "age": age
        })
        
    # 3. Sort
    # Rules: merit_score DESC, entrance_score DESC, age DESC (Younger First)
    # Using DOB for Age sort: Later DOB = Younger Age.
    # So sorting by DOB DESC puts Younger first.
    scored_apps.sort(key=lambda x: (
        x["merit"],
        x["entrance"],
        x["app"].dob or date.min # Younger (Larger Date) first
    ), reverse=True)
    
    # 4. Assign Rank
    for idx, item in enumerate(scored_apps):
        rank = idx + 1
        app = item["app"]
        
        # Only update if changed to avoid unnecessary DB writes? 
        # SQLA handles dirty checking.
        app.merit_rank = rank
        
        # Sync status if still just submitted
        if app.application_status == "SUBMITTED":
            app.application_status = "RANKED"
            
    db.commit()
    return len(scored_apps)
