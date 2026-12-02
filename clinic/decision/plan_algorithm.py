"""The treatment plan algorithm: from special tests that came out Positive (and findings from every
speciality's note content), lists electrotherapy modalities, exercises and precautions that could be
used - ported from the desktop app's PlanAlgorithm.cs. It only suggests: the therapist edits the list,
chooses what goes into the plan and finalises it. ALL OF THIS CONTENT IS A DRAFT starting point, not
yet linked to a specific guideline or reviewed by senior physiotherapists."""

from . import algorithm_ergonomics as ergo
from . import algorithm_findings as findings

SOURCE = "Draft starter content written for review. It is not yet linked to a specific guideline or reviewed by senior physiotherapists: check it before use."
DISCLAIMER = "These suggestions come from draft rules and support, not replace, your clinical judgement. Choose what suits this patient, edit it, and finalise the plan yourself."
VERSION = "1.0"
REVIEW_STATUS = "draft"


def m(text):
    return {"text": text, "dose": ""}


def e(text, dose):
    return {"text": text, "dose": dose}


def r(id, title, tests, modalities, exercises, precautions):
    return {"ruleId": id, "title": title, "testIds": tests, "modalities": modalities, "exercises": exercises, "precautions": precautions,
            "taping": [], "dryNeedling": [], "selfRelease": [], "selfStretch": [], "occupationalTherapy": [], "ergonomics": []}


TENS, IFC, US, HEAT, COLD, NMES = "TENS for pain relief", "IFC for pain relief", "Therapeutic ultrasound", "Heat therapy (hot pack)", "Cryotherapy (cold pack)", "NMES for muscle activation"

_BASE_RULES = [
    # ---- low back pain
    r("ALG_LBP_NEURAL_01", "Neural tension (low back and leg)", ["slr", "slump", "crossed_slr", "femoral", "bowstring"],
      [m(TENS), m(HEAT)],
      [e("Neural sliders (nerve gliding)", "2 sets x 10 reps"), e("Core stabilization", "3 sets x 10 reps"), e("Pelvic tilts", "2 sets x 10 reps"), e("Walking program", "as tolerated, pain-free range")],
      ["Avoid sustained or aggressive neural stretching; stay in a symptom-free or mildly tense range.", "Re-check strength, sensation and reflexes at each visit; worsening weakness or numbness needs medical review.", "Avoid repeated end-range lumbar flexion if the leg symptoms spread further down."]),
    r("ALG_LBP_SIJ_01", "Sacroiliac joint provocation", ["sij_distraction", "sij_compression", "sij_thigh_thrust", "sij_sacral_thrust", "sij_gaenslen", "active_slr", "gillet"],
      [m(TENS), m(IFC), m(HEAT)],
      [e("Transversus abdominis activation", "3 sets x 10 reps"), e("Bridging", "2 sets x 10 reps"), e("Side-lying hip abduction", "2 sets x 10 reps"), e("Pelvic tilts", "2 sets x 10 reps")],
      ["Avoid asymmetrical loading: long single-leg standing, crossing the legs, uneven stride lengths.", "Avoid forceful end-range hip stretching while the pain is irritable."]),
    r("ALG_LBP_INSTAB_01", "Lumbar segmental instability (prone instability test)", ["prone_instability", "passive_lumbar_ext"],
      [m(HEAT)],
      [e("Lumbar multifidus and transversus abdominis stabilization", "3 sets x 10 reps"), e("Bird-dog (four-point kneeling)", "2 sets x 10 reps"), e("Core stabilization", "3 sets x 10 reps")],
      ["Avoid repeated end-range lumbar flexion and heavy lifting until segmental control improves.", "Avoid forceful passive end-range mobilisation of the painful segment."]),

    # ---- knee
    r("ALG_KNEE_ACL_01", "Anterior cruciate ligament laxity (Lachman, anterior drawer)", ["lachman", "anterior_drawer", "pivot_shift"],
      [m(COLD), m(TENS), m(NMES)],
      [e("Quadriceps sets", "3 sets x 10 reps"), e("Straight leg raises", "3 sets x 10 reps"), e("Bridging", "2 sets x 10 reps"), e("Single-leg balance", "hold 30s")],
      ["Avoid pivoting, cutting and sudden stopping until cleared.", "Avoid heavy open-chain quadriceps loading in the last range of extension.", "If giving way continues, consider referral for imaging and a specialist opinion."]),
    r("ALG_KNEE_PCL_01", "Posterior cruciate ligament laxity (posterior drawer)", ["posterior_drawer", "posterior_sag"],
      [m(COLD), m(TENS)],
      [e("Quadriceps sets", "3 sets x 10 reps"), e("Straight leg raises", "3 sets x 10 reps"), e("Sit-to-stand", "2 sets x 10 reps")],
      ["Avoid heavy resisted hamstring work and deep knee flexion early on.", "If the instability is marked, consider referral for imaging."]),
    r("ALG_KNEE_COLL_01", "Collateral ligament stress (valgus, varus)", ["valgus_stress", "varus_stress"],
      [m(COLD), m(TENS), m(US)],
      [e("Quadriceps sets", "3 sets x 10 reps"), e("Side-lying hip abduction", "2 sets x 10 reps"), e("Single-leg balance", "hold 30s")],
      ["Avoid sideways stress and twisting on the knee; use taping or a hinged brace if needed.", "Avoid sport and uneven ground until the knee is stable."]),
    r("ALG_KNEE_MENISC_01", "Possible meniscal involvement (McMurray, Thessaly)", ["mcmurray", "thessaly", "apley_grind", "joint_line_tenderness"],
      [m(COLD), m(TENS)],
      [e("Quadriceps sets", "3 sets x 10 reps"), e("Heel slides", "2 sets x 10 reps"), e("Straight leg raises", "3 sets x 10 reps")],
      ["Avoid deep squatting, kneeling and twisting on a loaded knee.", "Stop and seek medical review if the knee locks."]),

    # ---- neck
    r("ALG_NECK_RADIC_01", "Cervical radicular provocation (Spurling, distraction, ULNT, shoulder abduction relief)", ["spurling", "cervical_distraction", "ulnt_median", "shoulder_abduction_relief", "jackson_compression", "ulnt_radial", "ulnt_ulnar"],
      [m(TENS), m(HEAT), m(IFC)],
      [e("Deep neck flexor training", "10 reps"), e("Scapular squeezes", "2 sets x 10 reps"), e("Median nerve gliding", "2 sets x 10 reps"), e("Postural re-education", "as tolerated, pain-free range")],
      ["Avoid sustained neck extension and rotation toward the painful side.", "No high-velocity manipulation of the neck; avoid strong traction if the arm symptoms spread.", "Re-check arm strength and sensation at each visit; progressive weakness needs medical review."]),
    r("ALG_NECK_C12_01", "Upper cervical rotation restriction (flexion-rotation test)", ["flexion_rotation"],
      [m(HEAT), m(TENS)],
      [e("Upper cervical rotation self-mobilisation (chin tucked)", "10 reps"), e("Deep neck flexor training", "10 reps"), e("Postural re-education", "as tolerated, pain-free range")],
      ["Avoid end-range rotation combined with neck extension.", "New severe headache, dizziness or visual changes need urgent medical review."]),

    # ---- shoulder
    r("ALG_SHLD_IMPING_01", "Subacromial pain (Neer, Hawkins-Kennedy, painful arc)", ["neer", "hawkins_kennedy", "painful_arc", "yocum"],
      [m(COLD), m(TENS), m(US)],
      [e("Scapular squeezes", "2 sets x 10 reps"), e("TheraBand rows", "3 sets x 12 reps"), e("Wand exercises (flexion/ER)", "2 sets x 10 reps"), e("Postural re-education", "as tolerated, pain-free range")],
      ["Avoid repeated or loaded overhead activity, and sleeping on the painful shoulder early on.", "Work inside the pain-free arc."]),
    r("ALG_SHLD_CUFF_01", "Rotator cuff weakness (empty can, drop arm, external rotation lag)", ["empty_can", "drop_arm", "er_lag", "full_can", "lift_off", "belly_press", "resisted_er"],
      [m(COLD), m(TENS)],
      [e("Isometric rotator cuff strengthening (pain-free)", "10 reps"), e("Pendulum exercises", "2 min"), e("TheraBand external rotation", "3 sets x 10 reps"), e("Scapular squeezes", "2 sets x 10 reps")],
      ["Avoid lifting heavy loads away from the body and sudden jerks.", "A positive drop arm test or external rotation lag may mean a full-thickness tear: consider referral for imaging."]),
    r("ALG_SHLD_INSTAB_01", "Anterior shoulder apprehension", ["apprehension", "relocation", "sulcus", "load_shift"],
      [m(COLD)],
      [e("Joint stabilization drills", "2 sets x 10 reps"), e("TheraBand external rotation", "3 sets x 10 reps"), e("Scapular squeezes", "2 sets x 10 reps")],
      ["Avoid end-range abduction with external rotation.", "Do not stretch forcefully into the apprehension range."]),
    r("ALG_SHLD_BICEPS_01", "Biceps or labral provocation (Speed's, O'Brien's)", ["speeds", "obriens", "yergason", "crank", "uppercut", "bicipital_groove_palpation"],
      [m(COLD), m(TENS), m(US)],
      [e("Scapular squeezes", "2 sets x 10 reps"), e("TheraBand rows", "3 sets x 12 reps"), e("Isometric strengthening", "10 reps")],
      ["Avoid heavy lifting with the arm in front and resisted forearm turning.", "Avoid sudden pulling on the arm."]),
    r("ALG_SHLD_AC_01", "Acromioclavicular provocation (cross-body adduction)", ["cross_body", "paxinos_sign", "ac_shear", "resisted_ac_extension"],
      [m(COLD), m(TENS)],
      [e("Scapular squeezes", "2 sets x 10 reps"), e("Postural re-education", "as tolerated, pain-free range")],
      ["Avoid loaded cross-body movements, push-ups and carrying heavy bags on that shoulder."]),

    # ---- hip
    r("ALG_HIP_JOINT_01", "Hip joint provocation (FABER, FADIR, scour, log roll)", ["faber", "fadir", "scour", "log_roll", "stinchfield"],
      [m(HEAT), m(TENS)],
      [e("Heel slides", "2 sets x 10 reps"), e("Bridging", "2 sets x 10 reps"), e("Side-lying hip abduction", "2 sets x 10 reps"), e("Core stabilization", "3 sets x 10 reps")],
      ["Avoid deep hip flexion with adduction and inward rotation, and loaded end-range hip rotation.", "If pain persists with a positive log roll, consider referral for imaging."]),
    r("ALG_HIP_LENGTH_01", "Tight hip flexors or iliotibial band (Thomas, Ober)", ["thomas", "ober", "elys", "noble_compression"],
      [m(HEAT)],
      [e("Core stabilization", "3 sets x 10 reps"), e("Bridging", "2 sets x 10 reps")],
      ["Stretch only to mild tension; do not overstretch into pain."]),
    r("ALG_HIP_ABD_01", "Hip abductor weakness (Trendelenburg)", ["trendelenburg"],
      [m(NMES)],
      [e("Side-lying hip abduction", "3 sets x 12 reps"), e("Single-leg balance", "hold 30s"), e("Gait training", "10 min"), e("Bridging", "2 sets x 10 reps")],
      ["Avoid long single-leg standing and long walks until strength improves; a stick in the opposite hand can help."]),

    # ---- ankle and foot
    r("ALG_ANK_LAT_01", "Lateral ankle ligament laxity (anterior drawer, talar tilt)", ["ankle_anterior_drawer", "talar_tilt"],
      [m(COLD), m(IFC), m(US)],
      [e("Resisted ankle eversion (peroneal strengthening)", "3 sets x 10 reps"), e("Single-leg balance", "hold 30s"), e("Calf raises", "2 sets x 10 reps")],
      ["Avoid turning the ankle inward and uneven ground; use taping or an ankle brace for activity.", "Protect weight-bearing for the first days if it is painful."]),
    r("ALG_ANK_SYND_01", "Syndesmosis (high ankle) provocation (squeeze, external rotation stress)", ["syndesmosis_squeeze", "er_stress", "cotton"],
      [m(COLD), m(TENS)],
      [e("Ankle pumps and gentle non-weight-bearing movement", "2 sets x 10 reps")],
      ["Avoid weight-bearing with forced upward bending and outward twisting of the foot.", "High ankle injuries can need imaging and a longer protected period: consider referral."]),
    r("ALG_ANK_ACH_01", "Possible Achilles tendon rupture (Thompson)", ["thompson", "matles", "single_heel_raise"],
      [], [],
      ["A positive Thompson test suggests an Achilles tendon rupture: refer urgently.", "Do not stretch or load the tendon until it has been reviewed."]),
    r("ALG_ANK_PF_01", "Plantar fascia provocation (windlass)", ["windlass"],
      [m(US), m(TENS), m(COLD)],
      [e("Towel curls (foot muscles)", "2 sets x 10 reps"), e("Calf raises", "2 sets x 10 reps")],
      ["Avoid barefoot walking on hard floors and long periods of standing; use cushioned footwear.", "Avoid sudden increases in walking or running."]),

    # ---- elbow
    r("ALG_ELB_LAT_01", "Lateral elbow tendinopathy (Cozen, Mill, Maudsley)", ["cozen", "mill", "maudsley"],
      [m(COLD), m(TENS), m(US)],
      [e("Isometric wrist extension (pain-free)", "5 reps x 30s hold"), e("Eccentric wrist extension", "3 sets x 10 reps"), e("Grip strengthening (soft ball)", "2 sets x 10 reps"), e("Scapular squeezes", "2 sets x 10 reps")],
      ["Avoid repeated gripping, lifting with the palm down and forceful wrist extension while the pain is irritable.", "Check the neck and the radial nerve if the pain does not follow the tendon."]),
    r("ALG_ELB_MED_01", "Medial elbow tendinopathy (golfer's elbow test)", ["golfers_elbow"],
      [m(COLD), m(TENS), m(US)],
      [e("Isometric wrist flexion (pain-free)", "5 reps x 30s hold"), e("Eccentric wrist flexion", "3 sets x 10 reps"), e("Grip strengthening (soft ball)", "2 sets x 10 reps")],
      ["Avoid repeated gripping, throwing and forceful wrist flexion while the pain is irritable."]),
    r("ALG_ELB_LIG_01", "Elbow collateral ligament stress (valgus, varus, moving valgus)", ["elbow_valgus_stress", "elbow_varus_stress", "moving_valgus"],
      [m(COLD), m(TENS)],
      [e("Gentle active elbow range of movement", "2 sets x 10 reps"), e("Isometric elbow flexion and extension", "10 reps"), e("Scapular squeezes", "2 sets x 10 reps")],
      ["Avoid throwing, pushing up and loading the elbow sideways until the ligament has been assessed.", "Marked laxity after an injury may need imaging: consider referral."]),
    r("ALG_ELB_ULNAR_01", "Ulnar nerve at the elbow (Tinel, elbow flexion test)", ["elbow_tinel", "elbow_flexion_test"],
      [m(TENS)],
      [e("Ulnar nerve gliding", "2 sets x 10 reps"), e("Scapular squeezes", "2 sets x 10 reps"), e("Postural re-education", "as tolerated, pain-free range")],
      ["Avoid long periods with the elbow bent, leaning on the elbow and sleeping with the arm bent.", "Check strength and sensation of the hand at each visit; weakness or wasting needs medical review."]),
    r("ALG_ELB_BICEPS_01", "Distal biceps tendon (hook test)", ["hook_test"],
      [], [],
      ["A positive hook test suggests a distal biceps tendon rupture: refer promptly.", "Do not stretch or load the tendon until it has been reviewed."]),

    # ---- wrist and hand
    r("ALG_WRIST_CTS_01", "Carpal tunnel (Phalen, reverse Phalen, Tinel, carpal compression)", ["phalen", "reverse_phalen", "wrist_tinel", "carpal_compression"],
      [m(TENS), m(US)],
      [e("Median nerve gliding", "2 sets x 10 reps"), e("Tendon gliding exercises", "2 sets x 10 reps"), e("Wrist and finger range of movement", "2 sets x 10 reps")],
      ["Avoid sustained wrist bending, forceful repetitive gripping and sleeping with the wrists bent; a night wrist splint in a neutral position may help.", "Worsening numbness or weakness of the thumb muscles needs medical review."]),
    r("ALG_WRIST_DQ_01", "De Quervain tenosynovitis (Finkelstein)", ["finkelstein"],
      [m(COLD), m(US), m(TENS)],
      [e("Thumb and wrist tendon gliding", "2 sets x 10 reps"), e("Isometric thumb extension (pain-free)", "10 reps"), e("Gentle wrist range of movement", "2 sets x 10 reps")],
      ["Avoid repeated pinching, gripping and thumb-and-wrist movements toward the little finger; a thumb spica splint can rest the tendons."]),
    r("ALG_WRIST_SL_01", "Scapholunate instability (Watson)", ["watson"],
      [m(COLD)],
      [e("Isometric wrist stabilising exercises", "10 reps"), e("Gentle active wrist range of movement", "2 sets x 10 reps")],
      ["Avoid weight-bearing through the wrist and forceful loading until it has been reviewed; consider referral for imaging."]),
    r("ALG_WRIST_SCAPH_01", "Possible scaphoid injury (snuffbox tenderness, scaphoid compression)", ["scaphoid_compression"],
      [], [],
      ["Pain in the anatomical snuffbox after a fall on the hand may be a scaphoid fracture, even when the first X-ray looks normal: protect the wrist and refer for imaging.", "Do not start loading or strengthening until it has been cleared."]),
    r("ALG_WRIST_TFCC_01", "Ulnar-sided wrist pain (TFCC load test)", ["tfcc_load"],
      [m(COLD), m(TENS)],
      [e("Gentle forearm rotation", "2 sets x 10 reps"), e("Isometric wrist and grip strengthening (pain-free)", "10 reps")],
      ["Avoid loaded forearm rotation, weight-bearing on the hand and forceful gripping with the wrist turned toward the little finger."]),
    r("ALG_HAND_CMC_01", "Thumb base (carpometacarpal) joint pain (grind test)", ["cmc_grind"],
      [m(HEAT), m(US), m(TENS)],
      [e("Thumb range of movement", "2 sets x 10 reps"), e("Isometric thumb abduction (pain-free)", "10 reps"), e("Gentle pinch strengthening (soft putty)", "2 sets x 10 reps")],
      ["Avoid strong pinching, twisting jar lids and heavy gripping with the thumb; a thumb support may help."]),
    r("ALG_HAND_ULNAR_01", "Ulnar nerve weakness in the hand (Froment sign)", ["froment"],
      [m(TENS)],
      [e("Ulnar nerve gliding", "2 sets x 10 reps"), e("Finger and thumb range of movement", "2 sets x 10 reps")],
      ["Weakness of pinch with a positive Froment sign needs medical review: consider referral for nerve conduction studies.", "Avoid pressure over the elbow and the base of the little finger."]),

    # ---- neurological
    r("ALG_NEURO_UMN_01", "Upper motor neurone signs (Babinski, Hoffmann, clonus, spasticity catch, pronator drift)", ["babinski", "hoffmann", "ankle_clonus", "spasticity_catch", "pronator_drift"],
      [m(TENS), m(NMES)],
      [e("Task-specific practice of daily activities (reach, grasp, sit to stand)", "3 sets x 10 reps"), e("Weight-bearing through the affected arm and leg", "2 sets x 10 reps"), e("Active-assisted movement of the affected limbs", "2 sets x 10 reps"), e("Gait training with support as needed", "10 min")],
      ["New or worsening weakness, speech or vision change, or sudden headache needs urgent medical review.", "Avoid aggressive stretching or sudden pulling on a spastic or painful limb; support the affected shoulder in lifting and transfers.", "Check the fall risk and supervise walking and transfers."]),
    r("ALG_NEURO_BALANCE_01", "Balance loss (Romberg, tandem walking)", ["romberg", "tandem_walk"],
      [],
      [e("Standing balance with the feet together, eyes open", "hold 30s"), e("Weight shifting side to side and forward and back", "2 sets x 10 reps"), e("Tandem standing (one foot in front of the other)", "hold 30s"), e("Sit-to-stand practice", "2 sets x 10 reps")],
      ["Practise next to a stable support, with someone near at first.", "Check footwear, lighting and the home for fall risks; consider a walking aid."]),
    r("ALG_NEURO_COORD_01", "Incoordination (finger-to-nose, heel-to-shin, rapid alternating movements)", ["finger_nose", "heel_shin", "rapid_alternating"],
      [],
      [e("Slow, controlled target reaching (finger to nose, finger to therapist's finger)", "2 sets x 10 reps"), e("Heel-to-shin slides", "2 sets x 10 reps"), e("Rhythmic alternating hand movements (pronation and supination)", "2 min")],
      ["Start slowly and increase speed only as control improves.", "Incoordination with new headache, vomiting or double vision needs urgent medical review."]),
    r("ALG_NEURO_VEST_01", "Vestibular signs (Dix-Hallpike, head impulse test)", ["dix_hallpike", "head_impulse"],
      [],
      [e("Gaze stabilisation (keep the eyes on a target while turning the head)", "3 reps x 1 min"), e("Habituation movements (provoking position, repeated gently)", "5 reps"), e("Standing balance with head turns", "hold 30s")],
      ["A positive Dix-Hallpike test can be treated with a repositioning manoeuvre by a trained therapist; check the neck and that there are no central signs first.", "Vertigo with new weakness, numbness, speech or vision change, or severe headache needs urgent medical review."]),
    r("ALG_NEURO_LHERM_01", "Possible cervical cord irritation (Lhermitte sign)", ["lhermitte"],
      [], [],
      ["A positive Lhermitte sign with hand clumsiness, gait change or other cord signs may mean cervical myelopathy: refer for medical review and imaging.", "Avoid neck manipulation and sustained end-range neck movements until it has been reviewed."]),
    r("ALG_NEURO_FACE_01", "Facial weakness (facial asymmetry)", ["facial_asymmetry"],
      [],
      [e("Gentle facial exercises in front of a mirror (eyebrow raise, smile, lip purse, eye closure)", "2 sets x 10 reps")],
      ["Sudden facial weakness with arm weakness or speech change is a stroke emergency: send for urgent care.", "Protect the eye if it does not close fully (drops or a patch as advised by a doctor)."]),

    # ---- paediatric (the home exercises are done with the parent or carer, as play)
    r("ALG_PAED_DEV_01", "Delayed development or early reflexes that persist (head lag, ATNR, Moro, parachute reaction, Gower sign)", ["head_lag", "atnr_persist", "moro_persist", "parachute_absent", "gower"],
      [],
      [e("Supervised tummy time with toys to look at and reach for", "5 min, several times a day"), e("Supported sitting practice with toys placed at different heights", "5 min, several times a day"), e("Rolling and reaching games on the floor", "5 min, several times a day"), e("Supported standing and weight-shifting play", "5 min, twice a day")],
      ["Always supervise; keep sessions short and playful, and stop if the child is tired or distressed.", "Missed milestones, loss of skills or a positive Gower sign need paediatric medical review."]),
    r("ALG_PAED_SPINE_01", "Posture or spine deformity (Adams forward bend)", ["adams_forward_bend"],
      [],
      [e("Posture awareness in front of a mirror", "2 min, daily"), e("Core strengthening as play (for example crawling games, bridging)", "2 sets x 8 reps")],
      ["A rib hump or uneven back needs medical review and usually an X-ray, especially in a growing child or if it is getting worse.", "Do not use braces or heavy exercise programmes without medical advice."]),
    r("ALG_PAED_HIP_01", "Infant hip stability (Ortolani and Barlow, Galeazzi)", ["ortolani_barlow", "galeazzi"],
      [], [],
      ["A click or an unstable hip in an infant needs urgent referral for hip ultrasound and a paediatric orthopaedic opinion.", "Do not stretch or manipulate the hip."]),
    r("ALG_PAED_TIGHT_01", "Tight muscles (Silfverskiold, limited hip abduction)", ["silfverskiold", "hip_abd_limited"],
      [],
      [e("Heel-down play (crouch to pick up toys, keeping the heels on the floor)", "2 sets x 5 reps"), e("Sitting cross-legged or frog-leg sitting play", "2 min")],
      ["Stretch gently and within the child's comfort; never force a stiff joint.", "Toe walking that persists, or hips that do not open evenly, need medical review."]),

    # ---- cardiopulmonary
    r("ALG_CARD_VENT_01", "Breathing pattern and chest expansion (reduced expansion, accessory muscle use)", ["chest_expansion", "accessory_muscle"],
      [m("Incentive spirometry")],
      [e("Diaphragmatic (belly) breathing", "5 reps, 3 times a day"), e("Thoracic expansion exercises (deep breath with arm lift)", "2 sets x 10 reps"), e("Pursed-lip breathing", "5 min, as needed"), e("Forward-lean sitting position to ease breathing", "as tolerated")],
      ["Stop and rest if more breathless than expected, dizzy or the oxygen saturation falls below the agreed limit.", "Monitor pulse and oxygen saturation during treatment."]),
    r("ALG_CARD_SECR_01", "Secretions and cough (crackles, wheeze, reduced breath sounds, weak cough)", ["crackles", "wheeze", "breath_sounds_reduced", "weak_cough"],
      [m("Incentive spirometry")],
      [e("Active cycle of breathing technique", "3 cycles"), e("Supported huffing and coughing", "5 reps"), e("Positioning to help drainage (if suitable)", "10 min")],
      ["Use head-down drainage positions only when suitable; avoid them in heart failure, reflux, recent surgery or raised head pressure.", "Coughing up blood, sudden chest pain or severe breathlessness needs urgent medical review."]),
    r("ALG_CARD_EXERT_01", "Exercise tolerance (desaturation on exertion, breathless on mild exertion, chest pain on exertion)", ["desaturation_exertion", "exertional_breathlessness", "exertional_chest_pain"],
      [],
      [e("Graded walking programme", "5-10 min, as tolerated"), e("Interval walking (walk, rest, walk)", "5 rounds"), e("Pacing and energy conservation practice", "daily"), e("Upper and lower limb strengthening with light weights", "2 sets x 10 reps")],
      ["Chest pain on exertion needs medical review before exercise is started or increased.", "Stop for chest pain, dizziness, or a fall in oxygen saturation to 90% or below; keep breathlessness at a moderate level (Borg 3 to 4)."]),
    r("ALG_CARD_OED_01", "Swelling and circulation (ankle oedema, clubbing or cyanosis)", ["ankle_oedema", "clubbing_cyanosis"],
      [],
      [e("Ankle pumps", "2 sets x 10 reps"), e("Leg elevation when resting", "20 min, several times a day")],
      ["New or worsening swelling with breathlessness, or bluish lips and fingers, needs urgent medical review.", "Do not massage swollen legs until blood clots have been ruled out."]),
    r("ALG_CARD_DVT_01", "Possible deep vein thrombosis (calf swelling or tenderness)", ["calf_swelling"],
      [], [],
      ["Calf swelling or tenderness may be a blood clot: do not massage, stretch or exercise the leg, and refer for urgent assessment.", "Sudden breathlessness or chest pain with a swollen leg is an emergency."]),

    # ---- geriatric
    r("ALG_GER_BAL_01", "Balance and falls (single-leg stance, tandem stance, fall in the last year)", ["single_leg_stance_short", "tandem_stance_short", "fall_last_year"],
      [],
      [e("Standing balance with support, feet together", "hold 30s"), e("Weight shifting side to side and forward and back", "2 sets x 10 reps"), e("Heel-to-toe standing (holding support)", "hold 10s"), e("Walking with turns", "5 min")],
      ["Practise next to a stable support, with someone near at first.", "Check footwear, lighting, loose rugs and steps at home, and the medicines that may cause dizziness.", "Consider a walking aid; teach the patient how to get up after a fall."]),
    r("ALG_GER_ORTH_01", "Blood pressure drop on standing (orthostatic)", ["orthostatic_drop"],
      [],
      [e("Ankle pumps before standing up", "10 reps"), e("Slow position changes: lying, sitting for a minute, then standing", "each time")],
      ["Rise slowly and hold on to a support; sit down at once if dizzy.", "Ask the doctor to review the medicines and the blood pressure."]),
    r("ALG_GER_STR_01", "Strength and mobility (slow Timed Up and Go, low sit-to-stand, slow walking speed, cannot rise without arms, weak grip)", ["tug_slow", "sts_low", "gait_speed_slow", "cannot_rise_no_arms", "weak_grip"],
      [],
      [e("Sit-to-stand from a stable chair", "2 sets x 8 reps"), e("Heel raises holding a support", "2 sets x 10 reps"), e("Mini squats holding a support", "2 sets x 8 reps"), e("Walking programme", "10 min"), e("Grip strengthening (soft ball)", "2 sets x 10 reps")],
      ["Increase the load slowly; stop for chest pain, dizziness or unusual breathlessness.", "Check pulse and blood pressure if there is heart disease or high blood pressure."]),
    r("ALG_GER_COG_01", "Memory or thinking screen abnormal", ["cognitive_screen_abnormal"],
      [], [],
      ["Give short, simple instructions with written or picture reminders and involve the carer in the exercises.", "If no memory assessment has been done, ask the doctor to arrange one."]),

    # ---- women's health (pregnancy, postnatal, pelvic floor)
    r("ALG_WH_PGP_01", "Pelvic girdle pain (active straight leg raise, posterior provocation, tender symphysis)", ["pgp_aslr", "pgp_posterior", "symphysis_tender"],
      [m("Pelvic support belt (trial)")],
      [e("Pelvic tilts", "2 sets x 10 reps"), e("Transversus abdominis activation", "3 sets x 10 reps"), e("Side-lying hip abduction (small range)", "2 sets x 10 reps"), e("Bridging (if comfortable)", "2 sets x 8 reps")],
      ["Avoid wide leg movements, standing on one leg, climbing stairs two at a time and carrying on one side.", "Avoid ultrasound, heat and TENS over the abdomen or lower back in pregnancy.", "Bleeding, severe pain, leaking fluid or less movement of the baby needs urgent obstetric review."]),
    r("ALG_WH_DIAS_01", "Abdominal muscle separation (diastasis recti)", ["diastasis"],
      [],
      [e("Transversus abdominis activation with breathing", "3 sets x 10 reps"), e("Gentle pelvic tilts", "2 sets x 10 reps")],
      ["Avoid sit-ups, crunches, planks and heavy lifting until the gap and control improve.", "Support the abdomen with the hands when coughing or getting up."]),
    r("ALG_WH_PF_01", "Pelvic floor weakness or leakage (weak contraction, cough leak, prolapse heaviness)", ["pf_weak", "cough_stress", "prolapse_heaviness"],
      [m("Biofeedback (if available)")],
      [e("Pelvic floor contractions (slow, with holds)", "10 reps, 5-10s hold"), e("Quick pelvic floor contractions", "10 reps"), e("The Knack (tighten the pelvic floor before coughing or lifting)", "each time"), e("Bladder habit training (timed toilet visits)", "daily")],
      ["Internal pelvic floor assessment and training need a trained therapist and the patient's consent.", "Avoid heavy lifting and straining; a prolapse that can be seen, is painful or bleeds needs medical review."]),
    r("ALG_WH_TIGHT_01", "Pelvic floor tightness or tight scar (tender or tight pelvic floor, restricted scar)", ["pf_tender_tight", "scar_restricted"],
      [],
      [e("Diaphragmatic breathing with pelvic floor relaxation", "5 min"), e("Child's pose with relaxed breathing", "hold 30s")],
      ["Do not force or stretch painful tissue.", "Scar massage only when the wound has fully healed with no signs of infection."]),
]


def _t(*taping):
    return [m(x) for x in taping]


def _d(*needling):
    return [m(x) for x in needling]


def _s(*items):
    return [e(text, dose) for text, dose in items]


_EXTRAS = {
    "ALG_LBP_NEURAL_01": (_t(), _d("Dry needling: lumbar paraspinal and gluteal trigger points"), _s(("Gluteal self-release with a ball against a wall", "hold 60s")), _s(("Child's pose", "hold 30s"), ("Piriformis stretch", "hold 30s"))),
    "ALG_LBP_SIJ_01": (_t("Taping: sacroiliac support (pelvic) taping"), _d("Dry needling: gluteal and piriformis trigger points"), _s(("Gluteal self-release with a ball", "hold 60s")), _s(("Piriformis stretch", "hold 30s"), ("Hip adductor stretch (gentle)", "hold 30s"))),
    "ALG_LBP_INSTAB_01": (_t("Taping: lumbar postural-reminder taping"), _d(), _s(("Hip flexor self-release (foam roller, gentle)", "hold 60s")), _s()),
    "ALG_KNEE_ACL_01": (_t("Taping: knee support taping"), _d("Dry needling: quadriceps and hamstring trigger points"), _s(("Quadriceps foam rolling", "2 min")), _s(("Hamstring stretch", "hold 30s"), ("Calf stretch", "hold 30s"))),
    "ALG_KNEE_PCL_01": (_t("Taping: knee support taping"), _d("Dry needling: hamstring and quadriceps trigger points"), _s(("Quadriceps foam rolling", "2 min")), _s(("Quadriceps stretch (gentle)", "hold 30s"))),
    "ALG_KNEE_COLL_01": (_t("Taping: knee collateral support taping"), _d(), _s(("Iliotibial band and lateral thigh foam rolling", "2 min")), _s(("Hamstring stretch", "hold 30s"))),
    "ALG_KNEE_MENISC_01": (_t("Taping: knee support taping"), _d(), _s(("Quadriceps and calf foam rolling", "2 min")), _s(("Hamstring stretch", "hold 30s"), ("Calf stretch", "hold 30s"))),
    "ALG_NECK_RADIC_01": (_t("Taping: postural (cervical and scapular) taping"), _d("Dry needling: upper trapezius, levator scapulae and suboccipital trigger points"), _s(("Upper trapezius self-release with a ball against a wall", "hold 30s"), ("Suboccipital release with a tennis ball (lying)", "2 min")), _s(("Upper trapezius stretch (gentle)", "hold 30s"), ("Levator scapulae stretch (gentle)", "hold 30s"), ("Doorway pectoral stretch", "hold 30s"))),
    "ALG_NECK_C12_01": (_t(), _d("Dry needling: suboccipital trigger points"), _s(("Suboccipital release with a tennis ball (lying)", "2 min")), _s(("Chin tuck holds", "hold 10s"))),
    "ALG_SHLD_IMPING_01": (_t("Taping: scapular and subacromial support taping"), _d("Dry needling: upper trapezius, infraspinatus and pectoralis minor trigger points"), _s(("Pectoralis minor ball release against a wall", "hold 30s"), ("Infraspinatus ball release against a wall", "hold 30s")), _s(("Doorway pectoral stretch", "hold 30s"), ("Upper trapezius stretch", "hold 30s"), ("Sleeper stretch (gentle)", "hold 30s"))),
    "ALG_SHLD_CUFF_01": (_t("Taping: rotator cuff support taping"), _d("Dry needling: infraspinatus and supraspinatus trigger points"), _s(("Infraspinatus ball release against a wall", "hold 30s")), _s(("Doorway pectoral stretch (gentle)", "hold 30s"))),
    "ALG_SHLD_INSTAB_01": (_t("Taping: shoulder stabilising taping"), _d(), _s(("Pectoralis minor release (gentle)", "hold 30s")), _s()),
    "ALG_SHLD_BICEPS_01": (_t(), _d("Dry needling: pectoralis minor and biceps trigger points"), _s(("Forearm and biceps gentle release", "hold 30s")), _s(("Biceps stretch (gentle)", "hold 30s"))),
    "ALG_SHLD_AC_01": (_t("Taping: acromioclavicular joint support taping"), _d("Dry needling: upper trapezius trigger points"), _s(("Upper trapezius self-release with a ball against a wall", "hold 30s")), _s(("Upper trapezius stretch", "hold 30s"))),
    "ALG_HIP_JOINT_01": (_t(), _d("Dry needling: gluteal, tensor fasciae latae and hip adductor trigger points"), _s(("Gluteal and tensor fasciae latae foam rolling", "2 min")), _s(("Hip flexor stretch", "hold 30s"), ("Piriformis stretch", "hold 30s"), ("Hip adductor (butterfly) stretch (gentle)", "hold 30s"))),
    "ALG_HIP_LENGTH_01": (_t(), _d("Dry needling: tensor fasciae latae and rectus femoris trigger points"), _s(("Tensor fasciae latae and iliotibial band foam rolling", "2 min")), _s(("Hip flexor stretch", "hold 30s"), ("Quadriceps stretch", "hold 30s"), ("Iliotibial band stretch (side-lying)", "hold 30s"))),
    "ALG_HIP_ABD_01": (_t(), _d("Dry needling: gluteus medius trigger points"), _s(("Gluteal self-release with a ball", "hold 60s")), _s(("Piriformis stretch", "hold 30s"))),
    "ALG_ANK_LAT_01": (_t("Taping: lateral ankle support taping (figure-of-eight)"), _d(), _s(("Peroneal and calf foam rolling", "2 min")), _s(("Calf stretch (once the acute pain has settled)", "hold 30s"))),
    "ALG_ANK_SYND_01": (_t("Taping: ankle compression taping"), _d(), _s(), _s()),
    "ALG_ANK_ACH_01": (_t(), _d(), _s(), _s()),
    "ALG_ANK_PF_01": (_t("Taping: low-Dye plantar fascia taping"), _d("Dry needling: calf and plantar foot muscle trigger points"), _s(("Plantar fascia ball roll (frozen bottle or ball)", "2 min"), ("Calf foam rolling", "2 min")), _s(("Plantar fascia stretch", "hold 30s"), ("Calf stretch (gastrocnemius and soleus)", "hold 30s"))),
    "ALG_ELB_LAT_01": (_t("Taping: tennis elbow counterforce taping"), _d("Dry needling: wrist extensor and supinator trigger points"), _s(("Forearm extensor self-release with a ball", "hold 30s")), _s(("Wrist extensor stretch", "hold 30s"))),
    "ALG_ELB_MED_01": (_t("Taping: golfer's elbow counterforce taping"), _d("Dry needling: wrist flexor and pronator trigger points"), _s(("Forearm flexor self-release with a ball", "hold 30s")), _s(("Wrist flexor stretch", "hold 30s"))),
    "ALG_ELB_LIG_01": (_t("Taping: elbow support taping"), _d(), _s(), _s()),
    "ALG_ELB_ULNAR_01": (_t(), _d(), _s(), _s(("Triceps and shoulder stretch (gentle)", "hold 30s"))),
    "ALG_ELB_BICEPS_01": (_t(), _d(), _s(), _s()),
    "ALG_WRIST_CTS_01": (_t(), _d("Dry needling: forearm flexor and pronator trigger points"), _s(("Forearm flexor self-release with a ball", "hold 30s")), _s(("Wrist flexor stretch (gentle)", "hold 30s"), ("Median nerve stretch (gentle)", "hold 10s"))),
    "ALG_WRIST_DQ_01": (_t("Taping: thumb support taping"), _d(), _s(), _s(("Thumb tendon stretch (gentle)", "hold 15s"))),
    "ALG_WRIST_SL_01": (_t("Taping: wrist support taping"), _d(), _s(), _s()),
    "ALG_WRIST_SCAPH_01": (_t(), _d(), _s(), _s()),
    "ALG_WRIST_TFCC_01": (_t("Taping: wrist support taping"), _d(), _s(), _s()),
    "ALG_HAND_CMC_01": (_t("Taping: thumb base support taping"), _d(), _s(("Thumb web and base massage", "2 min")), _s(("Thumb web stretch (gentle)", "hold 15s"))),
    "ALG_HAND_ULNAR_01": (_t(), _d(), _s(), _s()),
    "ALG_NEURO_UMN_01": (_t(), _d(), _s(("Positioning with the affected shoulder supported", "10 min")), _s(("Calf stretch with a strap (gentle)", "hold 30s"), ("Wrist and finger stretch with the other hand (gentle)", "hold 30s"))),
    "ALG_NEURO_BALANCE_01": (_t(), _d(), _s(), _s()),
    "ALG_NEURO_COORD_01": (_t(), _d(), _s(), _s()),
    "ALG_NEURO_VEST_01": (_t(), _d(), _s(), _s()),
    "ALG_NEURO_LHERM_01": (_t(), _d(), _s(), _s()),
    "ALG_NEURO_FACE_01": (_t(), _d(), _s(), _s()),
    "ALG_PAED_TIGHT_01": (_t(), _d(), _s(), _s(("Calf stretch (gentle, play-based)", "hold 15s"), ("Frog-leg stretch (gentle)", "hold 15s"))),
    "ALG_WH_TIGHT_01": (_t(), _d(), _s(("Gentle scar massage (once healed)", "2 min")), _s()),
    "ALG_GER_STR_01": (_t(), _d(), _s(), _s(("Calf stretch (holding a support)", "hold 30s"), ("Hamstring stretch (sitting)", "hold 30s"))),
    "ALG_NEURO_SHOULDER_01": (_t("Taping: shoulder support taping"), _d(), _s(), _s()),
    "ALG_NEURO_TONE_01": (_t(), _d(), _s(), _s(("Calf stretch with a strap (gentle)", "hold 30s"), ("Wrist and finger stretch with the other hand (gentle)", "hold 30s"))),
    "ALG_SPORT_FLEX_01": (_t(), _d("Dry needling: hamstring and calf trigger points"), _s(("Calf and hamstring foam rolling", "2 min")), _s(("Hamstring stretch", "hold 30s"), ("Calf stretch", "hold 30s"))),
    "ALG_GEN_SPASM_01": (_t(), _d("Dry needling: trigger points of the tight muscles"), _s(("Ball self-release of the tight muscle", "hold 30s")), _s(("Gentle stretch of the tight muscle", "hold 30s"))),
    "ALG_PAED_GAIT_01": (_t(), _d(), _s(), _s(("Calf stretch (gentle, play-based)", "hold 15s"))),
}

_OT = "Occupational therapy: "

_OT_EXTRAS = {
    "ALG_GEN_ADL_01": _d(_OT + "assessment of daily activities and advice on aids (reacher, dressing and bathing aids)", _OT + "energy conservation and joint protection teaching"),
    "ALG_GEN_POSTURE_01": _d(_OT + "workstation assessment (chair, desk and screen height)"),
    "ALG_LBP_INSTAB_01": _d(_OT + "lifting technique and workstation advice"),
    "ALG_LBP_NEURAL_01": _d(_OT + "workstation and lifting technique advice"),
    "ALG_NECK_RADIC_01": _d(_OT + "workstation assessment (screen height, chair and phone use)"),
    "ALG_ELB_LAT_01": _d(_OT + "counterforce brace and activity or tool-grip advice"),
    "ALG_WRIST_CTS_01": _d(_OT + "neutral wrist splint for night use and activity modification"),
    "ALG_WRIST_DQ_01": _d(_OT + "thumb spica splint and joint protection advice"),
    "ALG_HAND_CMC_01": _d(_OT + "thumb support splint and joint protection advice"),
    "ALG_NEURO_UMN_01": _d(_OT + "upper limb function training and equipment"),
    "ALG_NEURO_TONE_01": _d(_OT + "splinting and positioning advice for the hand and wrist"),
    "ALG_NEURO_MOTOR_01": _d(_OT + "hand and arm function training (grasp, dressing, feeding)"),
    "ALG_NEURO_TRANSFER_01": _d(_OT + "bed, chair and toilet transfer training and equipment (raised toilet seat, rails)"),
    "ALG_NEURO_SHOULDER_01": _d(_OT + "arm support and positioning advice (arm trough, sling use)"),
    "ALG_NEURO_SENS_01": _d(_OT + "sensory re-education and safety advice for hot and sharp objects"),
    "ALG_NEURO_SKIN_01": _d(_OT + "seating and pressure-relieving cushion assessment"),
    "ALG_NEURO_NEGLECT_01": _d(_OT + "perceptual and neglect retraining, and setting up the environment"),
    "ALG_NEURO_FATIGUE_01": _d(_OT + "fatigue management and routine planning"),
    "ALG_NEURO_COG_01": _d(_OT + "cognitive assessment and strategies for daily tasks"),
    "ALG_CARDIO_BREATH_01": _d(_OT + "energy conservation and pacing of daily tasks"),
    "ALG_GER_FALLP_01": _d(_OT + "home safety visit and changes (rails, lighting, rugs, bathroom)"),
    "ALG_GER_HOME_01": _d(_OT + "home safety visit", _OT + "bathroom and toilet adaptations and equipment (raised seat, grab rails)"),
    "ALG_GER_ADL_01": _d(_OT + "assessment of daily activities and adaptive equipment"),
    "ALG_GER_MEM_01": _d(_OT + "memory aids and routines for daily tasks"),
    "ALG_PAED_MILE_01": _d(_OT + "developmental play, fine motor and daily skills assessment"),
    "ALG_PAED_COORD_01": _d(_OT + "fine motor, handwriting and daily skills assessment"),
    "ALG_PAED_ASYM_01": _d(_OT + "positioning and play equipment advice"),
    "ALG_PAED_TONE_01": _d(_OT + "seating, positioning and splint advice"),
    "ALG_WOMEN_FEED_01": _d(_OT + "advice on feeding, lifting and carrying the baby with less strain"),
}


def _merge():
    merged = []
    for rule in _BASE_RULES + findings.RULES + ergo.RULES:
        rid = rule["ruleId"]
        rule = dict(rule)
        if rid in _EXTRAS:
            taping, needling, release, stretch = _EXTRAS[rid]
            rule["taping"], rule["dryNeedling"], rule["selfRelease"], rule["selfStretch"] = taping, needling, release, stretch
        if rid in _OT_EXTRAS:
            rule["occupationalTherapy"] = _OT_EXTRAS[rid]
        if rid in ergo.FOR_RULES:
            rule["ergonomics"] = ergo.FOR_RULES[rid]
        merged.append(rule)
    return merged


RULES = _merge()

DRY_NEEDLING_SAFETY_RULE_ID = "ALG_DN_SAFETY_01"
DRY_NEEDLING_SAFETY = "Dry needling: only by a trained therapist, with the patient's consent. Check for bleeding disorders or blood thinners, infection, needle fear and pregnancy, and take care over the lung fields (neck, shoulder and upper back)."


def suggest(positives):
    """What the rules suggest for these positive tests (list of {testId, label, side}): the
    modalities, exercises and precautions, each with the rules and tests that gave it, and the rules
    that fired. Nothing is stored here: the therapist chooses what to add to the plan."""
    fired = []
    for rule in RULES:
        because = [p for p in positives if p["testId"] in rule["testIds"]]
        if because:
            fired.append((rule, because))

    def label_of(p):
        return f"{p['label']} ({p['side']})" if p["side"] else p["label"]

    def group(pick):
        merged = []  # list of {text, dose, rules: [], because: []}
        for rule, because in fired:
            for item in pick(rule):
                existing = next((m for m in merged if m["text"].lower() == item["text"].lower()), None)
                if existing is None:
                    merged.append({"text": item["text"], "dose": item["dose"], "rules": [rule], "because": list(because)})
                else:
                    existing["rules"].append(rule)
                    for b in because:
                        if b not in existing["because"]:
                            existing["because"].append(b)
        return [{
            "text": m["text"], "dose": m["dose"],
            "rules": [{"ruleId": r["ruleId"], "version": VERSION} for r in m["rules"]],
            "because": [label_of(b) for b in m["because"]],
        } for m in merged]

    def precautions():
        from_rules = group(lambda rule: rule["precautions"] and [{"text": p, "dose": ""} for p in rule["precautions"]] or [])
        needling = [(rule, because) for rule, because in fired if rule["dryNeedling"]]
        if needling:
            seen = []
            because_labels = []
            for _, because in needling:
                for b in because:
                    lbl = label_of(b)
                    if lbl not in seen:
                        seen.append(lbl)
                        because_labels.append(lbl)
            from_rules.append({
                "text": DRY_NEEDLING_SAFETY, "dose": "",
                "rules": [{"ruleId": DRY_NEEDLING_SAFETY_RULE_ID, "version": VERSION}],
                "because": because_labels,
            })
        return from_rules

    return {
        "modalities": group(lambda rule: rule["modalities"]),
        "taping": group(lambda rule: rule["taping"]),
        "dryNeedling": group(lambda rule: rule["dryNeedling"]),
        "exercises": group(lambda rule: rule["exercises"]),
        "selfRelease": group(lambda rule: rule["selfRelease"]),
        "selfStretch": group(lambda rule: rule["selfStretch"]),
        "occupational": group(lambda rule: rule["occupationalTherapy"]),
        "ergonomics": group(lambda rule: rule["ergonomics"]),
        "precautions": precautions(),
        "rules": [{"ruleId": rule["ruleId"], "version": VERSION, "title": rule["title"], "source": SOURCE, "reviewStatus": REVIEW_STATUS,
                   "tests": [label_of(b) for b in because]} for rule, because in fired],
        "disclaimer": DISCLAIMER,
    }
