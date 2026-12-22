"""The SQL row is the transaction boundary for one isolated demo workspace."""

import json
import os
from contextlib import contextmanager
from datetime import date, timedelta
from pathlib import Path

from sqlalchemy import JSON, Column, MetaData, String, Table, create_engine, select

from .inference import available
from .journey import project, seed

folder = Path(".data")
folder.mkdir(exist_ok=True)
engine = create_engine(os.getenv("DATABASE_URL") or "sqlite:///.data/vnora.db")
meta = MetaData()
spaces = Table(
    "sandboxes",
    meta,
    Column("sid", String, primary_key=True),
    Column("data", JSON, nullable=False),
)
meta.create_all(engine)
source = Path(os.getenv("ROSTER_PATH", folder / "roster.json"))
roster = (
    {r["id"]: r for r in json.loads(source.read_text())} if source.is_file() else {}
)


def initial():
    people = seed()
    if roster:
        # Attach one synthetic historical run to a real synthetic snapshot key.
        history = next(
            r
            for r in roster.values()
            if r["service"] == "Active"
            and r["start"].startswith("2025-08")
            and r["noticeFlag"] == "No"
        )
        people = people[:8]
        people[7]["id"] = history["id"]
        for p in people:
            p.update(roster[p["id"]])
        d = date.fromisoformat(history["start"])
        people[7].update(
            startedAt=str(d - timedelta(days=12)),
            completedAt=str(d + timedelta(days=30)),
            checkin=str(d + timedelta(days=7)),
        )
    for p in people:
        if p["started"]:
            if p["completedAt"]:
                p["events"][0]["at"] = p["completedAt"] + "T09:00:00+05:30"
            p["amount"] = "₹8,40,000 / year"
            if p["ctc"] == "Approved":
                p.update(
                    asset="A-" + p["id"],
                    draft="D-" + p["id"],
                    buddy="Assigned colleague",
                )
                if p["payroll"] == "Locked":
                    p["payroll"] = "Pending"
    people[3]["_allocation"] = "A-59753"
    return {
        "people": people,
        "policy": 1,
        "sequence": 5,
        "paused": False,
        "agentPaused": False,
        "outage": False,
        "clock": "2026-12-04",
        "reviewer": "hr",
        "restrictions": [],
        "manifests": [],
        "policies": ["v1 · Mira Shah · Protected minimum"],
        "buddyFixture": {
            "active": True,
            "confirmed": True,
            "owner": "manager",
            "day": 7,
        },
        "jobs": [],
        "receipts": [],
        "previews": {},
        "handled": {},
        "dataset": "TBO · 04 Dec 2026" if roster else "Sample · 04 Dec 2026",
    }


def visible(p, role):
    if role == "hr":
        return True
    if role == "joiner":
        return p["id"] == "59729"
    if role == "manager":
        return p["managerId"] == "57899" and p["started"] and not p["completedAt"]
    return p["started"] and not p["completedAt"]


def scoped(s):
    if s["role"] == "reviewer" and s["reviewer"] != "reviewer":
        return []
    return [p for p in s["people"] if visible(p, s["role"])]


def view(s, message=""):
    role = s["role"]
    people = []
    for p in scoped(s):
        r = project(p, role)
        if role == "finance" or role == s["reviewer"]:
            r["amount"] = p.get("amount", "")
            r["draft"] = p.get("draft", "")
            r["reasons"] = {
                a: v
                for a, v in p.get("_reasons", {}).items()
                if (a == "payroll") == (role == "finance")
            }
        else:
            r.pop("amount", None)
            r.pop("reason", None)
        people.append(r)
    out = {
        k: s[k]
        for k in (
            "role",
            "policy",
            "clock",
            "paused",
            "agentPaused",
            "outage",
            "dataset",
            "reviewer",
        )
    }
    for k in ("restrictions", "manifests", "policies", "jobs", "receipts"):
        out[k] = s[k] if role == "hr" else []
    return dict(
        **out,
        people=people,
        message=message,
        models=available(),
        measurements=s.get("measurements", []) if role == "hr" else [],
    )


@contextmanager
def locked(sid, read_only=False):
    with engine.begin() as conn:
        if engine.dialect.name == "sqlite" and not read_only:
            conn.exec_driver_sql("BEGIN IMMEDIATE")
        condition = spaces.c.sid == sid
        query = select(spaces.c.data).where(condition)
        data = conn.scalar(query if read_only else query.with_for_update())
        workspace = data or {}
        yield workspace
        if read_only:
            return
        if data is None and workspace:
            conn.execute(spaces.insert().values(sid=sid, data=workspace))
        elif data is not None and not workspace:
            conn.execute(spaces.delete().where(condition))
        elif data is not None:
            conn.execute(spaces.update().where(condition).values(data=workspace))
