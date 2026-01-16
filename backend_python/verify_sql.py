from sqlalchemy.orm import Session
from backend_python import models
from backend_python.database import SessionLocal

def verify():
    db = SessionLocal()
    count = db.query(models.Application).count()
    print(f"Total Applications in SQL: {count}")
    
    apps = db.query(models.Application).all()
    for app in apps:
        print(f"- {app.first_name} {app.last_name} ({app.email}) - {app.application_status}")
    
    db.close()

if __name__ == "__main__":
    verify()
