"""Findings other than special tests that drive the treatment plan algorithm, so it works for every
speciality and not only bone and joint problems - ported from the desktop app's
PlanAlgorithmFindings.cs. A finding has an id such as "problem:Spasticity or stiffness",
"ob_neuro_tone:Increased (spasticity)" or "limit:Cannot stand without support". DRAFT starting points
for senior physiotherapists to correct."""

import re

from . import algorithm_ergonomics as ergo

_SPLIT = re.compile(r"\s*[,;]\s*")


def p(problem):
    return "problem:" + problem


def l(item):
    return "limit:" + item


def x(key, value):
    return f"{key}:{value}"


def is_finding(id):
    return ":" in id


# the names shown for the history and observation questions the rules use
_NAMES = {
    "sx_neuro_symptoms": "Neurological symptom", "sx_neuro_falls": "Falls", "ob_neuro_tone": "Muscle tone", "ob_neuro_mas": "Modified Ashworth grade", "ob_neuro_body": "Neurological observation",
    "ob_neuro_sit": "Sitting balance", "ob_neuro_stand": "Standing balance", "ob_neuro_bed": "Bed mobility", "ob_neuro_transfer": "Transfers",
    "sx_paed_milestones": "Milestone", "sx_paed_concerns": "Parents' worry", "ob_paed_posture": "Child's posture", "ob_paed_movement": "Child's movement", "ob_paed_feet": "Child's feet",
    "sx_card_dyspnoea": "Breathlessness (MRC grade)", "sx_card_cough": "Cough", "sx_card_phlegm": "Phlegm", "sx_card_symptoms": "Chest symptom", "sx_card_triggers": "Trigger",
    "ob_card_breathing": "Breathing pattern", "ob_card_cough": "Cough seen", "ob_card_skin": "Skin and circulation",
    "sx_ger_falls": "Falls", "sx_ger_fallwhy": "How the falls happened", "sx_ger_fear": "Fear of falling", "sx_ger_help": "Help needed", "sx_ger_home": "Home", "sx_ger_senses": "Vision and hearing",
    "sx_ger_memory": "Memory", "sx_ger_continence": "Continence", "sx_ger_medicines": "Medicines", "ob_ger_general": "General look", "ob_ger_gait": "Walking",
    "sx_wh_stage": "Stage", "sx_wh_symptoms": "Symptom", "sx_wh_feeding": "Feeding", "sx_wh_doctor": "Doctor's advice", "ob_wh_posture": "Posture", "ob_wh_abdomen": "Abdomen", "ob_wh_swelling": "Swelling",
}


def from_note(fields):
    """The findings of one note: the problem list, the speciality's history and observation, and the
    functional limits that are Severe or Unable."""
    found = []
    if fields is None:
        return found
    seen = set()

    def text(key):
        v = fields.get(key)
        return str(v).strip() if v is not None else ""

    def add(id, label):
        if id not in seen:
            seen.add(id)
            found.append({"testId": id, "label": label, "side": ""})

    for item in _SPLIT.split(text("problemList")):
        if item:
            add(p(item), "Problem: " + item)
    for item in _SPLIT.split(text("contributing")):
        if item:
            add(ergo.c(item), "Contributing factor: " + item)

    for key, name in _NAMES.items():
        value = text(key)
        if not value:
            continue
        for token in _SPLIT.split(value):
            if not token:
                continue
            grade = key == "sx_card_dyspnoea"  # the MRC grade is the number before the colon
            add(x(key, token[:1]) if grade else x(key, token), f"{name} {token[:1]}" if grade else f"{name}: {token}")

    limits = fields.get("functionalLimitItems")
    if isinstance(limits, list):
        for row in limits:
            if not isinstance(row, dict):
                continue
            item = str(row.get("item") or "")
            level = str(row.get("level") or "")
            if item and level in ("Severe", "Unable"):
                add(l(item), f"Limit: {item} ({level.lower()})")
    return found


def _r(id, title, ids, modalities, exercises, precautions):
    return {"ruleId": id, "title": title, "testIds": ids, "modalities": modalities, "exercises": exercises, "precautions": precautions,
            "taping": [], "dryNeedling": [], "selfRelease": [], "selfStretch": [], "occupationalTherapy": [], "ergonomics": []}


def _m(text):
    return {"text": text, "dose": ""}


def _e(text, dose):
    return {"text": text, "dose": dose}


_NONE = []
_TENS, _HEAT, _COLD, _NMES, _US = "TENS for pain relief", "Heat therapy (hot pack)", "Cryotherapy (cold pack)", "NMES for muscle activation", "Therapeutic ultrasound"

RULES = [
    # ---- orthopaedic and general problems
    _r("ALG_GEN_STIFF_01", "Stiffness and reduced movement (problem list)", [p("Joint stiffness"), p("Reduced range of motion")],
       [_m(_HEAT)], [_e("Active range of movement exercises", "2 sets x 10 reps"), _e("Gentle stretching within comfort", "hold 20s")],
       ["Move within comfort; stop if the pain increases.", "Warm the area first if it is stiff in the morning."]),
    _r("ALG_GEN_WEAK_01", "Weakness and wasting (problem list)", [p("Muscle weakness"), p("Muscle atrophy")],
       [_m(_NMES)], [_e("Isometric strengthening (pain-free)", "10 reps x 5s hold"), _e("Progressive resistance exercises with a band", "2 sets x 10 reps"), _e("Functional strengthening (sit-to-stand, step-ups)", "2 sets x 8 reps")],
       ["Increase the load slowly; stop for sharp pain."]),
    _r("ALG_GEN_SPASM_01", "Muscle spasm or tightness (problem list)", [p("Muscle spasm or tightness")],
       [_m(_HEAT), _m(_TENS)], [_e("Gentle stretching of the tight muscles", "hold 30s")],
       ["Stretch gently and do not push into pain."]),
    _r("ALG_GEN_SWELL_01", "Swelling (problem list)", [p("Swelling")],
       [_m(_COLD)], [_e("Ankle pumps or gentle active movement of the swollen part", "2 sets x 10 reps"), _e("Elevation of the swollen limb when resting", "20 min, several times a day")],
       ["A swollen, painful or warm calf may be a blood clot: do not massage or stretch it, and refer.", "Swelling that keeps increasing needs medical review."]),
    _r("ALG_GEN_POSTURE_01", "Poor posture (problem list)", [p("Poor posture")],
       _NONE, [_e("Postural re-education", "as tolerated, pain-free range"), _e("Scapular squeezes", "2 sets x 10 reps"), _e("Chin tucks", "10 reps")],
       ["Change position often rather than holding one \"good\" posture."]),
    _r("ALG_GEN_FEAR_01", "Fear of movement (problem list)", [p("Fear of movement")],
       _NONE, [_e("Graded activity programme (small steps, increased slowly)", "daily")],
       ["Explain what the pain means and that gentle movement is safe; do not reinforce avoidance."]),
    _r("ALG_GEN_INSTAB_01", "Instability (problem list)", [p("Instability")],
       _NONE, [_e("Joint stabilisation drills", "2 sets x 10 reps"), _e("Balance training", "hold 30s")],
       ["Avoid positions and sports where the joint gives way until control improves."]),
    _r("ALG_GEN_PAIN_01", "Pain (problem list)", [p("Pain")],
       [_m(_TENS), _m(_HEAT)], [_e("Pain-free range of movement exercises", "2 sets x 10 reps")],
       ["Treat the cause as well as the pain; do not rely on pain relief alone."]),
    _r("ALG_GEN_BAL_01", "Balance, walking and falls risk (problem list)", [p("Poor balance"), p("Poor proprioception"), p("Falls risk"), p("Altered gait"), p("Difficulty walking"), p("Difficulty with stairs")],
       _NONE, [_e("Standing balance with support, feet together", "hold 30s"), _e("Weight shifting side to side and forward and back", "2 sets x 10 reps"), _e("Gait training", "10 min")],
       ["Practise next to a stable support, with someone near at first.", "Check footwear and the home for fall risks."]),
    _r("ALG_GEN_ENDUR_01", "Reduced endurance (problem list and limits)", [p("Reduced endurance"), p("Reduced exercise tolerance"), p("Reduced work capacity"), l("Cannot walk long distances"), l("Cannot do the usual job")],
       _NONE, [_e("Graded walking programme", "10 min, as tolerated"), _e("Pacing and energy conservation practice", "daily")],
       ["Increase the time before the speed; stop for chest pain, dizziness or unusual breathlessness."]),
    _r("ALG_GEN_NERVE_01", "Tingling or numbness (problem list)", [p("Nerve irritation (tingling or numbness)")],
       [_m(_TENS)], [_e("Nerve gliding exercises (pain-free)", "2 sets x 10 reps")],
       ["Worsening numbness or weakness needs medical review."]),
    _r("ALG_GEN_ADL_01", "Daily activities and self-care (problem list and limits)", [p("Reduced function in daily activities"), p("Difficulty with self-care"), p("Difficulty lifting or carrying"), l("Difficulty dressing"), l("Difficulty washing or bathing"), l("Difficulty toileting")],
       _NONE, [_e("Task-specific practice of the difficult activity", "5-10 min, daily"), _e("Energy conservation and joint protection advice", "as needed")],
       ["Consider an occupational therapy review for aids and adaptations."]),
    _r("ALG_GEN_SLEEP_01", "Sleep disturbance (problem list)", [p("Sleep disturbance")],
       _NONE, [_e("Relaxation and slow breathing before bed", "5 min")],
       ["Try supported sleeping positions (a pillow between the knees or under the painful arm).", "Ongoing poor sleep or low mood needs medical review."]),

    # ---- sports
    _r("ALG_SPORT_LOAD_01", "Overuse and tendon pain (sports)", [p("Overuse symptoms"), p("Tendon pain with load"), p("Repeated injuries")],
       [_m(_COLD), _m(_US)], [_e("Isometric holds for the painful tendon (pain-free)", "5 reps x 30s hold"), _e("Slow eccentric strengthening", "3 sets x 10 reps")],
       ["Reduce, but do not stop, the training that provokes it; avoid sudden increases in load."]),
    _r("ALG_SPORT_LAND_01", "Landing, jumping and change of direction (sports)", [p("Poor landing or jumping control"), p("Poor change-of-direction control"), p("Poor single-leg control"), p("Joint gives way when cutting or pivoting")],
       _NONE, [_e("Single-leg balance with gentle pushes", "hold 30s"), _e("Squat and landing technique practice", "3 sets x 8 reps"), _e("Agility drills (progressive)", "5 min")],
       ["Progress to jumping and cutting only when pain-free and strong."]),
    _r("ALG_SPORT_STRENGTH_01", "Strength and power (sports)", [p("Strength difference between the two sides"), p("Loss of speed or power"), p("Reduced sport performance")],
       _NONE, [_e("Single-leg strengthening (split squat, step-up)", "3 sets x 10 reps"), _e("Power and plyometric progression (once cleared)", "2 sets x 8 reps")],
       ["Aim for strength within about 10% of the other side before full return to sport."]),
    _r("ALG_SPORT_RETURN_01", "Return to sport (sports)", [p("Cannot return to play"), p("Cannot train as before"), p("Poor sport technique"), p("Pain during sport"), l("Cannot train at the usual level"), l("Cannot play matches or compete"), l("Cannot do the sport-specific drills")],
       _NONE, [_e("Graded return-to-sport programme (walk, jog, run, drills)", "each stage 2-3 sessions"), _e("Sport-specific drills, non-contact first", "10 min")],
       ["Move to the next stage only if the last one was pain-free the next day."]),
    _r("ALG_SPORT_FEAR_01", "Fear of re-injury (sports)", [p("Fear of re-injury"), l("Fear of re-injury limits play")],
       _NONE, [_e("Graded exposure to the feared movement", "daily, in small steps")],
       ["Explain the plan and the safe progress markers; confidence returns with success."]),
    _r("ALG_SPORT_FLEX_01", "Tight hamstrings or calves, muscle strain (sports)", [p("Tight hamstrings or calves"), p("Muscle strain")],
       [_m(_COLD)], [_e("Gentle hamstring and calf stretching", "hold 30s")],
       ["Do not stretch hard into pain in the first days after a strain."]),

    # ---- neurological
    _r("ALG_NEURO_TONE_01", "Spasticity and contracture risk (tone, Modified Ashworth)", [p("Spasticity or stiffness"), p("Contracture risk"), x("ob_neuro_tone", "Increased (spasticity)"), x("ob_neuro_mas", "2"), x("ob_neuro_mas", "3"), x("ob_neuro_mas", "4")],
       [_m(_TENS), _m(_COLD)], [_e("Slow, sustained stretching of the affected arm and leg, with support", "hold 30s"), _e("Positioning of the affected limbs in bed and chair", "each time"), _e("Weight-bearing through the affected arm and leg", "2 sets x 10 reps"), _e("Active-assisted movement of the affected limbs", "2 sets x 10 reps")],
       ["Avoid fast or forceful stretching and strong resistance, which can increase spasticity.", "Check the skin and the joints for contracture at each visit."]),
    _r("ALG_NEURO_MOTOR_01", "Weakness on one side and poor motor control", [p("Weakness on one side"), p("Poor motor control")],
       [_m(_NMES)], [_e("Task-specific practice of reaching, grasping and sit-to-stand", "3 sets x 10 reps"), _e("Mirror therapy for the affected hand", "10 min"), _e("Strengthening of the weaker side (gravity-assisted, then resisted)", "2 sets x 10 reps")],
       ["Stop a task when the quality of movement is lost; avoid tiring the patient."]),
    _r("ALG_NEURO_TRUNK_01", "Trunk control and sitting balance", [p("Poor trunk control"), x("ob_neuro_sit", "Needs support"), x("ob_neuro_sit", "Cannot sit"), x("ob_neuro_sit", "Needs supervision")],
       _NONE, [_e("Sitting balance practice with reaching", "2 sets x 10 reps"), _e("Trunk rotation and weight shifting in sitting", "2 sets x 10 reps"), _e("Bridging", "2 sets x 8 reps")],
       ["Guard the patient while they practise and use a stable surface."]),
    _r("ALG_NEURO_STAND_01", "Standing balance and falls (neurological)", [p("Poor balance reactions"), x("ob_neuro_stand", "Needs support"), x("ob_neuro_stand", "Needs supervision"), x("ob_neuro_stand", "Cannot stand"), x("sx_neuro_falls", "Fell once since it started"), x("sx_neuro_falls", "Fell more than once"), x("sx_neuro_falls", "No fall but afraid of falling"), l("Cannot stand without support"), l("Falls or feels unsteady"), l("Cannot walk without help or an aid")],
       _NONE, [_e("Standing balance with support, feet together", "hold 30s"), _e("Weight shifting and stepping practice", "2 sets x 10 reps"), _e("Walking practice with the aid and supervision", "10 min")],
       ["Practise next to a stable support with someone near.", "Check the fall risk, footwear and aid at each visit."]),
    _r("ALG_NEURO_TRANSFER_01", "Bed mobility and transfers (neurological)", [p("Difficulty with transfers"), p("Dependent for daily activities"), x("ob_neuro_transfer", "Needs some help"), x("ob_neuro_transfer", "Needs a lot of help"), x("ob_neuro_transfer", "Dependent"), x("ob_neuro_bed", "Needs some help"), x("ob_neuro_bed", "Needs a lot of help"), x("ob_neuro_bed", "Dependent"), l("Difficulty rolling or moving in bed"), l("Difficulty getting in and out of bed"), l("Difficulty getting up from a chair or low seat"), l("Difficulty getting on and off the toilet"), l("Difficulty getting in and out of a car")],
       _NONE, [_e("Rolling and lying-to-sitting practice", "5 reps each side"), _e("Sit-to-stand practice", "2 sets x 8 reps"), _e("Bed-to-chair transfer practice with the carer", "5 reps")],
       ["Teach the carer safe handling, and never pull on the affected arm."]),
    _r("ALG_NEURO_FOOT_01", "Foot drop", [p("Foot drop")],
       [_m(_NMES), _m("Functional electrical stimulation of the ankle (if available)")], [_e("Ankle dorsiflexion exercises (active and assisted)", "2 sets x 10 reps"), _e("Heel-first walking practice", "5 min")],
       ["Check the fit of any ankle-foot orthosis and the skin under it."]),
    _r("ALG_NEURO_SHOULDER_01", "Painful or subluxed shoulder", [p("Painful or subluxed shoulder"), x("ob_neuro_body", "Shoulder subluxation (gap)")],
       [_m(_COLD)], [_e("Supported positioning of the affected arm on a pillow", "each time"), _e("Gentle passive movement within the pain-free range", "2 sets x 10 reps")],
       ["Never pull the patient up by the affected arm; support it in transfers.", "Avoid overhead pulleys and forced movement."]),
    _r("ALG_NEURO_SENS_01", "Reduced sensation", [p("Reduced sensation")],
       _NONE, [_e("Sensory re-education (touch and texture matching)", "5 min, daily")],
       ["Check the skin daily and avoid hot or cold packs on numb skin."]),
    _r("ALG_NEURO_SKIN_01", "Pressure area care", [p("Pressure sore risk"), x("ob_neuro_body", "Red or broken skin over pressure areas")],
       _NONE, [_e("Change position at least every 2 hours", "each time"), _e("Pressure-relief lifts in sitting", "every 30 min")],
       ["Broken skin needs a nurse or doctor; keep the skin clean and dry."]),
    _r("ALG_NEURO_NEGLECT_01", "Neglect of one side", [x("ob_neuro_body", "Neglect of one side")],
       _NONE, [_e("Scanning and attention to the affected side (objects placed on that side)", "5 min, several times a day")],
       ["Check safety in walking and wheelchair use; give cues from the affected side."]),
    _r("ALG_NEURO_FATIGUE_01", "Tiredness and fatigue", [p("Fatigue limits therapy"), x("sx_neuro_symptoms", "Tiredness"), l("Tiredness limits activity")],
       _NONE, [_e("Pacing and energy conservation", "daily")],
       ["Keep sessions short with rests, and plan the day around the best time."]),
    _r("ALG_NEURO_COG_01", "Memory or thinking difficulty (neurological)", [p("Memory or thinking difficulty affects therapy"), x("sx_neuro_symptoms", "Memory or thinking difficulty")],
       _NONE, _NONE,
       ["Give short, simple instructions with written or picture reminders and involve the carer.", "If no memory or cognitive assessment has been done, ask the doctor to arrange one."]),
    _r("ALG_NEURO_SWALLOW_01", "Swallowing or speech difficulty", [x("sx_neuro_symptoms", "Swallowing difficulty"), x("sx_neuro_symptoms", "Speech difficulty")],
       _NONE, _NONE,
       ["Refer to a speech and language therapist; keep the patient upright for eating and drinking.", "Coughing or choking at meals needs urgent medical review."]),

    # ---- cardiopulmonary
    _r("ALG_CARDIO_BREATH_01", "Breathlessness (MRC grade, problem list and limits)", [p("Breathlessness on exertion"), x("sx_card_dyspnoea", "3"), x("sx_card_dyspnoea", "4"), x("sx_card_dyspnoea", "5"), l("Breathless at rest"), l("Breathless on dressing or washing"), l("Breathless walking on the flat"), l("Breathless climbing a flight of stairs"), l("Cannot talk while walking")],
       _NONE, [_e("Breathing control (relaxed belly breathing)", "5 min, 3 times a day"), _e("Pursed-lip breathing during effort", "as needed"), _e("Pacing and energy conservation", "daily"), _e("Forward-lean positions to ease breathing", "as tolerated")],
       ["Stop and rest if more breathless than expected, dizzy or the oxygen saturation drops below the agreed limit."]),
    _r("ALG_CARDIO_SECR_01", "Secretions and cough", [p("Retained secretions or weak cough"), x("sx_card_cough", "Cough with phlegm"), x("sx_card_phlegm", "Yellow or green"), x("ob_card_cough", "Weak or ineffective"), l("Cough disturbs sleep or daily life")],
       [_m("Incentive spirometry")], [_e("Active cycle of breathing technique", "3 cycles"), _e("Supported huffing and coughing", "5 reps"), _e("Positioning to help drainage (if suitable)", "10 min")],
       ["Use head-down drainage positions only when suitable; avoid them in heart failure, reflux, recent surgery or raised head pressure.", "Yellow or green phlegm with fever needs medical review."]),
    _r("ALG_CARDIO_EXP_01", "Chest expansion and breathing pattern", [p("Reduced chest expansion"), p("Abnormal breathing pattern"), p("Poor posture limiting breathing"), x("ob_card_breathing", "Fast breathing"), x("ob_card_breathing", "Shallow breathing"), x("ob_card_breathing", "Pursed-lip breathing"), x("ob_card_breathing", "Uses neck muscles"), x("ob_card_breathing", "Belly moves more than the chest"), x("ob_card_breathing", "Paradoxical movement")],
       [_m("Incentive spirometry")], [_e("Diaphragmatic (belly) breathing", "5 reps, 3 times a day"), _e("Thoracic expansion exercises (deep breath with arm lift)", "2 sets x 10 reps")],
       ["Stop if dizzy; monitor pulse and oxygen saturation."]),
    _r("ALG_CARDIO_FIT_01", "Exercise capacity and deconditioning", [p("Poor exercise capacity (tires quickly)"), p("Deconditioning after illness or bed rest"), p("Cannot walk far or climb stairs without stopping"), l("Cannot exercise or play sport")],
       _NONE, [_e("Graded walking programme", "5-10 min, as tolerated"), _e("Interval walking (walk, rest, walk)", "5 rounds"), _e("Upper and lower limb strengthening with light weights", "2 sets x 10 reps")],
       ["Stop for chest pain, dizziness, or oxygen saturation of 90% or below; keep breathlessness at a moderate level (Borg 3 to 4)."]),
    _r("ALG_CARDIO_OED_01", "Swollen ankles or legs", [p("Swollen ankles or legs"), x("ob_card_skin", "Swollen ankles"), x("sx_card_symptoms", "Ankle swelling")],
       _NONE, [_e("Ankle pumps", "2 sets x 10 reps"), _e("Leg elevation when resting", "20 min, several times a day")],
       ["New or worsening swelling with breathlessness needs urgent medical review.", "Do not massage swollen legs until blood clots have been ruled out."]),
    _r("ALG_CARDIO_WHEEZE_01", "Wheeze and triggers", [x("sx_card_symptoms", "Wheeze"), x("sx_card_triggers", "Cold air"), x("sx_card_triggers", "Dust or smoke"), x("sx_card_triggers", "Exercise"), x("sx_card_triggers", "Infection")],
       _NONE, [_e("Breathing control (relaxed belly breathing)", "5 min, 3 times a day")],
       ["Use the reliever inhaler as prescribed before exercise; avoid the known triggers.", "Wheeze that is new or getting worse needs medical review."]),
    _r("ALG_CARDIO_RED_01", "Signs that need medical review before exercise", [x("sx_card_cough", "Cough with blood (refer)"), x("sx_card_phlegm", "Blood-stained"), x("sx_card_symptoms", "Chest pain on effort (refer)"), x("sx_card_symptoms", "Chest tightness"), x("sx_card_symptoms", "Palpitations"), x("sx_card_symptoms", "Dizziness or fainting"), x("ob_card_skin", "Bluish lips or fingers"), x("ob_card_skin", "Swollen neck veins")],
       _NONE, _NONE,
       ["These signs may mean a heart or lung problem: refer for medical review before exercise is started or increased.", "Chest pain, coughing blood or fainting needs urgent review."]),

    # ---- paediatric (the exercises are done with the parent or carer, as play)
    _r("ALG_PAED_MILE_01", "Delayed milestones or development (parent history)", [p("Delayed motor milestones"), p("Needs help beyond what is expected for age"), p("Parents are worried about development"), x("sx_paed_milestones", "Delayed head control"), x("sx_paed_milestones", "Delayed rolling"), x("sx_paed_milestones", "Delayed sitting"), x("sx_paed_milestones", "Delayed crawling"), x("sx_paed_milestones", "Delayed standing"), x("sx_paed_milestones", "Delayed walking"), x("sx_paed_milestones", "Delayed running or jumping"), x("sx_paed_milestones", "Delayed babbling"), x("sx_paed_milestones", "Delayed first words"), x("sx_paed_milestones", "Delayed speech or language"), x("sx_paed_milestones", "Delayed fine motor skills (grasp and pincer grip)"), x("sx_paed_milestones", "Delayed social smiling or eye contact"), x("sx_paed_milestones", "Delayed toilet training"), x("sx_paed_concerns", "Behind other children")],
       _NONE, [_e("Supervised tummy time with toys to look at and reach for", "5 min, several times a day"), _e("Supported sitting practice with toys at different heights", "5 min, several times a day"), _e("Rolling and reaching games on the floor", "5 min, several times a day"), _e("Supported standing and weight-shifting play", "5 min, twice a day")],
       ["Always supervise; keep sessions short and playful, and stop if the child is tired or distressed.", "Missed milestones or loss of skills need paediatric medical review."]),
    _r("ALG_PAED_TONE_01", "Floppy or stiff child (tone)", [p("Low muscle tone (floppy)"), p("High muscle tone (stiff)"), x("sx_paed_concerns", "Floppy"), x("sx_paed_concerns", "Stiff"), x("ob_paed_movement", "Floppy movements"), x("ob_paed_movement", "Stiff movements")],
       _NONE, [_e("Positioning and supported play in different postures", "several times a day"), _e("Gentle stretching during play and nappy changes (stiff limbs only)", "hold 15s")],
       ["Do not force a stiff limb; a floppy or stiff child needs a paediatric medical review."]),
    _r("ALG_PAED_GAIT_01", "Toe walking, in-toeing and foot posture", [p("Toe walking"), p("In-toeing or abnormal gait"), x("sx_paed_concerns", "Walks on the toes"), x("ob_paed_feet", "Toe walking"), x("ob_paed_feet", "In-toeing"), x("ob_paed_feet", "Out-toeing"), x("ob_paed_feet", "Flat feet"), x("ob_paed_feet", "High arches")],
       _NONE, [_e("Heel-down play (crouch to pick up toys with the heels on the floor)", "2 sets x 5 reps"), _e("Walking on different surfaces (sand, grass, mats)", "5 min"), _e("Toe curls with a small towel", "2 sets x 10 reps")],
       ["Most in-toeing and flat feet in young children settle with time; review if painful, one-sided or getting worse."]),
    _r("ALG_PAED_COORD_01", "Coordination and falls in a child", [p("Poor coordination for age"), p("Frequent falls or clumsiness"), p("Difficulty keeping up with other children in play"), x("sx_paed_concerns", "Poor coordination"), x("sx_paed_concerns", "Falls often")],
       _NONE, [_e("Balance play (stepping stones, walking along a line)", "5 min, daily"), _e("Ball games for throwing and catching", "5 min, daily")],
       ["Practise in a safe space with an adult close; ask for a medical review if the clumsiness is new or getting worse."]),
    _r("ALG_PAED_ASYM_01", "One side used less, head control and head tilt", [x("sx_paed_concerns", "Does not use one side as much"), x("ob_paed_movement", "Uses one side less"), x("ob_paed_posture", "Head held to one side"), x("ob_paed_posture", "Poor head control"), x("ob_paed_posture", "Uneven shoulders or hips"), p("Poor head or trunk control")],
       _NONE, [_e("Play that encourages use of the weaker side (toys placed on that side)", "5 min, several times a day"), _e("Positioning and gentle neck turning during play (for a head tilt)", "5 min, several times a day")],
       ["A head tilt, one-sided weakness or poor head control needs medical review."]),
    _r("ALG_PAED_POSTURE_01", "Posture and spine (child)", [p("Scoliosis or postural deformity"), x("ob_paed_posture", "Rounded back when sitting"), x("ob_paed_posture", "Hips turned in or out")],
       _NONE, [_e("Posture awareness in front of a mirror", "2 min, daily"), _e("Core strengthening as play (crawling games, bridging)", "2 sets x 8 reps")],
       ["A rib hump or uneven back needs medical review and usually an X-ray."]),
    _r("ALG_PAED_TIGHT_02", "Joint tightness and weakness (child)", [p("Joint tightness or contractures"), p("Weakness compared with peers")],
       _NONE, [_e("Gentle stretching as play", "hold 15s"), _e("Strengthening games (climbing, crawling, hopping)", "5 min, daily")],
       ["Stretch within the child's comfort and never force a joint."]),
    _r("ALG_PAED_FEED_01", "Feeding difficulty (child)", [x("sx_paed_concerns", "Feeding difficulty")],
       _NONE, _NONE,
       ["Refer for a feeding assessment; keep the child upright and supported for feeds."]),

    # ---- geriatric
    _r("ALG_GER_FALLP_01", "Falls and unsteadiness (history)", [p("Falls or fear of falling"), p("Unsteady on feet"), x("sx_ger_falls", "One fall"), x("sx_ger_falls", "Two or more falls"), x("sx_ger_fear", "Some"), x("sx_ger_fear", "Severe"), x("sx_ger_fallwhy", "Tripped"), x("sx_ger_fallwhy", "Dizzy"), x("sx_ger_fallwhy", "Legs gave way"), x("sx_ger_fallwhy", "Slipped"), x("sx_ger_fallwhy", "At night"), x("sx_ger_fallwhy", "Getting out of bed or a chair"), x("ob_ger_gait", "Unsteady on turning"), l("Falls or fear of falling"), l("Difficulty with kerbs or uneven steps")],
       _NONE, [_e("Standing balance with support, feet together", "hold 30s"), _e("Weight shifting side to side and forward and back", "2 sets x 10 reps"), _e("Heel-to-toe standing (holding support)", "hold 10s"), _e("Walking with turns", "5 min")],
       ["Practise next to a stable support, with someone near at first.", "Teach how to get up after a fall and how to call for help."]),
    _r("ALG_GER_STRP_01", "Strength and walking (history and observation)", [p("Muscle weakness from ageing"), p("Slow walking speed"), p("Difficulty rising from a chair"), p("Frailty"), p("Reduced mobility"), x("ob_ger_gait", "Slow"), x("ob_ger_gait", "Shuffling"), x("ob_ger_gait", "Short steps"), x("ob_ger_gait", "Stooped"), x("ob_ger_gait", "Wide-based"), x("ob_ger_general", "Looks frail or thin"), l("Needs a stick, frame or support"), l("Difficulty walking outdoors or on uneven ground"), l("Cannot walk to the shops or neighbours")],
       _NONE, [_e("Sit-to-stand from a stable chair", "2 sets x 8 reps"), _e("Heel raises holding a support", "2 sets x 10 reps"), _e("Mini squats holding a support", "2 sets x 8 reps"), _e("Walking programme", "10 min")],
       ["Increase the load slowly; stop for chest pain, dizziness or unusual breathlessness."]),
    _r("ALG_GER_MEM_01", "Memory or thinking difficulty (older adult)", [p("Memory or thinking difficulty"), x("sx_ger_memory", "Some concern"), x("sx_ger_memory", "Family is worried")],
       _NONE, _NONE,
       ["Give short, simple instructions with written or picture reminders and involve the carer.", "If no memory assessment has been done, ask the doctor to arrange one."]),
    _r("ALG_GER_MEDS_01", "Medicines, vision and hearing (older adult)", [p("Takes many medicines"), p("Poor vision"), p("Poor hearing"), x("sx_ger_medicines", "Four or more"), x("sx_ger_senses", "Poor vision"), x("sx_ger_senses", "Poor hearing")],
       _NONE, _NONE,
       ["Ask the doctor or pharmacist to review the medicines, because some cause dizziness and falls.", "Check vision and hearing; poor vision and hearing raise the risk of falls."]),
    _r("ALG_GER_HOME_01", "Home safety and support (older adult)", [p("Home hazards"), p("Social isolation"), x("sx_ger_home", "Lives alone"), x("sx_ger_home", "Stairs inside"), x("sx_ger_home", "Steps outside"), x("sx_ger_home", "Squat toilet"), x("sx_ger_home", "Poor lighting"), x("sx_ger_home", "Loose rugs")],
       _NONE, _NONE,
       ["Go through the home with the family or carer: remove loose rugs, improve lighting, add rails and a seat for the toilet or bath if needed.", "Arrange regular contact and support for someone who lives alone."]),
    _r("ALG_GER_BONE_01", "Osteoporosis or fracture risk", [p("Osteoporosis or fracture risk")],
       _NONE, [_e("Weight-bearing exercise (walking, sit-to-stand)", "10 min daily"), _e("Gentle back extensor strengthening", "2 sets x 8 reps")],
       ["Avoid forceful forward bending, twisting and high-impact exercise.", "New sudden back pain may be a spinal fracture: refer."]),
    _r("ALG_GER_ADL_01", "Help needed with daily activities (older adult)", [p("Needs help with daily activities"), x("sx_ger_help", "Needs some help"), x("sx_ger_help", "Needs a lot of help"), l("Needs help with cooking or housework"), l("Needs help with shopping or medicines"), l("Stopped social activities")],
       _NONE, [_e("Task practice of the activities that need help (dressing, washing, cooking)", "5-10 min, daily")],
       ["Consider an occupational therapy review and support for the carer."]),
    _r("ALG_GER_CONT_01", "Bladder problems (older adult)", [x("sx_ger_continence", "Urine leakage"), x("sx_ger_continence", "Night-time toilet trips")],
       _NONE, [_e("Pelvic floor contractions (slow, with holds)", "10 reps, 5-10s hold")],
       ["Ask for a continence assessment; night-time toilet trips raise the risk of falls."]),
    _r("ALG_GER_BOWEL_01", "Constipation (older adult)", [x("sx_ger_continence", "Constipation")],
       _NONE, [_e("Correct toilet position (feet on a stool, relaxed breathing)", "each time")],
       ["Increase fibre and fluids unless restricted; new or worsening constipation needs medical review."]),

    # ---- women's health (pregnancy, postnatal, pelvic floor)
    _r("ALG_WOMEN_PGP_01", "Pelvic girdle and back pain in pregnancy (history and observation)", [p("Pelvic girdle pain"), p("Low back pain in pregnancy"), p("Poor posture in pregnancy"), x("sx_wh_symptoms", "Pelvic girdle pain"), x("sx_wh_symptoms", "Low back pain"), x("ob_wh_posture", "Increased lower back curve"), x("ob_wh_posture", "Leans back when standing"), x("ob_wh_posture", "Rounded shoulders"), x("ob_wh_posture", "Waddling gait"), l("Difficulty walking or climbing stairs because of pelvic pain"), l("Difficulty turning over in bed")],
       [_m("Pelvic support belt (trial)")], [_e("Pelvic tilts", "2 sets x 10 reps"), _e("Transversus abdominis activation", "3 sets x 10 reps"), _e("Side-lying hip abduction (small range)", "2 sets x 10 reps")],
       ["Avoid wide leg movements, standing on one leg and carrying on one side.", "Avoid ultrasound, heat and TENS over the abdomen or lower back in pregnancy.", "Bleeding, severe pain, leaking fluid or less movement of the baby needs urgent obstetric review."]),
    _r("ALG_WOMEN_PF_01", "Pelvic floor weakness, leakage and prolapse symptoms", [p("Pelvic floor weakness"), p("Urinary leakage on effort (stress)"), p("Urgency or urge leakage"), p("Pelvic organ prolapse symptoms"), x("sx_wh_symptoms", "Urine leakage on coughing or sneezing"), x("sx_wh_symptoms", "Urgency or passing urine often"), x("sx_wh_symptoms", "Heaviness or a bulge"), l("Leaks urine when coughing, sneezing or lifting"), l("Cannot reach the toilet in time"), l("Cannot exercise or run without leaking"), l("Heaviness or a bulge in the vagina on standing")],
       [_m("Biofeedback (if available)")], [_e("Pelvic floor contractions (slow, with holds)", "10 reps, 5-10s hold"), _e("Quick pelvic floor contractions", "10 reps"), _e("The Knack (tighten the pelvic floor before coughing or lifting)", "each time"), _e("Bladder habit training (timed toilet visits)", "daily")],
       ["Internal pelvic floor assessment and training need a trained therapist and the patient's consent.", "Avoid heavy lifting and straining; a prolapse that can be seen, is painful or bleeds needs medical review."]),
    _r("ALG_WOMEN_TIGHT_01", "Pelvic floor tightness, painful intercourse and scar pain", [p("Pelvic floor tightness or pain"), p("Painful intercourse"), p("Scar pain or tightness after a caesarean"), x("sx_wh_symptoms", "Painful intercourse"), x("sx_wh_symptoms", "Scar pain"), x("ob_wh_abdomen", "Scar red or tender"), l("Painful intercourse")],
       _NONE, [_e("Belly breathing with pelvic floor relaxation", "5 min"), _e("Child's pose with relaxed breathing", "hold 30s")],
       ["Do not force or stretch painful tissue.", "Scar massage only when the wound has fully healed with no signs of infection; a red, hot or discharging scar needs medical review."]),
    _r("ALG_WOMEN_DIAS_01", "Abdominal muscle separation", [p("Abdominal muscle separation (diastasis recti)"), x("sx_wh_symptoms", "Abdominal separation"), x("ob_wh_abdomen", "Belly doming on sitting up"), x("ob_wh_abdomen", "Visible gap in the abdominal muscles")],
       _NONE, [_e("Transversus abdominis activation with breathing", "3 sets x 10 reps"), _e("Gentle pelvic tilts", "2 sets x 10 reps")],
       ["Avoid sit-ups, crunches, planks and heavy lifting until the gap and control improve.", "Support the abdomen with the hands when coughing or getting up."]),
    _r("ALG_WOMEN_SWELL_01", "Swelling and cramps in pregnancy", [p("Swollen legs or hands in pregnancy"), p("Cramps in pregnancy"), x("sx_wh_symptoms", "Swollen legs or hands"), x("ob_wh_swelling", "Swollen legs"), x("ob_wh_swelling", "Swollen hands or fingers"), x("ob_wh_swelling", "Varicose veins")],
       _NONE, [_e("Ankle pumps", "2 sets x 10 reps"), _e("Leg elevation when resting", "20 min, several times a day"), _e("Calf stretch for cramps (gentle)", "hold 30s")],
       ["Sudden swelling of the face or hands, with headache or vision change, can be a sign of pre-eclampsia: send for urgent obstetric review.", "A swollen, painful calf may be a blood clot: do not massage it, and refer."]),
    _r("ALG_WOMEN_WRIST_01", "Wrist or hand symptoms in pregnancy", [p("Wrist or hand symptoms in pregnancy")],
       _NONE, [_e("Median nerve gliding", "2 sets x 10 reps"), _e("Wrist and finger range of movement", "2 sets x 10 reps")],
       ["A neutral wrist splint at night may help; persistent numbness or weakness needs medical review."]),
    _r("ALG_WOMEN_FEED_01", "Feeding and carrying the baby", [p("Back or neck pain from feeding or carrying the baby"), x("sx_wh_feeding", "Breastfeeding"), l("Back or neck pain when feeding the baby"), l("Difficulty lifting or carrying the baby")],
       _NONE, [_e("Posture practice for feeding (supported back and arms)", "each feed"), _e("Scapular squeezes", "2 sets x 10 reps"), _e("Gentle neck stretches", "hold 20s")],
       ["Use pillows to bring the baby to the breast or bottle, and avoid carrying the baby on one hip all day."]),
    _r("ALG_WOMEN_CLEAR_01", "Exercise clearance in pregnancy and after delivery", [x("sx_wh_doctor", "Raised blood pressure"), x("sx_wh_doctor", "Diabetes in pregnancy"), x("sx_wh_doctor", "Bleeding"), x("sx_wh_doctor", "Threatened early labour"), x("sx_wh_doctor", "Advised rest or no exercise")],
       _NONE, _NONE,
       ["Exercise only with the obstetric doctor's clearance.", "Bleeding or threatened early labour: do not exercise, and send for urgent obstetric review."]),
    _r("ALG_WOMEN_BOWEL_01", "Straining with constipation", [p("Straining with constipation"), x("sx_wh_symptoms", "Bowel leakage or constipation")],
       _NONE, [_e("Correct toilet position (feet on a stool, relaxed breathing)", "each time")],
       ["Increase fibre and fluids; avoid straining, which stresses the pelvic floor and any repair."]),
]
