
from sqlalchemy import create_engine, text
from sqlalchemy.orm import declarative_base, sessionmaker

from app.core.config import settings


# Create the SQLAlchemy database engine.
engine = create_engine(
    settings.database_url,
    pool_pre_ping=True,
    echo=settings.app_env == "development",
)

# Create database sessions.
SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)

# Base class for future database models.
Base = declarative_base()


# Dependency for FastAPI endpoints.
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# Verify that PostgreSQL is reachable.
def check_database_connection() -> bool:
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        return True
    except Exception:
        return False
