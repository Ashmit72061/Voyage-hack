import time

from sqlalchemy import select

from .commands import dispatch
from .store import engine, locked, spaces


def run_once():
    with engine.connect() as conn:
        ids = conn.scalars(
            select(spaces.c.sid).where(
                spaces.c.data["jobs"][0].as_string().is_not(None)
            )
        ).all()
    for sid in ids:
        with locked(sid) as s:
            if s.get("jobs"):
                dispatch(s)


if __name__ == "__main__":
    while True:
        run_once()
        time.sleep(2)
