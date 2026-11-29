"""Special tests recorded in the structured assessment - ported from the desktop app's SpecialTests.cs.
A fixed list per condition, each with a result of Positive, Negative or Inconclusive. DRAFT starting
point for senior physiotherapists to correct. A field id, once used, is permanent."""

from .definitions import field as _field, form_fields as _form_fields, section as _section

SECTION_ID = "special-tests"
POSITIVE, NEGATIVE, INCONCLUSIVE = "positive", "negative", "inconclusive"
SLR_SLUMP_FIELD = "neuro_slr_slump"
SLR_SLUMP_FROM = "special tests"

RESULTS = [{"value": POSITIVE, "label": "Positive"}, {"value": NEGATIVE, "label": "Negative"}, {"value": INCONCLUSIVE, "label": "Inconclusive"}]


def t(id, label, sided):
    return {"id": id, "label": label, "sided": sided}


LOW_BACK_PAIN = [
    t("slr", "Straight leg raise (SLR)", True), t("slump", "Slump test", True), t("crossed_slr", "Crossed straight leg raise (leg raised)", True),
    t("femoral", "Femoral nerve stretch (prone knee bend)", True), t("sij_distraction", "Sacroiliac distraction", False), t("sij_compression", "Sacroiliac compression", False),
    t("sij_thigh_thrust", "Sacroiliac thigh thrust", True), t("sij_sacral_thrust", "Sacral thrust", False), t("sij_gaenslen", "Gaenslen test", True),
    t("prone_instability", "Prone instability test", False), t("bowstring", "Bowstring test", True), t("passive_lumbar_ext", "Passive lumbar extension test", False),
    t("active_slr", "Active straight leg raise (pelvic stability)", True), t("gillet", "Gillet (stork) test", True),
]

KNEE = [
    t("lachman", "Lachman test", True), t("anterior_drawer", "Anterior drawer test", True), t("posterior_drawer", "Posterior drawer test", True),
    t("valgus_stress", "Valgus stress test", True), t("varus_stress", "Varus stress test", True), t("mcmurray", "McMurray test", True),
    t("thessaly", "Thessaly test", True), t("pivot_shift", "Pivot shift test", True), t("posterior_sag", "Posterior sag sign", True),
    t("apley_grind", "Apley grind test", True), t("joint_line_tenderness", "Joint line tenderness", True),
]

NECK = [
    t("spurling", "Spurling test", True), t("cervical_distraction", "Cervical distraction test", False), t("ulnt_median", "Upper limb neurodynamic test (median nerve)", True),
    t("shoulder_abduction_relief", "Shoulder abduction relief sign", True), t("flexion_rotation", "Cervical flexion-rotation test", True), t("jackson_compression", "Jackson compression test", True),
    t("ulnt_radial", "Upper limb neurodynamic test (radial nerve)", True), t("ulnt_ulnar", "Upper limb neurodynamic test (ulnar nerve)", True),
]

SHOULDER = [
    t("neer", "Neer impingement test", True), t("hawkins_kennedy", "Hawkins-Kennedy test", True), t("painful_arc", "Painful arc", True),
    t("empty_can", "Empty can (Jobe) test", True), t("drop_arm", "Drop arm test", True), t("er_lag", "External rotation lag sign", True),
    t("apprehension", "Apprehension test", True), t("speeds", "Speed's test", True), t("obriens", "O'Brien's test", True),
    t("cross_body", "Cross-body adduction test", True), t("full_can", "Full can test", True), t("lift_off", "Lift-off test (subscapularis)", True),
    t("belly_press", "Belly press test (subscapularis)", True), t("resisted_er", "Resisted external rotation (infraspinatus)", True), t("yocum", "Yocum test", True),
    t("relocation", "Relocation test", True), t("sulcus", "Sulcus sign", True), t("load_shift", "Load and shift test", True),
    t("yergason", "Yergason test", True), t("crank", "Crank test", True),
]

HIP = [
    t("faber", "FABER (Patrick) test", True), t("fadir", "FADIR test", True), t("scour", "Scour test", True), t("log_roll", "Log roll test", True),
    t("thomas", "Thomas test", True), t("ober", "Ober test", True), t("trendelenburg", "Trendelenburg test", True), t("stinchfield", "Resisted straight leg raise (Stinchfield)", True),
    t("elys", "Ely test", True), t("noble_compression", "Noble compression test", True),
]

ANKLE_FOOT = [
    t("ankle_anterior_drawer", "Anterior drawer test (ankle)", True), t("talar_tilt", "Talar tilt test", True), t("syndesmosis_squeeze", "Squeeze test (syndesmosis)", True),
    t("er_stress", "External rotation stress test", True), t("thompson", "Thompson test", True), t("windlass", "Windlass test", True),
    t("cotton", "Cotton test (syndesmosis)", True), t("matles", "Matles test", True), t("single_heel_raise", "Single heel raise test", True),
]

FOR_CONDITION = {"LBP": LOW_BACK_PAIN, "KNEE_OA": KNEE, "NECK": NECK, "SHOULDER": SHOULDER, "HIP": HIP, "ANKLE_FOOT": ANKLE_FOOT}


def for_condition(condition):
    return FOR_CONDITION.get(condition, [])


def _fields_of(test):
    def make(id, label, side):
        return _field(id, label, "choice", SECTION_ID, "optional", options=RESULTS, test=test["id"], test_label=test["label"], side=side)

    if test["sided"]:
        return [make(f"st_{test['id']}_l", f"{test['label']}: left", "left"), make(f"st_{test['id']}_r", f"{test['label']}: right", "right")]
    return [make(f"st_{test['id']}", test["label"], "")]


def section_for(tests):
    fields = [f for test in tests for f in _fields_of(test)]
    return _section(SECTION_ID, "Special tests",
                     "Record the result of each test that was done. Leave a test blank if it was not done: blank is not the same as Negative. The list is a draft until it has been confirmed by senior physiotherapists.",
                     fields)


SLR_SLUMP_FIELDS = ["st_slr_l", "st_slr_r", "st_slump_l", "st_slump_r"]


def derive_slr_slump(fields):
    if fields is None:
        return None
    results = [str(fields.get(id, "") or "").strip().lower() for id in SLR_SLUMP_FIELDS]
    results = [r for r in results if r]
    if POSITIVE in results:
        return "yes"
    return "no" if NEGATIVE in results else None


def _describe(fields):
    # "Slump test (left, right)": the sides of one test are put together
    groups = {}
    order = []
    for f in fields:
        key = f["test"]
        if key not in groups:
            groups[key] = []
            order.append(key)
        groups[key].append(f)
    parts = []
    for key in order:
        g = groups[key]
        sides = [f["side"] for f in g if f["side"]]
        parts.append(g[0]["testLabel"] if not sides else f"{g[0]['testLabel']} ({', '.join(sides)})")
    return ", ".join(parts)


def summary(form, fields):
    if fields is None:
        return None
    tests = [f for f in _form_fields(form) if f["test"]]
    def result(f):
        return str(fields.get(f["id"], "") or "").strip().lower()
    recorded = [f for f in tests if result(f)]
    if not recorded:
        return None
    parts = []
    out = {"recorded": len(recorded)}
    for key, label in ((POSITIVE, "Positive"), (NEGATIVE, "Negative"), (INCONCLUSIVE, "Inconclusive")):
        group = [f for f in recorded if result(f) == key]
        out[key] = [f"{f['testLabel']} ({f['side']})" if f["side"] else f["testLabel"] for f in group]
        if group:
            parts.append(f"{label}: {_describe(group)}")
    out["text"] = "; ".join(parts) + ("" if len(recorded) >= len(tests) else ". Tests not recorded are not done.")
    return out
