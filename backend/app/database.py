from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.config import DB_PATH, ensure_data_dirs

ensure_data_dirs()

DATABASE_URL = f"sqlite:///{DB_PATH.as_posix()}"

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False, "timeout": 30},
    echo=False,
)


@event.listens_for(engine, "connect")
def _set_sqlite_pragma(dbapi_connection, connection_record):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA journal_mode=WAL;")
    cursor.execute("PRAGMA foreign_keys=ON;")
    cursor.close()


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    from sqlalchemy import text
    from app import models  # noqa: F401

    Base.metadata.create_all(bind=engine)

    # Lightweight additive migrations for existing SQLite databases
    with engine.begin() as conn:
        reel_cols = {row[1] for row in conn.execute(text("PRAGMA table_info(reels)"))}
        if "post_type" not in reel_cols:
            conn.execute(text("ALTER TABLE reels ADD COLUMN post_type VARCHAR(20) NOT NULL DEFAULT 'REEL'"))
            conn.execute(text("CREATE INDEX IF NOT EXISTS ix_reels_post_type ON reels (post_type)"))

        creator_cols = {row[1] for row in conn.execute(text("PRAGMA table_info(creators)"))}
        if "posts_limit" not in creator_cols:
            conn.execute(text("ALTER TABLE creators ADD COLUMN posts_limit INTEGER"))
