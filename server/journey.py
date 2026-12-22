"""Synthetic onboarding journey. Storage, transactions and command concurrency live upstream."""

from __future__ import annotations

import copy
import json
from datetime import date, datetime, timedelta
from typing import Any
from uuid import uuid4

Person = dict[str, Any]
State = dict[str, Any]

_ACTORS = {
    "hr": "Mira Shah",
    "reviewer": "Anika Roy",
    "finance": "Dev Jain",
    "joiner": "Tanmay Kalra",
    "manager": "Girish Das",
    "it": "Arjun Rao",
    "admin": "Neha Singh",
}
_ALLOWED = {
    "launch": {"hr"},
    "accept": {"hr"},
    "remind": {"hr"},
    "correct": {"hr", "joiner"},
    "document": {"hr", "joiner"},
    "notice": {"joiner"},
    "confirm": {"joiner"},
    "buddy": {"manager"},
    "goals": {"manager"},
    "checkin": {"manager"},
    "ticket": {"hr", "manager", "joiner"},
    "update": {"hr", "manager", "joiner"},
    "resolve": {"it"},
    "card": {"admin"},
    "ctc": {"hr", "reviewer"},
    "exception": {"hr", "reviewer"},
    "payroll": {"finance"},
    "reconcile": {"hr", "it", "joiner", "manager"},
}


def _date(value: str) -> date:
    try:
        parsed = date.fromisoformat(value)
        if parsed.isoformat() != value:
            raise ValueError
        return parsed
    except (TypeError, ValueError):
        raise ValueError("Expected an ISO date (YYYY-MM-DD).") from None


def record(
    s: State, p: Person, actor: str, action: str, detail: str, step: int
) -> None:
    """Prepend an event; callers must provide a non-sensitive detail."""
    s["sequence"] = s.get("sequence", 0) + 1
    when = datetime.fromisoformat(s["clock"] + "T09:00:00+05:30") + timedelta(
        milliseconds=s["sequence"]
    )
    p.setdefault("events", []).insert(
        0,
        {
            "at": when.isoformat(),
            "ref": uuid4().hex[:10],
            "actor": actor,
            "action": action,
            "detail": detail,
            "policy": s["policy"],
            "step": step,
        },
    )


def _base(
    id: str,
    name: str,
    start: str,
    added: str,
    manager: str,
    manager_id: str,
    *,
    service: str = "Pending",
    unit: str = "Direct Supply Operations",
) -> Person:
    return {
        "id": id,
        "name": name,
        "unit": unit,
        "location": "Gurugram",
        "manager": manager,
        "managerId": manager_id,
        "start": start,
        "added": added,
        "service": service,
        "grade": "T2",
        "site": "Quattro Tower",
        "email": f"{id}@example.test",
        "version": 1,
        "accepted": False,
        "started": False,
        "ready": False,
        "login": False,
        "card": False,
        "notice": False,
        "confirmed": False,
        "welcome": False,
        "day30": False,
        "asset": "",
        "ticket": "",
        "buddy": "",
        "checkin": "",
        "correction": "",
        "document": "Missing",
        "ctc": "Pending",
        "payroll": "Locked",
        "exception": "Skipped",
        "reason": "",
        "reminder": "",
        "startedAt": "",
        "completedAt": "",
        "update": "",
        "goals": ["", "", ""],
        "events": [],
    }


def seed() -> list[Person]:
    """Return independent, labelled synthetic workflow examples, not imported events."""
    people = [
        _base(
            "59729", "Tanmay Kalra", "2026-12-13", "2026-11-24", "Girish Das", "57899"
        ),
        _base(
            "59739", "Sakshi Kaul", "2026-11-13", "2026-10-20", "Lalit Singh", "57001"
        ),
        _base(
            "59744", "Naman Sinha", "2027-01-01", "2026-12-07", "Karan Narang", "57002"
        ),
        _base(
            "59753",
            "Saurabh Mehta",
            "2026-12-12",
            "2026-12-08",
            "Falguni Varma",
            "57003",
        ),
        _base(
            "59755",
            "Piyush Kapoor",
            "2026-11-30",
            "2026-11-10",
            "Lavanya Srivastava",
            "57004",
        ),
        _base(
            "53193",
            "Tanmay Kalra",
            "2022-06-01",
            "2022-05-01",
            "Other Manager",
            "57005",
            service="Active",
            unit="Customer Experience & Operations",
        ),
        _base(
            "53723",
            "Chetan Bedi",
            "2021-03-01",
            "2021-02-01",
            "Girish Das",
            "57899",
            service="Active",
        ),
        _base(
            "52341",
            "Riya Sharma",
            "2025-08-01",
            "2025-07-01",
            "Girish Das",
            "57899",
            service="Active",
        ),
        _base(
            "52110",
            "Aditi Rao",
            "2024-01-01",
            "2023-12-01",
            "Other Manager",
            "57005",
            service="Active",
            unit="Customer Experience & Operations",
        ),
    ]
    s = {"clock": "2026-12-04", "policy": 1}
    p = people[0]
    p.update(
        accepted=True,
        started=True,
        startedAt="2026-12-04",
        asset="Unknown",
        _allocation="A17",
        document="Verified",
    )
    record(
        s,
        p,
        "Demo fixture",
        "Offer accepted",
        "Synthetic replay event; not a source field.",
        1,
    )
    record(
        s,
        p,
        "Demo fixture",
        "Allocation pending reconciliation",
        "Simulated provider acknowledgement timed out.",
        8,
    )
    ready = people[2]
    ready.update(
        accepted=True,
        started=True,
        startedAt="2026-12-04",
        asset="A17",
        login=True,
        confirmed=True,
        card=True,
        notice=True,
        document="Verified",
        ctc="Approved",
        buddy="Chetan Bedi",
        goals=["Meet the team", "Shadow support", "Handle a case"],
        checkin="2027-01-08",
    )
    record(
        s, ready, "Demo fixture", "Ready replay", "Synthetic readiness evidence.", 11
    )
    exception = people[3]
    exception.update(
        accepted=True,
        started=True,
        startedAt="2026-12-04",
        asset="Unknown",
        exception="Pending",
        document="Failed",
    )
    record(
        s,
        exception,
        "Demo fixture",
        "Exception raised",
        "Synthetic exception requires review.",
        13,
    )
    done = people[7]
    done.update(
        accepted=True,
        started=True,
        startedAt="2025-07-20",
        completedAt="2025-08-31",
        asset="A17",
        login=True,
        confirmed=True,
        card=True,
        notice=True,
        document="Verified",
        ctc="Approved",
        payroll="Approved",
        buddy="Chetan Bedi",
        goals=["Meet the team", "Shadow support", "Handle a case"],
        checkin="2025-08-08",
        welcome=True,
        day30=True,
    )
    record(
        s,
        done,
        "Demo fixture",
        "Completed replay",
        "Synthetic historical journey, not source history.",
        12,
    )
    return people


def _ready(p: Person) -> bool:
    return bool(
        p.get("started")
        and p.get("accepted")
        and p.get("asset") not in ("", "Unknown", None)
        and p.get("login")
        and p.get("confirmed")
        and p.get("card")
        and p.get("notice")
        and p.get("document") == "Verified"
        and p.get("buddy")
        and len(p.get("goals", [])) == 3
        and all(p.get("goals", []))
        and p.get("exception") in ("Skipped", "Approved")
    )


def _status(p: Person) -> tuple[str, str, str]:
    if not p.get("started"):
        return "Not started", "HR", "Review source and accepted offer event"
    if p.get("completedAt"):
        return "Complete", "", ""
    if p.get("exception") not in ("Skipped", "Approved"):
        return "Blocked", "HR reviewer", "Exception requires review"
    if p.get("asset") in ("", "Unknown", None):
        return "Blocked", "IT", "Verify equipment allocation"
    if not p.get("login"):
        return "Blocked", "IT", "Sign-in is not verified"
    if _ready(p):
        return "Ready", "", ""
    if not p.get("notice") or not p.get("confirmed") or p.get("document") != "Verified":
        return "In progress", "Joiner", "Complete joiner checks"
    if not p.get("card"):
        return "In progress", "Admin", "Issue access card"
    return "In progress", "Manager", "Complete buddy and plan"


def project(p: Person, role: str) -> Person:
    """Return a detached, least-privilege projection; caller also scopes rows."""
    if role not in _ACTORS:
        raise PermissionError("Unknown role.")
    stage, owner, blocker = _status(p)
    common = {
        "id",
        "name",
        "unit",
        "location",
        "manager",
        "managerId",
        "start",
        "added",
        "service",
        "grade",
        "site",
        "version",
        "started",
        "startedAt",
    }
    visible = {
        "joiner": {
            "email",
            "accepted",
            "login",
            "card",
            "notice",
            "confirmed",
            "welcome",
            "day30",
            "asset",
            "ticket",
            "buddy",
            "checkin",
            "correction",
            "document",
            "reminder",
            "update",
            "goals",
        },
        "manager": {
            "accepted",
            "login",
            "card",
            "confirmed",
            "welcome",
            "day30",
            "asset",
            "ticket",
            "buddy",
            "checkin",
            "reminder",
            "update",
            "goals",
        },
        "it": {"email", "login", "asset", "ticket", "update"},
        "admin": {"card"},
        "finance": {"accepted", "notice", "document", "ctc", "payroll", "exception"},
        "reviewer": {
            "accepted",
            "notice",
            "document",
            "ctc",
            "payroll",
            "exception",
            "reason",
        },
    }
    if role == "hr":
        result = {k: copy.deepcopy(v) for k, v in p.items() if not k.startswith("_")}
    else:
        result = {
            k: copy.deepcopy(v) for k, v in p.items() if k in common | visible[role]
        }
        # Histories can include sensitive free text and are not shared wholesale.
        result["events"] = []
    result.update(stage=stage, ready=_ready(p), owner=owner, blocker=blocker)
    return result


def _decision(value: str) -> tuple[str, str]:
    try:
        data = json.loads(value)
    except (ValueError, TypeError):
        raise ValueError("Decision must be a JSON object.") from None
    if not isinstance(data, dict) or set(data) != {"outcome", "reason"}:
        raise ValueError("Decision requires outcome and reason.")
    outcome, reason = data["outcome"], data["reason"]
    if (
        outcome not in ("Approved", "Declined", "Clarification")
        or not isinstance(reason, str)
        or len(reason) > 500
    ):
        raise ValueError("Invalid decision or reason.")
    reason = reason.strip()
    if outcome != "Approved" and not reason:
        raise ValueError("A reason is required for this decision.")
    return outcome, reason


def _scope(p: Person, role: str) -> None:
    if role == "joiner" and p.get("id") != "59729":
        raise PermissionError("Outside demo joiner scope.")
    if role == "manager" and p.get("managerId") != "57899":
        raise PermissionError("Outside demo manager scope.")
    if role in ("it", "admin", "finance") and not p.get("started"):
        raise PermissionError("Only started cases are in scope.")


def apply(s: State, p: Person, role: str, action: str, value: str = "") -> str:
    if action not in _ALLOWED:
        raise ValueError("Unknown action.")
    if role not in _ALLOWED[action]:
        raise PermissionError("Action not permitted for this role.")
    _scope(p, role)
    if not isinstance(value, str):
        raise TypeError("Value must be a string.")
    actor = _ACTORS[role]
    if action in ("ctc", "exception") and s.get("reviewer", "hr") != role:
        raise PermissionError("Only the designated reviewer may decide.")
    if action not in ("accept", "launch", "remind", "correct") and not p.get("started"):
        raise ValueError("Start the journey first.")
    step, detail = 0, ""
    if action == "accept":
        if p.get("service") != "Pending" or p.get("started") or p.get("accepted"):
            raise ValueError(
                "Replay acceptance requires an unstarted pending case without acceptance."
            )
        p["accepted"] = True
        step, detail = 1, "Synthetic offer acceptance replay after source date review."
    elif action == "launch":
        if p.get("started") or p.get("service") != "Pending" or not p.get("accepted"):
            raise ValueError("Launch requires an accepted, unstarted pending case.")
        p.update(started=True, startedAt=s["clock"], asset="Unknown")
        # Dispatch is upstream: do not invent a provider receipt or duplicate an allocation.
        step, detail = (
            3,
            "Synthetic journey started; equipment requires provider verification.",
        )
    elif action == "remind":
        if not p.get("started"):
            raise ValueError("Start the journey before sending a reminder.")
        p["reminder"] = s["clock"]
        step, detail = 2, "Demo reminder recorded; no message sent."
    elif action == "correct":
        field = value.strip()
        if field not in (
            "name",
            "start",
            "email",
            "manager",
            "location",
            "site",
            "grade",
        ):
            raise ValueError("Choose a supported source field.")
        p["correction"] = field
        step, detail = 3, "Correction requested for " + field + "; source unchanged."
    elif action == "document":
        if value not in ("valid", "invalid"):
            raise ValueError("Document result must be valid or invalid.")
        p["document"] = "Verified" if value == "valid" else "Failed"
        step, detail = 6, "Synthetic structured document " + p["document"].lower() + "."
    elif action == "notice":
        if not p.get("accepted"):
            raise ValueError("Offer acceptance is required.")
        p["notice"] = True
        step, detail = 2, "Privacy notice acknowledged."
    elif action == "confirm":
        if not p.get("login"):
            raise ValueError("IT must verify sign-in before acknowledgement.")
        p["confirmed"] = True
        step, detail = 9, "Joiner acknowledged sign-in."
    elif action == "buddy":
        if (
            value != "Chetan Bedi"
            or p.get("id") == "53723"
            or p.get("managerId") != "57899"
        ):
            raise ValueError("Buddy is not an eligible demo candidate.")
        p["buddy"] = value
        step, detail = 11, "Manager selected Chetan Bedi; availability is unverified."
    elif action == "goals":
        try:
            goals = json.loads(value)
        except ValueError:
            raise ValueError("Goals must be a JSON array.") from None
        if (
            not isinstance(goals, list)
            or len(goals) != 3
            or any(
                not isinstance(x, str) or not x.strip() or len(x) > 200 for x in goals
            )
        ):
            raise ValueError(
                "Provide exactly three non-empty goals of at most 200 characters."
            )
        p["goals"] = [x.strip() for x in goals]
        step, detail = 11, "Manager updated the three-goal plan."
    elif action == "checkin":
        _date(value)
        if _date(value) < _date(p["start"]):
            raise ValueError("Check-in cannot precede the start date.")
        p["checkin"] = value
        step, detail = 11, "Manager scheduled a check-in for " + value + "."
    elif action == "ticket":
        if p.get("ticket"):
            return "Existing ticket " + p["ticket"] + " retained; no duplicate created."
        if p["login"]:
            raise ValueError("Access is already verified.")
        p["ticket"] = "IT-42" if p["id"] == "59729" else "IT-" + p["id"]
        step, detail = 9, f"Simulated sign-in ticket {p['ticket']} opened."
    elif action == "update":
        if p.get("login"):
            raise ValueError("This ticket is resolved.")
        if not p.get("ticket") or value not in ("VPN", "Sign-in"):
            raise ValueError(
                "An existing ticket and VPN or Sign-in update are required."
            )
        p["update"] = value
        step, detail = 9, "Added " + value + " context to the existing ticket."
    elif action == "resolve":
        if not p.get("ticket"):
            raise ValueError("An existing ticket is required.")
        p["login"] = True
        step, detail = (
            9,
            "IT verified simulated sign-in recovery; ticket receipt retained.",
        )
    elif action == "card":
        if not p.get("site"):
            raise ValueError("A confirmed site is required.")
        p["card"] = True
        step, detail = 10, "Simulated access card issued for confirmed site."
    elif action in ("ctc", "exception", "payroll"):
        outcome, reason = _decision(value)
        if action == "exception" and p.get("exception") == "Skipped":
            raise ValueError("There is no active exception to decide.")
        if action == "payroll" and not (
            p.get("accepted")
            and p.get("notice")
            and p.get("ctc") == "Approved"
            and p.get("document") == "Verified"
            and p.get("exception") in ("Skipped", "Approved")
        ):
            raise ValueError(
                "Payroll is locked until acceptance, notice, approved CTC, verified document and exception checks pass."
            )
        if action == "exception" and not reason:
            raise ValueError("Exception decisions require a reason.")
        p[action] = outcome
        p.setdefault("_reasons", {})[action] = reason
        step = {"ctc": 4, "exception": 13, "payroll": 14}[action]
        detail = action.upper() + " decision: " + outcome + "."
    else:  # reconcile: only this path reads the private provider receipt
        if p.get("asset") not in ("", "Unknown", None):
            return "Allocation already verified; no additional allocation made."
        receipt = p.get("_allocation")
        if not receipt:
            raise ValueError("No reliable allocation receipt; hold for IT review.")
        p["asset"] = receipt
        step, detail = (
            8,
            f"Existing simulated allocation {receipt} reconciled; no new allocation made.",
        )
    if action in ("notice", "document", "ctc", "exception") and (
        p.get("accepted")
        and p.get("notice")
        and p.get("ctc") == "Approved"
        and p.get("document") == "Verified"
        and p.get("exception") in ("Skipped", "Approved")
    ):
        if p["payroll"] == "Locked":
            p.update(payroll="Pending", draft="D-" + p["id"])
            record(
                s,
                p,
                "Payroll adapter",
                "Draft prepared",
                p["draft"] + " · Not signed",
                7,
            )
    elif action in ("document", "ctc", "exception"):
        p.update(payroll="Locked", draft="")
    record(s, p, actor, action, detail, step)
    return detail


def tick(s: State, p: Person) -> bool:
    """Deliver synthetic timed events once; never infer acceptance from a date."""
    if not p.get("started") or not p.get("accepted"):
        return False
    today, start = _date(s["clock"]), _date(p["start"])
    changed = False
    if today >= start and not p.get("welcome"):
        p["welcome"] = True
        record(
            s, p, "Demo scheduler", "welcome", "Simulated Day 1 welcome delivered.", 12
        )
        changed = True
    if today >= start + timedelta(days=30) and not p.get("day30") and p["welcome"]:
        p["day30"] = True
        record(
            s, p, "Demo scheduler", "day30", "Simulated Day 30 follow-up delivered.", 12
        )
        changed = True
    if (
        p.get("day30")
        and _ready(p)
        and p["payroll"] == "Approved"
        and not p["completedAt"]
    ):
        p["completedAt"] = s["clock"]
        changed = True
    return changed
