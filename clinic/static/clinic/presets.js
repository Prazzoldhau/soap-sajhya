// clinical pick-lists (from the web program); data only
window.PRESETS = {
 "PATIENT_GOALS": ["Pain relief", "Improve movement", "Improve strength", "Improve balance and prevent falls", "Return to work", "Return to sport or exercise", "Walk longer distances", "Independence in daily activities", "Sleep better", "Avoid surgery", "Prevent the problem coming back"],
 "TENDER_MUSCLES": ["Temporalis", "Masseter", "Suboccipitals", "Splenius capitis / cervicis", "Cervical paraspinals", "Sternocleidomastoid", "Scalenes", "Upper trapezius", "Middle trapezius", "Lower trapezius", "Levator scapulae", "Rhomboids", "Pectoralis major", "Pectoralis minor", "Serratus anterior", "Latissimus dorsi", "Teres major", "Teres minor", "Subscapularis", "Supraspinatus", "Infraspinatus", "Deltoid (anterior)", "Deltoid (middle)", "Deltoid (posterior)", "Biceps brachii", "Brachialis", "Triceps", "Brachioradialis", "Pronator teres", "Supinator", "Wrist flexors", "Wrist extensors", "Thenar muscles", "Thoracic paraspinals", "Lumbar paraspinals (erector spinae)", "Multifidus", "Quadratus lumborum", "Rectus abdominis", "External obliques", "Iliopsoas", "Gluteus maximus", "Gluteus medius", "Gluteus minimus", "Piriformis", "Deep hip rotators", "Tensor fasciae latae", "Iliotibial band", "Rectus femoris", "Vastus lateralis", "Vastus medialis", "Hamstrings", "Adductors", "Gracilis", "Sartorius", "Popliteus", "Gastrocnemius", "Soleus", "Tibialis anterior", "Tibialis posterior", "Peroneals", "Extensor digitorum longus", "Plantar foot muscles"],
 "VITALS": [["Blood pressure", "Normal 120/80", "mmHg"], ["Heart rate", "Normal 60-100", "beats/min"], ["Respiratory rate", "Normal 12-20", "breaths/min"], ["Oxygen saturation (SpO2)", "Normal 95-100", "%"], ["Body temperature", "Normal 36.5-37.5", "°C"], ["Height", "e.g. 165", "cm"], ["Weight", "e.g. 60 (normal BMI 18.5-24.9)", "kg"]],
 "STAGE_OF_HEALING": ["Acute (inflammatory)", "Subacute (proliferative)", "Chronic (remodelling)"],
 "IRRITABILITY": ["Low", "Moderate", "High"],
 "PROGNOSIS": ["Excellent", "Good", "Fair", "Guarded", "Poor"],
 "PROGNOSIS_BY_SPECIALITY": {"neuro": ["Full recovery expected", "Partial recovery expected", "Plateaued (unlikely to improve further)", "Progressive decline expected"]},
 "GOALS_BY_SPECIALITY": {"sports": ["Return to sport", "Return at the same level as before", "Train without pain", "Run without pain", "Jump and land confidently", "Prevent the injury coming back", "Build strength and fitness for the sport", "Return to competition", "Avoid surgery", "Know when it is safe to play"], "neuro": ["Walk independently", "Walk safely with an aid", "Use the affected arm and hand again", "Improve balance and prevent falls", "Get in and out of bed and a chair without help", "Manage dressing and washing by myself", "Reduce stiffness and spasms", "Return to work", "Go back to driving", "Feel less tired", "Move around the house easily", "Reduce the load on the family or carer"], "paediatric": ["Sit without support", "Crawl or walk independently", "Walk better or fall less", "Improve balance and reduce falls", "Improve strength", "Improve head and trunk control", "Improve hand function and fine motor skills", "Communicate more easily", "Keep up with other children in play", "Join in at school and sport", "Improve posture", "Reduce pain or discomfort", "Manage dressing and feeding and toileting more independently", "Be more independent for the age", "Prevent or reduce contractures", "Delay or avoid the need for equipment (wheelchair or splints)", "Parents confident to do the home programme", "Parents understand the condition and how to help at home", "Reduce stiffness or tightness", "Avoid surgery"], "cardiopulmonary": ["Breathe more easily", "Walk further without stopping", "Climb stairs without getting breathless", "Clear the chest and cough more easily", "Return to work", "Return to normal daily activities", "Improve fitness and energy", "Use the breathing techniques confidently", "Stay out of hospital", "Stop smoking (with support)"], "geriatric": ["Prevent falls", "Walk safely with or without an aid", "Get up from a chair or bed without help", "Stay independent at home", "Walk to the shops or neighbours", "Improve strength", "Feel more confident when moving", "Reduce pain", "Return to social activities", "Be able to use the stairs"], "womens_health": ["Reduce pelvic or back pain", "Stop urine leakage", "Strengthen the pelvic floor", "Stay active during pregnancy", "Prepare for labour and delivery", "Recover after delivery", "Return to exercise safely", "Be comfortable lifting and carrying the baby", "Sleep better", "Return to intimacy without pain"]},
 "SPECIALTY_FORMS": {"neuro": {"title": "Neurological", "history": [{"key": "sx_neuro_onset_date", "label": "Date of onset (stroke, injury or first symptoms)", "kind": "text", "rows": 1}, {"key": "sx_neuro_onset_type", "label": "How it started", "kind": "radio", "options": ["Sudden", "Gradual", "Stepwise (in steps)", "Not known"]}, {"key": "sx_neuro_side", "label": "Side affected", "kind": "radio", "options": ["Left", "Right", "Both sides", "Not clear"]}, {"key": "sx_neuro_hand", "label": "Hand used for writing before", "kind": "radio", "options": ["Right", "Left"]}, {"key": "sx_neuro_baseline", "label": "How the patient got about before", "kind": "radio", "options": ["Walked independently", "Walked with a stick or frame", "Needed help to walk", "Used a wheelchair"]}, {"key": "sx_neuro_symptoms", "label": "Symptoms now", "kind": "multi", "options": ["Weakness", "Numbness or tingling", "Stiffness or spasms", "Tremor", "Dizziness", "Tiredness", "Pain", "Headache", "Vision change", "Speech difficulty", "Swallowing difficulty", "Memory or thinking difficulty", "Low mood"], "otherLabel": "Other symptoms"}, {"key": "sx_neuro_falls", "label": "Falls", "kind": "radio", "options": ["No falls", "Fell once since it started", "Fell more than once", "No fall but afraid of falling"]}, {"key": "sx_neuro_continence", "label": "Bladder and bowel", "kind": "multi", "options": ["Bladder control problem", "Bowel control problem"]}, {"key": "sx_neuro_home", "label": "Home and support", "kind": "multi", "options": ["Lives alone", "Family helps", "Paid carer", "Stairs at home", "Squat toilet", "Needs a ramp or rails"]}, {"key": "sx_neuro_other", "label": "Other neurological history (earlier strokes, seizures, scans)", "kind": "text", "rows": 2}, {"key": "sx_neuro_redflags", "label": "Red flags (refer if any apply)", "kind": "multi", "options": ["Sudden severe headache (described as the worst ever)", "New facial droop or slurred speech", "Sudden vision loss or double vision", "Loss of consciousness", "New bladder or bowel incontinence", "Rapidly worsening weakness", "Severe headache with vomiting or drowsiness"], "otherLabel": "Other"}, {"key": "sx_neuro_conditions", "label": "Medical conditions", "kind": "multi", "options": ["Stroke", "Traumatic brain injury", "Spinal cord injury", "Parkinson's disease", "Multiple sclerosis", "Epilepsy", "Peripheral neuropathy", "Guillain-Barré syndrome", "Motor neurone disease", "Cerebral palsy"], "otherLabel": "Other"}], "observation": [{"key": "ob_neuro_posture", "label": "Posture in sitting and standing", "kind": "multi", "options": ["Leans to one side", "Slumped trunk", "Head turned or tilted", "Flexed arm posture", "Extended leg posture", "Normal posture"]}, {"key": "ob_neuro_tone", "label": "Muscle tone", "kind": "radio", "options": ["Normal", "Increased (spasticity)", "Decreased (flaccid)", "Variable"]}, {"key": "ob_neuro_mas", "label": "Modified Ashworth grade (most affected limb)", "kind": "radio", "options": ["0", "1", "1+", "2", "3", "4"]}, {"key": "ob_neuro_body", "label": "Body and face", "kind": "multi", "options": ["Muscle wasting", "Swollen hand or foot", "Shoulder subluxation (gap)", "Facial droop", "Drooling", "Tremor or involuntary movements", "Neglect of one side", "Red or broken skin over pressure areas"], "otherLabel": "Other findings"}, {"key": "ob_neuro_aids", "label": "Aids and supports", "kind": "multi", "options": ["Walking stick", "Frame", "Wheelchair", "Ankle-foot orthosis", "Arm sling", "No aid"]}, {"key": "ob_neuro_alert", "label": "Alertness and cooperation", "kind": "radio", "options": ["Alert and cooperative", "Drowsy", "Needs repeated prompting", "Cannot follow instructions"]}, {"key": "ob_neuro_sit", "label": "Sitting balance", "kind": "radio", "options": ["Independent", "Needs supervision", "Needs support", "Cannot sit"]}, {"key": "ob_neuro_stand", "label": "Standing balance", "kind": "radio", "options": ["Independent", "Needs supervision", "Needs support", "Cannot stand"]}, {"key": "ob_neuro_bed", "label": "Bed mobility (rolling and sitting up)", "kind": "radio", "options": ["Independent", "Needs some help", "Needs a lot of help", "Dependent"]}, {"key": "ob_neuro_transfer", "label": "Transfers (bed to chair and sit to stand)", "kind": "radio", "options": ["Independent", "Needs some help", "Needs a lot of help", "Dependent"]}]}, "paediatric": {"title": "Paediatric", "history": [{"key": "sx_paed_term", "label": "Birth", "kind": "radio", "options": ["Full term", "Born early", "Born late"]}, {"key": "sx_paed_weight", "label": "Birth weight", "kind": "radio", "options": ["Normal", "Low"]}, {"key": "sx_paed_birth", "label": "Birth and early problems", "kind": "multi", "options": ["Breathing problem at birth", "Jaundice", "Stay in a special care unit", "Difficult delivery", "No problems known"]}, {"key": "sx_paed_milestones", "label": "Milestones", "kind": "multi", "options": ["Delayed head control", "Delayed rolling", "Delayed sitting", "Delayed crawling", "Delayed standing", "Delayed walking", "Delayed running or jumping", "Delayed babbling", "Delayed first words", "Delayed speech or language", "Delayed fine motor skills (grasp and pincer grip)", "Delayed social smiling or eye contact", "Delayed toilet training", "No delay known"]}, {"key": "sx_paed_concerns", "label": "What worries the parents", "kind": "multi", "options": ["Does not use one side as much", "Floppy", "Stiff", "Walks on the toes", "Falls often", "Poor coordination", "Behind other children", "Feeding difficulty"], "otherLabel": "Other concerns"}, {"key": "sx_paed_school", "label": "Nursery or school", "kind": "radio", "options": ["Not yet at nursery", "Nursery", "School", "Special school"]}, {"key": "sx_paed_family", "label": "Family history of a condition and other history", "kind": "text", "rows": 2}, {"key": "sx_paed_family_redflags", "label": "Red flags - parent / family (refer if any apply)", "kind": "multi", "options": ["Consanguinity (parents are blood relatives)", "Family history of a genetic or inherited condition", "Sibling or close relative with a similar problem", "Sibling died in infancy or early childhood (unexplained)", "Safeguarding or child protection concern in the family", "Parent or carer struggling to cope"], "otherLabel": "Other"}, {"key": "sx_paed_family_conditions", "label": "Medical conditions - parent / family (history)", "kind": "multi", "options": ["Muscular dystrophy", "Down syndrome", "Neural tube defect (e.g. spina bifida)", "Developmental delay or learning disability", "Epilepsy", "Hearing or vision impairment", "Autism spectrum disorder"], "otherLabel": "Other"}, {"key": "sx_paed_redflags", "label": "Red flags - child (refer if any apply)", "kind": "multi", "options": ["Loss of previously gained skills (regression)", "Suspected non-accidental injury", "Cannot support own head (severe floppiness)", "Rapidly increasing head size", "Seizures", "Poor growth or failure to thrive", "No eye contact or social response at all"], "otherLabel": "Other"}, {"key": "sx_paed_conditions", "label": "Medical conditions - child", "kind": "multi", "options": ["Cerebral palsy", "Down syndrome", "Autism spectrum disorder", "Developmental delay (general)", "Juvenile idiopathic arthritis", "Congenital heart disease", "Spina bifida", "Muscular dystrophy", "Epilepsy", "Hearing or vision impairment"], "otherLabel": "Other"}], "observation": [{"key": "ob_paed_posture", "label": "Posture and head control", "kind": "multi", "options": ["Head held to one side", "Poor head control", "Rounded back when sitting", "Uneven shoulders or hips", "Hips turned in or out", "Scoliosis or spinal curve", "Winging of the scapula", "Pelvic tilt or obliquity", "Asymmetrical posture"]}, {"key": "ob_paed_movement", "label": "Movement", "kind": "multi", "options": ["Moves both sides equally", "Uses one side less", "Few spontaneous movements", "Stiff movements", "Floppy movements", "Tremor or involuntary movements", "Poor crossing of the midline", "Delayed protective (saving) reactions"]}, {"key": "ob_paed_feet", "label": "Legs and feet", "kind": "multi", "options": ["Flat feet", "High arches", "Toe walking", "In-toeing", "Out-toeing", "Knock knees (genu valgum)", "Bow legs (genu varum)", "Leg length difference", "Hypermobile joints"]}, {"key": "ob_paed_interact", "label": "How the child engages", "kind": "radio", "options": ["Interacts well", "Makes eye contact", "Limited eye contact", "Shy or distressed", "Does not follow simple instructions", "Sensory sensitivity (sound / touch / light)"]}]}, "cardiopulmonary": {"title": "Cardiopulmonary", "history": [{"key": "sx_card_dyspnoea", "label": "Breathlessness (MRC grade)", "kind": "radio", "options": ["1: only on strenuous exercise", "2: when hurrying or on a slight hill", "3: walks slower than others of the same age or stops for breath", "4: stops after about 100 metres or a few minutes", "5: too breathless to leave the house or when dressing"]}, {"key": "sx_card_cough", "label": "Cough", "kind": "radio", "options": ["No cough", "Dry cough", "Cough with phlegm", "Cough with blood (refer)"]}, {"key": "sx_card_phlegm", "label": "Phlegm", "kind": "radio", "options": ["None", "Clear or white", "Yellow or green", "Blood-stained"]}, {"key": "sx_card_smoking", "label": "Smoking", "kind": "radio", "options": ["Never smoked", "Ex-smoker", "Current smoker", "Smoke exposure at home or work"]}, {"key": "sx_card_symptoms", "label": "Other symptoms", "kind": "multi", "options": ["Wheeze", "Chest tightness", "Chest pain on effort (refer)", "Palpitations", "Dizziness or fainting", "Ankle swelling", "Breathless at night", "Fever"], "otherLabel": "Other symptoms"}, {"key": "sx_card_triggers", "label": "What brings it on", "kind": "multi", "options": ["Cold air", "Dust or smoke", "Exercise", "Lying flat", "Infection"]}, {"key": "sx_card_medicines", "label": "Inhalers or heart medicines used", "kind": "text", "rows": 1}, {"key": "sx_card_redflags", "label": "Red flags (refer if any apply)", "kind": "multi", "options": ["Sudden severe breathlessness", "Chest pain spreading to the arm or jaw", "Coughing up blood", "Blue lips or fingers (cyanosis)", "Fainting or near-fainting with exertion", "Irregular or very fast heartbeat"], "otherLabel": "Other"}, {"key": "sx_card_conditions", "label": "Medical conditions", "kind": "multi", "options": ["COPD", "Asthma", "Heart failure", "Coronary artery disease", "Pulmonary fibrosis", "Pneumonia (recent)", "Pulmonary embolism (history)", "Tuberculosis (history)"], "otherLabel": "Other"}], "observation": [{"key": "ob_card_breathing", "label": "Breathing pattern", "kind": "multi", "options": ["Fast breathing", "Shallow breathing", "Pursed-lip breathing", "Uses neck muscles", "Belly moves more than the chest", "Paradoxical movement"]}, {"key": "ob_card_chest", "label": "Chest shape", "kind": "radio", "options": ["Normal", "Barrel chest", "Pigeon chest", "Funnel chest"]}, {"key": "ob_card_skin", "label": "Skin and circulation", "kind": "multi", "options": ["Bluish lips or fingers", "Finger clubbing", "Pale or clammy", "Swollen ankles", "Swollen neck veins"]}, {"key": "ob_card_cough", "label": "Cough seen", "kind": "radio", "options": ["None", "Dry", "Productive and effective", "Weak or ineffective"]}, {"key": "ob_card_position", "label": "Position of comfort", "kind": "radio", "options": ["Comfortable lying flat", "Needs to sit up", "Leans forward to breathe"]}, {"key": "ob_card_speech", "label": "Speech", "kind": "radio", "options": ["Full sentences", "Short phrases", "A few words"]}, {"key": "ob_card_oxygen", "label": "Oxygen", "kind": "radio", "options": ["Room air", "Oxygen by nasal prongs", "Oxygen by mask"]}]}, "geriatric": {"title": "Geriatric", "history": [{"key": "sx_ger_falls", "label": "Falls in the last year", "kind": "radio", "options": ["No falls", "One fall", "Two or more falls"]}, {"key": "sx_ger_fallwhy", "label": "What happened in the falls", "kind": "multi", "options": ["Tripped", "Dizzy", "Legs gave way", "Slipped", "At night", "Getting out of bed or a chair"]}, {"key": "sx_ger_fear", "label": "Fear of falling", "kind": "radio", "options": ["None", "Some", "Severe"]}, {"key": "sx_ger_help", "label": "Help with daily activities", "kind": "radio", "options": ["Independent", "Needs some help", "Needs a lot of help"]}, {"key": "sx_ger_home", "label": "Home", "kind": "multi", "options": ["Lives alone", "Lives with family", "Stairs inside", "Steps outside", "Squat toilet", "Poor lighting", "Loose rugs"]}, {"key": "sx_ger_senses", "label": "Vision and hearing", "kind": "multi", "options": ["Poor vision", "Poor hearing", "Uses glasses", "Uses a hearing aid"]}, {"key": "sx_ger_memory", "label": "Memory", "kind": "radio", "options": ["No concern", "Some concern", "Family is worried"]}, {"key": "sx_ger_continence", "label": "Bladder and bowel", "kind": "multi", "options": ["Urine leakage", "Night-time toilet trips", "Constipation"]}, {"key": "sx_ger_medicines", "label": "Medicines", "kind": "radio", "options": ["None", "One to three", "Four or more"]}, {"key": "sx_ger_redflags", "label": "Red flags (refer if any apply)", "kind": "multi", "options": ["Sudden confusion or delirium", "Unexplained weight loss", "New incontinence", "Signs of a fracture after a fall", "Chest pain or severe breathlessness", "Pressure sores"], "otherLabel": "Other"}, {"key": "sx_ger_conditions", "label": "Medical conditions", "kind": "multi", "options": ["Dementia", "Osteoporosis", "Parkinson's disease", "Diabetes", "Hypertension", "Previous stroke", "Arthritis", "Depression"], "otherLabel": "Other"}], "observation": [{"key": "ob_ger_general", "label": "General look", "kind": "multi", "options": ["Looks well", "Looks frail or thin", "Looks tired"]}, {"key": "ob_ger_aid", "label": "Walking aid", "kind": "radio", "options": ["None", "Stick", "Frame", "Wheelchair"]}, {"key": "ob_ger_gait", "label": "Walking", "kind": "multi", "options": ["Slow", "Shuffling", "Wide-based", "Short steps", "Stooped", "Unsteady on turning"]}, {"key": "ob_ger_footwear", "label": "Footwear", "kind": "radio", "options": ["Suitable", "Unsuitable"]}, {"key": "ob_ger_skin", "label": "Skin and swelling", "kind": "multi", "options": ["Dry or fragile skin", "Bruising", "Red pressure areas", "Swollen ankles"]}]}, "womens_health": {"title": "Women's health", "history": [{"key": "sx_wh_stage", "label": "Stage", "kind": "radio", "options": ["Not pregnant", "Pregnant (first trimester)", "Pregnant (second trimester)", "Pregnant (third trimester)", "After delivery"]}, {"key": "sx_wh_weeks", "label": "Weeks pregnant or weeks since delivery", "kind": "text", "rows": 1}, {"key": "sx_wh_parity", "label": "Pregnancies", "kind": "radio", "options": ["First pregnancy", "Has had children before"]}, {"key": "sx_wh_delivery", "label": "Delivery", "kind": "multi", "options": ["Vaginal birth", "Forceps or vacuum birth", "Caesarean section", "Tear or episiotomy", "Long labour", "Large baby"]}, {"key": "sx_wh_symptoms", "label": "Symptoms", "kind": "multi", "options": ["Pelvic girdle pain", "Low back pain", "Urine leakage on coughing or sneezing", "Urgency or passing urine often", "Bowel leakage or constipation", "Heaviness or a bulge", "Painful intercourse", "Abdominal separation", "Scar pain", "Swollen legs or hands"], "otherLabel": "Other symptoms"}, {"key": "sx_wh_feeding", "label": "Feeding the baby", "kind": "radio", "options": ["Not breastfeeding", "Breastfeeding"]}, {"key": "sx_wh_doctor", "label": "Doctor", "kind": "multi", "options": ["Raised blood pressure", "Diabetes in pregnancy", "Bleeding", "Threatened early labour", "Advised rest or no exercise", "Has cleared exercise"]}, {"key": "sx_wh_fluids", "label": "Fluids and toilet visits in a day", "kind": "text", "rows": 1}, {"key": "sx_wh_redflags", "label": "Red flags (refer if any apply)", "kind": "multi", "options": ["Heavy vaginal bleeding", "Severe abdominal pain", "Reduced or no fetal movement (in pregnancy)", "Signs of pre-eclampsia (headache / visual change / swelling of the face or hands)", "Fever after delivery", "Calf swelling or pain (possible blood clot)"], "otherLabel": "Other"}, {"key": "sx_wh_conditions", "label": "Medical conditions", "kind": "multi", "options": ["Pre-eclampsia (history or current)", "Gestational diabetes", "Pelvic inflammatory disease", "Endometriosis", "Previous caesarean section", "Diastasis recti (confirmed)", "Pelvic organ prolapse (diagnosed)"], "otherLabel": "Other"}], "observation": [{"key": "ob_wh_posture", "label": "Posture", "kind": "multi", "options": ["Increased lower back curve", "Rounded shoulders", "Leans back when standing", "Waddling gait"]}, {"key": "ob_wh_abdomen", "label": "Abdomen", "kind": "multi", "options": ["Belly doming on sitting up", "Visible gap in the abdominal muscles", "Scar healed", "Scar red or tender", "Stretch marks"]}, {"key": "ob_wh_swelling", "label": "Swelling and veins", "kind": "multi", "options": ["Swollen legs", "Swollen hands or fingers", "Varicose veins"]}]}, "sports": {"title": "Sports", "history": [{"key": "sx_sport_name", "label": "Sport and position", "kind": "text", "rows": 1}, {"key": "sx_sport_level", "label": "Level", "kind": "radio", "options": ["Recreational", "Club", "Competitive", "Professional"]}, {"key": "sx_sport_hours", "label": "Training hours per week", "kind": "text", "rows": 1}, {"key": "sx_sport_play", "label": "Playing now", "kind": "radio", "options": ["Out of play", "Playing with pain", "Playing normally"]}, {"key": "sx_sport_factors", "label": "Surface and equipment", "kind": "multi", "options": ["Hard surface", "Uneven surface", "New shoes or equipment"]}, {"key": "sx_sport_before", "label": "Earlier injury", "kind": "radio", "options": ["None", "Same area before", "A different injury before"]}, {"key": "sx_sport_goal", "label": "Goal", "kind": "radio", "options": ["Return to the same level", "Return at a lower level", "Return to casual exercise"]}, {"key": "sx_sport_redflags", "label": "Red flags (refer if any apply)", "kind": "multi", "options": ["Suspected fracture or dislocation", "Loss of consciousness (head injury)", "Numbness / tingling / weakness after injury", "Severe swelling or deformity", "Cannot bear weight at all"], "otherLabel": "Other"}, {"key": "sx_sport_conditions", "label": "Medical conditions", "kind": "multi", "options": ["Previous ACL or ligament reconstruction", "Stress fracture (history)", "Concussion (history)", "Exercise-induced asthma", "Cardiac condition cleared for sport"], "otherLabel": "Other"}], "observation": []}},
 "PROBLEM_LIST_GROUPS": [["Orthopaedic and general", ["Pain", "Reduced range of motion", "Muscle weakness", "Muscle atrophy", "Muscle spasm or tightness", "Joint stiffness", "Swelling", "Instability", "Poor posture", "Poor balance", "Poor proprioception", "Poor muscle control", "Reduced endurance", "Nerve irritation (tingling or numbness)", "Falls risk", "Altered gait", "Difficulty walking", "Difficulty with stairs", "Difficulty lifting or carrying", "Difficulty with self-care", "Reduced function in daily activities", "Reduced work capacity", "Reduced exercise tolerance", "Limited participation in sport or leisure", "Sleep disturbance", "Fear of movement"]], ["Sports", ["Pain during sport", "Reduced sport performance", "Loss of speed or power", "Poor landing or jumping control", "Poor change-of-direction control", "Poor single-leg control", "Strength difference between the two sides", "Tight hamstrings or calves", "Muscle strain", "Tendon pain with load", "Joint gives way when cutting or pivoting", "Fear of re-injury", "Cannot train as before", "Cannot return to play", "Repeated injuries", "Overuse symptoms", "Poor sport technique"]], ["Paediatric", ["Delayed motor milestones", "Delayed fine motor skills", "Delayed speech or language", "Low muscle tone (floppy)", "High muscle tone (stiff)", "Poor head or trunk control", "Poor balance for age", "Toe walking", "In-toeing or abnormal gait", "Knock knees (genu valgum)", "Bow legs (genu varum)", "Flat feet", "Poor coordination for age", "Weakness compared with peers", "Reduced endurance or stamina", "Joint tightness or contractures", "Hypermobile joints", "Scoliosis or postural deformity", "Frequent falls or clumsiness", "Difficulty with feeding", "Difficulty with dressing", "Behavioural or sensory sensitivity affecting therapy", "Reduced participation in school or play", "Pain affecting play or sleep", "Difficulty keeping up with other children in play", "Needs help beyond what is expected for age", "Parents are worried about development"]], ["Neurological", ["Spasticity or stiffness", "Low muscle tone (flaccid)", "Weakness on one side", "Poor motor control", "Poor trunk control", "Foot drop", "Poor coordination (ataxia)", "Reduced sensation", "Neglect of one side", "Poor balance reactions", "Difficulty with transfers", "Dependent for daily activities", "Contracture risk", "Painful or subluxed shoulder", "Pressure sore risk", "Tremor", "Fatigue limits therapy", "Memory or thinking difficulty affects therapy"]], ["Cardiopulmonary", ["Breathlessness on exertion", "Poor exercise capacity (tires quickly)", "Reduced chest expansion", "Retained secretions or weak cough", "Wheeze", "Abnormal breathing pattern", "Low oxygen saturation", "Chest tightness on effort (refer)", "Swollen ankles or legs", "Deconditioning after illness or bed rest", "Cannot walk far or climb stairs without stopping", "Poor posture limiting breathing"]], ["Geriatric", ["Falls or fear of falling", "Unsteady on feet", "Reduced mobility", "Muscle weakness from ageing", "Slow walking speed", "Difficulty rising from a chair", "Frailty", "Chronic pain", "Joint stiffness from ageing", "Memory or thinking difficulty", "Poor vision or hearing affecting safety", "Home hazards", "Needs help with daily activities", "Social isolation", "Takes many medicines", "Poor sleep", "Osteoporosis or fracture risk"]], ["Gynaecological and obstetric", ["Pelvic girdle pain", "Low back pain in pregnancy", "Abdominal muscle separation (diastasis recti)", "Urinary leakage on effort (stress)", "Urgency or urge leakage", "Pelvic organ prolapse symptoms", "Pelvic floor weakness", "Pelvic floor tightness or pain", "Painful intercourse", "Scar pain or tightness after a caesarean", "Swollen legs or hands in pregnancy", "Cramps in pregnancy", "Wrist or hand symptoms in pregnancy", "Back or neck pain from feeding or carrying the baby", "Poor posture in pregnancy", "Straining with constipation"]]],
 "PROBLEM_LIST": ["Pain", "Reduced range of motion", "Muscle weakness", "Muscle atrophy", "Muscle spasm or tightness", "Joint stiffness", "Swelling", "Instability", "Poor posture", "Poor balance", "Poor proprioception", "Poor muscle control", "Reduced endurance", "Nerve irritation (tingling or numbness)", "Falls risk", "Altered gait", "Difficulty walking", "Difficulty with stairs", "Difficulty lifting or carrying", "Difficulty with self-care", "Reduced function in daily activities", "Reduced work capacity", "Reduced exercise tolerance", "Limited participation in sport or leisure", "Sleep disturbance", "Fear of movement"],
 "CONTRIBUTING_GROUPS": [["Orthopaedic and general", ["Poor sleeping position", "Unsuitable pillow position or height", "Unsuitable mattress", "Poor posture", "Prolonged sitting", "Prolonged standing", "Poor work-station set-up (chair or desk height)", "Long mobile phone or computer use", "Repetitive or heavy work", "Poor lifting technique", "Carrying a heavy bag", "Sudden increase in activity", "Poor training or sports technique", "Sedentary lifestyle", "Lack of exercise", "Poor ergonomics", "Reduced flexibility", "Muscle weakness", "Poor core stability", "Previous injury", "Leg length difference", "Unsuitable footwear", "Overweight", "Smoking", "Age-related change", "Pregnancy", "Stress", "Poor nutrition"]], ["Sports", ["Sudden increase in training load", "Too little recovery or rest", "Poor warm-up or cool-down", "Poor technique", "Unsuitable shoes or equipment", "Hard or uneven playing surface", "Earlier injury not fully rehabilitated", "Returned to sport too early", "Muscle imbalance", "Poor control when tired", "Playing through pain", "Not enough food or water for training", "Packed competition schedule"]], ["Paediatric", ["Premature birth or low birth weight", "Birth complications", "Delayed or missed milestones", "Little tummy time or floor play", "Long time in walkers or carriers", "Muscle tone problem", "Family history of a condition", "Growth spurt", "Heavy school bag", "Long screen time or sitting", "Excess weight", "Poor footwear", "Limited play or sport", "Recent illness or hospital stay"]], ["Neurological", ["Stroke or brain injury", "Spinal cord injury", "Progressive condition (for example Parkinson or MS)", "Long hospital stay or bed rest", "Poor positioning in bed or chair", "Limited rehabilitation so far", "Shoulder handled without support", "Fear of falling", "Poor sleep or fatigue", "Low mood", "Vision or memory problems", "Lives alone or little help at home"]], ["Cardiopulmonary", ["Smoking or smoke exposure", "Cooking smoke or dust at work", "Heart disease", "Chronic lung disease (for example COPD or asthma)", "Recent infection or surgery", "Long bed rest or ICU stay", "Low fitness", "Weak breathing muscles or poor posture", "Stress or anxiety", "Medicines that slow the heart rate", "Cold or polluted air"]], ["Geriatric", ["Previous falls", "Poor vision", "Poor hearing", "Dizziness on standing", "Takes many medicines", "Poor nutrition or weight loss", "Inactive lifestyle", "Joint or foot problems", "Poorly fitting footwear", "Loose rugs or poor lighting at home", "Living alone", "Memory problems", "Low mood or loneliness", "Alcohol use"]], ["Gynaecological and obstetric", ["Late pregnancy (weight and hormones)", "Previous pregnancies or a long labour", "Large baby or twin pregnancy", "Instrumental delivery or a tear", "Caesarean section", "Lifting or carrying the baby or an older child", "Poor feeding position", "Chronic cough or constipation", "Menopause", "Earlier pelvic or back pain", "Long periods on the feet", "Weak core before pregnancy", "Pelvic surgery"]]],
 "CONTRIBUTING_FACTORS": ["Poor sleeping position", "Unsuitable pillow position or height", "Unsuitable mattress", "Poor posture", "Prolonged sitting", "Prolonged standing", "Poor work-station set-up (chair or desk height)", "Long mobile phone or computer use", "Repetitive or heavy work", "Poor lifting technique", "Carrying a heavy bag", "Sudden increase in activity", "Poor training or sports technique", "Sedentary lifestyle", "Lack of exercise", "Poor ergonomics", "Reduced flexibility", "Muscle weakness", "Poor core stability", "Previous injury", "Leg length difference", "Unsuitable footwear", "Overweight", "Smoking", "Age-related change", "Pregnancy", "Stress", "Poor nutrition"],
 "POSTURE_SECTIONS": [["Cervical", ["Forward head posture", "Head tilt", "Loss of cervical lordosis"]], ["Shoulder", ["Rounded (protracted) shoulders", "Retracted shoulders", "Uneven shoulder height", "Winging of the scapula"]], ["Thoracic", ["Kyphosis (increased thoracic curve)", "Scoliosis"]], ["Lumbar", ["Hyperlordosis (increased lumbar curve)", "Flat back (reduced lordosis)", "Lateral shift"]], ["Sacral", ["Flat sacrum", "Increased sacral tilt"]], ["Pelvis", ["Anterior pelvic tilt", "Posterior pelvic tilt", "Pelvic obliquity (uneven pelvis)"]], ["Knee", ["Genu valgum (knock knees)", "Genu varum (bow legs)", "Genu recurvatum (knee hyperextension)"]], ["Foot", ["Flat foot (pes planus)", "High arch (pes cavus)"]], ["General", ["Antalgic or guarded posture", "Normal posture"]]],
 "AGGRAVATING_FACTORS": ["High intensity activity", "Mild intensity activity", "Prolonged sitting", "Prolonged standing", "Lying down or at night", "Lying on the affected side", "First movement in the morning", "Sitting to standing", "Bending forward (flexion)", "Bending backward (extension)", "Side bending", "Twisting or rotation", "Turning the head", "Looking up", "Looking down", "Overhead activity", "Reaching forward", "Rolling over in bed", "Walking", "Stairs or slopes", "Squatting or kneeling", "Lifting", "Carrying", "Pushing or pulling", "Running or jumping", "Driving", "Computer work or typing", "Gripping", "Cold weather", "Coughing or sneezing", "Stress"],
 "RELIEVING_FACTORS": ["Rest", "Lying down", "Lying with the knees bent", "Sitting", "Standing", "Changing position", "Bending forward (flexion)", "Bending backward (extension)", "Walking or gentle movement", "Exercise or stretching", "Heat", "Cold", "Massage", "Medication", "Support or brace"],
 "PAIN_SPREAD": ["Localized", "Diffused"],
 "FUNCTIONAL_LIMIT_LEVELS": ["Mild", "Moderate", "Severe", "Unable"],
 "FUNCTIONAL_LIMITS": {
  "general": [["Any condition", ["Sleep disturbed by pain", "Walking tolerance reduced", "Difficulty on stairs or slopes", "Needs help with household tasks", "Cannot do the usual job", "Stopped sport, exercise or social activities"]]],
  "lbp": [
   ["Sitting and posture", ["Cannot sit for long", "Cannot stand for long", "Pain or stiffness on getting up after sitting", "Cannot lie flat or on one side", "Pain on turning over or getting out of bed"]],
   ["Bending and lifting", ["Cannot bend forward (face washing, shoes, picking up from the floor, low toilet)", "Cannot lift or carry (child, bag, bucket, shopping)", "Cannot work bent forward (farming, gardening, squatting)"]],
   ["Walking and mobility", ["Difficulty getting in and out of a car or onto a motorbike", "Needs a stick or support", "Limping"]],
   ["Self-care and family", ["Difficulty dressing (lower body, socks, shoes)", "Difficulty washing or toileting", "Cannot lift or play with children", "Sexual activity affected"]]],
  "knee": [
   ["Walking and stairs", ["Needs a stick or support", "Limping", "Cannot stand for long", "Difficulty getting in and out of a car or onto a motorbike"]],
   ["Bending and squatting", ["Cannot squat or kneel (floor sitting, prayer, toilet)", "Difficulty getting up from a chair or low seat", "Knee gives way or locks"]],
   ["Work and sport", ["Cannot run, jump or play sport", "Cannot carry loads or climb slopes"]]],
  "neck": [
   ["Neck movement", ["Cannot turn the head (checking traffic, looking over the shoulder)", "Cannot look up (shelves) or down (reading, phone)", "Stiff neck on waking", "Cannot hold the head up for long"]],
   ["Work and daily tasks", ["Cannot work at a desk or computer for long", "Cannot read or use a phone for long", "Cannot drive (turning the head, reversing)", "Difficulty carrying a bag or load on the shoulders or head", "Difficulty washing hair or pulling a top over the head"]],
   ["Sleep and symptoms", ["Cannot find a comfortable sleeping position", "Arm pain, numbness or tingling limits tasks", "Headache limits activities"]]],
  "shoulder": [
   ["Reaching", ["Cannot reach overhead (shelves, hair, hanging clothes)", "Cannot reach behind the back (dressing, toileting)", "Cannot reach out to the side or in front", "Cannot lift or carry (child, bag, bucket, shopping)"]],
   ["Sleep and self-care", ["Cannot lie on the affected side", "Difficulty dressing (sleeves, putting on a top)", "Difficulty washing or combing hair"]],
   ["Work and sport", ["Cannot push, pull or use tools", "Cannot drive (steering)", "Cannot throw, swim or lift weights"]]],
  "hip": [
   ["Walking", ["Limping", "Needs a stick or support", "Cannot stand for long"]],
   ["Position changes", ["Difficulty getting up from a chair or low seat", "Difficulty getting on and off the toilet", "Difficulty getting in and out of a car or onto a motorbike", "Difficulty getting in and out of bed or the bath", "Cannot sit cross-legged or squat (floor sitting, toilet)"]],
   ["Self-care and leisure", ["Difficulty putting on socks and shoes", "Cannot lie on the affected side", "Sexual activity affected"]]],
  "neuro": [
   ["Walking and balance", ["Cannot walk without help or an aid", "Cannot stand without support", "Difficulty walking outdoors or on uneven ground", "Falls or feels unsteady", "Cannot walk long distances"]],
   ["Moving about", ["Difficulty rolling or moving in bed", "Difficulty getting in and out of bed", "Difficulty getting up from a chair or low seat", "Difficulty getting on and off the toilet", "Difficulty getting in and out of a car"]],
   ["Arm and hand", ["Cannot reach or lift the affected arm", "Cannot grip or hold objects", "Difficulty with buttons, zips or writing", "Difficulty feeding (cup, spoon)"]],
   ["Self-care and daily life", ["Difficulty dressing", "Difficulty washing or bathing", "Difficulty toileting", "Stiffness or spasms limit movement", "Tiredness limits activity", "Cannot do the usual household tasks or work"]]],
  "paediatric": [
   ["Movement and play", ["Cannot sit without support (for the age)", "Cannot crawl / walk / run as expected for the age", "Difficulty climbing stairs or playground equipment", "Difficulty keeping up with other children", "Falls often"]],
   ["ADL - Dressing", ["Cannot dress or undress without help", "Difficulty with buttons / zips / fastenings", "Difficulty putting on shoes and socks"]],
   ["ADL - Feeding", ["Cannot feed independently", "Difficulty using a spoon or fork", "Difficulty drinking from a cup", "Difficulty chewing or swallowing"]],
   ["ADL - Toileting", ["Cannot use the toilet without help", "Not yet toilet trained for the age", "Difficulty with toilet hygiene (wiping)", "Accidents in the day or at night"]],
   ["ADL - Bathing and grooming", ["Cannot bathe or shower without help", "Difficulty washing or drying", "Difficulty brushing teeth or hair"]],
   ["IADL - School and community", ["Cannot join in school sports or play", "Cannot walk to school", "Tires quickly", "Difficulty holding a pencil / crayon / scissors", "Difficulty sitting at a desk for school work", "Difficulty using public transport or crossing roads safely for the age"]]],
  "cardiopulmonary": [
   ["Breathing and exertion", ["Breathless at rest", "Breathless on dressing or washing", "Breathless walking on the flat", "Breathless climbing a flight of stairs", "Cannot talk while walking"]],
   ["Daily life", ["Cannot do the usual household tasks", "Difficulty carrying shopping or bags", "Needs to rest often", "Sleeps propped up or wakes breathless", "Cough disturbs sleep or daily life"]],
   ["Work and activity", ["Cannot do the usual job", "Cannot walk long distances", "Cannot exercise or play sport"]]],
  "geriatric": [
   ["Mobility and balance", ["Falls or fear of falling", "Needs a stick, frame or support", "Difficulty walking outdoors or on uneven ground", "Cannot walk to the shops or neighbours", "Difficulty with kerbs or uneven steps"]],
   ["Getting up and about", ["Difficulty getting up from a chair or low seat", "Difficulty getting on and off the toilet", "Difficulty getting in and out of bed", "Difficulty getting in and out of a car or bus"]],
   ["Daily life", ["Difficulty dressing", "Difficulty washing or bathing", "Needs help with cooking or housework", "Needs help with shopping or medicines", "Stopped social activities"]]],
  "womens_health": [
   ["Pelvic floor", ["Leaks urine when coughing, sneezing or lifting", "Cannot reach the toilet in time", "Heaviness or a bulge in the vagina on standing", "Painful intercourse", "Cannot exercise or run without leaking"]],
   ["Pregnancy and after the birth", ["Difficulty walking or climbing stairs because of pelvic pain", "Difficulty turning over in bed", "Difficulty getting in and out of a car or bath", "Cannot stand or sit for long", "Difficulty lifting or carrying the baby", "Back or neck pain when feeding the baby"]],
   ["Sleep and daily life", ["Cannot find a comfortable sleeping position", "Cannot do the usual household tasks"]]],
  "sports": [
   ["Training and play", ["Cannot train at the usual level", "Cannot play matches or compete", "Cannot run at speed", "Cannot sprint or accelerate", "Cannot jump or land", "Cannot change direction or pivot", "Cannot kick, throw or hit with full power"]],
   ["Confidence and load", ["Fear of re-injury limits play", "Pain after training or the next day", "Cannot train for the usual time"]],
   ["Return to sport", ["Cannot do the sport-specific drills", "Not yet cleared to return to play"]]],
  "elbow": [
   ["Gripping and lifting", ["Cannot grip or shake hands without pain", "Cannot lift or carry (bag, kettle, shopping)", "Cannot turn a door handle or a key"]],
   ["Daily tasks", ["Difficulty combing hair or eating (bending the elbow)", "Cannot straighten the arm fully", "Difficulty with dressing or buttons"]],
   ["Work and sport", ["Cannot use tools, a hammer or a computer mouse for long", "Cannot throw, swing or play racket sports"]]],
  "wrist_hand": [
   ["Hand use", ["Cannot grip or hold a cup, pan or tools", "Cannot open jars, bottles or door handles", "Cannot pinch or hold a pen to write", "Difficulty with buttons, zips or tying laces"]],
   ["Wrist movement", ["Cannot bear weight on the hand (push up from a chair)", "Cannot twist the wrist (wringing clothes, turning a key)"]],
   ["Symptoms and work", ["Night numbness or tingling wakes the patient", "Cannot type or use a phone for long", "Cannot do the usual job with the hands"]]],
  "ankle_foot": [
   ["Standing and walking", ["Pain on the first steps in the morning", "Cannot stand for long", "Difficulty on uneven ground or slopes", "Cannot wear usual shoes or footwear"]],
   ["Stability and sport", ["Ankle gives way or rolls", "Cannot run, jump or play sport", "Needs a stick or support"]]]
 },
 "PATTERN_24H": ["Insidious", "Continuous", "Intermittent", "More in morning", "More in evening", "More in night"],
 "MEDICAL_CONDITIONS": ["Hypertension", "Hypotension", "Hyperglycemia", "Hypoglycemia", "Hypothyroidism", "Hyperthyroidism"],
 "GAIT_PATTERNS": ["Normal", "Antalgic", "Trendelenburg", "Steppage (foot drop)", "Ataxic", "Spastic / scissoring", "Waddling", "Festinating / shuffling", "Circumduction", "Vaulting", "Crouch"],
 "EDEMA_TYPES": ["Absent", "Pitting", "Non-pitting", "Localised", "Generalised"],
 "TEMPERATURE": ["Normal", "Warm", "Cold"],
 "TENDERNESS": ["Grade 1", "Grade 2", "Grade 3"],
 "TISSUE_TEXTURE": ["Dry and scaly", "Normal", "Moist", "Thickened", "Shiny / tight"],
 "LIMB_LENGTH": ["None", "Right shorter", "Left shorter"],
 "REFLEXES": ["Biceps (C5-6)", "Brachioradialis (C5-6)", "Triceps (C7)", "Patellar (L3-4)", "Medial hamstring (L5)", "Achilles (S1-2)", "Plantar response (Babinski)", "Hoffmann"],
 "REFLEX_GRADES": ["0 absent", "1+ reduced", "2+ normal", "3+ brisk", "4+ clonus", "Flexor (normal)", "Extensor (Babinski positive)", "Negative (normal)", "Positive"],
 "DERMATOMES": ["C2", "C3", "C4", "C5", "C6", "C7", "C8", "T1", "T4", "T10", "T12", "L1", "L2", "L3", "L4", "L5", "S1", "S2", "S3-5"],
 "SENSATION": ["normal", "reduced", "absent", "increased", "tingling"],
 "MYOTOMES": ["C1-2 neck flexion", "C3 neck side flexion", "C4 shoulder elevation", "C5 shoulder abduction", "C6 elbow flexion / wrist extension", "C7 elbow extension / wrist flexion", "C8 thumb extension", "T1 finger abduction", "L2 hip flexion", "L3 knee extension", "L4 ankle dorsiflexion", "L5 great toe extension", "S1 ankle plantarflexion / hip extension", "S2 knee flexion"],
 "PELVIS_SACRUM_TESTS": ["SI distraction", "SI compression", "Thigh thrust (posterior shear)", "Sacral thrust", "Gaenslen", "FABER / Patrick", "Standing flexion test", "Sitting flexion test", "Stork / Gillet test", "Active SLR (pelvic stability)", "Seated flexion test (sacrum)", "Spring test (sacrum)", "Sphinx test", "Backward bending test", "Supine to sit (long sitting) test", "Prone leg length", "Yeoman's", "Piriformis test", "Pubic symphysis palpation / tenderness"],
 "RED_FLAGS": [
  [
   "night_pain",
   "Constant / night pain unrelieved by rest"
  ],
  [
   "weight_loss",
   "Unexplained weight loss"
  ],
  [
   "fever",
   "Fever or feeling unwell"
  ],
  [
   "cancer_history",
   "History of cancer"
  ],
  [
   "trauma",
   "Significant recent trauma"
  ],
  [
   "bladder_bowel",
   "Bladder / bowel change"
  ],
  [
   "saddle",
   "Saddle numbness"
  ],
  [
   "neuro_deficit",
   "Progressive neurological deficit"
  ],
  [
   "cardio",
   "Chest pain / breathlessness / dizziness"
  ],
  [
   "steroids",
   "Long-term steroid use"
  ],
  [
   "osteoporosis",
   "Osteoporosis / fragility"
  ],
  [
   "dvt",
   "Calf swelling / suspected DVT"
  ],
  [
   "carotid_dysfunction",
   "Carotid artery dysfunction"
  ],
  [
   "foot_drop",
   "Foot drop"
  ]
 ],
 "ROM_MOVEMENTS": [
  "Cervical flexion",
  "Cervical extension",
  "Cervical rotation",
  "Cervical side flexion",
  "Thoracic rotation",
  "Lumbar flexion",
  "Lumbar extension",
  "Lumbar side flexion",
  "Shoulder flexion",
  "Shoulder abduction",
  "Shoulder external rotation",
  "Shoulder internal rotation",
  "Elbow flexion",
  "Elbow extension",
  "Forearm supination",
  "Forearm pronation",
  "Wrist flexion",
  "Wrist extension",
  "Hip flexion",
  "Hip extension",
  "Hip abduction",
  "Hip internal rotation",
  "Hip external rotation",
  "Knee flexion",
  "Knee extension",
  "Ankle dorsiflexion",
  "Ankle plantarflexion",
  "Ankle inversion",
  "Ankle eversion"
 ],
 "ICD10": [["M54.5", "Low back pain"], ["M54.4", "Lumbago with sciatica"], ["M54.3", "Sciatica"], ["M54.2", "Cervicalgia (neck pain)"], ["M54.1", "Radiculopathy"], ["M54.6", "Pain in thoracic spine"], ["M54.8", "Other dorsalgia"], ["M54.9", "Dorsalgia, unspecified"], ["M51.1", "Lumbar and other disc disorders with radiculopathy"], ["M51.2", "Other specified intervertebral disc displacement"], ["M50.1", "Cervical disc disorder with radiculopathy"], ["M50.2", "Other cervical disc displacement"], ["M47.2", "Other spondylosis with radiculopathy"], ["M47.8", "Other spondylosis"], ["M47.9", "Spondylosis, unspecified"], ["M48.0", "Spinal stenosis"], ["M43.1", "Spondylolisthesis"], ["M53.2", "Spinal instabilities"], ["M53.3", "Sacrococcygeal disorders"], ["M46.1", "Sacroiliitis"], ["M41.9", "Scoliosis, unspecified"], ["M40.2", "Other and unspecified kyphosis"], ["M99.0", "Segmental and somatic dysfunction"], ["S33.5", "Sprain of ligaments of lumbar spine"], ["S13.4", "Sprain of ligaments of cervical spine"], ["S39.0", "Injury of muscle and tendon of lower back and pelvis"], ["M75.0", "Adhesive capsulitis of shoulder (frozen shoulder)"], ["M75.1", "Rotator cuff syndrome"], ["M75.2", "Bicipital tendinitis"], ["M75.3", "Calcific tendinitis of shoulder"], ["M75.4", "Impingement syndrome of shoulder"], ["M75.5", "Bursitis of shoulder"], ["S43.4", "Sprain of shoulder joint"], ["S43.0", "Dislocation of shoulder joint"], ["M25.51", "Pain in shoulder"], ["M77.0", "Medial epicondylitis"], ["M77.1", "Lateral epicondylitis (tennis elbow)"], ["G56.0", "Carpal tunnel syndrome"], ["M65.4", "De Quervain tenosynovitis"], ["M65.3", "Trigger finger"], ["M16.1", "Primary osteoarthritis of hip, unilateral"], ["M16.9", "Osteoarthritis of hip, unspecified"], ["M25.55", "Pain in hip"], ["M70.6", "Trochanteric bursitis"], ["M17.0", "Primary osteoarthritis of knee, bilateral"], ["M17.1", "Primary osteoarthritis of knee, unilateral"], ["M17.9", "Osteoarthritis of knee, unspecified"], ["M25.56", "Pain in knee"], ["M22.2", "Patellofemoral disorders"], ["M22.4", "Chondromalacia patellae"], ["M23.2", "Meniscus derangement due to old tear"], ["M23.3", "Other meniscus derangements"], ["S83.2", "Tear of meniscus, current"], ["S83.4", "Sprain of collateral ligament of knee"], ["S83.5", "Sprain of cruciate ligament of knee"], ["M76.3", "Iliotibial band syndrome"], ["M76.5", "Patellar tendinitis"], ["S93.4", "Sprain and strain of ankle"], ["M76.6", "Achilles tendinitis"], ["S86.0", "Injury of Achilles tendon"], ["M72.2", "Plantar fasciitis"], ["M21.4", "Flat foot (pes planus)"], ["M20.1", "Hallux valgus"], ["M25.57", "Pain in ankle and joints of foot"], ["M79.1", "Myalgia"], ["M79.7", "Fibromyalgia"], ["M62.4", "Contracture of muscle"], ["M62.8", "Other specified muscle disorders"], ["M79.6", "Pain in limb"], ["M25.6", "Stiffness of joint"], ["M25.3", "Other instability of joint"], ["M25.4", "Effusion of joint"], ["M19.9", "Arthrosis, unspecified"], ["M81.9", "Osteoporosis, unspecified"], ["I63.9", "Cerebral infarction (stroke), unspecified"], ["G81.9", "Hemiplegia, unspecified"], ["G35", "Multiple sclerosis"], ["G20", "Parkinson disease"], ["G51.0", "Bell palsy"], ["R26.8", "Other abnormalities of gait and mobility"], ["R52.2", "Other chronic pain"], ["R52.9", "Pain, unspecified"]],
 "EDEMA_KINDS": ["None", "Pitting", "Non-pitting", "Joint effusion"],
 "EDEMA_GRADES": ["Trace", "1+", "2+", "3+", "4+"],
 "TEMP_COMPARED": ["Normal", "Warm", "Hot", "Cool"],
 "SWELLING_SITES": ["Neck", "Shoulder", "Elbow", "Wrist", "Hand", "Lumbar region", "Hip", "Thigh", "Knee", "Calf", "Ankle", "Foot"],
 "ROM_PAIN": ["No pain", "Pain at end range", "Pain through the range", "Painful arc", "Pain stops the movement"],
 "ROM_TYPE": ["Active", "Passive"],
 "END_FEEL": ["Firm", "Soft", "Hard", "Empty", "Spasm", "Springy block", "Capsular"],
 "MUSCLE_GROUPS": ["Neck flexors", "Neck extensors", "Neck side flexors", "Neck rotators", "Scapular retractors", "Scapular protractors", "Scapular elevators", "Scapular depressors", "Shoulder flexors", "Shoulder extensors", "Shoulder abductors", "Shoulder adductors", "Shoulder internal rotators", "Shoulder external rotators", "Elbow flexors", "Elbow extensors", "Forearm supinators", "Forearm pronators", "Wrist flexors", "Wrist extensors", "Finger flexors (grip)", "Finger extensors", "Thumb extensors", "Trunk flexors", "Trunk extensors", "Trunk side flexors", "Trunk rotators", "Hip flexors", "Hip extensors", "Hip abductors", "Hip adductors", "Hip internal rotators", "Hip external rotators", "Knee flexors", "Knee extensors", "Ankle dorsiflexors", "Ankle plantarflexors", "Ankle invertors", "Ankle evertors", "Great toe extensors", "Great toe flexors"],
 "MUSCLES": [
  "Deltoid",
  "Supraspinatus",
  "Infraspinatus",
  "Biceps",
  "Triceps",
  "Wrist extensors",
  "Wrist flexors",
  "Grip",
  "Iliopsoas",
  "Gluteus maximus",
  "Gluteus medius",
  "Quadriceps",
  "Hamstrings",
  "Tibialis anterior",
  "Gastrocnemius / soleus",
  "Extensor hallucis longus",
  "Core / abdominals",
  "Neck flexors"
 ],
 "SIDES": [
  "",
  "Left",
  "Right",
  "Both"
 ],
 "TEST_RESULTS": [
  "positive",
  "negative",
  "inconclusive"
 ],
 "MANUAL_GRADES": [
  "0",
  "1",
  "2",
  "3",
  "3+",
  "4-",
  "4",
  "4+",
  "5"
 ],
 "PAIN_CHARACTERS": [
  "Sharp",
  "Dull ache",
  "Deep aching",
  "Burning",
  "Throbbing",
  "Tingling",
  "Numbness",
  "Stiffness",
  "Shooting"
 ],
 "SPECIAL_TESTS": [
  "Straight leg raise (SLR)",
  "Slump test",
  "Lasegue",
  "FABER / Patrick",
  "Thomas test",
  "Ober test",
  "Lachman",
  "Anterior drawer (knee)",
  "Posterior drawer",
  "McMurray",
  "Valgus stress (knee)",
  "Varus stress (knee)",
  "Anterior drawer (ankle)",
  "Talar tilt",
  "Neer impingement",
  "Hawkins-Kennedy",
  "Empty can / Jobe",
  "Drop arm",
  "Apprehension (shoulder)",
  "Speed test",
  "Spurling",
  "Cervical distraction",
  "ULTT median nerve",
  "Phalen",
  "Tinel",
  "Finkelstein",
  "Trendelenburg",
  "Romberg",
  "Berg balance (see Assessments)",
  "Timed Up and Go (see Assessments)"
 ],
 "MANUAL_THERAPY_TESTS": [
  "Pelvis palpation: Iliac crest height",
  "Pelvis palpation: ASIS (level)",
  "Pelvis palpation: PSIS (level)",
  "Pelvis palpation: Sacral base",
  "Pelvis palpation: Sacral sulcus depth",
  "Pelvis palpation: ILA (inferior lateral angle)",
  "Pelvis palpation: Ischial tuberosity",
  "Pelvis palpation: Pubic symphysis / tubercle",
  "Pelvis movement: Standing flexion test",
  "Pelvis movement: Sitting flexion test",
  "Pelvis movement: Stork / Gillet test",
  "Pelvis movement: Active SLR (pelvic stability)",
  "Pelvis alignment: Supine, medial malleoli / leg length",
  "Pelvis alignment: Supine to sit (long sitting) test",
  "Pelvis alignment: Prone leg length",
  "SI joint: Distraction",
  "SI joint: Compression",
  "SI joint: Thigh thrust",
  "SI joint: Sacral thrust",
  "SI joint: Gaenslen",
  "SI joint: FABER / Patrick",
  "Sacral torsion: Seated flexion test",
  "Sacral torsion: Spring test",
  "Sacral torsion: Sphinx test",
  "Sacral torsion: Backward bending test",
  "Sacral torsion: Diagnosis",
  "Lumbar segmental: PAIVM (central / unilateral PA, transverse)",
  "Lumbar segmental: PPIVM",
  "Lumbar segmental: Segmental end-feel",
  "Lumbar segmental: Spring test (spinous process)",
  "Lumbar segmental: Prone instability test",
  "Lumbar segmental: Passive lumbar extension test",
  "Lumbar segmental: Lumbar quadrant test",
  "Lumbar segmental: Kemp's test",
  "Facet joint: Mobility test (PA / unilateral PA)",
  "Facet joint: Segmental rotation / side-glide",
  "Thoracic and ribs: Thoracic rotation / extension mobility",
  "Thoracic and ribs: PAIVM (thoracic)",
  "Thoracic and ribs: Rib springing",
  "Thoracic and ribs: First rib mobility",
  "Cervical: PAIVM (central / unilateral PA)",
  "Cervical: PPIVM",
  "Cervical: Flexion-rotation test (C1-C2)",
  "Cervical: Cervical quadrant test",
  "Cervical: Alar ligament stress test",
  "Cervical: Sharp-Purser test",
  "Cervical: Cervical rotation lateral flexion test (first rib)",
  "Cervical: Vertebral artery screen (before manipulation)",
  "Cervical: Craniocervical flexion test",
  "Peripheral joint play: Glenohumeral glides",
  "Peripheral joint play: AC joint glide",
  "Peripheral joint play: Radiohumeral / ulnohumeral glide",
  "Peripheral joint play: Hip long-axis distraction",
  "Peripheral joint play: Hip scour test",
  "Peripheral joint play: Talocrural glide",
  "Peripheral joint play: Subtalar glide",
  "Neural mobilisation: ULNT 2 / 3 (median, radial, ulnar)",
  "Neural mobilisation: Prone knee bend (femoral nerve)",
  "Neural mobilisation: Slider / tensioner response"
 ],
 "MANUAL_THERAPY_RESULTS": [
  "positive",
  "negative",
  "normal",
  "level",
  "higher",
  "lower",
  "anterior",
  "posterior",
  "superior",
  "inferior",
  "hypomobile",
  "hypermobile",
  "painful",
  "restricted",
  "asymmetrical",
  "tender",
  "left-on-left torsion",
  "right-on-right torsion",
  "left-on-right torsion",
  "right-on-left torsion",
  "unilateral sacral flexion",
  "unilateral sacral extension",
  "anterior innominate rotation",
  "posterior innominate rotation",
  "upslip",
  "downslip",
  "inflare",
  "outflare",
  "grade I",
  "grade II",
  "grade III",
  "grade IV",
  "firm end-feel",
  "empty end-feel",
  "capsular end-feel"
 ],
 "MEASURES": [
  [
   "Pain at rest (VAS 0-10)",
   "/10"
  ],
  [
   "Pain on activity (VAS 0-10)",
   "/10"
  ],
  [
   "Range of motion",
   "°"
  ],
  [
   "Muscle strength (MMT 0-5)",
   "/5"
  ],
  [
   "Functional score",
   "%"
  ],
  [
   "Walking distance",
   "m"
  ]
 ],
 "ROM_UPPER": [["Shoulder", [["Shoulder flexion", 180], ["Shoulder extension", 60], ["Shoulder abduction", 180], ["Shoulder adduction", 50], ["Shoulder internal rotation", 70], ["Shoulder external rotation", 90], ["Shoulder horizontal abduction", 45], ["Shoulder horizontal adduction", 135]]], ["Elbow and forearm", [["Elbow flexion", 150], ["Elbow extension (0 = straight)", 0], ["Forearm pronation", 80], ["Forearm supination", 80]]], ["Wrist", [["Wrist flexion", 80], ["Wrist extension", 70], ["Wrist radial deviation", 20], ["Wrist ulnar deviation", 30]]], ["Thumb", [["Thumb CMC flexion", 15], ["Thumb CMC extension", 20], ["Thumb palmar abduction", 70], ["Thumb MCP flexion", 50], ["Thumb IP flexion", 80], ["Thumb IP extension", 10]]], ["Fingers", [["Finger MCP flexion", 90], ["Finger MCP extension", 45], ["Finger MCP abduction", 20], ["Finger PIP flexion", 100], ["Finger DIP flexion", 80], ["Finger DIP extension", 10]]]],
 "ROM_LOWER": [["Hip", [["Hip flexion", 120], ["Hip extension", 20], ["Hip abduction", 45], ["Hip adduction", 30], ["Hip internal rotation", 45], ["Hip external rotation", 45]]], ["Knee", [["Knee flexion", 135], ["Knee extension (0 = straight)", 0], ["Knee internal rotation (tibial)", 10], ["Knee external rotation (tibial)", 10]]], ["Ankle and foot", [["Ankle dorsiflexion", 20], ["Ankle plantarflexion", 50], ["Ankle inversion", 35], ["Ankle eversion", 15]]], ["Toes", [["Great toe MTP flexion", 45], ["Great toe MTP extension", 70], ["Great toe IP flexion", 90], ["Toe MTP flexion", 40], ["Toe MTP extension", 40]]]],
 "ROM_LENGTH_TESTS": [["Straight leg raise (SLR)", 80, "°"], ["Popliteal angle (0 = knee straight)", 0, "°"], ["Thomas test: hip flexor length (0 = thigh flat)", 0, "°"], ["Ober's test: ITB length (hip adduction)", 10, "°"]],
 "ROM_HAND_FUNCTION": [["Finger total active motion (TAM)",260,"°"],["Fingertip-to-palm distance",0,"cm"]]
};
