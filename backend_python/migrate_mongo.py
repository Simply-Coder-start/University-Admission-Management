import pymongo
from sqlalchemy.orm import Session
from backend_python import models
from backend_python.database import SessionLocal, engine

# Connection String (Use exactly as provided)
MONGO_URI = "mongodb+srv://nametomer062_db_user:vS3YVbwW01YD0Pky@cluster0.ea0b7mv.mongodb.net/?appName=Cluster0"

def migrate():
    print("Connecting to MongoDB...")
    try:
        client = pymongo.MongoClient(MONGO_URI)
        print(f"Databases: {client.list_database_names()}")
        
        # Target the correct DB found in logs
        db_name = 'pacific_uni'
        if db_name not in client.list_database_names():
            print(f"Warning: {db_name} not found. Using 'test'?")
            db = client.get_database('test')
        else:
            db = client.get_database(db_name)
            
        print(f"Using Database: {db.name}")
        cols = db.list_collection_names()
        print(f"Collections: {cols}")
        
        # Determine collection
        col_name = 'applicants'
        if 'students' in cols: col_name = 'students'
        if 'users' in cols: col_name = 'users' # sometimes stored here
        if 'applicants' in cols: col_name = 'applicants'
        if 'applications' in cols: col_name = 'applications'
        
        collection = db[col_name]
        mongo_docs = list(collection.find())
        print(f"Found {len(mongo_docs)} docs in '{col_name}'.")
        
    except Exception as e:
        print(f"Mongo Connection Error: {e}")
        return

    print("Connecting to SQL Database...")
    sql_db = SessionLocal()
    
    count = 0
    for doc in mongo_docs:
        try:
            # Check exist
            email = doc.get('email')
            if not email:
                print(f"Skipping doc {doc.get('_id')} - No Email")
                continue
                
            # Check Email Existence
            exists_email = sql_db.query(models.Application).filter(models.Application.email == email).first()
            if exists_email:
                print(f"Skipping {email} - Email already exists in SQL")
                continue

            # Check ID Existence
            app_id = doc.get('application_id') or str(doc.get('_id'))
            exists_id = sql_db.query(models.Application).filter(models.Application.application_id == app_id).first()
            if exists_id:
                print(f"Skipping {app_id} - ID already exists in SQL")
                continue

            # Helper to clean score (handle strings like "88%")
            def clean_float(val):
                if val is None or val == "": return None
                if isinstance(val, (int, float)): return float(val)
                if isinstance(val, str):
                    try:
                        return float(val.replace('%', '').strip())
                    except:
                        return None
                return None

            app = models.Application(
                application_id=app_id,
                first_name=doc.get('first_name'),
                last_name=doc.get('last_name'),
                email=email,
                phone=doc.get('phone'),
                # dob handled carefully? Mongo stores string or ISODate?
                dob=None, 
                gender=doc.get('gender'),
                address=doc.get('address'),
                nationality=doc.get('nationality'),
                
                department=doc.get('department'),
                board_12th=doc.get('board_12th'),
                marks_12th=clean_float(doc.get('marks_12th')),
                board_10th=doc.get('board_10th'),
                marks_10th=clean_float(doc.get('marks_10th')),
                
                # entrance_score not in schema shown above, but might be in doc?
                # The schema had 'evaluation_score'
                entrance_score=clean_float(doc.get('evaluation_score') or doc.get('entrance_score')),
                
                # Status
                doc_status=doc.get('doc_status', 'PENDING'),
                application_status=doc.get('application_status', 'SUBMITTED'),
                allocation_status=doc.get('allocation_status', None)
            )
            
            sql_db.add(app)
            sql_db.commit() # Commit individually to isolate errors
            count += 1
        except Exception as e:
            sql_db.rollback() # Rollback on error so session is clean for next
            print(f"Error migrating doc {doc.get('email')}: {e}")
            
    # sql_db.commit() # Removed global commit
    print(f"Successfully migrated {count} applicants.")
    sql_db.close()

if __name__ == "__main__":
    migrate()
