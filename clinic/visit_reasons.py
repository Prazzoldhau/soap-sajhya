"""The reasons for a visit, same list and codes as the desktop app's VisitReasons.cs. Plan suggestions
(measures/goals) are ported, see plan_suggestions.py; special tests per reason are ported, see
decision/special_tests.py's FOR_REASON."""

from . import plan_suggestions
from .decision.special_tests import FOR_REASON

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
    return [{**r, "suggestions": plan_suggestions.describe(r["code"]), "tests": FOR_REASON.get(r["code"], [])} for r in ALL]
