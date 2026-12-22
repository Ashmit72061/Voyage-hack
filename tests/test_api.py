import importlib
import json
import sys
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient


@pytest.fixture
def api(tmp_path, monkeypatch):
    # Both the relative data directory and database belong exclusively to this test.
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'sandbox.db'}")
    monkeypatch.setenv("SESSION_SECRET", "test-only-session-secret")
    for name in list(sys.modules):
        if name == "server" or name.startswith("server."):
            del sys.modules[name]
    main = importlib.import_module("server.main")
    with TestClient(main.app) as client:
        yield client, main
    importlib.import_module("server.store").engine.dispose()


def login(client, role="hr"):
    response = client.post("/api/demo", json={"role": role})
    assert response.status_code == 200, response.text
    return response.json()


def state(client):
    response = client.get("/api/state")
    assert response.status_code == 200, response.text
    return response.json()


def person(s, id="59729"):
    return next(p for p in s["people"] if p["id"] == id)


def command(client, s, action, value="", id="59729", **extra):
    version = (
        s["policy"]
        if action
        in {
            "pause",
            "agentPause",
            "outage",
            "publish",
            "advance",
            "extension",
            "dryRun",
        }
        else person(s, id)["version"]
    )
    return client.post(
        "/api/command",
        json=dict(
            role=s["role"], action=action, id=id, version=version, value=value, **extra
        ),
    )


def ask(client, role, text, **extra):
    response = client.post("/api/ask", json=dict(role=role, text=text, **extra))
    assert response.status_code == 200, response.text
    return response.json()


def test_model_trial_permissions_outage_and_sensitive_text(api):
    c, _ = api
    payload = {"text": "Who will show me around?"}
    assert c.post("/api/compare", json=payload).status_code == 401
    login(c, "manager")
    assert c.post("/api/compare", json=payload).status_code == 403
    s = login(c)
    assert c.post("/api/compare", json={"text": "Approve salary"}).status_code == 422
    assert c.post("/api/compare", json=payload).status_code == 503
    assert command(c, s, "outage", "on").is_success
    assert c.post("/api/compare", json=payload).status_code == 409


def test_inference_is_scoped_and_read_only_even_for_request_labels(api, monkeypatch):
    c, main = api
    before = login(c, "it")
    calls = []

    def fake(text, mode):
        calls.append((text, mode))
        return [
            {
                "tier": "small",
                "model": "test",
                "intent": "request",
                "topic": "documents",
                "tokens": 10,
                "milliseconds": 35,
                "reason": "trial",
            }
        ]

    monkeypatch.setattr(main, "infer", fake)
    reply = ask(c, "it", "59729 Tanmay Kalra, can I see that form? demo@example.test")
    assert len(calls) == 1
    assert all(
        word not in calls[0][0]
        for word in ("59729", "Tanmay", "Kalra", "demo@example.test")
    )
    assert "clarify" in reply["answer"] and "proposal" not in reply
    assert state(c)["people"] == before["people"]
    assert state(c)["measurements"] == []
    ask(c, "it", "Who will show me around?", id="59729", mode="rules")
    ask(c, "it", "Approve salary", id="59729")
    ask(c, "it", "53193 Who will show me around?")
    assert len(calls) == 1


def test_uncertain_small_result_gets_one_second_pass_or_clarification(api, monkeypatch):
    c, _ = api
    m = importlib.import_module("server.inference")
    monkeypatch.setattr(m, "available", lambda: ["small", "large"])

    def classify(tier, text, reason):
        return {
            "tier": tier,
            "model": tier,
            "intent": "lookup",
            "topic": "sign-in" if tier == "small" else "buddy",
            "tokens": 9,
            "milliseconds": 7,
            "reason": reason,
        }

    monkeypatch.setattr(m, "classify", classify)
    before = login(c, "joiner")
    text = "Who will show me around?"
    small = ask(c, "joiner", text, mode="small")
    assert "clarify" in small["answer"]
    routed = ask(c, "joiner", text)
    assert "Buddy:" in routed["answer"]
    assert [r["tier"] for r in routed["inference"]] == ["small", "large"]
    assert state(c)["people"] == before["people"]
    assert len(login(c)["measurements"]) == 3


def test_permissions_and_session_role_cannot_be_spoofed(api):
    c, _ = api
    assert c.get("/api/state").status_code == 401
    s = login(c, "joiner")
    assert c.get("/api/directory").status_code == 403
    assert c.post("/api/reset").status_code == 403
    assert command(c, s, "card").status_code == 403
    assert (
        c.post(
            "/api/command",
            json={
                "role": "hr",
                "action": "pause",
                "id": "",
                "version": 1,
                "value": "on",
            },
        ).status_code
        == 403
    )
    assert person(state(c)) == person(s)


def test_ambiguous_tanmay_requires_selection_without_write(api):
    c, _ = api
    before = login(c)
    r = ask(c, "hr", "Tanmay Kalra ka onboarding status batao.")
    assert set(r["choices"]) == {"59729", "53193"}
    assert "id" not in r and "proposal" not in r
    assert state(c)["people"] == before["people"]


def test_reconcile_existing_allocation_never_creates_duplicate(api):
    c, _ = api
    s = login(c)
    assert person(s)["asset"] == "Unknown"
    r = command(c, s, "reconcile")
    assert r.status_code == 200, r.text
    s = r.json()
    assert person(s)["asset"] == "A17"
    events = person(s)["events"]
    r = command(c, s, "reconcile")
    assert r.status_code == 200
    assert person(r.json())["asset"] == "A17"
    assert person(r.json())["events"] == events
    assert not [x for x in r.json()["receipts"] if x.startswith("asset:59729")]


def test_assistant_preview_receipt_and_no_duplicate_ticket(api):
    c, _ = api
    s = login(c, "joiner")
    r = ask(c, "joiner", "Please raise a ticket for sign-in", id="59729")
    assert r["proposal"] == "ticket" and r["preview"]
    assert person(state(c))["ticket"] == ""
    result = command(c, s, "ticket", channel="assistant", preview=r["preview"])
    assert result.status_code == 200, result.text
    assert person(result.json())["ticket"] == "IT-42"
    again = ask(c, "joiner", "Still can’t sign in, already raised this yesterday.")
    assert "IT-42" in again["answer"] and again["proposal"] == "update"
    assert person(state(c))["ticket"] == "IT-42"


def test_assistant_reconciliation_returns_existing_receipt_once(api):
    c, _ = api
    login(c, "it")
    reply = ask(c, "it", "Try allocating the laptop again.", id="59729")
    assert "A17" in reply["answer"]
    assert "no second order" in reply["answer"].lower()
    first = person(state(c))
    assert first["asset"] == "A17"
    ask(c, "it", "Try allocating the laptop again.", id="59729")
    assert person(state(c))["version"] == first["version"]


def test_read_only_negation_never_proposes_or_writes(api):
    c, _ = api
    before = login(c, "joiner")
    r = ask(c, "joiner", "Please check if my ID is active. Don't raise a ticket yet.")
    assert "proposal" not in r
    assert person(state(c)) == person(before)


@pytest.mark.parametrize("role", ["manager", "joiner", "it", "admin"])
def test_role_privacy_and_out_of_scope_denial(api, role):
    c, _ = api
    s = login(c, role)
    assert all(
        not ({"amount", "reason", "ctc", "payroll", "exception"} & p.keys())
        for p in s["people"]
    )
    assert all(p["events"] == [] for p in s["people"])
    if role in ("manager", "joiner"):
        assert "53193" not in {p["id"] for p in s["people"]}
        r = ask(c, role, "Show me the salary of 53193.")
        assert "53193" not in r["answer"] and "id" not in r


def test_stale_approval_and_direct_agent_approval_denied(api):
    c, _ = api
    s = login(c)
    decision = json.dumps({"outcome": "Approved", "reason": ""})
    denied = command(c, s, "ctc", decision, channel="assistant")
    assert denied.status_code == 403
    assert person(state(c))["ctc"] == "Pending"
    revised = command(c, s, "revise")
    assert revised.status_code == 200, revised.text
    stale = command(c, s, "ctc", decision)
    assert stale.status_code == 409
    assert person(state(c))["ctc"] == "Pending"
    fresh = command(c, revised.json(), "ctc", decision)
    assert fresh.status_code == 200
    assert person(fresh.json())["ctc"] == "Approved"


def test_double_click_has_one_decision_receipt(api):
    c, _ = api
    s = login(c)
    value = json.dumps({"outcome": "Approved", "reason": ""})
    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = list(pool.map(lambda _: command(c, s, "ctc", value), range(2)))
    assert all(r.status_code == 200 for r in responses), [r.text for r in responses]
    p = person(state(c))
    assert p["ctc"] == "Approved"
    assert len([e for e in p["events"] if e["action"] == "ctc"]) == 1
    assert all("DEC-" in r.json()["message"] for r in responses)


def test_pause_after_preview_blocks_dispatch_then_resume(api):
    c, _ = api
    s = login(c)
    preview = ask(c, "hr", "Please raise a sign-in ticket", id="59729")
    assert preview["proposal"] == "ticket"
    paused = command(c, s, "agentPause", "on")
    assert paused.status_code == 200
    blocked = command(c, s, "ticket", channel="assistant", preview=preview["preview"])
    assert blocked.status_code == 403
    assert person(state(c))["ticket"] == ""
    resumed = command(c, paused.json(), "agentPause", "off")
    assert resumed.status_code == 200
    sent = command(
        c, resumed.json(), "ticket", channel="assistant", preview=preview["preview"]
    )
    assert sent.status_code == 200, sent.text
    assert person(sent.json())["ticket"] == "IT-42"


MANIFEST = """workflow: buddy_flow
version: 1
trigger: day_7_due
steps:
  - id: verify
    skill: verify_buddy
    owner: manager
  - id: notify
    skill: notify_buddy
    owner: manager
    needs: [verify]
"""


def test_invalid_manifest_and_valid_extension_single_effect(api):
    c, _ = api
    s = login(c)
    invalid = command(c, s, "extension", MANIFEST.replace("notify_buddy", "payroll"))
    assert invalid.status_code == 409
    assert state(c)["receipts"] == [] and state(c)["manifests"] == []
    dry = command(c, s, "dryRun", MANIFEST)
    assert dry.status_code == 200 and "0 effects" in dry.json()["message"]
    assert state(c)["receipts"] == []
    first = command(c, s, "extension", MANIFEST)
    assert first.status_code == 200, first.text
    second = command(c, first.json(), "extension", MANIFEST)
    assert second.status_code == 200
    assert second.json()["receipts"].count("buddy:day7:fixture-01") == 1
    assert len(second.json()["manifests"]) == 1


def test_worker_restart_processes_pending_job_once(api):
    c, _ = api
    login(c)
    store = importlib.import_module("server.store")
    worker = importlib.import_module("server.worker")
    from sqlalchemy import select

    with store.engine.connect() as conn:
        sid = conn.scalar(select(store.spaces.c.sid))
    with store.locked(sid) as s:
        s["jobs"].append("buddy:day7:fixture-01")
    importlib.reload(worker).run_once()
    importlib.reload(worker).run_once()
    s = state(c)
    assert s["receipts"].count("buddy:day7:fixture-01") == 1
    assert "buddy:day7:fixture-01" not in s["jobs"]


def test_expired_session_cannot_read_or_mutate(api):
    c, _ = api
    s = login(c)
    store = importlib.import_module("server.store")
    from sqlalchemy import select

    with store.engine.connect() as conn:
        sid = conn.scalar(select(store.spaces.c.sid))
    with store.locked(sid) as data:
        data["expires"] = 0
    assert c.get("/api/state").status_code == 401
    assert command(c, s, "ticket").status_code == 401


def test_old_decision_retry_after_offer_revision_is_stale(api):
    c, _ = api
    initial = login(c)
    decision = json.dumps({"outcome": "Approved", "reason": ""})
    approved = command(c, initial, "ctc", decision)
    assert approved.status_code == 200, approved.text
    revised = command(c, approved.json(), "revise")
    assert revised.status_code == 200, revised.text
    retry = command(c, initial, "ctc", decision)
    assert retry.status_code == 409, retry.text
    assert person(state(c))["ctc"] == "Pending"


def test_reviewer_scope_and_policy_invalidate_old_version(api):
    c, _ = api
    hr = login(c)
    old_version = person(hr)["version"]
    reviewer = login(c, "reviewer")
    assert reviewer["people"] == []
    decision = json.dumps({"outcome": "Approved", "reason": ""})
    denied = c.post(
        "/api/command",
        json={
            "role": "reviewer",
            "action": "ctc",
            "id": "59729",
            "version": old_version,
            "value": decision,
        },
    )
    assert denied.status_code == 403
    hr = login(c)
    published = command(
        c, hr, "publish", json.dumps({"reviewer": "reviewer", "restrictions": []})
    )
    assert published.status_code == 200, published.text
    reviewer = login(c, "reviewer")
    assert person(reviewer)["ctc"] == "Pending"
    assert person(reviewer)["amount"]
    stale = c.post(
        "/api/command",
        json={
            "role": "reviewer",
            "action": "ctc",
            "id": "59729",
            "version": old_version,
            "value": decision,
        },
    )
    assert stale.status_code == 409, stale.text
    assert person(state(c))["ctc"] == "Pending"
    approved = command(c, reviewer, "ctc", decision)
    assert approved.status_code == 200, approved.text
    assert person(approved.json())["ctc"] == "Approved"


def test_manifest_cannot_notify_without_verification_dependency(api):
    c, _ = api
    s = login(c)
    unverified = """workflow: buddy_flow
version: 1
trigger: day_7_due
steps:
  - id: notify
    skill: notify_buddy
    owner: manager
"""
    for action in ("dryRun", "extension"):
        response = command(c, s, action, unverified)
        assert response.status_code == 409, response.text
    after = state(c)
    assert after["receipts"] == [] and after["manifests"] == []


@pytest.mark.parametrize(
    "text",
    [
        "Check my sign-in status; do not create an IT ticket.",
        "Is my account active? Please hold off on raising a ticket.",
        "Login check karo, ticket mat banana.",
        "Mera login dekho, abhi IT ko ticket nahi bhejna.",
    ],
)
def test_negated_ticket_requests_are_read_only(api, text):
    c, _ = api
    before = login(c, "joiner")
    reply = ask(c, "joiner", text)
    assert "proposal" not in reply
    assert person(state(c)) == person(before)


@pytest.mark.parametrize(
    "text",
    [
        "What is my laptop status?",
        "Please only check the laptop, do not allocate another one.",
        "Laptop ka status batao, dobara mat bhejna.",
    ],
)
def test_equipment_status_and_negation_do_not_change_case(api, text):
    c, _ = api
    before = login(c, "joiner")
    reply = ask(c, "joiner", text)
    assert "proposal" not in reply
    assert person(state(c)) == person(before)


def test_policy_and_badge_answers_cite_applicable_source(api):
    c, _ = api
    before = login(c, "joiner")
    policy = ask(c, "joiner", "What is the onboarding policy?")
    assert "policy" in policy["source"].lower()
    assert "v1" in policy["source"].lower()
    badge = ask(c, "joiner", "Where do I show the badge?")
    assert "reception" in badge["answer"].lower()
    assert "P2" in badge["source"] and "4" in badge["source"]
    without_badge = ask(c, "joiner", "Can I enter without a badge?")
    assert "hr" in without_badge["answer"].lower()
    assert person(state(c)) == person(before)


def test_full_journey_through_day_30_closure(api):
    c, _ = api
    hr = login(c)
    ticket = command(c, hr, "ticket")
    assert ticket.status_code == 200, ticket.text
    reconciled = command(c, ticket.json(), "reconcile")
    assert reconciled.status_code == 200, reconciled.text
    it = login(c, "it")
    resolved = command(c, it, "resolve")
    assert resolved.status_code == 200, resolved.text
    admin = login(c, "admin")
    card = command(c, admin, "card")
    assert card.status_code == 200, card.text
    joiner = login(c, "joiner")
    notice = command(c, joiner, "notice")
    assert notice.status_code == 200, notice.text
    confirmed = command(c, notice.json(), "confirm")
    assert confirmed.status_code == 200, confirmed.text
    manager = login(c, "manager")
    buddy = command(c, manager, "buddy", "Chetan Bedi")
    assert buddy.status_code == 200, buddy.text
    goals = command(
        c,
        buddy.json(),
        "goals",
        json.dumps(["Meet team", "Shadow work", "Handle a case"]),
    )
    assert goals.status_code == 200, goals.text
    checkin = command(c, goals.json(), "checkin", "2026-12-20")
    assert checkin.status_code == 200, checkin.text
    hr = login(c)
    approved = command(c, hr, "ctc", json.dumps({"outcome": "Approved", "reason": ""}))
    assert approved.status_code == 200, approved.text
    finance = login(c, "finance")
    payroll = command(
        c, finance, "payroll", json.dumps({"outcome": "Approved", "reason": ""})
    )
    assert payroll.status_code == 200, payroll.text
    hr = login(c)
    assert person(hr)["ready"] is True
    assert person(hr)["completedAt"] == ""
    first = command(c, hr, "advance", "30")
    assert first.status_code == 200, first.text
    assert person(first.json())["welcome"] is True
    assert person(first.json())["day30"] is False
    second = command(c, first.json(), "advance", "30")
    assert second.status_code == 200, second.text
    completed = person(second.json())
    assert completed["day30"] is True
    assert completed["completedAt"] and completed["stage"] == "Complete"
    assert completed["payroll"] == "Approved"
