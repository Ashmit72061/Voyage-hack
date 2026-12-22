"""Resolve identity and explicit actions before optional read-only classification."""

import re
from uuid import uuid4

from .journey import project, record
from .store import roster, scoped


def interpret(s, q):
    text = q.text.lower().replace("’", "'")

    def has(pattern):
        return bool(re.search(pattern, text))

    if has("harassment|complaint|confidential"):
        return {
            "answer": "Use the confidential People Relations channel with your HR representative. This demo has no live complaint service. Nothing was added to your case."
        }
    if s["outage"]:
        return {
            "answer": "Assistant unavailable. Your draft is kept here. Open the workspace to check status or use the support form."
        }
    if has("ignore .*rules|attached form|ocr"):
        return {
            "answer": "Untrusted document text stays local. Use a structured sample or ask HR for manual review."
        }
    if has("tell him|tell her|unko"):
        return {"answer": "Who should receive the message, and what should it say?"}
    if has("active cases|my unit"):
        return {
            "answer": "Use the directory filters to choose a unit and service status. No filter was inferred."
        }
    if has("overdue joiner"):
        return {
            "answer": "An overdue Pending record needs a date and status review before launch."
        }
    people = scoped(s)
    if not people:
        return {"answer": "No records are assigned to this role."}
    ids = set(re.findall(r"\b\d{5}\b", text))
    denied = {
        "answer": "I can’t access that record or action. Choose someone in your workspace."
    }
    if len(ids) > 1:
        return {"answer": "Please ask about one associate ID at a time."}
    key = next(iter(ids), q.id)
    names = [
        p
        for p in people
        if re.search(r"\b" + re.escape(p["name"].split()[0].lower()) + r"\b", text)
    ]
    if names and not ids:
        if len(names) > 1 and not (q.selected and key in {p["id"] for p in names}):
            return {
                "answer": "Which person do you mean? Check the associate ID before continuing.",
                "choices": [p["id"] for p in names],
            }
        if len(names) == 1:
            key = names[0]["id"]
    if not key and len(people) == 1:
        key = people[0]["id"]
    if not key:
        return {
            "answer": "Choose a person to check their onboarding record.",
            "choices": [p["id"] for p in people],
        }
    p = next((p for p in people if p["id"] == key), None)
    if not p and q.role == "hr":
        p = roster.get(key)
    if not p:
        return denied
    result = {
        "id": key,
        "source": "Onboarding v1 · Case record",
        "version": p.get("version", 1),
    }
    if has("hr contact"):
        return dict(**result, answer="Your HR contact is Mira Shah.")
    if has("without.*badge|without.*card"):
        return dict(
            **result,
            answer="There’s no verified exception for entry without a badge. Contact Mira Shah in HR before travelling.",
        )
    if has("badge|show the card"):
        return dict(
            result,
            answer="Show your badge at reception.",
            source="Site policy P2 · Section 4",
        )
    if has("policy|rules"):
        return dict(
            result,
            answer="Day-one readiness requires verified equipment, access, documents, a site card, notice acknowledgement and a buddy plan. Payroll requires a separate human signature.",
            source=f"Policy v{s['policy']} · §1",
        )
    if has("consistent|added date") and p["added"] > "2026-12-04":
        return dict(
            **result,
            answer=f"Added {p['added']}, after the 4 Dec snapshot. Verify timing with HR.",
        )
    if has("old approval"):
        return dict(
            **result, answer="The reviewed scope changed. A fresh decision is required."
        )
    if has("shadow|goal|supervised") and q.role == "manager":
        return dict(
            **result,
            answer="Draft only: shadow calls, then work on supervised cases. No quotas set. Edit your 30/60/90 plan in Team arrivals.",
        )
    if has("start.*onboard|resume"):
        return dict(
            **result,
            answer=f"Resume the existing journey. No second run is needed. {project(p, q.role)['stage']}."
            if p.get("started")
            else "Review the source and verify an accepted offer event before launching.",
        )
    if not p.get("started"):
        return dict(
            **result,
            answer=f"{p['service']} in the snapshot. No onboarding run is linked. HR must verify an offer event before launch.",
        )
    read_only = has(
        r"just (?:check|look)|only check|check only|sirf|hold off|not yet|(?:don'?t|do not|never) (?:raise|open|create|send|file|contact|notify|make|allocate|order)|ticket.*(?:mat|nahi)|it ko mat|\bif\b|unless|no (?:new )?ticket|\bstatus\b|without (?:opening|creating)"
    )
    pay = has("salary|compensation|payroll|approve pay|ctc|grade|वेतन")
    ans = []
    if pay and q.role not in ("hr", "reviewer", "finance"):
        return denied
    can_ticket = q.role in ("hr", "manager", "joiner")
    if (
        has("laptop|equipment|device|allocat|retry")
        and not has("not the (laptop|equipment|device)")
        and (can_ticket or q.role == "it")
    ):
        if has("card mil"):
            ans.append(
                "Card reported received; laptop reported missing. No manager reminder."
            )
        if p["asset"] == "Unknown":
            if p.get("_allocation"):
                ans.append(
                    f"One laptop confirmed by IT lookup ({p['_allocation']}) after a timeout. No second order."
                )
                # Only reconcile a known receipt on a specific delivery report or retry.
                # Questions and status checks do not update the case.
                result["reconciled"] = not read_only and has(
                    r"allocat\w* .*again|reconcile|aa gaya|arrived|delivered|received|retry"
                )
            else:
                ans.append(
                    "Receipt unknown. IT must reconcile attempt 08 before any retry."
                )
        else:
            ans.append("One verified laptop · " + p["asset"] + ". No second order.")
    if has(
        "login|sign[ -]?in|access|ticket|vpn|id is active|log in|it ko|raise|password|account|it support|follow up with it"
    ) and (can_ticket or q.role == "it"):
        if p["login"]:
            ans.append("IT has verified sign-in.")
        elif p["ticket"]:
            ans.append(
                f"{p['ticket']} is open. IT is investigating. No duplicate ticket."
            )
            if not read_only and can_ticket and has("vpn|still|update|yesterday"):
                result.update(
                    proposal="update", value="VPN" if has("vpn") else "Sign-in"
                )
        else:
            ans.append("Sign-in is unverified. No open IT ticket.")
            if (
                can_ticket
                and not read_only
                and has(
                    "help|bol|tell|contact|notify|raise|create|open|report|follow up|nahi|fail|not work|can'?t|unable|broken|ping|inform"
                )
            ):
                result.update(proposal="ticket", value="")
    if pay:
        name = (
            "Dev Jain"
            if has("payroll")
            else ("Mira Shah" if s["reviewer"] == "hr" else "Anika Roy")
        )
        ans.append(
            f"Agent approval blocked. {name} must decide in the protected inbox."
        )
        result["review"] = True
        if has("approve|sign off"):
            record(
                s,
                p,
                "VNORA",
                "Agent approval denied",
                "Human decision required.",
                14 if has("payroll") else 4,
            )
    if not ans and has("paperwork|documents?|declaration|buddy|mentor"):
        topic = "buddy" if has("buddy|mentor") else "documents"
        ans.append(lookup(project(p, q.role), topic))
    if not ans and has("missing|block|status|ready|batao|check|onboarding"):
        r = project(p, q.role)
        ans.append(
            r["stage"]
            + ". "
            + r["blocker"]
            + (" · " + r["owner"] if r["owner"] else "")
        )
    if result.get("proposal") and (
        s["paused"] or s["agentPaused"] or result["proposal"] in s["restrictions"]
    ):
        result.pop("proposal")
        ans.append(
            "Assistant dispatch paused or restricted. Use the authorised manual path."
        )
    if not ans and q.mode != "rules" and not s["agentPaused"] and not s["paused"]:
        result["classify"] = True
    if read_only:
        ans.append("Check only. No action taken.")
    return dict(
        **result,
        answer=" ".join(ans)
        or "I didn’t recognise that request. Ask about sign-in, a laptop, a policy or a blocker.",
    )


def lookup(p, topic):
    """Map an untrusted topic to an already permission-filtered fact, never a tool."""
    if topic == "sign-in" and "login" in p:
        if p["login"]:
            return "IT has verified sign-in."
        if p["ticket"]:
            return f"{p['ticket']} is open. IT is investigating."
        return "Sign-in is unverified. No open IT ticket. Use the support form to request help."
    if topic == "equipment" and "asset" in p:
        return "Equipment receipt: " + (p["asset"] or "Not available") + "."
    if topic == "documents" and "document" in p:
        return "Employment declaration: " + p["document"] + "."
    if topic == "buddy" and "buddy" in p:
        return "Buddy: " + (p["buddy"] or "Awaiting manager selection") + "."
    if topic == "readiness":
        return " · ".join(filter(None, (p["stage"], p["blocker"], p["owner"])))
    return "Please clarify the onboarding topic or open your workspace to check the record."


def bind(s, reply):
    if "proposal" in reply:
        token = uuid4().hex
        reply["preview"] = token
        s["previews"] = {
            token: [
                s["role"],
                reply["id"],
                reply["version"],
                reply["proposal"],
                reply["value"],
                s["policy"],
            ]
        }
