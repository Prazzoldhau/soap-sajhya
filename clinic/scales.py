"""Outcome measure scales - ported from the desktop app's ScaleLibrary.cs/ScaleScoring.cs. The scale
definitions themselves (data/scales.json) are the exact same file the desktop app ships with."""

import json
from functools import lru_cache
from pathlib import Path

DATA_PATH = Path(__file__).resolve().parent / "data" / "scales.json"


@lru_cache
def _all():
    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    scales = data["scales"]
    for s in scales:
        s["items"] = sorted(s.get("items", []), key=lambda i: i.get("order", 0))
    return scales


def all_scales():
    return _all()


def find(code):
    return next((s for s in _all() if s["code"] == code), None)


def _options(item):
    opts = []
    for line in (item.get("options_text") or "").split("\n"):
        line = line.strip()
        if not line or "|" not in line:
            continue
        value_text, label = line.split("|", 1)
        try:
            opts.append({"value": float(value_text.strip()), "label": label.strip()})
        except ValueError:
            continue
    return opts


def _item_maximum(item):
    if item.get("input_type") == "choice":
        opts = _options(item)
        return max((o["value"] for o in opts), default=None)
    return item.get("max_value")


def to_frontend(scale):
    """The frontend (ported straight from the desktop app) expects camelCase keys and each item's
    options already parsed out of options_text into [{value, label}], matching what the C# backend's
    JsonSerializerDefaults.Web + the computed Options property used to produce."""
    return {
        "code": scale["code"], "name": scale["name"], "abbreviation": scale["abbreviation"], "category": scale["category"],
        "scoring": scale.get("scoring", "sum"), "description": scale.get("description", ""), "instructions": scale.get("instructions", ""),
        "unit": scale.get("unit", ""), "higherIsBetter": scale.get("higher_is_better", True), "mcid": scale.get("mcid"),
        "reference": scale.get("reference", ""),
        "items": [{
            "code": i["code"], "label": i["label"], "inputType": i.get("input_type", "choice"), "section": i.get("section", ""),
            "helpText": i.get("help_text", ""), "order": i.get("order", 0), "required": i.get("required", True),
            "minValue": i.get("min_value"), "maxValue": i.get("max_value"), "options": _options(i),
        } for i in scale.get("items", [])],
        "bands": [{"label": b["label"], "tone": b["tone"], "minScore": b["min_score"], "maxScore": b["max_score"]} for b in scale.get("bands", [])],
    }


def max_score(scale):
    if scale.get("scoring") == "percent":
        return 100
    if scale.get("max_score") is not None:
        # an explicit override: for a scale with mutually exclusive branches of items (only one of
        # which is ever answered, each optional, each with its own ceiling - VISA-P's question 8),
        # summing every item's own maximum would overcount every branch not taken
        return scale["max_score"]
    items = scale.get("items", [])
    if not items:
        return None
    if scale.get("scoring") == "single":
        return _item_maximum(items[0])
    maxima = [_item_maximum(i) for i in items]
    if any(m is None for m in maxima):
        return None
    return sum(maxima)


def fmt(value):
    if value == int(value):
        return str(int(value))
    return f"{value:g}"


def score(scale, answers):
    """answers: dict of item code -> entered text. Returns (result|None, errors)."""
    given = []
    missing = []
    for item in scale.get("items", []):
        raw = answers.get(item["code"])
        text = "" if raw is None else str(raw).strip()
        if not text:
            if item.get("required", True):
                missing.append(item)
            continue
        try:
            value = float(text)
        except ValueError:
            return None, [f"\"{item['label']}\": enter a number."]
        label = ""
        if item.get("input_type") == "choice":
            match = next((o for o in _options(item) if o["value"] == value), None)
            if match is None:
                return None, [f"\"{item['label']}\": pick one of the listed options."]
            label = match["label"]
        else:
            lo, hi = item.get("min_value"), item.get("max_value")
            if (lo is not None and value < lo) or (hi is not None and value > hi):
                return None, [f"\"{item['label']}\": must be between {fmt(lo) if lo is not None else ''} and {fmt(hi) if hi is not None else ''}."]
        given.append((item, value, label))

    if not given:
        return None, ["Answer at least one question."]
    if missing:
        names = ", ".join(f"\"{i['label']}\"" for i in missing[:3]) + ("..." if len(missing) > 3 else "")
        return None, [f"{scale['abbreviation']}: please answer every question (missing {names})."]

    values = [v for _, v, _ in given]
    scoring = scale.get("scoring", "sum")
    if scoring == "single":
        result_score, top = values[0], _item_maximum(given[0][0])
    elif scoring == "percent":
        possible = sum(_item_maximum(item) or 0 for item, _, _ in given)
        result_score = round(sum(values) / possible * 100, 1) if possible else 0
        top = 100
    else:
        result_score, top = sum(values), max_score(scale)

    band = next((b for b in scale.get("bands", []) if b["min_score"] <= result_score <= b["max_score"]), None)
    answered = [{"code": i["code"], "label": i["label"], "value": fmt(v), "valueLabel": lbl} for i, v, lbl in given]
    return {
        "score": result_score, "maxScore": top,
        "band": band["label"] if band else "", "tone": band["tone"] if band else "",
        "answers": answered,
    }, []


def change(scale, latest, earlier):
    diff = latest - earlier
    if diff == 0:
        return {"text": "No change", "tone": "ok"}
    better = (diff > 0) == scale.get("higher_is_better", True)
    mcid = scale.get("mcid")
    meaningful = mcid is None or abs(diff) >= mcid
    text = f"{'Improved' if better else 'Worse'} {'+' if diff > 0 else '-'}{fmt(abs(diff))}{'' if meaningful else ' (below the minimal important change)'}"
    return {"text": text, "tone": ("good" if better else "bad") if meaningful else "ok"}
