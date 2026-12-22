import json
from datetime import date, timedelta
from uuid import uuid4

from .journey import apply, record, tick
from .manifest import validate
from .store import roster, scoped

RESERVED = {"ctc", "payroll", "exception"}
GLOBAL = {"pause", "agentPause", "outage", "advance", "publish", "extension", "dryRun"}


def person(s, id):
    p = next((p for p in scoped(s) if p["id"] == id), None)
    if not p:
        raise PermissionError("This record is outside your workspace.")
    return p


def stale():
    raise ValueError("This preview is stale. Review the latest version and try again.")


def configure(s, c):
    if c.role != "hr":
        raise PermissionError("HR access required.")
    if c.version != s["policy"]:
        stale()
    a, v = c.action, c.value
    if a in ("pause", "agentPause", "outage"):
        key = {"pause": "paused", "agentPause": "agentPaused", "outage": "outage"}[a]
        if v not in ("on", "off"):
            raise ValueError("Choose on or off.")
        s[key] = v == "on"
        s["policies"].insert(0, f"{key} {v} · Mira Shah · {s['clock']}")
        return f"{key} switched {v}."
    if a == "publish":
        data = json.loads(v)
        if (
            not isinstance(data, dict)
            or data.get("reviewer") not in ("hr", "reviewer")
            or not isinstance(data.get("restrictions"), list)
            or any(
                x not in ("ticket", "update", "notify_buddy")
                for x in data["restrictions"]
            )
        ):
            raise ValueError("Unknown reviewer or restriction.")
        s["policy"] += 1
        s.update(reviewer=data["reviewer"], restrictions=data["restrictions"])
        for p in s["people"]:
            p["version"] += 1
        reviewer = "Mira Shah" if s["reviewer"] == "hr" else "Anika Roy"
        s["policies"].insert(
            0,
            f"v{s['policy']} · {reviewer} · Protected minimum "
            + ", ".join(s["restrictions"]),
        )
        return "Policy validated and published."
    if a == "advance":
        if s["paused"] or v not in ("1", "7", "30"):
            raise ValueError("Resume the workflow and choose a valid interval.")
        s["clock"] = str(date.fromisoformat(s["clock"]) + timedelta(days=int(v)))
        s["jobs"].append("timer:" + s["clock"])
        return "Replay clock advanced."
    m, skills = validate(v)
    if a == "dryRun":
        return "Valid · " + " → ".join(skills) + " · Manager · Day 7 · 0 effects"
    if s["paused"] or "notify_buddy" in s["restrictions"]:
        raise ValueError("Dispatch paused or restricted by policy.")
    for old in s["manifests"]:
        existing, _ = validate(old)
        if (
            m.workflow == existing.workflow
            and m.version == existing.version
            and existing != m
        ):
            raise ValueError("Published version is immutable. Increment the version.")
    if not any(validate(raw)[0] == m for raw in s["manifests"]):
        s["manifests"].insert(0, v)
    key = "buddy:day7:fixture-01"
    if key in s["receipts"]:
        return "BUD-07 · Existing receipt · 0 new notifications"
    if key not in s["jobs"]:
        s["jobs"].append(key)
        s["buddyManifest"] = v
    return "Day 7 fixture queued."


def dispatch(s):
    """All adapters are local transactions. No external I/O inside the lock."""
    if s["paused"]:
        return False
    changed = False
    for job in list(s["jobs"]):
        if job.startswith("timer:"):
            for p in s["people"]:
                if tick(s, p):
                    p["version"] += 1
        elif job.startswith("buddy:"):
            if "notify_buddy" in s["restrictions"]:
                continue
            fixture = s.get("buddyFixture", {})
            plan = (
                validate(s["buddyManifest"])[1]
                if s.get("buddyManifest")
                else ["verify_buddy", "notify_buddy"]
            )
            verified = False
            for skill in plan:
                if skill == "verify_buddy":
                    verified = (
                        fixture.get("active")
                        and fixture.get("confirmed")
                        and fixture.get("owner") == "manager"
                        and fixture.get("day") == 7
                    )
                    if not verified:
                        break
                elif skill == "notify_buddy" and verified:
                    s["buddyNotification"] = {
                        "receipt": "BUD-07",
                        "owner": "manager",
                        "policy": s["policy"],
                        "at": s["clock"],
                    }
            if not verified:
                continue
        elif job.startswith("asset:"):
            p = next(p for p in s["people"] if p["id"] == job.split(":")[1])
            if not p["started"] or not p["accepted"]:
                continue
            p.setdefault("_allocation", "A-" + p["id"])
            record(
                s,
                p,
                "IT adapter",
                "Allocation request",
                "Provider committed; response lost. Check status before retry.",
                8,
            )
        else:
            continue
        if job not in s["receipts"]:
            s["receipts"].append(job)
        s["jobs"].remove(job)
        changed = True
    return changed


def command(s, c):
    a, v = c.action, c.value
    if c.channel == "assistant" and a not in ("ticket", "update", "reconcile"):
        raise PermissionError(
            "Agent denied. Reserved actions require the assigned human."
        )
    if a in GLOBAL:
        return configure(s, c)
    p = person(s, c.id)
    if s["paused"]:
        raise ValueError("Workflow paused. Resume before dispatch.")
    if c.channel == "assistant":
        if s["agentPaused"] or a in s["restrictions"] or s["outage"]:
            raise PermissionError("Assistant paused or restricted. Nothing dispatched.")
        if s["previews"].get(c.preview) != [c.role, c.id, c.version, a, v, s["policy"]]:
            stale()
    if a == "launch" and c.role == "hr" and p["started"]:
        return "Resumed existing journey."
    if a == "ticket" and p["ticket"] and c.role in ("hr", "manager", "joiner"):
        return "Existing ticket " + p["ticket"] + " · No duplicate created."
    handle = json.dumps([c.role, p["id"], a, c.version, v])
    if a in RESERVED and handle in s["handled"]:
        if p["version"] != c.version + 1:
            stale()
        return "Already handled · " + s["handled"][handle]
    if p["version"] != c.version:
        stale()
    if p["completedAt"]:
        raise ValueError("This run is complete.")
    if a in RESERVED and p[a] != "Pending":
        raise ValueError("Decision locked or already handled.")
    if a == "buddy" and roster:
        buddy = roster["53723"]
        if (
            buddy["unit"] != p["unit"]
            or buddy["service"] != "Active"
            or buddy["noticeFlag"] != "No"
        ):
            raise ValueError("Buddy is no longer eligible.")
    if a == "fault" and c.role == "hr" and p["started"] and p.get("_allocation"):
        p["asset"] = "Unknown"
        record(
            s,
            p,
            "IT adapter",
            "Response lost",
            "Allocation still exists. Reconcile before retrying.",
            8,
        )
        result = "Lost acknowledgement replayed."
    elif a == "revise" and c.role == "hr" and p["started"]:
        for field in ("payroll", "ctc"):
            p.get("_reasons", {}).pop(field, None)
        p.update(
            ctc="Pending",
            payroll="Locked",
            draft="",
            amount="₹9,20,000 / year"
            if p.get("amount") != "₹9,20,000 / year"
            else "₹8,40,000 / year",
        )
        record(s, p, "Mira Shah", "Offer revised", "Previous approval invalidated.", 4)
        result = "Offer changed. A fresh review is required."
    else:
        result = apply(s, p, c.role, a, v)
    if a == "launch":
        p["amount"] = "₹8,40,000 / year"
        s["jobs"].append("asset:" + p["id"])
    if a in RESERVED:
        receipt = "DEC-" + uuid4().hex[:7]
        p["events"][0]["detail"] += " · " + receipt
        result += " · " + receipt
        s["handled"][handle] = result
    if p["day30"]:
        tick(s, p)
    p["version"] += 1
    return result
