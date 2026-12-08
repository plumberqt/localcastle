from sqlalchemy import create_engine, event, text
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
    from app import models  # noqa: F401

    Base.metadata.create_all(bind=engine)

    with engine.begin() as conn:
        creator_cols = {row[1] for row in conn.execute(text("PRAGMA table_info(creators)"))}
        if "posts_limit" not in creator_cols:
            conn.execute(text("ALTER TABLE creators ADD COLUMN posts_limit INTEGER"))

        reel_info = list(conn.execute(text("PRAGMA table_info(reels)")))
        reel_cols = {row[1]: row for row in reel_info}

        if "post_type" not in reel_cols:
            conn.execute(text("ALTER TABLE reels ADD COLUMN post_type VARCHAR(20) NOT NULL DEFAULT 'REEL'"))
        if "archived_username" not in reel_cols:
            conn.execute(text("ALTER TABLE reels ADD COLUMN archived_username VARCHAR(100)"))
        if "archived_niche" not in reel_cols:
            conn.execute(text("ALTER TABLE reels ADD COLUMN archived_niche VARCHAR(100)"))
        if "video_url" not in reel_cols:
            conn.execute(text("ALTER TABLE reels ADD COLUMN video_url TEXT"))
        if "media_items_json" not in reel_cols:
            conn.execute(text("ALTER TABLE reels ADD COLUMN media_items_json TEXT"))

        # Backfill archived_username and archived_niche for existing rows
        conn.execute(
            text(
                """
                UPDATE reels
                SET archived_username = (SELECT username FROM creators WHERE creators.id = reels.creator_id),
                    archived_niche = (SELECT niche FROM creators WHERE creators.id = reels.creator_id)
                WHERE creator_id IS NOT NULL
                  AND (archived_username IS NULL OR archived_niche IS NULL)
                """
            )
        )

        # Rebuild reels table if creator_id is still NOT NULL so deleting a creator can keep their data
        creator_id_row = reel_cols.get("creator_id")
        if creator_id_row is not None and creator_id_row[3] == 1:
            conn.execute(text("PRAGMA foreign_keys=OFF"))
            conn.execute(
                text(
                    """
                    CREATE TABLE reels_new (
                        id INTEGER NOT NULL PRIMARY KEY,
                        creator_id INTEGER REFERENCES creators(id) ON DELETE SET NULL,
                        archived_username VARCHAR(100),
                        archived_niche VARCHAR(100),
                        reel_id VARCHAR(100) NOT NULL UNIQUE,
                        reel_url VARCHAR(500) NOT NULL,
                        post_type VARCHAR(20) NOT NULL DEFAULT 'REEL',
                        thumbnail_url TEXT,
                        local_thumbnail VARCHAR(300),
                        video_url TEXT,
                        media_items_json TEXT,
                        caption TEXT,
                        posted_at DATETIME,
                        views INTEGER NOT NULL DEFAULT 0,
                        likes INTEGER NOT NULL DEFAULT 0,
                        comments INTEGER NOT NULL DEFAULT 0,
                        engagement_rate FLOAT NOT NULL DEFAULT 0.0,
                        outlier_score FLOAT NOT NULL DEFAULT 1.0,
                        status VARCHAR(20) NOT NULL DEFAULT 'NORMAL',
                        is_bookmarked BOOLEAN NOT NULL DEFAULT 0,
                        last_scraped_at DATETIME NOT NULL,
                        created_at DATETIME NOT NULL
                    )
                    """
                )
            )
            conn.execute(
                text(
                    """
                    INSERT INTO reels_new (
                        id, creator_id, archived_username, archived_niche,
                        reel_id, reel_url, post_type, thumbnail_url, local_thumbnail,
                        video_url, media_items_json, caption, posted_at,
                        views, likes, comments, engagement_rate, outlier_score,
                        status, is_bookmarked, last_scraped_at, created_at
                    )
                    SELECT
                        id, creator_id, archived_username, archived_niche,
                        reel_id, reel_url, post_type, thumbnail_url, local_thumbnail,
                        video_url, media_items_json, caption, posted_at,
                        views, likes, comments, engagement_rate, outlier_score,
                        status, is_bookmarked, last_scraped_at, created_at
                    FROM reels
                    """
                )
            )
            conn.execute(text("DROP TABLE reels"))
            conn.execute(text("ALTER TABLE reels_new RENAME TO reels"))
            conn.execute(text("CREATE INDEX IF NOT EXISTS ix_reels_creator_id ON reels (creator_id)"))
            conn.execute(text("CREATE INDEX IF NOT EXISTS ix_reels_archived_username ON reels (archived_username)"))
            conn.execute(text("CREATE INDEX IF NOT EXISTS ix_reels_archived_niche ON reels (archived_niche)"))
            conn.execute(text("CREATE INDEX IF NOT EXISTS ix_reels_reel_id ON reels (reel_id)"))
            conn.execute(text("CREATE INDEX IF NOT EXISTS ix_reels_post_type ON reels (post_type)"))
            conn.execute(text("CREATE INDEX IF NOT EXISTS ix_reels_status ON reels (status)"))
            conn.execute(text("CREATE INDEX IF NOT EXISTS ix_reels_is_bookmarked ON reels (is_bookmarked)"))
            conn.execute(text("PRAGMA foreign_keys=ON"))
