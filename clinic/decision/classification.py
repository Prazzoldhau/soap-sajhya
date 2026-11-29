"""Classification and risk worked out from structured answers - ported from the desktop app's
Classification.cs. These are *support*: they name a class and show how it was reached, they do not
decide. Results are stored with the assessment together with the rule ids and versions."""

from .. import scales
from .assessment_forms import KNEE_OA_FORM
from .rules import Answers

LBP_DURATION = {"ruleId": "LBP_CL_DUR_01", "version": "1.0", "title": "Low back pain duration class",
                "source": "JOSPT low back pain clinical practice guideline (acute, subacute and chronic categories); NICE NG59 (low back pain and sciatica)"}
LBP_LEG_PAIN = {"ruleId": "LBP_CL_LEG_01", "version": "1.0", "title": "Leg pain and neurological signs",
                 "source": "JOSPT low back pain clinical practice guideline (back pain with referred or radicular leg pain); NICE NG59 (low back pain and sciatica)"}
START_BACK_RISK = {"ruleId": "LBP_RISK_SB_01", "version": "1.0", "title": "STarT Back risk group",
                    "source": "STarT Back Tool (Keele University; Hill et al., Arthritis Rheum 2008). Check Keele's licensing terms before including it in commercial software."}
KNEE_OA_DIAGNOSIS = {"ruleId": "KOA_DX_NICE_01", "version": "1.0", "title": "Clinical diagnosis of knee osteoarthritis",
                      "source": "NICE NG226 (osteoarthritis in over 16s): clinical diagnosis without imaging"}

IMAGING_NOTE = "Imaging is not required to confirm the diagnosis when these criteria are met and there are no atypical features."
REVIEW_STATUS = "draft"

ALL_RULES = [LBP_DURATION, LBP_LEG_PAIN, START_BACK_RISK, KNEE_OA_DIAGNOSIS]

_NEURO_SIGNS = [("neuro_dermatomal", "dermatomal sensory change"), ("neuro_myotomal", "myotomal weakness"), ("neuro_reflex", "reflex change"), ("neuro_slr_slump", "positive straight leg raise or slump test")]
_START_BACK_ITEMS = ["sb_1_leg_pain", "sb_2_shoulder_neck", "sb_3_short_walks", "sb_4_dressing", "sb_5_not_safe", "sb_6_worrying", "sb_7_terrible", "sb_8_enjoyment", "sb_9_bothersome"]


def _base(rule, status):
    return {"ruleId": rule["ruleId"], "version": rule["version"], "title": rule["title"], "source": rule["source"], "reviewStatus": REVIEW_STATUS, "status": status}


def _join_and(items):
    if len(items) <= 1:
        return "".join(items)
    return ", ".join(items[:-1]) + " and " + items[-1]


def duration_class(weeks):
    return "acute" if weeks < 6 else "subacute" if weeks <= 12 else "chronic"


def _duration_label(cls):
    return {"acute": "Acute", "subacute": "Subacute"}.get(cls, "Chronic")


def _duration_range(cls):
    return {"acute": "under 6 weeks", "subacute": "6 to 12 weeks"}.get(cls, "over 12 weeks")


def low_back_pain(a, include_incomplete):
    weeks = a.number("lbp_duration_weeks")
    leg = a.text("lbp_leg_pain")
    missing = []
    if weeks is None:
        missing.append("the duration")
    if not leg:
        missing.append("the leg pain")
    if any(not a.text(i) for i, _ in _NEURO_SIGNS):
        missing.append("the four neurological signs")
    if missing:
        if not include_incomplete:
            return None
        partial = _base(LBP_DURATION, "incomplete")
        partial["title"] = "Low back pain classification"
        partial["summary"] = "Answer " + _join_and(missing) + " to classify."
        partial["lines"] = []
        partial["tone"] = ""
        return partial

    cls = duration_class(weeks)
    present = [label for id, label in _NEURO_SIGNS if a.yes(id)]
    leg_text = {"none": "no leg pain", "referred": "referred leg pain (above the knee)"}.get(leg, "radicular leg pain (below the knee)")
    radicular_with_signs = leg == "radicular" and len(present) > 0
    summary = f"{_duration_label(cls)} low back pain with {leg_text}" + (", with neurological signs" if present else "")
    result = _base(LBP_LEG_PAIN, "complete")
    result["rules"] = [{"ruleId": r["ruleId"], "version": r["version"], "source": r["source"]} for r in (LBP_DURATION, LBP_LEG_PAIN)]
    result["title"] = "Low back pain classification"
    result["duration"] = cls
    result["durationWeeks"] = weeks
    result["legPain"] = leg
    result["neuroSigns"] = present
    result["radicularWithNeuroSigns"] = radicular_with_signs
    result["summary"] = summary
    result["lines"] = [
        f"Duration: {_duration_label(cls).lower()} ({scales.fmt(weeks)} weeks; {_duration_range(cls)})",
        f"Leg pain: {leg_text}",
        "Neurological signs: none" if not present else "Neurological signs: " + ", ".join(present),
    ]
    result["tone"] = "warn" if radicular_with_signs else "ok"
    return result


def start_back_point(item, value):
    if item == "sb_9_bothersome":
        return 1 if value in ("very_much", "extremely") else 0
    return 1 if value == "agree" else 0


def start_back_group(total, subscale):
    if total <= 3:
        return "low"
    return "high" if subscale >= 4 else "medium"


def start_back(a, include_incomplete):
    answered = sum(1 for id in _START_BACK_ITEMS if a.text(id))
    if answered < len(_START_BACK_ITEMS):
        if not include_incomplete:
            return None
        partial = _base(START_BACK_RISK, "incomplete")
        partial["summary"] = "Answer all nine STarT Back items to get the risk group." if answered == 0 else f"{answered} of 9 STarT Back items answered."
        partial["lines"] = []
        partial["tone"] = ""
        return partial
    points = [start_back_point(id, a.text(id)) for id in _START_BACK_ITEMS]
    total = sum(points)
    subscale = sum(points[4:])  # items 5 to 9
    group = start_back_group(total, subscale)
    lbl = {"low": "Low risk", "medium": "Medium risk"}.get(group, "High risk")
    result = _base(START_BACK_RISK, "complete")
    result["total"] = total
    result["subscale"] = subscale
    result["risk"] = group
    result["riskLabel"] = lbl
    result["summary"] = f"{lbl} (STarT Back total {total} of 9, psychosocial subscale {subscale} of 5)"
    result["lines"] = [
        f"Total score (items 1 to 9): {total} of 9",
        f"Psychosocial subscale (items 5 to 9): {subscale} of 5",
        {"low": "Low risk: total 0 to 3.", "medium": "Medium risk: total 4 or more and subscale 3 or less."}.get(group, "High risk: total 4 or more and subscale 4 or more."),
    ]
    result["tone"] = {"low": "good", "medium": "warn"}.get(group, "bad")
    return result


def knee_oa(a, include_incomplete):
    age = a.number("ko_age")
    activity = a.text("ko_activity_pain")
    stiffness = a.number("ko_morning_stiffness_min")
    if age is None or not activity or stiffness is None:
        if not include_incomplete:
            return None
        partial = _base(KNEE_OA_DIAGNOSIS, "incomplete")
        partial["summary"] = "Answer the age, the activity-related pain and the morning stiffness to apply the NICE criteria."
        partial["lines"] = []
        partial["tone"] = ""
        return partial
    age_met = age >= 45
    pain_met = activity == "yes"
    stiff_met = stiffness <= 30
    all_met = age_met and pain_met and stiff_met
    other_causes = sum(1 for f in KNEE_OA_FORM["sections"][0]["fields"] if f["redFlag"] and a.yes(f["id"]))
    result = _base(KNEE_OA_DIAGNOSIS, "likely" if all_met else "not_met")
    age_text = scales.fmt(age) + " years"
    stiff_text = "none" if stiffness == 0 else scales.fmt(stiffness) + " minutes"
    result["criteria"] = [
        {"id": "age", "label": "Age 45 or over", "met": age_met, "value": age_text},
        {"id": "activity_pain", "label": "Activity-related joint pain", "met": pain_met, "value": "yes" if pain_met else "no"},
        {"id": "morning_stiffness", "label": "No morning stiffness, or morning stiffness of 30 minutes or less", "met": stiff_met, "value": stiff_text},
    ]
    result["summary"] = "Clinical knee OA likely (the NICE criteria are met)" if all_met else "The NICE criteria for a clinical diagnosis of knee OA are not all met"
    lines = [
        f"{'Met' if age_met else 'Not met'}: age 45 or over ({age_text})",
        f"{'Met' if pain_met else 'Not met'}: activity-related joint pain ({'yes' if pain_met else 'no'})",
        f"{'Met' if stiff_met else 'Not met'}: no morning stiffness, or 30 minutes or less ({stiff_text})",
    ]
    lines.append(IMAGING_NOTE if all_met else "A clinical diagnosis of knee OA is not supported by these answers alone.")
    result["otherCausesFlagged"] = other_causes
    if other_causes > 0:
        lines.append("A red flag for another cause was answered Yes: those causes need to be excluded before relying on this.")
    result["lines"] = lines
    result["imagingNote"] = IMAGING_NOTE if all_met else ""
    result["tone"] = "good" if (all_met and other_causes == 0) else "warn" if all_met else "ok"
    return result


def derive(condition, fields, include_incomplete=False):
    a = Answers(fields)
    result = {}
    if condition == "LBP":
        lbp = low_back_pain(a, include_incomplete)
        if lbp is not None:
            result["lbpClassification"] = lbp
        sb = start_back(a, include_incomplete)
        if sb is not None:
            result["startBack"] = sb
    elif condition == "KNEE_OA":
        ko = knee_oa(a, include_incomplete)
        if ko is not None:
            result["kneeOaDiagnosis"] = ko
    return result
