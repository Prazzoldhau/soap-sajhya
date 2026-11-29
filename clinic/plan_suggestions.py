"""What the Plan tab offers for each reason for the visit: outcome measures from the scale library and
a few starting goals. Ported from the desktop app's PlanSuggestions.cs - draft starting points, not
guideline rules; the therapist chooses what to add and can edit everything."""

from . import scales

BY_REASON = {
    "lbp": (["nprs", "odi", "rmdq"], [
        ("Pain 3/10 or less during daily activities", "4 weeks"), ("Walk 30 minutes without increased back or leg pain", "6 weeks"), ("Return to usual work and household tasks", "8 weeks"),
    ]),
    "knee": (["nprs", "koos-pain", "koos-adl", "sts30", "tug"], [
        ("Pain 3/10 or less when walking", "4 weeks"), ("Climb a flight of stairs with minimal pain", "6 weeks"), ("Quadriceps strength improved by one manual muscle test grade", "6 weeks"),
    ]),
    "neck": (["nprs", "ndi"], [
        ("Pain 3/10 or less when turning the head", "4 weeks"), ("Turn the head to both sides far enough to check traffic", "4 weeks"), ("Work at a desk for one hour without symptoms", "6 weeks"),
    ]),
    "shoulder": (["nprs", "spadi", "quickdash"], [
        ("Reach overhead with pain 3/10 or less", "6 weeks"), ("Sleep on the affected side without waking with pain", "4 weeks"), ("Lift a light object to shoulder height", "6 weeks"),
    ]),
    "hip": (["nprs", "lefs", "sts30", "tug"], [
        ("Walk 20 minutes without groin or hip pain", "6 weeks"), ("Rise from a chair without using the hands", "4 weeks"), ("Stand on one leg for 30 seconds", "8 weeks"),
    ]),
    "ankle_foot": (["nprs", "lefs"], [
        ("Walk 30 minutes without pain or swelling", "4 weeks"), ("Stand on the affected leg for 30 seconds with the eyes open", "4 weeks"), ("Return to usual sport or work without the ankle giving way", "8 weeks"),
    ]),
    "elbow": (["nprs", "quickdash"], [
        ("Pain 3/10 or less when gripping or lifting", "4 weeks"), ("Carry a bag or shopping without elbow pain", "6 weeks"), ("Return to usual work or sport tasks", "8 weeks"),
    ]),
    "wrist_hand": (["nprs", "quickdash"], [
        ("Pain 3/10 or less during hand use", "4 weeks"), ("Grip and open a jar or door handle without pain", "6 weeks"), ("Type or write for 30 minutes without symptoms", "6 weeks"),
    ]),
    "paediatric": (["gmfcs", "milestones", "pbs"], [
        ("Parents do the home play programme every day", "2 weeks"), ("Reach the next gross motor milestone for age", "12 weeks"), ("Walk or move around indoors with less help", "8 weeks"),
    ]),
    "cardiopulmonary": (["sixmwt", "borg", "stairclimb"], [
        ("Clear secretions independently with the breathing technique", "2 weeks"), ("Walk 10 minutes without stopping", "4 weeks"), ("Breathlessness (Borg) 3 out of 10 or less on the usual walk", "6 weeks"),
    ]),
    "geriatric": (["tug", "sts30", "berg", "functional-reach", "grip"], [
        ("Timed Up and Go under 12 seconds", "8 weeks"), ("Rise from a chair without using the hands", "6 weeks"), ("No falls in the next three months", "12 weeks"),
    ]),
    "womens_health": (["nprs"], [
        ("Pelvic pain 3/10 or less when walking or turning in bed", "4 weeks"), ("Hold a pelvic floor contraction for 10 seconds", "6 weeks"), ("No urine leakage when coughing or lifting", "8 weeks"),
    ]),
    "sports": (["nprs", "koos-sport", "lefs", "quickdash", "borg"], [
        ("Train at the usual level without pain", "6 weeks"), ("Sport-specific drills (running, jumping, cutting) without pain or giving way", "8 weeks"), ("Return to full training and play, once cleared", "12 weeks"),
    ]),
    "neuro": (["berg", "tug", "barthel", "mrs"], [
        ("Transfer safely without help", "4 weeks"), ("Walk 10 metres with or without an aid", "6 weeks"),
    ]),
}


def describe(reason_code):
    scale_codes, goals = BY_REASON.get(reason_code, ([], []))
    measures = []
    for code in scale_codes:
        sc = scales.find(code)
        measures.append({"code": code, "name": sc["name"] if sc else code, "abbreviation": sc["abbreviation"] if sc else code, "unit": sc.get("unit", "") if sc else ""})
    return {"measures": measures, "goals": [{"goal": g, "timeframe": t} for g, t in goals]}
