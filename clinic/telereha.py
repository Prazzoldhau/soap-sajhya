"""Telerehabilitation video sessions. The call itself runs entirely on Jitsi Meet's free public
instance (meet.jit.si) - embedded in an iframe, nothing self-hosted. This module only keeps a short
record of each session against the patient: when it was started, and a room name unguessable enough
that a stranger can't join it. Nothing about the call's content (video, audio) ever touches this
server."""

import datetime as dt
import secrets

from . import clinical, store

KIND = "telereha"


class TelerehaError(Exception):
    """A problem the user should be told about in plain words."""


def _now():
    return dt.datetime.now(dt.timezone.utc).isoformat()


def _room_name():
    # no patient information at all, so the room name itself reveals nothing if ever seen out of context
    return "sajhya-tr-" + secrets.token_hex(12)


def start_session(patient_id):
    clinical.require_patient(patient_id)
    session = {"patientId": patient_id, "room": _room_name(), "startedAt": _now()}
    id = store.put(KIND, patient_id, session)
    session["id"] = id
    return session


def list_sessions(patient_id):
    rows = []
    for d in store.list_kind(KIND, patient_id):
        s = dict(d.data)
        s["id"] = d.id
        rows.append(s)
    return sorted(rows, key=lambda s: s.get("startedAt", ""), reverse=True)
