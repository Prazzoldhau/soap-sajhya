"""The structured assessment forms (low back pain, knee osteoarthritis, and draft forms for neck,
shoulder, hip and ankle/foot pain) - ported from the desktop app's AssessmentForms.cs. Field ids are
permanent: the rules and saved assessments refer to them."""

from .definitions import field, field_group, form_definition, form_fields, form_find, outcome_measure, section
from .special_tests import ANKLE_FOOT, HIP, KNEE, LOW_BACK_PAIN, NECK, SHOULDER, section_for

YES_NO = [{"value": "yes", "label": "Yes"}, {"value": "no", "label": "No"}]


def opts(*items):
    return [{"value": v, "label": l} for v, l in items]


def flag(id, label, group, urgent=False, help=""):
    return field(id, label, "yesno", "red-flags", "initial", options=YES_NO, group=group, red_flag=True, urgent=urgent, help=help)


def question(id, label, section_, need, help=""):
    return field(id, label, "yesno", section_, need, options=YES_NO, help=help)


def pain(section_):
    return field("pain_nprs", "Pain now (NPRS)", "number", section_, "always", min=0, max=10, unit="/10",
                 help="0 = no pain, 10 = the worst pain imaginable. Whole numbers.", whole=True)


# ---- low back pain
STARTBACK_GROUP = "STARTBACK"
AGREE_DISAGREE = opts(("agree", "Agree"), ("disagree", "Disagree"))


def startback_item(id, label):
    return field(id, label, "choice", "startback", "optional", options=AGREE_DISAGREE, group=STARTBACK_GROUP)


LOW_BACK_PAIN_FORM = form_definition(
    "LBP", "Low back pain assessment",
    "Red flags and classification: NICE NG59 (low back pain and sciatica) and the JOSPT low back pain clinical practice guideline. Risk stratification: STarT Back Tool (Keele University).",
    [
        field_group("CES", "Possible cauda equina syndrome", "A Yes to any of these needs an urgent, same-day referral."),
        field_group("FRACTURE", "Possible fracture"),
        field_group("MALIGNANCY", "Possible malignancy"),
        field_group("INFECTION", "Possible infection"),
        field_group("INFLAMMATORY", "Possible inflammatory cause (refer for review)"),
        field_group(STARTBACK_GROUP, "STarT Back Tool", "Thinking about the last 2 weeks. Answer all nine items, or none."),
    ],
    [
        section("red-flags", "Red flag screen", "Answer every item Yes or No. An unanswered item is not the same as No.", [
            flag("rf_ces_saddle", "Saddle anaesthesia / numbness", "CES", urgent=True),
            flag("rf_ces_bladder_bowel", "New bladder or bowel dysfunction (retention, incontinence)", "CES", urgent=True),
            flag("rf_ces_bilateral", "Bilateral or alternating leg pain / neurological symptoms", "CES", urgent=True),
            flag("rf_ces_motor", "Progressive or severe lower-limb motor weakness", "CES", urgent=True),
            flag("rf_ces_sexual", "Sexual dysfunction of recent onset", "CES", urgent=True),
            flag("rf_fx_major_trauma", "Significant trauma", "FRACTURE"),
            flag("rf_fx_minor_trauma_older", "Minor trauma in an older or osteoporotic patient", "FRACTURE"),
            flag("rf_fx_steroids", "Prolonged corticosteroid use", "FRACTURE"),
            flag("rf_ca_history", "Past history of cancer", "MALIGNANCY"),
            flag("rf_ca_weight_loss", "Unexplained weight loss", "MALIGNANCY"),
            flag("rf_ca_age50_new", "Age over 50 with a new onset of pain", "MALIGNANCY"),
            flag("rf_ca_constant_night", "Constant, non-mechanical pain / unrelenting night pain", "MALIGNANCY"),
            flag("rf_inf_fever", "Fever / systemically unwell", "INFECTION"),
            flag("rf_inf_immunosuppressed", "Immunosuppression", "INFECTION"),
            flag("rf_inf_ivdu", "IV drug use", "INFECTION"),
            flag("rf_inf_recent", "Recent infection or spinal procedure", "INFECTION"),
            flag("rf_infl_morning_stiffness", "Morning stiffness over 30 minutes that improves with movement", "INFLAMMATORY"),
            flag("rf_infl_young_gradual", "Onset under 45 years, gradual, persistent", "INFLAMMATORY"),
        ]),
        section("classification", "Classification", "", [
            field("lbp_duration_weeks", "Duration of this episode of back pain", "number", "classification", "initial", min=0, max=1040, unit="weeks",
                  help="Acute is under 6 weeks, subacute 6 to 12 weeks, chronic over 12 weeks (worked out by the program). Whole weeks.", whole=True),
            field("lbp_leg_pain", "Leg pain", "choice", "classification", "initial",
                  options=opts(("none", "None"), ("referred", "Referred (above the knee)"), ("radicular", "Radicular (below the knee, with or without neurological signs)"))),
            question("neuro_dermatomal", "Dermatomal sensory change", "classification", "initial"),
            question("neuro_myotomal", "Myotomal weakness", "classification", "initial"),
            question("neuro_reflex", "Reflex change", "classification", "initial"),
            question("neuro_slr_slump", "Positive straight leg raise or slump test", "classification", "initial"),
        ]),
        section_for(LOW_BACK_PAIN),
        section("pain", "Pain", "", [pain("pain")]),
        section("startback", "STarT Back Tool", "Items 1 to 8: Agree or Disagree. Item 9: how bothersome. Used later to put the patient in a low, medium or high risk group.", [
            startback_item("sb_1_leg_pain", "Back pain has spread down the leg(s) in the last 2 weeks"),
            startback_item("sb_2_shoulder_neck", "Pain in the shoulder or neck in the last 2 weeks"),
            startback_item("sb_3_short_walks", "Only walked short distances because of back pain"),
            startback_item("sb_4_dressing", "Dressed more slowly than usual because of back pain"),
            startback_item("sb_5_not_safe", "It's not really safe to be physically active"),
            startback_item("sb_6_worrying", "Worrying thoughts going through my mind a lot of the time"),
            startback_item("sb_7_terrible", "Back pain is terrible and will never get any better"),
            startback_item("sb_8_enjoyment", "Generally not enjoyed things I used to enjoy"),
            field("sb_9_bothersome", "Overall, how bothersome has the back pain been in the last 2 weeks?", "choice", "startback", "optional", group=STARTBACK_GROUP,
                  options=opts(("not_at_all", "Not at all"), ("slightly", "Slightly"), ("moderately", "Moderately"), ("very_much", "Very much"), ("extremely", "Extremely"))),
        ]),
    ])

# ---- knee osteoarthritis
MMT = opts(("0", "0"), ("1", "1"), ("2", "2"), ("3-", "3-"), ("3", "3"), ("3+", "3+"), ("4-", "4-"), ("4", "4"), ("4+", "4+"), ("5", "5"))

KNEE_OA_FORM = form_definition(
    "KNEE_OA", "Knee osteoarthritis assessment",
    "Screen and clinical diagnosis: NICE NG226 (osteoarthritis in over 16s). Outcome measures and tests: OARSI guidelines for non-surgical management of knee OA and the OARSI recommended performance tests.",
    [field_group("OTHER_CAUSES", "Screen for other causes", "A Yes to any of these needs a referral alert. Hot, red, swollen joint with fever and calf swelling are urgent.")],
    [
        section("red-flags", "Screen for other causes", "Answer every item Yes or No. An unanswered item is not the same as No.", [
            flag("ko_septic", "Hot, red, swollen joint with fever (possible septic arthritis)", "OTHER_CAUSES", urgent=True),
            flag("ko_trauma_no_weight_bearing", "Acute trauma with inability to bear weight (possible fracture or ligament injury)", "OTHER_CAUSES"),
            flag("ko_locking_giving_way", "True locking or giving way after injury (possible mechanical derangement)", "OTHER_CAUSES"),
            flag("ko_rapid_worsening", "Rapid worsening of pain or deformity", "OTHER_CAUSES"),
            flag("ko_dvt", "Calf swelling, warmth, tenderness (possible DVT)", "OTHER_CAUSES", urgent=True),
            flag("ko_inflammatory", "Multiple joints affected or prolonged morning stiffness (possible inflammatory arthritis)", "OTHER_CAUSES"),
            flag("ko_gout", "Sudden severe attack of pain and swelling (possible gout or pseudogout)", "OTHER_CAUSES"),
        ]),
        section("diagnosis", "Clinical diagnosis", "The three NICE NG226 criteria for a clinical diagnosis of knee osteoarthritis.", [
            field("ko_age", "Age", "number", "diagnosis", "initial", min=0, max=120, unit="years", help="Filled in from the patient's record; correct it if it is wrong.", whole=True),
            question("ko_activity_pain", "Activity-related joint pain", "diagnosis", "initial"),
            field("ko_morning_stiffness_min", "Morning stiffness", "number", "diagnosis", "initial", min=0, max=600, unit="minutes", help="0 = none. Whole minutes.", whole=True),
        ]),
        section("assessment", "Assessment", "", [
            field("ko_side", "Side", "choice", "assessment", "initial", options=opts(("left", "Left"), ("right", "Right"), ("bilateral", "Bilateral"))),
            pain("assessment"),
            field("height_cm", "Height", "number", "assessment", "optional", min=100, max=230, unit="cm"),
            field("weight_kg", "Weight", "number", "assessment", "optional", min=20, max=300, unit="kg", help="The program works out the BMI from height and weight."),
            field("ko_quad_mmt", "Quadriceps strength (manual muscle test grade)", "choice", "assessment", "optional", options=MMT),
            field("ko_quad_dynamometer_kg", "Quadriceps strength (dynamometer)", "number", "assessment", "optional", min=0, max=200, unit="kg"),
            field("ko_rom_flexion", "Knee flexion", "number", "assessment", "optional", min=0, max=170, unit="degrees"),
            field("ko_rom_extension", "Knee extension", "number", "assessment", "optional", min=-20, max=60, unit="degrees",
                  help="0 = fully straight. A positive number is the amount the knee cannot straighten; a negative number is hyperextension."),
            field("ko_effusion", "Effusion", "choice", "assessment", "optional", options=opts(("none", "None"), ("mild", "Mild"), ("moderate", "Moderate"), ("severe", "Severe"))),
            field("ko_gait_aid", "Gait aid currently used", "choice", "assessment", "optional", options=opts(("none", "None"), ("stick", "Stick"), ("walker", "Walker"), ("other", "Other"))),
            field("ko_alignment", "Alignment", "choice", "assessment", "optional", options=opts(("none", "None"), ("varus", "Varus"), ("valgus", "Valgus"))),
        ]),
        section_for(KNEE),
    ])

# ---- neck, shoulder, hip, ankle/foot: DRAFT forms (red flags, a short structured history, special tests)
SIDE3 = opts(("left", "Left"), ("right", "Right"), ("bilateral", "Both sides"))
ONSET = opts(("traumatic", "After an injury"), ("gradual", "Gradual, no injury"), ("sudden", "Sudden, no injury"))


def history(prefix, sided):
    fields = [
        field(f"{prefix}_onset", "Onset", "choice", "history", "initial", options=ONSET),
        field(f"{prefix}_duration_weeks", "Duration of this problem", "number", "history", "initial", min=0, max=1040, unit="weeks", whole=True),
        field(f"{prefix}_side", "Side", "choice", "history", "initial", options=SIDE3) if sided else None,
        pain("history"),
    ]
    return section("history", "History", "", fields)


def cancer(p):
    return [
        flag(f"{p}_ca_history", "Past history of cancer", "MALIGNANCY"),
        flag(f"{p}_ca_weight_loss", "Unexplained weight loss", "MALIGNANCY"),
        flag(f"{p}_ca_night_pain", "Constant, non-mechanical pain / unrelenting night pain", "MALIGNANCY"),
    ]


NECK_PAIN_FORM = form_definition(
    "NECK", "Neck pain assessment",
    "DRAFT. Red flag screen: JOSPT neck pain clinical practice guideline; IFOMPT international framework for the examination of the cervical region for vascular pathologies. To be confirmed by senior physiotherapists.",
    [
        field_group("ARTERIAL", "Possible cervical arterial dysfunction", "A Yes to any of these needs an urgent, same-day referral."),
        field_group("MYELOPATHY", "Possible cervical myelopathy"), field_group("FRACTURE", "Possible fracture"), field_group("MALIGNANCY", "Possible malignancy"), field_group("INFECTION", "Possible infection"),
    ],
    [
        section("red-flags", "Red flag screen", "Answer every item Yes or No. An unanswered item is not the same as No.", [
            flag("nk_art_headache", "Sudden, severe headache or neck pain unlike any before", "ARTERIAL", urgent=True),
            flag("nk_art_neuro", "Dizziness, double vision, slurred speech, difficulty swallowing, facial numbness or drop attacks", "ARTERIAL", urgent=True),
            flag("nk_myel_hands", "Bilateral hand numbness, clumsiness or loss of dexterity", "MYELOPATHY"),
            flag("nk_myel_gait", "New unsteadiness or difficulty walking", "MYELOPATHY"),
            flag("nk_myel_bladder_bowel", "New bladder or bowel dysfunction", "MYELOPATHY"),
            flag("nk_fx_trauma", "Significant trauma (for example a road traffic accident or a fall from a height)", "FRACTURE"),
            flag("nk_fx_midline", "Midline bony tenderness after trauma", "FRACTURE"),
            *cancer("nk"),
            flag("nk_inf_fever", "Fever / systemically unwell", "INFECTION"),
            flag("nk_inf_immunosuppressed", "Immunosuppression or IV drug use", "INFECTION"),
        ]),
        history("nk", sided=False),
        section_for(NECK),
    ])

SHOULDER_PAIN_FORM = form_definition(
    "SHOULDER", "Shoulder pain assessment",
    "DRAFT. Red flag screen: JOSPT shoulder pain and mobility deficits clinical practice guidelines; general medical red flag screening. To be confirmed by senior physiotherapists.",
    [
        field_group("CARDIAC", "Possible cardiac cause", "A Yes needs an urgent, same-day referral."), field_group("SEPTIC", "Possible septic arthritis"), field_group("VASCULAR", "Possible vascular compromise"),
        field_group("FRACTURE", "Possible fracture or dislocation"), field_group("CUFF", "Possible acute rotator cuff tear"), field_group("NEURO", "New neurological symptoms"), field_group("MALIGNANCY", "Possible malignancy"),
    ],
    [
        section("red-flags", "Red flag screen", "Answer every item Yes or No. An unanswered item is not the same as No.", [
            flag("sh_card_chest", "Chest pain, breathlessness, sweating or nausea with the arm or shoulder pain", "CARDIAC", urgent=True),
            flag("sh_inf_hot", "Hot, red, swollen joint with fever (possible septic arthritis)", "SEPTIC", urgent=True),
            flag("sh_vasc_cold", "Cold, pale or pulseless arm or hand", "VASCULAR", urgent=True),
            flag("sh_fx_trauma", "Significant trauma with deformity or inability to move the arm", "FRACTURE"),
            flag("sh_cuff_acute", "Sudden weakness lifting the arm after an injury", "CUFF"),
            flag("sh_neuro_new", "New arm weakness or numbness not explained by the shoulder", "NEURO"),
            *cancer("sh"),
        ]),
        history("sh", sided=True),
        section_for(SHOULDER),
    ])

HIP_PAIN_FORM = form_definition(
    "HIP", "Hip pain assessment",
    "DRAFT. Red flag screen: JOSPT hip pain and mobility deficits clinical practice guidelines; general medical red flag screening. To be confirmed by senior physiotherapists.",
    [
        field_group("FRACTURE", "Possible fracture", "A Yes needs an urgent, same-day referral."), field_group("SEPTIC", "Possible septic arthritis"), field_group("AVN", "Possible avascular necrosis"),
        field_group("SCFE", "Possible slipped upper femoral epiphysis"), field_group("MALIGNANCY", "Possible malignancy"),
    ],
    [
        section("red-flags", "Red flag screen", "Answer every item Yes or No. An unanswered item is not the same as No.", [
            flag("hip_fx_trauma", "Fall or trauma with inability to bear weight", "FRACTURE", urgent=True),
            flag("hip_sept_fever", "Fever or feeling systemically unwell with a painful hip", "SEPTIC", urgent=True),
            flag("hip_avn_risk", "Prolonged corticosteroid use or heavy alcohol use with new groin pain", "AVN"),
            flag("hip_scfe_child", "Child or adolescent with hip or knee pain and a limp", "SCFE"),
            *cancer("hip"),
        ]),
        history("hip", sided=True),
        section_for(HIP),
    ])

ANKLE_FOOT_FORM = form_definition(
    "ANKLE_FOOT", "Ankle or foot pain assessment",
    "DRAFT. Red flag screen: Ottawa ankle and foot rules; general medical red flag screening. To be confirmed by senior physiotherapists.",
    [
        field_group("FRACTURE", "Possible fracture (Ottawa rules)"), field_group("ACHILLES", "Possible Achilles tendon rupture"), field_group("DVT", "Possible deep vein thrombosis", "A Yes needs an urgent, same-day referral."),
        field_group("INFECTION", "Possible infection"), field_group("VASCULAR", "Possible vascular compromise or compartment syndrome"), field_group("DIABETIC", "Diabetic foot"),
    ],
    [
        section("red-flags", "Red flag screen", "Answer every item Yes or No. An unanswered item is not the same as No.", [
            flag("af_fx_weight_bearing", "Unable to take four steps, both straight after the injury and now", "FRACTURE"),
            flag("af_fx_malleolus", "Bone tenderness at the back edge or tip of either malleolus", "FRACTURE"),
            flag("af_fx_midfoot", "Bone tenderness at the navicular or the base of the fifth metatarsal", "FRACTURE"),
            flag("af_achilles", "Sudden pop at the back of the ankle with inability to rise on the toes", "ACHILLES"),
            flag("af_dvt", "Calf swelling, warmth, tenderness", "DVT", urgent=True),
            flag("af_inf_hot", "Hot, red, swollen foot or ankle with fever", "INFECTION", urgent=True),
            flag("af_vasc", "Cold, pale or pulseless foot, or severe pain out of proportion to the injury", "VASCULAR", urgent=True),
            flag("af_diabetic_wound", "Open wound or ulcer on the foot in a person with diabetes", "DIABETIC"),
        ]),
        history("af", sided=True),
        section_for(ANKLE_FOOT),
    ])

ALL_FORMS = [LOW_BACK_PAIN_FORM, KNEE_OA_FORM, NECK_PAIN_FORM, SHOULDER_PAIN_FORM, HIP_PAIN_FORM, ANKLE_FOOT_FORM]


def form_for(condition):
    f = next((x for x in ALL_FORMS if x["condition"] == condition), None)
    if f is None:
        raise KeyError(f"No form for {condition}")
    return f


# ---- outcome measures followed over an episode
_LBP, _KNEE, _NECK, _SHOULDER = ["LBP"], ["KNEE_OA"], ["NECK"], ["SHOULDER"]
_HIP_ANKLE = ["HIP", "ANKLE_FOOT"]
_KNEE_HIP = ["KNEE_OA", "HIP"]
_BOTH = ["LBP", "KNEE_OA", "NECK", "SHOULDER", "HIP", "ANKLE_FOOT"]
_EVERY_VISIT = "Every visit"
_BASELINE = "At the start and at each reassessment"

OUTCOME_MEASURES = [
    outcome_measure("NPRS", "Numeric Pain Rating Scale", "NPRS", "Pain", None, "pain_nprs", _EVERY_VISIT, _BOTH),
    outcome_measure("ODI", "Oswestry Disability Index", "ODI", "Questionnaires", "odi", None, _BASELINE, _LBP),
    outcome_measure("RMDQ", "Roland-Morris Disability Questionnaire", "RMDQ", "Questionnaires", "rmdq", None, _BASELINE, _LBP),
    outcome_measure("KOOS_SYMPTOMS", "KOOS Symptoms", "KOOS Symptoms", "KOOS", "koos-symptoms", None, _BASELINE, _KNEE),
    outcome_measure("KOOS_PAIN", "KOOS Pain", "KOOS Pain", "KOOS", "koos-pain", None, _BASELINE, _KNEE),
    outcome_measure("KOOS_ADL", "KOOS Function in daily living", "KOOS ADL", "KOOS", "koos-adl", None, _BASELINE, _KNEE),
    outcome_measure("KOOS_SPORT", "KOOS Function in sport and recreation", "KOOS Sport/Rec", "KOOS", "koos-sport", None, _BASELINE, _KNEE),
    outcome_measure("KOOS_QOL", "KOOS Knee-related quality of life", "KOOS QOL", "KOOS", "koos-qol", None, _BASELINE, _KNEE),
    outcome_measure("CST30", "30-second chair stand test", "30s chair stand", "Performance tests", "sts30", None, _BASELINE, _KNEE_HIP),
    outcome_measure("WALK40", "40 m fast-paced walk test", "40 m walk", "Performance tests", "fastwalk40", None, _BASELINE, _KNEE),
    outcome_measure("STAIR", "Stair climb test", "Stair climb", "Performance tests", "stairclimb", None, _BASELINE, _KNEE),
    outcome_measure("TUG", "Timed Up and Go", "TUG", "Performance tests", "tug", None, _BASELINE, _KNEE_HIP),
    outcome_measure("NDI", "Neck Disability Index", "NDI", "Questionnaires", "ndi", None, _BASELINE, _NECK),
    outcome_measure("SPADI", "Shoulder Pain and Disability Index (total score)", "SPADI", "Questionnaires", "spadi", None, _BASELINE, _SHOULDER),
    outcome_measure("QUICKDASH", "QuickDASH (total score)", "QuickDASH", "Questionnaires", "quickdash", None, _BASELINE, _SHOULDER),
    outcome_measure("LEFS", "Lower Extremity Functional Scale", "LEFS", "Questionnaires", "lefs", None, _BASELINE, _HIP_ANKLE),
    outcome_measure("PHQ9", "Patient Health Questionnaire-9 (mood)", "PHQ-9", "Wellbeing", "phq9", None, _BASELINE, _BOTH),
    outcome_measure("GAD7", "Generalised Anxiety Disorder-7 (anxiety)", "GAD-7", "Wellbeing", "gad7", None, _BASELINE, _BOTH),
    outcome_measure("FABQ_PA", "Fear-Avoidance Beliefs, physical activity", "FABQ-PA", "Wellbeing", "fabq-pa", None, _BASELINE, _BOTH),
    outcome_measure("FABQ_W", "Fear-Avoidance Beliefs, work", "FABQ-W", "Wellbeing", "fabq-w", None, _BASELINE, _BOTH),
    outcome_measure("TSK11", "Tampa Scale of Kinesiophobia (11 items)", "TSK-11", "Wellbeing", "tsk11", None, _BASELINE, _BOTH),
    outcome_measure("PCS", "Pain Catastrophizing Scale", "PCS", "Wellbeing", "pcs", None, _BASELINE, _BOTH),
]


def measures_for(condition):
    return [m for m in OUTCOME_MEASURES if condition in m["conditions"]]
