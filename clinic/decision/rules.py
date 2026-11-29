"""Red flag screens and the therapist's actions on them - ported from the desktop app's Rules.cs."""

from .assessment_forms import ANKLE_FOOT_FORM, HIP_PAIN_FORM, KNEE_OA_FORM, LOW_BACK_PAIN_FORM, NECK_PAIN_FORM, SHOULDER_PAIN_FORM
from .definitions import form_fields

SEVERITY_ORDER = {"info": 0, "suggest": 1, "alert": 2, "urgent": 3}


class Answers:
    """The structured answers of one assessment, as a rule reads them."""

    def __init__(self, fields):
        self._fields = fields or {}

    def text(self, id):
        v = self._fields.get(id)
        return str(v).strip() if v is not None else ""

    def yes(self, id):
        return self.text(id).lower() == "yes"

    def number(self, id):
        try:
            return float(self.text(id))
        except ValueError:
            return None


def rule_definition(rule_id, version, condition, category, severity, title, text, source, review_status, fired):
    return {"ruleId": rule_id, "version": version, "condition": condition, "category": category, "severity": severity,
            "title": title, "text": text, "source": source, "reviewStatus": review_status, "fired": fired}


CATEGORY = "RED_FLAG"
HEADLINE_URGENT = "URGENT: same-day referral. Do not proceed with the routine plan."
HEADLINE_ALERT = "Refer: do not proceed with the routine plan."

_DRAFT = "draft"
_LBP_SOURCE = "NICE NG59 (low back pain and sciatica); JOSPT low back pain clinical practice guideline: red flag screening"
_KNEE_SOURCE = "NICE NG226 (osteoarthritis in over 16s): consider other causes of knee pain before a clinical diagnosis of osteoarthritis"
_NECK_SOURCE = "JOSPT neck pain clinical practice guideline (red flag screening); IFOMPT international framework for the examination of the cervical region for vascular pathologies (draft: to be confirmed)"
_SHOULDER_SOURCE = "JOSPT shoulder pain and mobility deficits clinical practice guidelines; general medical red flag screening (draft: to be confirmed)"
_HIP_SOURCE = "JOSPT hip pain and mobility deficits clinical practice guidelines; general medical red flag screening (draft: to be confirmed)"
_ANKLE_SOURCE = "Ottawa ankle and foot rules; general medical red flag screening (draft: to be confirmed)"
_URGENT_TEXT = "Urgent: refer for same-day assessment. Do not proceed with the routine plan."
_REFER_TEXT = "Refer for medical assessment. Do not proceed with the routine plan until this has been reviewed."
_REVIEW_TEXT = "Refer for review. Do not proceed with the routine plan until this has been reviewed."


def _any_yes(ids):
    return lambda a: [i for i in ids if a.yes(i)]


def _of_group(form, group):
    return [f["id"] for f in form_fields(form) if f["redFlag"] and f["group"] == group]


def _make(id, condition, severity, title, text, source, triggers):
    return rule_definition(id, "1.0", condition, CATEGORY, severity, title, text, source, _DRAFT, _any_yes(triggers))


def _build():
    lbp, knee, neck, shoulder, hip, ankle = LOW_BACK_PAIN_FORM, KNEE_OA_FORM, NECK_PAIN_FORM, SHOULDER_PAIN_FORM, HIP_PAIN_FORM, ANKLE_FOOT_FORM
    return [
        _make("LBP_RF_CES_01", "LBP", "urgent", "Possible cauda equina syndrome", _URGENT_TEXT, _LBP_SOURCE, _of_group(lbp, "CES")),
        _make("LBP_RF_FX_01", "LBP", "alert", "Possible fracture", _REFER_TEXT, _LBP_SOURCE, _of_group(lbp, "FRACTURE")),
        _make("LBP_RF_CA_01", "LBP", "alert", "Possible malignancy", _REFER_TEXT, _LBP_SOURCE, _of_group(lbp, "MALIGNANCY")),
        _make("LBP_RF_INF_01", "LBP", "alert", "Possible infection", _REFER_TEXT, _LBP_SOURCE, _of_group(lbp, "INFECTION")),
        _make("LBP_RF_IFL_01", "LBP", "alert", "Possible inflammatory cause", _REVIEW_TEXT, _LBP_SOURCE, _of_group(lbp, "INFLAMMATORY")),

        _make("KOA_RF_SEPTIC_01", "KNEE_OA", "urgent", "Possible septic arthritis", _URGENT_TEXT, _KNEE_SOURCE, ["ko_septic"]),
        _make("KOA_RF_TRAUMA_01", "KNEE_OA", "alert", "Possible fracture or ligament injury", _REFER_TEXT, _KNEE_SOURCE, ["ko_trauma_no_weight_bearing"]),
        _make("KOA_RF_LOCK_01", "KNEE_OA", "alert", "Possible mechanical derangement", _REFER_TEXT, _KNEE_SOURCE, ["ko_locking_giving_way"]),
        _make("KOA_RF_RAPID_01", "KNEE_OA", "alert", "Rapid worsening of pain or deformity", _REFER_TEXT, _KNEE_SOURCE, ["ko_rapid_worsening"]),
        _make("KOA_RF_DVT_01", "KNEE_OA", "urgent", "Possible deep vein thrombosis (DVT)", _URGENT_TEXT, _KNEE_SOURCE, ["ko_dvt"]),
        _make("KOA_RF_INFL_01", "KNEE_OA", "alert", "Possible inflammatory arthritis", _REVIEW_TEXT, _KNEE_SOURCE, ["ko_inflammatory"]),
        _make("KOA_RF_GOUT_01", "KNEE_OA", "alert", "Possible gout or pseudogout", _REFER_TEXT, _KNEE_SOURCE, ["ko_gout"]),

        _make("NECK_RF_ART_01", "NECK", "urgent", "Possible cervical arterial dysfunction", _URGENT_TEXT, _NECK_SOURCE, _of_group(neck, "ARTERIAL")),
        _make("NECK_RF_MYEL_01", "NECK", "alert", "Possible cervical myelopathy", _REFER_TEXT, _NECK_SOURCE, _of_group(neck, "MYELOPATHY")),
        _make("NECK_RF_FX_01", "NECK", "alert", "Possible fracture", _REFER_TEXT, _NECK_SOURCE, _of_group(neck, "FRACTURE")),
        _make("NECK_RF_CA_01", "NECK", "alert", "Possible malignancy", _REFER_TEXT, _NECK_SOURCE, _of_group(neck, "MALIGNANCY")),
        _make("NECK_RF_INF_01", "NECK", "alert", "Possible infection", _REFER_TEXT, _NECK_SOURCE, _of_group(neck, "INFECTION")),

        _make("SHLD_RF_CARD_01", "SHOULDER", "urgent", "Possible cardiac cause", _URGENT_TEXT, _SHOULDER_SOURCE, _of_group(shoulder, "CARDIAC")),
        _make("SHLD_RF_SEPTIC_01", "SHOULDER", "urgent", "Possible septic arthritis", _URGENT_TEXT, _SHOULDER_SOURCE, _of_group(shoulder, "SEPTIC")),
        _make("SHLD_RF_VASC_01", "SHOULDER", "urgent", "Possible vascular compromise", _URGENT_TEXT, _SHOULDER_SOURCE, _of_group(shoulder, "VASCULAR")),
        _make("SHLD_RF_FX_01", "SHOULDER", "alert", "Possible fracture or dislocation", _REFER_TEXT, _SHOULDER_SOURCE, _of_group(shoulder, "FRACTURE")),
        _make("SHLD_RF_CUFF_01", "SHOULDER", "alert", "Possible acute rotator cuff tear", _REFER_TEXT, _SHOULDER_SOURCE, _of_group(shoulder, "CUFF")),
        _make("SHLD_RF_NEURO_01", "SHOULDER", "alert", "New neurological symptoms", _REFER_TEXT, _SHOULDER_SOURCE, _of_group(shoulder, "NEURO")),
        _make("SHLD_RF_CA_01", "SHOULDER", "alert", "Possible malignancy", _REFER_TEXT, _SHOULDER_SOURCE, _of_group(shoulder, "MALIGNANCY")),

        _make("HIP_RF_FX_01", "HIP", "urgent", "Possible fracture", _URGENT_TEXT, _HIP_SOURCE, _of_group(hip, "FRACTURE")),
        _make("HIP_RF_SEPTIC_01", "HIP", "urgent", "Possible septic arthritis", _URGENT_TEXT, _HIP_SOURCE, _of_group(hip, "SEPTIC")),
        _make("HIP_RF_AVN_01", "HIP", "alert", "Possible avascular necrosis", _REFER_TEXT, _HIP_SOURCE, _of_group(hip, "AVN")),
        _make("HIP_RF_SCFE_01", "HIP", "alert", "Possible slipped upper femoral epiphysis", _REFER_TEXT, _HIP_SOURCE, _of_group(hip, "SCFE")),
        _make("HIP_RF_CA_01", "HIP", "alert", "Possible malignancy", _REFER_TEXT, _HIP_SOURCE, _of_group(hip, "MALIGNANCY")),

        _make("ANK_RF_FX_01", "ANKLE_FOOT", "alert", "Possible fracture (Ottawa rules)", _REFER_TEXT, _ANKLE_SOURCE, _of_group(ankle, "FRACTURE")),
        _make("ANK_RF_ACH_01", "ANKLE_FOOT", "alert", "Possible Achilles tendon rupture", _REFER_TEXT, _ANKLE_SOURCE, _of_group(ankle, "ACHILLES")),
        _make("ANK_RF_DVT_01", "ANKLE_FOOT", "urgent", "Possible deep vein thrombosis (DVT)", _URGENT_TEXT, _ANKLE_SOURCE, _of_group(ankle, "DVT")),
        _make("ANK_RF_INF_01", "ANKLE_FOOT", "urgent", "Possible infection", _URGENT_TEXT, _ANKLE_SOURCE, _of_group(ankle, "INFECTION")),
        _make("ANK_RF_VASC_01", "ANKLE_FOOT", "urgent", "Possible vascular compromise or compartment syndrome", _URGENT_TEXT, _ANKLE_SOURCE, _of_group(ankle, "VASCULAR")),
        _make("ANK_RF_DIAB_01", "ANKLE_FOOT", "alert", "Diabetic foot wound", _REFER_TEXT, _ANKLE_SOURCE, _of_group(ankle, "DIABETIC")),
    ]


ALL_RULES = _build()


def headline(severity):
    return HEADLINE_URGENT if severity == "urgent" else HEADLINE_ALERT


def find_rule(rule_id):
    return next((r for r in ALL_RULES if r["ruleId"] == rule_id), None)


def evaluate(condition, fields):
    """The red flag rules that fire for these answers, urgent ones first."""
    answers = Answers(fields)
    findings = []
    for r in ALL_RULES:
        if r["condition"] != condition:
            continue
        triggers = r["fired"](answers)
        if triggers:
            findings.append({"rule": r, "triggerFieldIds": triggers})
    findings.sort(key=lambda f: SEVERITY_ORDER[f["rule"]["severity"]], reverse=True)
    return findings


# ------------------------------------------------------------------ alert actions

REFERRED, DISCUSSED, OVERRIDE = "referred", "discussed", "override"

ACTIONS = [{"value": REFERRED, "label": "Referred"}, {"value": DISCUSSED, "label": "Discussed (with a colleague or doctor)"}, {"value": OVERRIDE, "label": "Override: continue with a reason"}]
DESTINATIONS = [
    {"value": "emergency", "label": "Emergency department (same day)"}, {"value": "doctor", "label": "Medical doctor / GP"},
    {"value": "specialist", "label": "Specialist (for example orthopaedics, spine, oncology)"}, {"value": "other", "label": "Other"},
]
DISCUSSED_WITH = [{"value": "senior_physio", "label": "Senior physiotherapist"}, {"value": "doctor", "label": "Medical doctor / GP"}, {"value": "other", "label": "Other"}]
OVERRIDE_REASONS = [
    {"value": "already_investigated", "label": "Already investigated, or known and documented elsewhere"},
    {"value": "under_specialist", "label": "Already under the care of a specialist"},
    {"value": "patient_declined", "label": "Patient declined the referral"},
    {"value": "clinical_judgement", "label": "Clinical judgement: the flag is not clinically relevant here"},
    {"value": "other", "label": "Other (note required)"},
]


def label(options, value):
    return next((o["label"] for o in options if o["value"] == value), value)
