from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
import os
from dotenv import load_dotenv

load_dotenv()

# DEFAULT TO SQLITE FOR DEMO/DEV IF MYSQL VARS NOT PRESENT
# In production, user will populate MYSQL_USER, MYSQL_PASSWORD etc in .env
DB_USER = os.getenv("MYSQL_USER", "root")
DB_PASSWORD = os.getenv("MYSQL_PASSWORD", "")
DB_HOST = os.getenv("MYSQL_HOST", "localhost")
DB_NAME = os.getenv("MYSQL_DB", "pacific_admissions")
DB_PORT = os.getenv("MYSQL_PORT", "3306")

# Construct URL
# If DB_DRIVER is strictly 'mongo' in env, we ignore it here as we are building the SQL backend requested.
# We will use sqlite fallback `sqlite:///./pacific.db` if connection fails or for ease of migration context.
# BUT requirements said "MySQL". 
# I will use a conditional logic.

SQLALCHEMY_DATABASE_URL = f"mysql+pymysql://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}"

# Fallback for dev environment without local MySQL:
if not os.getenv("MYSQL_USER"):
    print("⚠️  No MySQL credentials found in .env. Falling back to SQLite for development.")
    SQLALCHEMY_DATABASE_URL = "sqlite:///./pacific_admissions.db"

engine = create_engine(
    SQLALCHEMY_DATABASE_URL, 
    connect_args={"check_same_thread": False} if "sqlite" in SQLALCHEMY_DATABASE_URL else {}
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
