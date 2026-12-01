"""Patients, SOAP notes and the dashboard - ported from the desktop app's ClinicData.cs. The rules that
protect the record live here, not in the screens: a finalised note cannot be edited (only a dated
addendum can be added)."""

import datetime as dt
import uuid

from . import scales, store
from .visit_reasons import normalise as normalise_reasons

PATIENT_KIND = "patient"
NOTE_KIND = "soap"
ASSESSMENT_KIND = "assessment"
PLAN_KIND = "plan"
SEQUENCE_ID = "patient-sequence"
CONTENT_FIELDS = ["chiefComplaint", "history", "observation", "impression", "treatmentToday"]


class ClinicalError(Exception):
    """A problem the user should be told about in plain words (same role as the desktop app's VaultException)."""


def _now():
    return dt.datetime.now(dt.timezone.utc).isoformat()


def _text(d, key):
    v = d.get(key, "")
    return v.strip() if isinstance(v, str) else (v or "")


def _load(id, kind):
    data = store.get(id, kind)
    if data is None:
        raise ClinicalError("That record was not found.")
    return data


def _owned_id(base):
    # "letterhead" and "patient-sequence" are fixed ids, one per clinic: every clinic's own copy needs
    # its own row, so the owner (set once per request by the bridge view) has to be part of the id -
    # two clinics' rows can't both be the literal id "letterhead", since id is the database's own
    # primary key, shared by the whole table regardless of owner.
    return f"{base}:{store.current_owner()}"


def _next_patient_code():
    seq_id = _owned_id(SEQUENCE_ID)
    seq = store.get(seq_id) or {"n": 0}
    n = seq.get("n", 0) + 1
    store.put("meta", None, {"n": n}, seq_id)
    return f"P-{n:04d}"


def _public_patient(data, id):
    p = dict(data)
    p.pop("name", None)  # no demographic data is collected at all; the code is the only identifier
    p["id"] = id
    return p


# ------------------------------------------------------------------ dashboard

def dashboard():
    today = dt.date.today()
    month_start = today.replace(day=1).isoformat()
    since_30 = (today - dt.timedelta(days=30)).isoformat()

    patients = {d.id: d.data for d in store.list_kind(PATIENT_KIND)}

    def who(pid):
        p = patients.get(pid)
        return {"patientId": pid, "patientCode": p.get("code", "") if p else ""}

    notes = store.list_kind(NOTE_KIND)
    drafts = sorted([n for n in notes if n.data.get("status") != "final"], key=lambda n: n.updated_at)
    recent = sorted(notes, key=lambda n: n.updated_at, reverse=True)[:8]

    def note_row(n):
        row = who(n.data.get("patientId"))
        row["id"] = n.id
        row["noteDate"] = n.data.get("noteDate", "")
        row["status"] = n.data.get("status", "")
        row["summary"] = (n.data.get("fields") or {}).get("chiefComplaint", "")
        return row

    plans = [d.data for d in store.list_kind("plan")]
    assessments = [d.data for d in store.list_kind(ASSESSMENT_KIND)]

    return {
        "patients": len(patients),
        "notesThisMonth": sum(1 for n in notes if n.data.get("noteDate", "") >= month_start),
        "draftNotes": len(drafts),
        "activePlans": sum(1 for p in plans if p.get("status") == "active"),
        "assessmentsLast30Days": sum(1 for a in assessments if a.get("date", "") >= since_30),
        "drafts": [note_row(n) for n in drafts[:10]],
        "recentNotes": [note_row(n) for n in recent],
    }


# ------------------------------------------------------------------ patients

def list_patients():
    rows = [_public_patient(d.data, d.id) for d in store.list_kind(PATIENT_KIND)]
    return sorted(rows, key=lambda p: p["code"])


def get_patient(id):
    return _public_patient(_load(id, PATIENT_KIND), id)


def save_patient(patient, id=None):
    # no demographic data is collected at all (no name, DOB, age, sex, phone, address) - the generated
    # code is the only identifier kept online; a physio who needs the patient's name on a document fills
    # it in themselves afterward (see the exported Word/PDF, which leaves that field blank on purpose)
    patient = {"visitReasons": normalise_reasons(patient.get("visitReasons")), "reasonForVisit": _text(patient, "reasonForVisit")}
    if not patient["visitReasons"] and not patient["reasonForVisit"]:
        raise ClinicalError("Choose the reason for the visit.")

    if id is None:
        patient["code"] = _next_patient_code()
    else:
        existing = _load(id, PATIENT_KIND)
        patient["code"] = existing.get("code") or _next_patient_code()
    id = store.put(PATIENT_KIND, None, patient, id)
    return _public_patient(patient, id)


def _require_patient(patient_id):
    if not store.exists(patient_id, PATIENT_KIND):
        raise ClinicalError("Choose a patient first.")


require_patient = _require_patient  # public alias, used by the decision-support module


def note_info(id):
    """Whose note it is, whether it's still a draft or finalised, and its date - what the decision
    support needs to know about a note without loading the whole thing. None when there is no such note."""
    data = store.get(id, NOTE_KIND)
    if data is None:
        return None
    return {"patientId": data.get("patientId", ""), "status": "final" if data.get("status") == "final" else "draft", "noteDate": data.get("noteDate", "")}


def notes_of(patient_id):
    """The patient's notes in brief (id, date, draft or final), for the decision support to see which
    visits have a structured assessment."""
    rows = []
    for d in store.list_kind(NOTE_KIND, patient_id):
        rows.append({"id": d.id, "noteDate": d.data.get("noteDate", ""), "status": "final" if d.data.get("status") == "final" else "draft"})
    return rows


# ------------------------------------------------------------------ SOAP notes

def list_notes(patient_id):
    rows = []
    for d in store.list_kind(NOTE_KIND, patient_id):
        n = dict(d.data)
        n["id"] = d.id
        rows.append(n)
    return sorted(rows, key=lambda n: (n.get("noteDate", ""), n.get("createdAt", "")), reverse=True)


def get_note(id):
    n = _load(id, NOTE_KIND)
    n = dict(n)
    n["id"] = id
    return n


def save_note(patient_id, note, id=None):
    _require_patient(patient_id)
    note = dict(note)
    created_at = _now()
    if id is not None:
        existing = _load(id, NOTE_KIND)
        if existing.get("status") == "final":
            raise ClinicalError("A finalised note is locked. Add an addendum instead.")
        created_at = existing.get("createdAt", created_at)
    note["patientId"] = patient_id
    note["status"] = "draft"
    note["createdAt"] = created_at
    note["updatedAt"] = _now()
    note.setdefault("addenda", [])
    if not _text(note, "noteDate"):
        note["noteDate"] = dt.date.today().isoformat()
    note.pop("id", None)
    id = store.put(NOTE_KIND, patient_id, note, id)
    note["id"] = id
    return note


def finalise_note(id):
    note = _load(id, NOTE_KIND)
    if note.get("status") == "final":
        return get_note(id)
    fields = note.get("fields") or {}
    if not any(_text(fields, f) for f in CONTENT_FIELDS):
        raise ClinicalError("A note needs at least a complaint, findings, an impression or the treatment given before it can be finalised.")
    note = dict(note)
    note["status"] = "final"
    note["finalizedAt"] = _now()
    store.put(NOTE_KIND, note.get("patientId"), note, id)
    return get_note(id)


def add_addendum(id, text, author):
    note = _load(id, NOTE_KIND)
    if note.get("status") != "final":
        raise ClinicalError("Addenda can be added to finalised notes. Edit the draft instead.")
    text = (text or "").strip()
    if not text:
        raise ClinicalError("Write the addendum text.")
    note = dict(note)
    addenda = list(note.get("addenda") or [])
    addenda.append({"text": text, "author": (author or "").strip(), "createdAt": _now()})
    note["addenda"] = addenda
    store.put(NOTE_KIND, note.get("patientId"), note, id)
    return get_note(id)


def delete_draft(id):
    note = _load(id, NOTE_KIND)
    if note.get("status") == "final":
        raise ClinicalError("A finalised note is part of the record and cannot be deleted.")
    store.delete(id)


# ------------------------------------------------------------------ letterhead (printed at the top of notes)

LETTERHEAD_ID = "letterhead"
LETTERHEAD_FIELDS = ["clinicName", "tagline", "address", "phone", "email", "registration", "therapistName", "qualification", "topSpaceCm"]


def get_letterhead():
    saved = store.get(_owned_id(LETTERHEAD_ID)) or {}
    result = {key: _text(saved, key) for key in LETTERHEAD_FIELDS}
    result["logo"] = _text(saved, "logo")
    if "topSpaceCm" not in saved:
        result["topSpaceCm"] = "3"   # blank space at the top of printed and exported pages, for a clinic's own letterhead paper
    return result


def save_letterhead(input_):
    clean = {key: _text(input_, key)[:300] for key in LETTERHEAD_FIELDS}
    try:
        top = float(clean.get("topSpaceCm") or "3")
    except ValueError:
        raise ClinicalError("The space at the top must be a number of centimetres, for example 3.")
    if not 0 <= top <= 12:
        raise ClinicalError("The space at the top must be between 0 and 12 cm.")
    clean["topSpaceCm"] = ("%g" % top)
    logo = _text(input_, "logo")
    if logo and not (logo.startswith("data:image/png;base64,") or logo.startswith("data:image/jpeg;base64,")):
        raise ClinicalError("The logo must be a PNG or JPEG picture.")
    if len(logo) > 400_000:
        raise ClinicalError("The logo is too large. Use a small picture (under 300 KB).")
    clean["logo"] = logo
    store.put("meta", None, clean, _owned_id(LETTERHEAD_ID))
    return get_letterhead()


# ------------------------------------------------------------------ outcome measure assessments

def list_scales():
    return [{"code": s["code"], "name": s["name"], "abbreviation": s["abbreviation"], "category": s["category"], "description": s["description"]} for s in scales.all_scales()]


def get_scale(code):
    s = scales.find(code)
    if s is None:
        raise ClinicalError("That scale is not available.")
    return scales.to_frontend(s)


def preview(scale_code, answers):
    scale = scales.find(scale_code)
    if scale is None:
        raise ClinicalError("That scale is not available.")
    result, errors = scales.score(scale, answers)
    return {
        "ok": result is not None, "errors": errors,
        "score": result["score"] if result else None, "maxScore": result["maxScore"] if result else None,
        "band": result["band"] if result else None, "tone": result["tone"] if result else None,
    }


def save_assessment(patient_id, scale_code, answers, date, note, episode_id=None):
    _require_patient(patient_id)
    scale = scales.find(scale_code)
    if scale is None:
        raise ClinicalError("That scale is not available.")
    result, errors = scales.score(scale, answers)
    if result is None:
        raise ClinicalError(errors[0] if errors else "The assessment could not be scored.")
    record = {
        "patientId": patient_id, "scaleCode": scale_code, "scaleName": scale["name"], "abbreviation": scale["abbreviation"], "unit": scale.get("unit", ""),
        "date": date or dt.date.today().isoformat(), "note": (note or "").strip(),
        "score": result["score"], "maxScore": result["maxScore"], "band": result["band"], "tone": result["tone"],
        "savedAt": _now(), "answers": result["answers"],
    }
    if episode_id:
        record["episodeId"] = episode_id
    id = store.put(ASSESSMENT_KIND, patient_id, record)
    record["id"] = id
    return record


def list_assessments(patient_id):
    rows = []
    for d in store.list_kind(ASSESSMENT_KIND, patient_id):
        a = dict(d.data)
        a["id"] = d.id
        rows.append(a)
    rows.sort(key=lambda a: (a.get("date", ""), a.get("savedAt", "")))

    by_scale = {}
    for a in rows:
        by_scale.setdefault(a.get("scaleCode"), []).append(a)
    for code, group in by_scale.items():
        scale = scales.find(code)
        previous = None
        for a in group:
            if previous is not None and scale is not None:
                c = scales.change(scale, a["score"], previous["score"])
                a["change"], a["changeTone"] = c["text"], c["tone"]
            previous = a

    rows.reverse()
    return rows


def delete_assessment(id):
    _load(id, ASSESSMENT_KIND)
    store.delete(id)


# ------------------------------------------------------------------ treatment plans
# Same shape as the desktop app: goals (short/long term, achieved or not), measures (baseline, target,
# dated readings) and phases (weeks, visits per week, a goal to progress, a status, clinic/home
# exercise items). Each goal, measure and phase has an id.

def _int(v, fallback):
    try:
        return int(v)
    except (TypeError, ValueError):
        return fallback


def _str(v):
    return str(v).strip() if v is not None else ""


def _new_id():
    return uuid.uuid4().hex[:12]


def _item_id(o):
    return _str(o.get("id")) or _new_id()


def _normalise_plan(plan):
    phases = []
    for n, ph in enumerate(plan.get("phases") or [], start=1):
        name = _str(ph.get("name"))
        if not name:
            raise ClinicalError(f"Phase {n} needs a name.")
        start = _int(ph.get("weekStart"), 1)
        end = _int(ph.get("weekEnd"), max(start, 2))
        if start < 1 or end < start or end > 104:
            raise ClinicalError(f"{name}: enter a valid week range (for example 1 to 2).")
        status = _str(ph.get("status"))
        items = []
        for o in ph.get("items") or []:
            text = _str(o.get("text"))
            if not text:
                continue
            item = {"kind": "hep" if _str(o.get("kind")) == "hep" else "clinic", "text": text, "dosage": _str(o.get("dosage"))}
            library_id = _int(o.get("libraryId"), 0)
            if library_id > 0:
                item["libraryId"] = library_id
            if _str(o.get("imagePath")):
                item["imagePath"] = _str(o.get("imagePath"))
            items.append(item)
        phases.append({
            "id": _item_id(ph), "name": name, "weekStart": start, "weekEnd": end,
            "frequencyPerWeek": max(0, min(14, _int(ph.get("frequencyPerWeek"), 2))), "frequencyNote": _str(ph.get("frequencyNote")), "goal": _str(ph.get("goal")),
            "status": status if status in ("current", "completed") else "upcoming", "items": items,
        })
    if not phases:
        raise ClinicalError("Add at least one phase to the plan.")

    goals = []
    for g in plan.get("goals") or []:
        text = _str(g.get("text")) or _str(g.get("goal"))
        if not text:
            continue
        goals.append({"id": _item_id(g), "text": text, "term": "long" if _str(g.get("term")) == "long" else "short",
                       "targetDate": _str(g.get("targetDate")), "achieved": str(g.get("achieved")).lower() == "true"})

    measures = []
    for m in plan.get("measures") or []:
        if not _str(m.get("name")):
            continue
        readings = [{"date": _str(r.get("date")), "value": _str(r.get("value")), "note": _str(r.get("note"))} for r in (m.get("readings") or [])]
        measures.append({"id": _item_id(m), "name": _str(m.get("name")), "unit": _str(m.get("unit")), "baseline": _str(m.get("baseline")), "target": _str(m.get("target")), "readings": readings})

    # what the therapist did with the plan algorithm's suggestions (accepted as suggested, or changed first)
    algorithm = []
    for a in plan.get("algorithm") or []:
        if not _str(a.get("final")):
            continue
        algorithm.append({"kind": _str(a.get("kind")), "suggested": _str(a.get("suggested")), "final": _str(a.get("final")), "dose": _str(a.get("dose")),
                           "ruleIds": _str(a.get("ruleIds")), "because": _str(a.get("because")), "action": "modified" if _str(a.get("action")) == "modified" else "accepted", "at": _str(a.get("at"))})

    result = {
        "title": _str(plan.get("title")) or "Treatment Plan",
        "diagnosis": _str(plan.get("diagnosis")), "icd10Code": _str(plan.get("icd10Code")), "onsetDate": _str(plan.get("onsetDate")),
        "startDate": _str(plan.get("startDate")) or dt.date.today().isoformat(),
        "precautions": _str(plan.get("precautions")), "education": _str(plan.get("education")),
        "goals": goals, "measures": measures, "phases": phases,
    }
    if algorithm:
        result["algorithm"] = algorithm
    return result


def _start_first_phase_if_none(plan):
    if plan.get("status") != "active":
        return
    phases = plan.get("phases") or []
    if any(p.get("status") == "current" for p in phases):
        return
    for p in phases:
        if p.get("status") == "upcoming":
            p["status"] = "current"
            return


def list_plans(patient_id):
    rows = []
    for d in store.list_kind(PLAN_KIND, patient_id):
        p = dict(d.data)
        p["id"] = d.id
        rows.append(p)
    return sorted(rows, key=lambda p: (p.get("startDate", ""), p.get("updatedAt", "")), reverse=True)


def get_plan(id):
    p = _load(id, PLAN_KIND)
    p = dict(p)
    p["id"] = id
    return p


def save_plan(patient_id, plan, id=None):
    """A new plan is a draft; publishing makes it active. Status, publish date, goal ticks, readings
    and phase progress are kept from the stored plan, not taken on trust from the screen."""
    _require_patient(patient_id)
    publish = _str(plan.get("action")) == "publish"
    existing = _load(id, PLAN_KIND) if id is not None else None
    clean = _normalise_plan(plan)
    clean["patientId"] = patient_id
    clean["updatedAt"] = _now()
    clean["status"] = (existing.get("status") or "draft") if existing is not None else "draft"
    clean["publishedAt"] = existing.get("publishedAt", "") if existing is not None else ""
    if publish and clean["status"] == "draft":
        clean["status"] = "active"
        clean["publishedAt"] = _now()
    _start_first_phase_if_none(clean)
    id = store.put(PLAN_KIND, patient_id, clean, id)
    clean["id"] = id
    return clean


def plan_action(id, action, args):
    """Everything that changes a plan after it is written: publish, complete, discontinue, reopen, a
    phase's progress, ticking a goal, logging a reading."""
    plan = dict(_load(id, PLAN_KIND))
    status = plan.get("status")

    def find(array, key):
        wanted = _str(args.get(key))
        item = next((x for x in (plan.get(array) or []) if _str(x.get("id")) == wanted), None)
        if item is None:
            raise ClinicalError("That item was not found in the plan.")
        return item

    if action == "publish":
        if status != "draft":
            raise ClinicalError("Only a draft can be published.")
        plan["status"] = "active"
        plan["publishedAt"] = _now()
    elif action in ("complete", "discontinue"):
        if status != "active":
            raise ClinicalError("Only an active plan can be closed.")
        plan["status"] = "completed" if action == "complete" else "discontinued"
    elif action == "reopen":
        if status not in ("completed", "discontinued"):
            raise ClinicalError("Only a closed plan can be reopened.")
        plan["status"] = "active"
    elif action == "phaseStatus":
        if status != "active":
            raise ClinicalError("Publish the plan before tracking its phases.")
        phase = find("phases", "phaseId")
        next_status = _str(args.get("status"))
        if next_status not in ("upcoming", "current", "completed"):
            raise ClinicalError("Unknown phase status.")
        if next_status == "current":
            for p in plan.get("phases") or []:
                if p.get("status") == "current":
                    p["status"] = "upcoming"
        phase["status"] = next_status
    elif action == "goalToggle":
        goal = find("goals", "goalId")
        goal["achieved"] = not (str(goal.get("achieved")).lower() == "true")
    elif action == "logReading":
        measure = find("measures", "measureId")
        try:
            value = float(_str(args.get("value")))
        except ValueError:
            raise ClinicalError("Enter a numeric value for the reading.")
        date = _str(args.get("date")) or dt.date.today().isoformat()
        readings = measure.get("readings") or []
        readings.append({"date": date, "value": scales.fmt(value), "note": _str(args.get("note"))})
        measure["readings"] = readings
    else:
        raise ClinicalError("Unknown plan action.")

    _start_first_phase_if_none(plan)
    plan["updatedAt"] = _now()
    store.put(PLAN_KIND, plan.get("patientId"), plan, id)
    return get_plan(id)


def delete_plan(id):
    """Only a draft can be deleted: a published plan is part of the record and is closed or discontinued instead."""
    plan = _load(id, PLAN_KIND)
    status = plan.get("status")
    if status and status != "draft":
        raise ClinicalError("Only a draft plan can be deleted. Discontinue a published plan instead.")
    store.delete(id)
