"""Build supabase/seed.sql from the UCR schedule CSV export.

Usage (from the repo root):
    python3 supabase/scripts/build_seed.py "/path/to/UCR_Winter_2027_data.zip"

Then load it into your local database with:
    npx supabase db reset
"""
import csv
import io
import json
import sys
import zipfile
from pathlib import Path

BATCH = 500


def read(folder, name):
    if zipfile.is_zipfile(folder):
        with zipfile.ZipFile(folder) as archive:
            with archive.open(f"UCR_Winter_2027_{name}.csv") as raw:
                return list(csv.DictReader(io.TextIOWrapper(raw, encoding="utf-8-sig", newline="")))
    path = next(Path(folder).glob(f"*_{name}.csv"))
    with open(path, encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def lit(value):
    """Turn a Python value into a SQL literal. Blank / TBA -> NULL."""
    if value is None:
        return "null"
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, list):
        return "array[" + ",".join(lit(v) for v in value) + "]::text[]" if value else "null"
    value = str(value).strip()
    if value == "" or value.upper() == "TBA":
        return "null"
    return "'" + value.replace("'", "''") + "'"


def num(value):
    try:
        if not value.strip():
            return "null"
        f = float(value)
        return str(int(f)) if f.is_integer() else str(f)
    except ValueError as exc:
        raise ValueError(f"Invalid numeric field: {value!r}") from exc


def boolean(value):
    v = value.strip().lower()
    return "true" if v == "true" else "false" if v == "false" else "null"


def inserts(table, columns, rows):
    out = []
    for i in range(0, len(rows), BATCH):
        chunk = rows[i:i + BATCH]
        out.append(f"insert into public.{table} ({', '.join(columns)}) values\n"
                   + ",\n".join("(" + ", ".join(r) + ")" for r in chunk) + ";\n")
    return out


def normalize_winter(courses, sections, meetings):
    by_code = {}
    for s in sections:
        s.update({"Course": s["Course code"], "Enrollment": s["Enrolled"],
                  "Linked section flag": s["Is linked"]})
        by_code.setdefault(s["Course"], s)
    for c in courses:
        s = by_code[c["Course code"]]
        c.update({"Course": c["Course code"], "subject": s["Subject"],
                  "courseNumber": s["Course number"], "Catalog title": c["Class name"],
                  "courseTitle": s["Class name"], "College": "", "Department": c["Subject name"],
                  "creditHourLow": s["Minimum units"], "creditHourHigh": s["Maximum units"],
                  "Full course description": c["Catalog entry and prerequisites"]})
    for m in meetings:
        m["Meeting number"] = m["Meeting #"]
        for day in ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"):
            m[day[:3]] = m[day]

    codes = {c["Course"] for c in courses}
    crns = {s["CRN"]: s["Course"] for s in sections}
    keys = {(m["CRN"], m["Meeting number"]) for m in meetings}
    if (len(codes), len(crns), len(keys)) != (len(courses), len(sections), len(meetings)):
        raise ValueError("Duplicate course, section or meeting")
    if codes != set(crns.values()) or any(crns.get(m["CRN"]) != m["Course code"] for m in meetings):
        raise ValueError("Inconsistent course or section references")
    if {r["Term code"] for r in sections + meetings} != {"202710"}:
        raise ValueError("Expected Winter 2027 only")


def main(folder):
    courses = read(folder, "courses")
    sections = read(folder, "sections")
    meetings = read(folder, "meetings")
    if zipfile.is_zipfile(folder):
        with zipfile.ZipFile(folder) as archive:
            meta = json.loads(archive.read("metadata.json"))
        if meta["term"] != "202710" or [meta[k] for k in ("courses", "sections", "meetings")] != [
            len(courses), len(sections), len(meetings)
        ]:
            raise ValueError("Unexpected term or incomplete ZIP")
    if "Course code" in courses[0]:
        normalize_winter(courses, sections, meetings)

    course_rows = [[
        lit(c["Course"]), lit(c["subject"]), lit(c["courseNumber"]),
        lit(c["Catalog title"] or c["courseTitle"]), lit(c["College"]), lit(c["Department"]),
        num(c["creditHourLow"]), num(c["creditHourHigh"] or c["creditHourLow"]),
        lit(c["Full course description"]),
    ] for c in courses]

    section_rows = [[
        lit(s["Term code"]), lit(s["CRN"]), lit(s["Course"]), lit(s["Section"]),
        lit(s["Class type"]), lit(s["Instructors"]),
        num(s["Minimum units"]), num(s["Maximum units"]),
        num(s["Capacity"]), num(s["Enrollment"]), num(s["Seats available"]),
        lit(s["Delivery method"]), boolean(s["Linked section flag"]), lit(s["Link identifier"]),
    ] for s in sections]

    day_cols = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    meeting_rows = [[
        lit(m["Term code"]), lit(m["CRN"]), num(m["Meeting number"]), lit(m["Meeting type"]),
        lit([d for d in day_cols if m[d].strip().lower() == "true"]),
        lit(m["Start time"]), lit(m["End time"]), lit(m["Start date"]), lit(m["End date"]),
        lit(m["Building"]), lit(m["Room"]),
    ] for m in meetings]

    parts = ["-- Generated by supabase/scripts/build_seed.py. Do not edit by hand.\n",
             f"-- {len(courses)} courses, {len(sections)} sections, {len(meetings)} meetings\n\n"]
    parts += inserts("courses", ["course_code", "subject", "course_number", "title", "college",
                                 "department", "units_min", "units_max", "description"], course_rows)
    parts += inserts("sections", ["term_code", "crn", "course_code", "section", "class_type",
                                  "instructors", "units_min", "units_max", "capacity", "enrollment",
                                  "seats_available", "delivery_method", "is_linked", "link_identifier"],
                     section_rows)
    parts += inserts("meetings", ["term_code", "crn", "meeting_number", "meeting_type", "days",
                                  "start_time", "end_time", "start_date", "end_date", "building", "room"],
                     meeting_rows)

    out = Path(__file__).resolve().parent.parent / "seed.sql"
    out.write_text("".join(parts), encoding="utf-8", newline="\n")
    print(f"Wrote {out}: {len(courses)} courses, {len(sections)} sections, {len(meetings)} meetings")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
