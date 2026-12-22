from graphlib import CycleError, TopologicalSorter

import yaml
from pydantic import BaseModel, ConfigDict, Field, ValidationError


class Step(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    id: str = Field(pattern=r"^[a-z_]{1,32}$")
    skill: str
    owner: str
    needs: list[str] = Field(default_factory=list, max_length=10)


class Manifest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    workflow: str = Field(pattern=r"^[a-z_]{1,32}$")
    version: int = Field(ge=1)
    trigger: str
    steps: list[Step] = Field(min_length=1, max_length=10)


def validate(raw):
    try:
        if any(c in raw for c in "*&!"):
            raise ValueError("Aliases, tags and anchors are disabled.")
        m = Manifest.model_validate(yaml.safe_load(raw))
    except (yaml.YAMLError, RecursionError, ValidationError) as e:
        raise ValueError(
            "Invalid manifest. Check YAML, version, step IDs, skills and required owners."
        ) from e
    if m.trigger != "day_7_due":
        raise ValueError("Unknown trigger. Use day_7_due.")
    by_id = {step.id: step for step in m.steps}
    if len(by_id) != len(m.steps):
        raise ValueError("Duplicate step ID.")
    for step in m.steps:
        if step.skill not in ("verify_buddy", "notify_buddy"):
            raise ValueError(
                f"{step.skill}: unknown or reserved skill. Human decisions cannot be automated."
            )
        if step.owner != "manager":
            raise ValueError("The required owner is manager.")
        if set(step.needs) - by_id.keys():
            raise ValueError(f"{step.id}: unknown dependency.")
    try:
        order = list(
            TopologicalSorter({k: v.needs for k, v in by_id.items()}).static_order()
        )
    except CycleError as e:
        raise ValueError("Dependency cycle detected.") from e
    if sum(st.skill == "notify_buddy" for st in m.steps) != 1:
        raise ValueError("Include exactly one notify_buddy step.")
    notify = next(st for st in m.steps if st.skill == "notify_buddy")
    if not any(by_id[k].skill == "verify_buddy" for k in notify.needs):
        raise ValueError("notify_buddy must depend on a verify_buddy step.")
    return m, [by_id[i].skill for i in order]
