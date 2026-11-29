"""The reasons for a visit, same list and codes as the desktop app's VisitReasons.cs. Special tests and
plan suggestions per reason are part of the decision-support engine, not yet ported here - "tests" and
"suggestions" are empty for now, so a reason can still be chosen and its condition recorded."""

ALL = [
    {"code": "lbp", "label": "Low back pain", "condition": "LBP"},
    {"code": "knee", "label": "Knee pain", "condition": "KNEE_OA"},
    {"code": "neck", "label": "Neck pain", "condition": "NECK"},
    {"code": "shoulder", "label": "Shoulder pain", "condition": "SHOULDER"},
    {"code": "hip", "label": "Hip pain", "condition": "HIP"},
    {"code": "ankle_foot", "label": "Ankle or foot pain", "condition": "ANKLE_FOOT"},
    {"code": "elbow", "label": "Elbow pain", "condition": None},
    {"code": "wrist_hand", "label": "Wrist or hand pain", "condition": None},
    {"code": "neuro", "label": "Neurological (stroke, brain injury, other)", "condition": None},
    {"code": "paediatric", "label": "Paediatric (child development, posture, gait)", "condition": None},
    {"code": "cardiopulmonary", "label": "Cardiopulmonary (breathing, heart, exercise tolerance)", "condition": None},
    {"code": "geriatric", "label": "Geriatric (older adult, balance, falls)", "condition": None},
    {"code": "womens_health", "label": "Women's health (pregnancy, postnatal, pelvic floor)", "condition": None},
    {"code": "sports", "label": "Sports injury or return to sport", "condition": None},
    {"code": "other", "label": "Other", "condition": None},
]
BY_CODE = {r["code"]: r for r in ALL}


def normalise(codes):
    wanted = set(codes or [])
    return [r["code"] for r in ALL if r["code"] in wanted]


def describe():
    # measures/goals (from PlanSuggestions.cs) and special tests are part of the decision-support/plan
    # content not yet ported - the frontend expects these exact shapes even when empty, or it throws
    return [{**r, "suggestions": {"measures": [], "goals": []}, "tests": []} for r in ALL]
