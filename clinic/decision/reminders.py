"""The wellbeing re-check reminder - ported from the desktop app's Reminders.cs. Computed from the
dates of the measures already recorded, never stored; only prompts, decides nothing."""

WELLBEING = {"ruleId": "REM_WELLBEING_01", "version": "1.0", "title": "Wellbeing re-check",
             "source": "Common practice: psychosocial and wellbeing measures are taken at the start and repeated about 4 to 6 weeks into treatment, or earlier when recovery is slow (timing to be confirmed by senior physiotherapists)"}

PSYCHOLOGICAL_SCALES = ["phq9", "gad7", "fabq-pa", "fabq-w", "tsk11", "pcs"]
KNEE_SCALE = "koos-qol"


def counts(condition, scale_code):
    return scale_code is not None and (scale_code in PSYCHOLOGICAL_SCALES or (condition == "KNEE_OA" and scale_code == KNEE_SCALE))


def measure_name(condition):
    if condition == "LBP":
        return "wellbeing measure (the STarT Back screen or a mood, anxiety or fear-avoidance score)"
    if condition == "KNEE_OA":
        return "wellbeing measure (the KOOS quality of life score or a mood, anxiety or fear-avoidance score)"
    return "wellbeing measure (a mood, anxiety or fear-avoidance score)"


def how_to_record(condition):
    if condition == "LBP":
        return "Answer the nine STarT Back items in a new assessment, or record a score under Outcome measures."
    if condition == "KNEE_OA":
        return "Record a score under Outcome measures (KOOS Knee-related quality of life, PHQ-9, GAD-7, FABQ, TSK-11 or PCS)."
    return "Record a score under Outcome measures (PHQ-9, GAD-7, FABQ, TSK-11 or PCS)."
