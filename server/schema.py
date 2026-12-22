from typing import Literal, NotRequired, TypedDict

from pydantic import BaseModel, ConfigDict, Field

Role = Literal["hr", "manager", "joiner", "it", "admin", "finance", "reviewer"]


class Login(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    role: Role


class Command(Login):
    id: str
    version: int
    action: str
    value: str = Field(default="", max_length=4096)
    channel: Literal["form", "assistant"] = "form"
    preview: str = ""


class Ask(Login):
    text: str = Field(min_length=1, max_length=1200)
    id: str = ""
    selected: bool = False
    mode: Literal["auto", "small", "rules"] = "auto"


class Trial(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    text: str = Field(min_length=1, max_length=500)


class Measurement(TypedDict):
    tier: str
    model: str
    topic: str
    intent: str
    milliseconds: int
    tokens: int
    reason: str


class Reply(TypedDict, total=False):
    answer: str
    choices: list[str]
    id: str
    proposal: str
    review: bool
    source: str
    version: int
    preview: str
    value: str
    inference: list[Measurement]
    routing: str


class Event(TypedDict):
    at: str
    actor: str
    action: str
    detail: str
    policy: int
    step: int
    ref: NotRequired[str]


class Person(TypedDict):
    id: str
    name: str
    unit: str
    location: str
    manager: str
    managerId: str
    start: str
    added: str
    service: str
    grade: str
    site: str
    stage: str
    owner: str
    blocker: str
    version: int
    started: bool
    ready: bool
    startedAt: str
    events: list[Event]
    contract: NotRequired[str]
    title: NotRequired[str]
    activation: NotRequired[str]
    exit: NotRequired[str]
    email: NotRequired[str]
    accepted: NotRequired[bool]
    login: NotRequired[bool]
    card: NotRequired[bool]
    notice: NotRequired[bool]
    confirmed: NotRequired[bool]
    welcome: NotRequired[bool]
    day30: NotRequired[bool]
    asset: NotRequired[str]
    ticket: NotRequired[str]
    buddy: NotRequired[str]
    checkin: NotRequired[str]
    correction: NotRequired[str]
    document: NotRequired[str]
    ctc: NotRequired[str]
    payroll: NotRequired[str]
    exception: NotRequired[str]
    reason: NotRequired[str]
    reasons: NotRequired[dict[str, str]]
    reminder: NotRequired[str]
    completedAt: NotRequired[str]
    update: NotRequired[str]
    goals: NotRequired[list[str]]
    draft: NotRequired[str]
    amount: NotRequired[str]


class State(TypedDict):
    role: Role
    paused: bool
    agentPaused: bool
    outage: bool
    policy: int
    clock: str
    restrictions: list[str]
    reviewer: str
    manifests: list[str]
    policies: list[str]
    message: str
    people: list[Person]
    dataset: str
    jobs: list[str]
    receipts: list[str]
    models: list[str]
    measurements: list[Measurement]
