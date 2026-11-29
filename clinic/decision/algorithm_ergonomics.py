"""Ergonomic and posture advice - ported from the desktop app's PlanAlgorithmErgonomics.cs. Advice, not
an exercise, so it has no dose. Comes from the contributing factors ticked in the note ("cause:..."
findings) and is also attached to the rules of the problems it helps. DRAFT for senior physiotherapists
to correct."""

PREFIX = "Ergonomics: "


def c(factor):
    return "cause:" + factor


def _a(*advice):
    return [{"text": PREFIX + x, "dose": ""} for x in advice]


DESK = [
    "set the screen so the top is at eye level and an arm's length away",
    "keep the elbows near 90 degrees with the forearms supported and the wrists straight",
    "sit with the hips and knees near 90 degrees, the feet flat on the floor or a footrest, and the lower back supported",
    "stand up and move for a minute every 30 to 45 minutes",
]
PHONE = ["hold the phone up near eye level, or use a stand or voice messages, instead of looking down for long"]
LIFTING = [
    "bend the hips and knees, keep the load close to the body and avoid twisting while lifting",
    "split heavy loads, use a trolley or a helper, and carry a bag across the body or in a rucksack on both shoulders",
]
PILLOW = [
    "sleep on the back or side with one pillow that keeps the neck in line with the spine",
    "when lying on the side put a pillow between the knees; when lying on the back put a pillow under the knees",
]
FOOTWEAR = ["wear well-fitting shoes with a cushioned, non-slip sole and a firm heel grip, and avoid high heels for long"]


def _rule(id, title, ids, *advice):
    return {"ruleId": id, "title": title, "testIds": ids, "modalities": [], "exercises": [], "precautions": [],
            "taping": [], "dryNeedling": [], "selfRelease": [], "selfStretch": [], "occupationalTherapy": [], "ergonomics": _a(*advice)}


RULES = [
    _rule("ALG_ERGO_DESK_01", "Workstation and phone use (contributing factors)", [c("Poor work-station set-up (chair or desk height)"), c("Long mobile phone or computer use"), c("Poor ergonomics")], *(DESK + PHONE)),
    _rule("ALG_ERGO_SITSTAND_01", "Long sitting or standing (contributing factors)", [c("Prolonged sitting"), c("Prolonged standing")],
          "change between sitting, standing and walking every 30 to 45 minutes", "when standing for long, shift the weight, use a footrest and stand on a cushioned mat"),
    _rule("ALG_ERGO_LIFT_01", "Lifting and carrying (contributing factors)", [c("Poor lifting technique"), c("Carrying a heavy bag")], *LIFTING),
    _rule("ALG_ERGO_WORK_01", "Repetitive or heavy work (contributing factors)", [c("Repetitive or heavy work")],
          "vary the tasks and take short breaks so one movement is not repeated for long", "use tools with a comfortable grip and keep the wrists straight"),
    _rule("ALG_ERGO_SLEEP_01", "Sleeping position, pillow and mattress (contributing factors)", [c("Poor sleeping position"), c("Unsuitable pillow position or height"), c("Unsuitable mattress")],
          *(PILLOW + ["use a mattress firm enough to keep the spine in line without sagging"])),
    _rule("ALG_ERGO_FOOT_01", "Footwear (contributing factors)", [c("Unsuitable footwear"), c("Poorly fitting footwear")], *FOOTWEAR),
    _rule("ALG_ERGO_FEED_01", "Feeding and carrying the baby (contributing factors)", [c("Poor feeding position"), c("Lifting or carrying the baby or an older child")],
          "bring the baby to the breast or bottle with pillows, with the back and arms supported", "carry the baby close to the body and change sides often"),
    _rule("ALG_ERGO_PREG_01", "Sleeping and sitting in late pregnancy", [c("Late pregnancy (weight and hormones)"), "sx_wh_stage:Pregnant (second trimester)", "sx_wh_stage:Pregnant (third trimester)"],
          "sleep on the side with a pillow between the knees and one under the bump, and avoid lying flat on the back late in pregnancy", "sit with the lower back supported and the feet raised on a stool"),
    _rule("ALG_ERGO_CHILD_01", "School bag and screen time (children)", [c("Heavy school bag"), c("Long screen time or sitting")],
          "keep the school bag below about a tenth of the child's weight and carry it on both shoulders", "limit long sitting and screen time with regular movement breaks"),
    _rule("ALG_ERGO_SEAT_01", "Positioning in bed or chair", [c("Poor positioning in bed or chair")],
          "sit with the hips back in the chair, the feet supported and the affected arm resting on a table or pillow", "change position at least every 2 hours in bed or in the chair"),
]

# ergonomic advice added to rules that already exist elsewhere (by rule id)
FOR_RULES = {
    "ALG_GEN_POSTURE_01": _a(*(DESK + PHONE)),
    "ALG_NECK_RADIC_01": _a(*(DESK + PHONE + PILLOW)),
    "ALG_NECK_C12_01": _a(*(DESK + PHONE + PILLOW)),
    "ALG_LBP_NEURAL_01": _a(*(LIFTING + ["sit with the lower back supported and change position often"])),
    "ALG_LBP_SIJ_01": _a(*(LIFTING + ["avoid sitting on one side or crossing the legs, and avoid carrying on one side only"])),
    "ALG_LBP_INSTAB_01": _a(*LIFTING),
    "ALG_SHLD_IMPING_01": _a("avoid sleeping on the painful shoulder and hug a pillow in front", "keep the things you use often between waist and shoulder height"),
    "ALG_SHLD_CUFF_01": _a("avoid sleeping on the painful shoulder and hug a pillow in front", "keep the things you use often between waist and shoulder height"),
    "ALG_ELB_LAT_01": _a("use tools and a mouse with a comfortable grip and keep the wrist straight", "lift with the palm up and the elbow close to the body"),
    "ALG_ELB_MED_01": _a("use tools with a comfortable grip and keep the wrist straight", "avoid repeated forceful gripping and twisting"),
    "ALG_WRIST_CTS_01": _a("keep the wrists straight when typing and using a mouse, and take short breaks", "avoid sleeping with the wrists bent"),
    "ALG_WRIST_DQ_01": _a("avoid repeated pinching and lifting a baby or objects with the thumb pulled out; use both hands", "hold the phone with both hands or use a stand"),
    "ALG_KNEE_MENISC_01": _a("avoid long kneeling and deep squatting; use a low stool or a cushion", "avoid sitting for long with the knees bent"),
    "ALG_HIP_JOINT_01": _a("avoid very low seats, and sit with the knees lower than the hips", "avoid sitting cross-legged for long"),
    "ALG_ANK_PF_01": _a(*FOOTWEAR),
    "ALG_ANK_LAT_01": _a(*FOOTWEAR),
}
