import os
import secrets
import time
from uuid import uuid4

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from starlette.middleware.sessions import SessionMiddleware

from .assistant import bind, interpret, lookup
from .commands import RESERVED, command, dispatch, person
from .inference import infer, mask, protected, uncertain
from .journey import apply, project, record
from .schema import Ask, Command, Login, Measurement, Reply, State, Trial
from .store import folder, initial, locked, roster, scoped, view


def signing_key():
    if os.getenv("SESSION_SECRET"):
        return os.environ["SESSION_SECRET"]
    path = folder / "session.key"
    if not path.exists():
        with path.open("x") as f:
            f.write(secrets.token_hex(32))
        path.chmod(0o600)
    return path.read_text()


app = FastAPI()
app.add_middleware(
    SessionMiddleware,
    secret_key=signing_key(),
    session_cookie="vnora_demo",
    same_site="strict",
    max_age=7200,
    https_only=os.getenv("SESSION_HTTPS_ONLY", "").lower() == "true",
)


@app.middleware("http")
async def private(request: Request, call_next):
    if (
        request.method == "POST"
        and request.headers.get("sec-fetch-site") == "cross-site"
    ):
        return JSONResponse({"detail": "Cross-site request blocked."}, 403)
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    return response


def sid(req):
    if not req.session.get("sid"):
        raise HTTPException(401, "Sign in to continue.")
    return req.session["sid"]


def check(req, s, role=None):
    if (
        not s
        or s.get("expires", 0) < time.time()
        or s.get("epoch") != req.session.get("epoch")
    ):
        req.session.clear()
        raise HTTPException(401, "This demo invitation expired. Choose a new session.")
    if role and s["role"] != role:
        raise HTTPException(403, "Your role changed. Refresh this page.")


@app.post("/api/demo")
def demo(req: Request, q: Login) -> State:
    key = req.session.get("sid", uuid4().hex)
    with locked(key) as s:
        if not s or s.get("expires", 0) < time.time():
            s.update(initial())
        elif s["epoch"] != req.session.get("epoch"):
            raise HTTPException(401, "Session changed.")
        s.update(
            role=q.role, expires=time.time() + 7200, epoch=uuid4().hex, previews={}
        )
        req.session.update(sid=key, epoch=s["epoch"])
        return view(s)


@app.post("/api/logout")
def logout(req: Request):
    with locked(sid(req)) as s:
        check(req, s)
        s.clear()
    req.session.clear()
    return {"ok": True}


@app.get("/api/state")
def state(req: Request) -> State:
    with locked(sid(req), read_only=True) as s:
        check(req, s)
        return view(s)


@app.get("/api/directory")
def directory(req: Request):
    with locked(sid(req), read_only=True) as s:
        check(req, s, "hr")
    return list(roster.values())


@app.post("/api/reset")
def reset(req: Request) -> State:
    with locked(sid(req)) as s:
        check(req, s, "hr")
        replacement = initial()
        # Old tabs must not be able to approve a different episode after reset.
        version = max(p["version"] for p in s["people"]) + 1
        for p in replacement["people"]:
            p["version"] = version
        replacement.update(role="hr", expires=s["expires"], epoch=uuid4().hex)
        req.session.update(epoch=replacement["epoch"])
        s.clear()
        s.update(replacement)
        return view(s, "Demo reset.")


@app.post("/api/command")
def execute(req: Request, c: Command) -> State:
    key = sid(req)
    try:
        with locked(key) as s:
            check(req, s, c.role)
            message = command(s, c)
        with locked(key) as s:
            check(req, s, c.role)
            dispatch(s)
            if c.action == "extension" and message.endswith("queued."):
                message = (
                    "BUD-07 · One simulated notification"
                    if "buddy:day7:fixture-01" in s["receipts"]
                    else "Held by current policy."
                )
            return view(s, message)
    except PermissionError as e:
        if c.action in RESERVED:
            with locked(key) as s:
                check(req, s, c.role)
                try:
                    record(
                        s,
                        person(s, c.id),
                        c.channel,
                        "Approval denied",
                        "Not the assigned human.",
                        {"ctc": 4, "exception": 13, "payroll": 14}[c.action],
                    )
                except PermissionError:
                    pass
        raise HTTPException(403, str(e)) from e
    except ValueError as e:
        raise HTTPException(409, str(e)) from e


@app.post("/api/ask")
def ask(req: Request, q: Ask) -> Reply:
    key = sid(req)
    with locked(key) as s:
        check(req, s, q.role)
        reply = interpret(s, q)
        reply["routing"] = "Rules · No model call"
        if reply.pop("reconciled", False) and not (s["paused"] or s["agentPaused"]):
            p = person(s, reply["id"])
            apply(s, p, q.role, "reconcile")
            p["version"] += 1
            reply["version"] = p["version"]
        bind(s, reply)
        if not reply.pop("classify", False) or protected(q.text):
            return reply
        text = mask(q.text, scoped(s))

    # CPU inference must not hold the database lock. Check permissions again
    # before returning a fresh fact, even when a different tab changed roles.
    attempts = infer(text, q.mode)
    with locked(key) as s:
        check(req, s, q.role)
        if s["outage"] or s["paused"] or s["agentPaused"]:
            raise HTTPException(409, "Assistant paused or unavailable.")
        if not attempts:
            reply["routing"] = "Rules · Local inference unavailable"
            return reply
        p = next((p for p in scoped(s) if p["id"] == reply["id"]), None)
        if not p:
            raise HTTPException(403, "This case is no longer assigned to you.")
        label = attempts[-1]
        topic = "unknown" if uncertain(label, text) else label["topic"]
        reply.update(
            version=p["version"],
            answer=lookup(project(p, q.role), topic) + " No action taken.",
            inference=attempts,
            routing=" → ".join(a["model"] for a in attempts) + " · Read only",
        )
        s["measurements"] = (s.get("measurements", []) + attempts)[-50:]
        return reply


@app.post("/api/compare")
def compare(req: Request, q: Trial) -> list[Measurement]:
    key = sid(req)
    with locked(key, read_only=True) as s:
        check(req, s, "hr")
        if s["outage"] or s["paused"] or s["agentPaused"]:
            raise HTTPException(
                409, "Resume the assistant and workflow before testing."
            )
        text = mask(q.text, scoped(s))
        if not text or protected(q.text):
            raise HTTPException(
                422, "Use a synthetic, non-sensitive onboarding question."
            )
    attempts = infer(text, "compare")
    with locked(key, read_only=True) as s:
        check(req, s, "hr")
    if not attempts:
        raise HTTPException(
            503, "Local inference unavailable. Check the installed weights and runtime."
        )
    return attempts
