"""Episodes of care and structured assessments for the decision support - ported from the desktop
app's DecisionSupportData.cs. An episode belongs to a patient and one condition; its assessments hold
only structured answers (yes/no, choices, numbers) plus one optional note that no rule ever reads."""

import datetime as dt

from .. import clinical, scales, store
from . import classification, definitions, plan_algorithm, reminders, rules, special_tests
from .algorithm_findings import from_note
from .assessment_forms import ALL_FORMS, OUTCOME_MEASURES, form_fields, form_find, form_for, measures_for
from .definitions import CONDITIONS, condition_name, condition_valid
from .rules import ACTIONS, DESTINATIONS, DISCUSSED_WITH, OVERRIDE_REASONS

EPISODE_KIND = "ds-episode"
ASSESSMENT_KIND = "ds-assess"
ACTION_KIND = "ds-rfaction"
AUDIT_KIND = "ds-audit"
NOTE_LINK_KIND = "ds-notelink"
DEFAULT_REMINDER_DAYS = 28
DISCLAIMER = "Suggestions are based on clinical guidelines and support, not replace, clinical judgement."

INITIAL, REASSESSMENT, ACTIVE, DISCHARGED = "initial", "reassessment", "active", "discharged"


class DecisionError(Exception):
    pass


def _now():
    return dt.datetime.now(dt.timezone.utc).isoformat()


def _today():
    return dt.date.today().isoformat()


def _parse_date(text, what):
    try:
        return dt.date.fromisoformat(text)
    except (ValueError, TypeError):
        raise DecisionError(f"{what}: enter a date.")


# ------------------------------------------------------------------ what the screens need to draw the forms

def describe():
    def field_json(f):
        return {**f}

    return {
        "disclaimer": DISCLAIMER,
        "alertActions": {
            "actions": ACTIONS, "destinations": DESTINATIONS, "discussedWith": DISCUSSED_WITH, "overrideReasons": OVERRIDE_REASONS,
            "headlineUrgent": rules.HEADLINE_URGENT, "headlineAlert": rules.HEADLINE_ALERT,
        },
        "conditions": [{"code": c, "name": n} for c, n in CONDITIONS],
        "forms": [{
            "condition": f["condition"], "title": f["title"], "source": f["source"],
            "groups": f["groups"],
            "sections": [{"id": s["id"], "title": s["title"], "intro": s["intro"], "fields": [field_json(x) for x in s["fields"]]} for s in f["sections"]],
        } for f in ALL_FORMS],
        "measures": [dict(m) for m in OUTCOME_MEASURES],
    }


# ------------------------------------------------------------------ episodes

def _load_episode(id):
    data = store.get(id, EPISODE_KIND)
    if data is None:
        raise DecisionError("That episode was not found.")
    data = dict(data)
    data["id"] = id
    return data


def _assessments_of(episode_id):
    rows = []
    for d in store.list_kind(ASSESSMENT_KIND, episode_id):
        a = dict(d.data)
        a["id"] = d.id
        rows.append(a)
    return sorted(rows, key=lambda a: (a.get("date", ""), a.get("createdAt", "")))


def _episodes_of(patient_id):
    out = []
    for d in store.list_kind(EPISODE_KIND, patient_id):
        if d.data is not None:
            e = dict(d.data)
            e["id"] = d.id
            out.append(e)
    return out


def _summary(episode):
    assessments = _assessments_of(episode["id"])
    alerts = _alerts_of(episode["id"], episode["condition"], assessments)
    return {
        "reminderDue": any(r["status"] == "due" for r in _reminders_of(episode, assessments)),
        "openAlerts": sum(1 for a in alerts if a["status"] == "open"),
        "urgentOpen": any(a["status"] == "open" and a["severity"] == "urgent" for a in alerts),
        "id": episode["id"], "patientId": episode["patientId"], "condition": episode["condition"], "conditionName": condition_name(episode["condition"]),
        "startDate": episode["startDate"], "status": episode["status"], "dischargeDate": episode.get("dischargeDate", ""), "reminderDays": episode.get("reminderDays", DEFAULT_REMINDER_DAYS),
        "assessmentCount": len(assessments), "lastAssessmentDate": "" if not assessments else assessments[-1].get("date", ""),
    }


def list_episodes(patient_id):
    clinical.require_patient(patient_id)
    episodes = sorted(_episodes_of(patient_id), key=lambda e: (e.get("startDate", ""), e.get("createdAt", "")), reverse=True)
    return [_summary(e) for e in episodes]


def start_episode(patient_id, condition, start_date=None):
    clinical.require_patient(patient_id)
    if not condition_valid(condition):
        raise DecisionError("Choose a condition: low back pain or knee osteoarthritis.")
    date = (start_date or "").strip() or _today()
    if _parse_date(date, "Start date") > dt.date.today():
        raise DecisionError("The start date cannot be in the future.")
    if any(e["condition"] == condition and e["status"] == ACTIVE for e in _episodes_of(patient_id)):
        raise DecisionError(f"This patient already has an active {condition_name(condition).lower()} episode. Discharge it before starting a new one.")
    episode = {"patientId": patient_id, "condition": condition, "startDate": date, "status": ACTIVE, "dischargeDate": "", "reminderDays": DEFAULT_REMINDER_DAYS, "createdAt": _now(), "updatedAt": _now()}
    id = store.put(EPISODE_KIND, patient_id, episode)
    return _summary(_load_episode(id))


def set_episode_status(id, status, date=None):
    episode = _load_episode(id)
    patient_id = episode["patientId"]
    if status == DISCHARGED:
        when = (date or "").strip() or _today()
        if _parse_date(when, "Discharge date") > dt.date.today():
            raise DecisionError("The discharge date cannot be in the future.")
        if when < episode["startDate"]:
            raise DecisionError("The discharge date is before the episode started.")
        episode["status"] = DISCHARGED
        episode["dischargeDate"] = when
    elif status == ACTIVE:
        if any(e["id"] != id and e["condition"] == episode["condition"] and e["status"] == ACTIVE for e in _episodes_of(patient_id)):
            raise DecisionError("This patient already has another active episode for this condition.")
        episode["status"] = ACTIVE
        episode["dischargeDate"] = ""
    else:
        raise DecisionError("Unknown episode status.")
    episode["updatedAt"] = _now()
    episode.pop("id", None)
    store.put(EPISODE_KIND, patient_id, episode, id)
    return get_episode(id)


def get_episode(id):
    episode = _load_episode(id)
    assessments = _assessments_of(id)
    result = _summary(episode)
    result["canAddAssessment"] = episode["status"] == ACTIVE
    result["nextType"] = INITIAL if not assessments else REASSESSMENT
    result["assessments"] = [{
        "id": a["id"], "date": a.get("date", ""), "type": a.get("type", ""), "therapist": a.get("therapist", ""),
        "painNprs": (a.get("fields") or {}).get("pain_nprs"), "noteId": a.get("noteId", ""), "frozen": _is_frozen(a),
    } for a in reversed(assessments)]
    result["outcomes"] = _outcomes(episode, assessments)
    result["current"] = _current(assessments)
    result["reminders"] = _reminders_of(episode, assessments)
    result["notesWithoutAssessment"] = _notes_without_assessment(episode)
    result["alerts"] = _alerts_of(id, episode["condition"], assessments)
    return result


# ------------------------------------------------------------------ red flag alerts, actions, audit

def _docs_of(kind, episode_id):
    rows = []
    for d in store.list_kind(kind, episode_id):
        if d.data is not None:
            a = dict(d.data)
            a["id"] = d.id
            rows.append(a)
    return rows


def _action_json(a):
    action = a.get("action", "")
    detail = {
        rules.REFERRED: rules.label(DESTINATIONS, a.get("destination", "")),
        rules.DISCUSSED: "with " + rules.label(DISCUSSED_WITH, a.get("with", "")).lower(),
    }.get(action, rules.label(OVERRIDE_REASONS, a.get("reason", "")))
    return {"action": action, "actionLabel": rules.label(ACTIONS, action), "detail": detail,
            "note": a.get("note", ""), "actor": a.get("actor", ""), "at": a.get("at", ""), "ruleVersion": a.get("ruleVersion", "")}


def _alerts_of(episode_id, condition, assessments):
    form = form_for(condition)
    actions = _docs_of(ACTION_KIND, episode_id)
    result = []
    for index, a in enumerate(assessments):
        for finding in rules.evaluate(condition, a.get("fields")):
            rule = finding["rule"]
            candidates = [x for x in actions if x.get("assessmentId") == a["id"] and x.get("ruleId") == rule["ruleId"]]
            latest = max(candidates, key=lambda x: x.get("at", "")) if candidates else None
            result.append({
                "assessmentId": a["id"], "assessmentDate": a.get("date", ""), "assessmentType": a.get("type", ""),
                "ruleId": rule["ruleId"], "version": rule["version"], "severity": rule["severity"], "category": rule["category"],
                "headline": rules.headline(rule["severity"]), "title": rule["title"], "text": rule["text"], "source": rule["source"], "reviewStatus": rule["reviewStatus"],
                "triggers": [{"id": tid, "label": (form_find(form, tid) or {}).get("label", tid)} for tid in finding["triggerFieldIds"]],
                "status": "open" if latest is None else "handled", "action": None if latest is None else _action_json(latest), "_order": index,
            })
    result.sort(key=lambda x: (0 if x["status"] == "open" else 1, 0 if x["severity"] == "urgent" else 1, -x["_order"]))
    for x in result:
        x.pop("_order", None)
    return result


def _write_audit(episode_id, patient_id, assessment_id, actor, kind, rule, detail):
    store.put(AUDIT_KIND, episode_id, {
        "at": _now(), "actor": actor, "event": kind, "episodeId": episode_id, "patientId": patient_id, "assessmentId": assessment_id,
        "ruleId": rule["ruleId"] if rule else None, "ruleVersion": rule["version"] if rule else None, "severity": rule["severity"] if rule else None, "title": rule["title"] if rule else None, "detail": detail,
    })


def record_action(episode_id, assessment_id, rule_id, input_):
    episode = _load_episode(episode_id)
    condition = episode["condition"]
    assessment = next((a for a in _assessments_of(episode_id) if a["id"] == assessment_id), None)
    if assessment is None:
        raise DecisionError("That assessment was not found.")
    finding = next((f for f in rules.evaluate(condition, assessment.get("fields")) if f["rule"]["ruleId"] == rule_id), None)
    if finding is None:
        raise DecisionError("That alert is not raised for this assessment.")

    actor = "".join(c for c in str(input_.get("actor") or "") if c.isprintable())
    action = str(input_.get("action") or "")
    note = str(input_.get("note") or "")
    errors = []
    if len(actor) < 2 or len(actor) > 80:
        errors.append("Enter your name (2 to 80 characters) so the action is on record.")
    destination, with_, reason = str(input_.get("destination") or ""), str(input_.get("with") or ""), str(input_.get("reason") or "")
    if action == rules.REFERRED:
        if not any(o["value"] == destination for o in DESTINATIONS):
            errors.append("Choose where the patient was referred.")
    elif action == rules.DISCUSSED:
        if not any(o["value"] == with_ for o in DISCUSSED_WITH):
            errors.append("Choose who it was discussed with.")
    elif action == rules.OVERRIDE:
        if not any(o["value"] == reason for o in OVERRIDE_REASONS):
            errors.append("Choose a reason for continuing.")
        elif reason == "other" and not note:
            errors.append("A note is required when the reason is Other.")
    else:
        errors.append("Choose what was done: referred, discussed or override.")
    if len(note) > 300:
        errors.append("The note is too long (300 characters at most).")
    if errors:
        raise DecisionError(errors[0] if len(errors) == 1 else "Please fix these:\n• " + "\n• ".join(errors))

    doc = {
        "episodeId": episode_id, "assessmentId": assessment_id, "patientId": episode["patientId"], "ruleId": rule_id, "ruleVersion": finding["rule"]["version"],
        "severity": finding["rule"]["severity"], "action": action, "destination": destination if action == rules.REFERRED else "",
        "with": with_ if action == rules.DISCUSSED else "", "reason": reason if action == rules.OVERRIDE else "", "note": note, "actor": actor, "at": _now(),
    }
    store.put(ACTION_KIND, episode_id, doc)
    summary = _action_json(doc)
    _write_audit(episode_id, episode["patientId"], assessment_id, actor, "alert.action", finding["rule"], f"{summary['actionLabel']}: {summary['detail']}")
    return next(a for a in _alerts_of(episode_id, condition, _assessments_of(episode_id)) if a["assessmentId"] == assessment_id and a["ruleId"] == rule_id)


def list_audit(episode_id):
    _load_episode(episode_id)
    dates = {a["id"]: a.get("date", "") for a in _assessments_of(episode_id)}
    docs = sorted(_docs_of(AUDIT_KIND, episode_id), key=lambda d: d.get("at", ""), reverse=True)
    labels = {"alert.raised": "Alert raised", "alert.action": "Action recorded", "alert.withdrawn": "Alert withdrawn (answer corrected)"}
    for d in docs:
        d["assessmentDate"] = dates.get(d.get("assessmentId"), "")
        d["eventLabel"] = labels.get(d.get("event"), d.get("event"))
    return docs


# ------------------------------------------------------------------ structured assessments

def preview(condition, fields):
    """The classification and risk for answers that are still being filled in, so the form can show
    them as they are entered (including what is missing). Invalid answers are left out, not reported."""
    if not condition_valid(condition):
        raise DecisionError("Choose a condition first.")
    clean, _, _ = validate(form_for(condition), False, fields or {})
    shown = classification.derive(condition, clean, include_incomplete=True)
    derived_answers = {}
    if form_find(form_for(condition), special_tests.SLR_SLUMP_FIELD) is not None:
        slr = special_tests.derive_slr_slump(clean)
        if slr is not None:
            derived_answers[special_tests.SLR_SLUMP_FIELD] = slr
    shown["derivedAnswers"] = derived_answers
    return shown


def _current(assessments):
    """The newest stored result of each kind in an episode, with the date of the assessment it came
    from."""
    current = {}
    for key in ("lbpClassification", "startBack", "kneeOaDiagnosis"):
        source = next((a for a in reversed(assessments) if (a.get("derived") or {}).get(key) is not None), None)
        if source is None:
            continue
        result = dict(source["derived"][key])
        result["assessmentDate"] = source.get("date", "")
        result["assessmentType"] = source.get("type", "")
        current[key] = result
    with_tests = next((a for a in reversed(assessments) if special_tests.summary(form_for(a.get("condition", "")), a.get("fields")) is not None), None)
    if with_tests is not None:
        tests = special_tests.summary(form_for(with_tests["condition"]), with_tests.get("fields"))
        tests["assessmentDate"] = with_tests.get("date", "")
        tests["assessmentType"] = with_tests.get("type", "")
        current["specialTests"] = tests
    return current


def validate(form, initial, input_):
    """Checks the answers against the form and returns them cleaned (numbers as numbers), plus the
    values the program works out (BMI). All the problems are reported at once."""
    errors = []
    clean = {}
    valid_ids = {f["id"] for f in form_fields(form)}
    for key in input_:
        if key not in valid_ids:
            errors.append(f'Unknown field "{key}".')
    # "positive SLR or slump" comes from the special test results when they were recorded (the test
    # results win over a typed answer); the answer then counts as given
    work = dict(input_)
    from_tests = special_tests.derive_slr_slump(input_) if form_find(form, special_tests.SLR_SLUMP_FIELD) is not None else None
    if from_tests is not None:
        work[special_tests.SLR_SLUMP_FIELD] = from_tests
    for f in form_fields(form):
        node = work.get(f["id"])
        if node is not None and isinstance(node, (list, dict)):
            errors.append(f"\"{f['label']}\": a single value is expected.")
            continue
        raw = str(node).strip() if node is not None else ""
        required = f["need"] == "always" or (f["need"] == "initial" and initial)
        if not raw:
            if required:
                errors.append(f"\"{f['label']}\": please answer.")
            continue
        if f["type"] == "yesno":
            if raw.lower() in ("yes", "no"):
                clean[f["id"]] = raw.lower()
            else:
                errors.append(f"\"{f['label']}\": answer Yes or No.")
        elif f["type"] == "choice":
            if any(o["value"] == raw for o in f["options"]):
                clean[f["id"]] = raw
            else:
                errors.append(f"\"{f['label']}\": pick one of the listed options.")
        else:
            try:
                value = float(raw)
            except ValueError:
                errors.append(f"\"{f['label']}\": enter a number.")
                continue
            if f["whole"] and value != int(value):
                errors.append(f"\"{f['label']}\": enter a whole number.")
            elif (f["min"] is not None and value < f["min"]) or (f["max"] is not None and value > f["max"]):
                errors.append(f"\"{f['label']}\": must be between {scales.fmt(f['min'] or 0)} and {scales.fmt(f['max'] or 0)}{(' ' + f['unit']) if f['unit'] else ''}.")
            else:
                clean[f["id"]] = value
    # the STarT Back items are scored together, so a half-filled tool is refused rather than guessed at
    start_back_fields = [f for f in form_fields(form) if f["group"] == "STARTBACK"]
    if start_back_fields:
        answered = sum(1 for f in start_back_fields if f["id"] in clean)
        if 0 < answered < len(start_back_fields):
            errors.append(f"STarT Back Tool: answer all {len(start_back_fields)} items, or none.")
    derived = {}
    if "height_cm" in clean and "weight_kg" in clean:
        metres = clean["height_cm"] / 100
        derived["bmi"] = round(clean["weight_kg"] / (metres * metres), 1)
    if from_tests is not None:
        derived["slrSlumpFrom"] = special_tests.SLR_SLUMP_FROM
    return clean, derived, errors


# ------------------------------------------------------------------ the structured assessment inside a SOAP note

def _link_of(note_id):
    rows = store.list_kind(NOTE_LINK_KIND, note_id)
    if not rows:
        return None
    link = dict(rows[0].data)
    link["id"] = rows[0].id
    return link


def _is_frozen(assessment):
    note_id = assessment.get("noteId")
    if not note_id:
        return False
    info = clinical.note_info(note_id)
    return info is not None and info["status"] == "final"


_FROZEN_MESSAGE = "This assessment is part of a finalised SOAP note, so its answers cannot be changed. Record a new assessment instead."


def save_for_note(note_id, condition, input_):
    """Saves the structured assessment of a SOAP note: into the patient's active episode for the
    condition (a new one starts on the assessment date when there is none). Saving again updates the
    same assessment. Only while the note is still a draft."""
    note = clinical.note_info(note_id)
    if note is None:
        raise DecisionError("That note was not found. Save the note first.")
    if note["status"] == "final":
        raise DecisionError("This note is finalised, so its structured assessment cannot be changed.")
    link = _link_of(note_id)
    started_episode = False
    assessment_id = None
    input_ = dict(input_)
    if link is not None:
        if link["condition"] != condition:
            raise DecisionError(f"This note already has a {condition_name(link['condition']).lower()} assessment. A note holds one structured assessment.")
        episode_id = link["episodeId"]
        assessment_id = link.get("assessmentId")
    else:
        if not condition_valid(condition):
            raise DecisionError("Choose a condition: low back pain or knee osteoarthritis.")
        date = str(input_.get("date") or "") or note["noteDate"]
        input_["date"] = date
        active = next((e for e in _episodes_of(note["patientId"]) if e["condition"] == condition and e["status"] == ACTIVE), None)
        if active is not None:
            episode_id = active["id"]
        else:
            episode_id = start_episode(note["patientId"], condition, date)["id"]
            started_episode = True
    if not str(input_.get("date") or ""):
        input_["date"] = note["noteDate"]
    try:
        return save_assessment(episode_id, input_, assessment_id, note_id)
    except Exception:
        if started_episode:
            store.delete(episode_id)  # a refused assessment must not leave an empty episode behind
        raise


def _notes_without_assessment(episode):
    """The SOAP notes written during the episode that have no structured assessment (newest first)."""
    start = episode["startDate"]
    to = episode.get("dischargeDate") or _today()
    out = []
    for n in clinical.notes_of(episode["patientId"]):
        if start <= n["noteDate"] <= to and not store.list_kind(NOTE_LINK_KIND, n["id"]):
            out.append(n)
    out.sort(key=lambda n: n["noteDate"], reverse=True)
    return out


def unlink_note(note_id):
    """Called when a draft note is deleted: the assessment stays in the episode; only the link goes."""
    link = _link_of(note_id)
    if link is not None:
        store.delete(link["id"])


def _answer_text(f, value):
    if f["type"] == "yesno":
        return "Yes" if value == "yes" else "No" if value == "no" else str(value)
    if f["type"] == "choice":
        return next((o["label"] for o in f["options"] if o["value"] == value), str(value))
    return scales.fmt(value) + ((" " + f["unit"]) if f["unit"] else "")


def get_note_structured(note_id):
    """What the note shows of its structured assessment: whether one is linked, the answers, the
    classification and risk, and the alerts with what was done about them."""
    note = clinical.note_info(note_id)
    if note is None:
        raise DecisionError("That note was not found.")
    link = _link_of(note_id)
    result = {"noteStatus": note["status"], "linked": link is not None}
    if link is None:
        result["activeEpisodes"] = []
        for code, name in CONDITIONS:
            active = next((e for e in _episodes_of(note["patientId"]) if e["condition"] == code and e["status"] == ACTIVE), None)
            result["activeEpisodes"].append({
                "condition": code, "name": name, "episodeId": active["id"] if active else None,
                "startDate": active["startDate"] if active else None, "assessmentCount": len(_assessments_of(active["id"])) if active else 0,
            })
        return result
    episode_id = link["episodeId"]
    episode = _load_episode(episode_id)
    condition = episode["condition"]
    form = form_for(condition)
    assessments = _assessments_of(episode_id)
    assessment = next((a for a in assessments if a["id"] == link.get("assessmentId")), None)
    if assessment is None:
        raise DecisionError("The structured assessment of this note was not found.")
    fields = assessment.get("fields") or {}

    flags = [f for f in form_fields(form) if f["redFlag"]]
    answered = [f for f in flags if f["id"] in fields]
    yes = [f for f in answered if str(fields.get(f["id"], "")).strip().lower() == "yes"]
    if not answered:
        result["redFlagText"] = "Not screened"
    elif not yes:
        result["redFlagText"] = f"All {len(answered)} red flag items answered No"
    else:
        extra = len(answered) - len(yes)
        result["redFlagText"] = "Answered Yes: " + "; ".join(f["label"] for f in yes) + (f" ({extra} other item{'s' if extra != 1 else ''} answered No)" if extra else "")
    from_tests = (assessment.get("derived") or {}).get("slrSlumpFrom") is not None
    result["answers"] = [
        {"section": s["title"], "label": f["label"], "value": _answer_text(f, fields[f["id"]]) + (" (from the special tests)" if from_tests and f["id"] == special_tests.SLR_SLUMP_FIELD else "")}
        for s in form["sections"] if s["id"] not in ("red-flags", special_tests.SECTION_ID) for f in s["fields"] if f["id"] in fields
    ]
    test_summary = special_tests.summary(form, fields)
    result["specialTests"] = test_summary
    result["specialTestsText"] = "None recorded" if test_summary is None else test_summary["text"]
    result["condition"] = condition
    result["conditionName"] = condition_name(condition)
    result["episodeId"] = episode_id
    result["episodeStart"] = episode["startDate"]
    result["episodeStatus"] = episode["status"]
    result["assessmentId"] = assessment["id"]
    result["date"] = assessment.get("date", "")
    result["type"] = assessment.get("type", "")
    result["therapist"] = assessment.get("therapist", "")
    result["fields"] = fields
    result["derived"] = assessment.get("derived") or {}
    result["frozen"] = _is_frozen(assessment)
    result["alerts"] = [a for a in _alerts_of(episode_id, condition, assessments) if a["assessmentId"] == assessment["id"]]
    return result


def save_assessment(episode_id, input_, id=None, note_id=None):
    episode = _load_episode(episode_id)
    if episode["status"] != ACTIVE:
        raise DecisionError("This episode has been discharged. Reopen it to add an assessment.")
    existing = _assessments_of(episode_id)
    old = None
    if id is not None:
        old = next((a for a in existing if a["id"] == id), None)
        if old is None:
            raise DecisionError("That assessment was not found.")
        if _is_frozen(old):
            raise DecisionError(_FROZEN_MESSAGE)
    if note_id is not None:
        note = clinical.note_info(note_id)
        if note is None:
            raise DecisionError("That note was not found.")
        if note["patientId"] != episode["patientId"]:
            raise DecisionError("That note belongs to a different patient.")
        if note["status"] == "final":
            raise DecisionError("This note is finalised, so its structured assessment cannot be changed.")
        other = _link_of(note_id)
        if other is not None and other.get("assessmentId") != id:
            raise DecisionError("This note already has a structured assessment.")
    type_ = old["type"] if old is not None else (INITIAL if not existing else REASSESSMENT)

    date = str(input_.get("date") or "") or _today()
    if _parse_date(date, "Assessment date") > dt.date.today():
        raise DecisionError("The assessment date cannot be in the future.")
    if date < episode["startDate"]:
        raise DecisionError(f"The assessment date is before the episode started ({episode['startDate']}).")

    form = form_for(episode["condition"])
    clean, derived, errors = validate(form, type_ == INITIAL, input_.get("fields") or {})
    therapist = "".join(c for c in str(input_.get("therapist") or "") if c.isprintable())
    notes = str(input_.get("notes") or "")
    if len(therapist) > 80:
        errors.append("The therapist's name is too long (80 characters at most).")
    if len(notes) > 1000:
        errors.append("The note is too long (1000 characters at most).")
    if errors:
        raise DecisionError(errors[0] if len(errors) == 1 else "Please fix these:\n• " + "\n• ".join(errors))
    # classification and risk, kept with the assessment together with the rule ids and versions
    for key, value in classification.derive(episode["condition"], clean).items():
        derived[key] = value

    record = {
        "episodeId": episode_id, "patientId": episode["patientId"], "condition": episode["condition"], "date": date, "type": type_,
        "therapist": therapist, "fields": clean, "derived": derived, "notes": notes,
        "noteId": note_id if note_id is not None else (old.get("noteId", "") if old is not None else ""),
        "createdAt": old["createdAt"] if old is not None else _now(), "updatedAt": _now(),
    }
    saved_id = store.put(ASSESSMENT_KIND, episode_id, record, id)
    record["id"] = saved_id
    if note_id is not None:
        store.put(NOTE_LINK_KIND, note_id, {"noteId": note_id, "episodeId": episode_id, "assessmentId": saved_id, "condition": episode["condition"]}, "notelink-" + note_id)

    # alerts: a red flag answered Yes raises its alert; correcting an answer so it no longer applies is recorded too
    condition = episode["condition"]
    before = rules.evaluate(condition, old.get("fields")) if old is not None else []
    after = rules.evaluate(condition, clean)
    who = therapist or "(name not entered)"
    for f in after:
        if not any(b["rule"]["ruleId"] == f["rule"]["ruleId"] for b in before):
            _write_audit(episode_id, episode["patientId"], saved_id, who, "alert.raised", f["rule"], "Raised by: " + "; ".join((form_find(form, t) or {}).get("label", t) for t in f["triggerFieldIds"]))
    for b in before:
        if not any(f["rule"]["ruleId"] == b["rule"]["ruleId"] for f in after):
            _write_audit(episode_id, episode["patientId"], saved_id, who, "alert.withdrawn", b["rule"], "The answer that raised it was corrected")
    record["raised"] = [{"ruleId": f["rule"]["ruleId"], "title": f["rule"]["title"], "severity": f["rule"]["severity"]} for f in after]
    return record


def get_assessment(id):
    data = store.get(id, ASSESSMENT_KIND)
    if data is None:
        raise DecisionError("That assessment was not found.")
    a = dict(data)
    a["id"] = id
    a["frozen"] = _is_frozen(a)
    return a


# ------------------------------------------------------------------ outcome measures

def save_outcome(episode_id, scale_code, answers, date, note):
    episode = _load_episode(episode_id)
    if episode["status"] != ACTIVE:
        raise DecisionError("This episode has been discharged. Reopen it to record a measure.")
    condition = episode["condition"]
    if not any(m["scaleCode"] == scale_code for m in measures_for(condition)):
        raise DecisionError(f"That measure is not used for {condition_name(condition).lower()}.")
    when = (date or "").strip() or _today()
    if _parse_date(when, "Date") > dt.date.today():
        raise DecisionError("The date cannot be in the future.")
    if when < episode["startDate"]:
        raise DecisionError(f"The date is before the episode started ({episode['startDate']}).")
    return clinical.save_assessment(episode["patientId"], scale_code, answers, when, note, episode_id)


# ------------------------------------------------------------------ the treatment plan algorithm

def plan_algorithm_for(patient_id):
    """What the plan algorithm suggests for a patient, from the special tests that are Positive now:
    in the newest structured assessment of each active episode, and in the newest note that recorded
    tests of its own or other findings."""
    clinical.require_patient(patient_id)
    positives = []
    based_on = []

    def add(p):
        if not any(x["testId"] == p["testId"] and x["side"] == p["side"] for x in positives):
            positives.append(p)

    for episode in (e for e in _episodes_of(patient_id) if e["status"] == ACTIVE):
        form = form_for(episode["condition"])
        tests = [f for f in form_fields(form) if f["test"]]
        latest = None
        for a in _assessments_of(episode["id"]):
            if any(str((a.get("fields") or {}).get(t["id"], "")) for t in tests):
                latest = a
        if latest is None:
            continue
        based_on.append(f"{condition_name(episode['condition'])} assessment of {latest.get('date', '')}")
        for t in tests:
            if (latest.get("fields") or {}).get(t["id"]) == special_tests.POSITIVE:
                add({"testId": t["test"], "label": t["testLabel"], "side": t["side"]})

    not_in = []
    for n in sorted(clinical.notes_of(patient_id), key=lambda n: n["noteDate"], reverse=True):
        note_fields = (clinical.get_note(n["id"]) or {}).get("fields") or {}
        results = note_fields.get("reasonTests")
        other = note_fields.get("otherTests")
        note_findings = from_note(note_fields)
        if not results and not other and not note_findings:
            continue
        based_on.append(f"SOAP note of {n['noteDate']}")
        for finding in note_findings:
            add(finding)
        # other reasons' own special tests (not yet ported: VisitReasons carries no test lists here,
        # so this loop only ever sees reasonTests that a future phase would populate)
        if isinstance(other, list):
            for row in other:
                if isinstance(row, dict) and row.get("result") == special_tests.POSITIVE:
                    side = row.get("side") or ""
                    not_in.append(f"{row.get('test', '')}{f' ({side})' if side else ''}")
        break

    result = plan_algorithm.suggest(positives)
    result["patientId"] = patient_id
    result["positives"] = [f"{p['label']} ({p['side']})" if p["side"] else p["label"] for p in positives]
    result["basedOn"] = based_on
    result["notCovered"] = not_in
    return result


def _reminders_of(episode, assessments):
    """The wellbeing re-check reminder of an active episode."""
    if episode["status"] != ACTIVE:
        return []
    condition = episode["condition"]
    days = episode.get("reminderDays", DEFAULT_REMINDER_DAYS)
    dates = []
    for o in _outcomes(episode, assessments):
        if reminders.counts(condition, o.get("scaleCode")):
            dates.extend(e["date"] for e in o["entries"])
    if condition == "LBP":
        dates.extend(a["date"] for a in assessments if classification.derive(condition, a.get("fields")).get("startBack") is not None)
    last = max(dates) if dates else ""
    from_ = last or episode["startDate"]
    due = _parse_date(from_, "Date") + dt.timedelta(days=days)
    is_due = due <= dt.date.today()
    measure = reminders.measure_name(condition)
    since = f"The last wellbeing measure was on {last}." if last else "No wellbeing measure has been recorded in this episode."
    rule = reminders.WELLBEING
    text = (f"A wellbeing re-check is due. {since} {reminders.how_to_record(condition)} This is a prompt only."
            if is_due else f"The next wellbeing re-check is due on {due.isoformat()}. {since}")
    return [{
        "ruleId": rule["ruleId"], "version": rule["version"], "reviewStatus": "draft", "source": rule["source"], "title": rule["title"],
        "measure": measure, "status": "due" if is_due else "upcoming", "dueDate": due.isoformat(), "lastDate": last, "intervalDays": days,
        "daysOver": (dt.date.today() - due).days if is_due else 0, "text": text,
    }]


def _outcomes(episode, assessments):
    episode_id = episode["id"]
    patient_id = episode["patientId"]
    scale_docs = [d.data for d in store.list_kind(clinical.ASSESSMENT_KIND, patient_id) if d.data is not None and d.data.get("episodeId") == episode_id]
    result = []
    for m in measures_for(episode["condition"]):
        if m["fieldId"] is not None:
            entries = sorted(
                ({"date": a.get("date", ""), "saved": a.get("createdAt", ""), "score": (a.get("fields") or {})[m["fieldId"]], "band": ""}
                 for a in assessments if (a.get("fields") or {}).get(m["fieldId"]) is not None),
                key=lambda e: (e["date"], e["saved"]))
        else:
            entries = sorted(
                ({"date": d.get("date", ""), "saved": d.get("savedAt", ""), "score": d.get("score"), "band": d.get("band", "")}
                 for d in scale_docs if d.get("scaleCode") == m["scaleCode"]),
                key=lambda e: (e["date"], e["saved"]))
        scale = scales.find(m["scaleCode"] or "nprs")
        row = {
            "key": m["key"], "name": m["name"], "abbreviation": m["abbreviation"], "group": m["group"], "scaleCode": m["scaleCode"], "frequency": m["frequency"],
            "unit": (scale or {}).get("unit", ""), "higherIsBetter": (scale or {}).get("higher_is_better", False),
            "entries": [{"date": e["date"], "score": e["score"], "band": e["band"]} for e in entries],
        }
        if entries:
            row["baseline"] = {"date": entries[0]["date"], "score": entries[0]["score"]}
            row["latest"] = {"date": entries[-1]["date"], "score": entries[-1]["score"]}
            if len(entries) > 1 and scale is not None:
                change = scales.change(scale, entries[-1]["score"], entries[0]["score"])
                row["change"], row["changeTone"] = change["text"], change["tone"]
        result.append(row)
    return result
