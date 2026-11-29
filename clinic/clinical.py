"""Patients, SOAP notes and the dashboard - ported from the desktop app's ClinicData.cs. The rules that
protect the record live here, not in the screens: a finalised note cannot be edited (only a dated
addendum can be added)."""

import datetime as dt

from . import scales, store
from .visit_reasons import normalise as normalise_reasons

PATIENT_KIND = "patient"
NOTE_KIND = "soap"
ASSESSMENT_KIND = "assessment"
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


def _next_patient_code():
    seq = store.get(SEQUENCE_ID) or {"n": 0}
    n = seq.get("n", 0) + 1
    store.put("meta", None, {"n": n}, SEQUENCE_ID)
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
LETTERHEAD_FIELDS = ["clinicName", "tagline", "address", "phone", "email", "registration", "therapistName", "qualification"]


def get_letterhead():
    saved = store.get(LETTERHEAD_ID) or {}
    result = {key: _text(saved, key) for key in LETTERHEAD_FIELDS}
    result["logo"] = _text(saved, "logo")
    return result


def save_letterhead(input_):
    clean = {key: _text(input_, key)[:300] for key in LETTERHEAD_FIELDS}
    logo = _text(input_, "logo")
    if logo and not (logo.startswith("data:image/png;base64,") or logo.startswith("data:image/jpeg;base64,")):
        raise ClinicalError("The logo must be a PNG or JPEG picture.")
    if len(logo) > 400_000:
        raise ClinicalError("The logo is too large. Use a small picture (under 300 KB).")
    clean["logo"] = logo
    store.put("meta", None, clean, LETTERHEAD_ID)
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
