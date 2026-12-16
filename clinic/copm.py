"""Client-centred goal setting, structured the way the Canadian Occupational Performance Measure (COPM)
is: the patient - or, for a child, a parent/caregiver speaking for them - names their own problem
activities in self-care, productivity and leisure, rates how important each one is, then rates their
current performance of it and satisfaction with that performance, all on a 1-10 scale. Up to five goals
are scored at a time; the same goals are re-rated at a later visit to see whether performance and
satisfaction actually moved (Law et al.: a change of 2 or more points is considered clinically
important). This is a from-scratch implementation of that published structure and scoring, not the
licensed COPM Inc. form or its semi-structured interview script - there is no fixed item list to
reproduce here, since every goal is in the patient's (or parent's) own words."""

from . import clinical, store

KIND = "copm"

AREAS = {"selfcare": "Self-care", "productivity": "Productivity", "leisure": "Leisure"}
RESPONDENTS = {"patient": "Patient", "parent": "Parent / caregiver", "both": "Patient and parent / caregiver"}

MAX_GOALS = 5


class CopmError(Exception):
    """A problem the user should be told about in plain words."""


def _rating(label, value):
    try:
        v = int(value)
    except (TypeError, ValueError):
        raise CopmError(f"{label} must be a number from 1 to 10.")
    if v < 1 or v > 10:
        raise CopmError(f"{label} must be between 1 and 10.")
    return v


def _optional_rating(label, value):
    if value in (None, ""):
        return None
    return _rating(label, value)


def _scored(data):
    data = dict(data)
    goals = data.get("goals") or []
    if goals:
        data["performanceInitialAvg"] = round(sum(g["performanceInitial"] for g in goals) / len(goals), 1)
        data["satisfactionInitialAvg"] = round(sum(g["satisfactionInitial"] for g in goals) / len(goals), 1)
    reassessed = [g for g in goals if g.get("performanceReassess") is not None and g.get("satisfactionReassess") is not None]
    if reassessed:
        perf_change = sum(g["performanceReassess"] - g["performanceInitial"] for g in reassessed) / len(reassessed)
        sat_change = sum(g["satisfactionReassess"] - g["satisfactionInitial"] for g in reassessed) / len(reassessed)
        data["performanceReassessAvg"] = round(sum(g["performanceReassess"] for g in reassessed) / len(reassessed), 1)
        data["satisfactionReassessAvg"] = round(sum(g["satisfactionReassess"] for g in reassessed) / len(reassessed), 1)
        data["performanceChange"] = round(perf_change, 1)
        data["satisfactionChange"] = round(sat_change, 1)
        data["clinicallyImportant"] = perf_change >= 2 or sat_change >= 2
    return data


def save(patient_id, copm, id=None):
    clinical.require_patient(patient_id)
    goals_in = copm.get("goals") or []
    if not goals_in:
        raise CopmError("Add at least one goal.")
    if len(goals_in) > MAX_GOALS:
        raise CopmError(f"COPM scores up to {MAX_GOALS} goals at a time.")
    date = str(copm.get("date") or "").strip()
    if not date:
        raise CopmError("Choose a date.")

    goals = []
    for g in goals_in:
        description = str(g.get("description") or "").strip()
        if not description:
            raise CopmError("Each goal needs a description, in the patient's own words.")
        area = g.get("area") if g.get("area") in AREAS else "selfcare"
        goals.append({
            "area": area,
            "description": description,
            "importance": _rating("Importance", g.get("importance")),
            "performanceInitial": _rating("Performance", g.get("performanceInitial")),
            "satisfactionInitial": _rating("Satisfaction", g.get("satisfactionInitial")),
            "performanceReassess": _optional_rating("Performance (reassessment)", g.get("performanceReassess")),
            "satisfactionReassess": _optional_rating("Satisfaction (reassessment)", g.get("satisfactionReassess")),
        })

    respondent = copm.get("respondent") if copm.get("respondent") in RESPONDENTS else "patient"
    data = {
        "patientId": patient_id,
        "date": date,
        "reassessDate": str(copm.get("reassessDate") or "").strip(),
        "respondent": respondent,
        "goals": goals,
    }
    new_id = store.put(KIND, patient_id, data, id)
    data["id"] = new_id
    return _scored(data)


def get(id):
    data = store.get(id, KIND)
    if data is None:
        raise CopmError("That COPM goal set was not found.")
    return _scored({**data, "id": id})


def list_for(patient_id):
    rows = [_scored({**d.data, "id": d.id}) for d in store.list_kind(KIND, patient_id)]
    return sorted(rows, key=lambda r: r.get("date", ""), reverse=True)


def delete(id):
    data = store.get(id, KIND)
    if data is None:
        raise CopmError("That COPM goal set was not found.")
    store.delete(id)
