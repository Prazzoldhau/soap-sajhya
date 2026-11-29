"""Patients, SOAP notes and the dashboard - ported from the desktop app's ClinicData.cs. The rules that
protect the record live here, not in the screens: a finalised note cannot be edited (only a dated
addendum can be added)."""

import datetime as dt

from . import store
from .fields import encrypt_name, decrypt_name
from .visit_reasons import normalise as normalise_reasons

PATIENT_KIND = "patient"
NOTE_KIND = "soap"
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
    p["name"] = decrypt_name(p.get("name", ""))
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
        if not p:
            return {"patientId": pid, "patientName": "", "patientCode": ""}
        return {"patientId": pid, "patientName": decrypt_name(p.get("name", "")), "patientCode": p.get("code", "")}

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
    assessments = [d.data for d in store.list_kind("assessment")]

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
    return sorted(rows, key=lambda p: p["name"].lower())


def get_patient(id):
    return _public_patient(_load(id, PATIENT_KIND), id)


def save_patient(patient, id=None):
    patient = dict(patient)
    name = _text(patient, "name")
    if not name:
        raise ClinicalError("Enter the patient's name.")
    patient["visitReasons"] = normalise_reasons(patient.get("visitReasons"))
    if not patient["visitReasons"] and not _text(patient, "reasonForVisit"):
        raise ClinicalError("Choose the reason for the visit.")

    dob = _text(patient, "dateOfBirth")
    if dob:
        try:
            born = dt.date.fromisoformat(dob)
        except ValueError:
            born = None
        if born is None or born > dt.date.today():
            raise ClinicalError("The date of birth is not valid.")
        patient["dobEstimated"] = False
    else:
        age_text = str(patient.get("age", "")).strip()
        try:
            years = int(age_text)
        except ValueError:
            years = -1
        if years < 0 or years > 120:
            raise ClinicalError("Enter the date of birth, or the age in years if the date is not known.")
        patient["dateOfBirth"] = today_minus_years(years)
        patient["dobEstimated"] = True
    patient.pop("age", None)
    patient["reasonForVisit"] = _text(patient, "reasonForVisit")

    if id is None:
        patient["code"] = _next_patient_code()
    else:
        existing = _load(id, PATIENT_KIND)
        patient["code"] = existing.get("code") or _next_patient_code()
    patient.pop("id", None)
    patient["name"] = encrypt_name(name)
    id = store.put(PATIENT_KIND, None, patient, id)
    return _public_patient(patient, id)


def today_minus_years(years):
    today = dt.date.today()
    try:
        return today.replace(year=today.year - years).isoformat()
    except ValueError:
        return today.replace(month=2, day=28, year=today.year - years).isoformat()  # 29 Feb edge case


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
