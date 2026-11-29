"""The decision-support domain model - ported from the desktop app's Definitions.cs. Everything a rule
may read is a yes/no, a choice or a number: never free text."""

CONDITIONS = [
    ("LBP", "Low back pain"),
    ("KNEE_OA", "Knee osteoarthritis"),
    ("NECK", "Neck pain"),
    ("SHOULDER", "Shoulder pain"),
    ("HIP", "Hip pain"),
    ("ANKLE_FOOT", "Ankle or foot pain"),
]
CONDITION_CODES = {c for c, _ in CONDITIONS}


def condition_valid(code):
    return code in CONDITION_CODES


def condition_name(code):
    return next((n for c, n in CONDITIONS if c == code), code)


def field(id, label, type_, section, need="optional", options=None, min=None, max=None, unit="", help="",
          group="", red_flag=False, urgent=False, whole=False, test="", test_label="", side=""):
    return {
        "id": id, "label": label, "type": type_, "section": section, "need": need, "options": options or [],
        "min": min, "max": max, "unit": unit, "help": help, "group": group, "redFlag": red_flag, "urgent": urgent,
        "whole": whole, "test": test, "testLabel": test_label, "side": side,
    }


def field_group(code, title, intro=""):
    return {"code": code, "title": title, "intro": intro}


def section(id, title, intro, fields):
    return {"id": id, "title": title, "intro": intro, "fields": [f for f in fields if f is not None]}


def form_definition(condition, title, source, groups, sections):
    return {"condition": condition, "title": title, "source": source, "groups": groups, "sections": sections}


def form_fields(form):
    return [f for s in form["sections"] for f in s["fields"]]


def form_find(form, id):
    return next((f for f in form_fields(form) if f["id"] == id), None)


def outcome_measure(key, name, abbreviation, group, scale_code, field_id, frequency, conditions):
    return {"key": key, "name": name, "abbreviation": abbreviation, "group": group, "scaleCode": scale_code, "fieldId": field_id, "frequency": frequency, "conditions": conditions}
