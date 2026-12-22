"""Create a minimal, read-only directory projection; never alter the workbook."""

import json
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path

from openpyxl import load_workbook

fields = {
    "id": "Associate ID",
    "name": "Associate Name",
    "service": "Service Status",
    "contract": "Contract Type",
    "start": "Date Of Joining",
    "email": "Work Email ID",
    "managerId": "L1 Manager Employee ID",
    "manager": "L1 Manager",
    "unit": "L1 Unit",
    "grade": "Grade",
    "title": "Designation",
    "site": "Location Code",
    "location": "City",
    "added": "Associate Added Date",
    "activation": "Date And Time Of Activation",
    "noticeFlag": "Is On Notice",
    "exit": "Date Of Exit",
}


def convert(path):
    book = load_workbook(path, read_only=True, data_only=True)
    if not any("04-Dec-2026 22:29" in str(row) for row in book["Read Me"].values):
        raise ValueError("Unsupported snapshot. Expected 04-Dec-2026 22:29.")
    rows = book["Master Data"].values
    header = next(rows)
    indices = {k: header.index(name) for k, name in fields.items()}
    people = {}
    for row in rows:
        r = {k: str(row[i] or "").strip() for k, i in indices.items()}
        if (
            not r["id"]
            or r["id"] in people
            or r["service"] not in ("Active", "Pending", "Inactive")
        ):
            raise ValueError("Expected a unique ID and known service status.")
        for key in ("start", "added", "exit", "activation"):
            if r[key]:
                r[key] = datetime.strptime(r[key][:10], "%d-%m-%Y").date().isoformat()
        people[r["id"]] = r
    book.close()
    if len(people) != 1951 or any(
        r["managerId"] and people.get(r["managerId"], {}).get("service") != "Active"
        for r in people.values()
    ):
        raise ValueError("Unexpected row count or reporting link.")
    target = Path(".data/roster.json")
    target.parent.mkdir(exist_ok=True)
    tmp = target.with_suffix(".tmp")
    tmp.write_text(json.dumps(list(people.values())))
    tmp.replace(target)
    print(len(people), Counter(p["service"] for p in people.values()))


if __name__ == "__main__":
    convert(sys.argv[1])
