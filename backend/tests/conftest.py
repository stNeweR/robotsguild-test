import os

os.environ.setdefault(
    "DATABASE_URL",
    "postgresql+psycopg://postgres:postgres@localhost:5432/meetings_test",
)
os.environ.setdefault("RATE_LIMIT", "1000/minute")
