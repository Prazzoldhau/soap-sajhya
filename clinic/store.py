"""Generic document access, mirroring the desktop app's DocumentStore: put/get/list/delete by kind,
with an optional parent (a note or plan belongs to a patient). No per-document encryption here (MySQL
itself is the encrypted-at-rest layer); only the patient's name is additionally encrypted, see fields.py.

Every one of these functions is scoped to the current owner (the logged-in clinic): set once per
request by the bridge view, read with current_owner(). This is the one place that boundary is
enforced, so a clinic can never read, list or overwrite another clinic's documents, even by guessing an
id - the generic store, not each individual command, is what makes that true."""

import contextvars

from .models import Document

_current_owner = contextvars.ContextVar("current_owner", default=None)


def set_current_owner(owner_id):
    _current_owner.set(owner_id)


def current_owner():
    return _current_owner.get()


def put(kind, parent_id, data, id=None):
    owner_id = current_owner()
    if id:
        doc, _ = Document.objects.update_or_create(
            id=id, kind=kind, owner_id=owner_id, defaults={"parent_id": parent_id, "data": data, "deleted": False}
        )
    else:
        doc = Document.objects.create(kind=kind, parent_id=parent_id, data=data, owner_id=owner_id)
    return doc.id


def get(id, kind=None):
    qs = Document.objects.filter(id=id, deleted=False, owner_id=current_owner())
    if kind:
        qs = qs.filter(kind=kind)
    doc = qs.first()
    return doc.data if doc else None


def exists(id, kind):
    return Document.objects.filter(id=id, kind=kind, deleted=False, owner_id=current_owner()).exists()


def list_kind(kind, parent_id=None):
    qs = Document.objects.filter(kind=kind, deleted=False, owner_id=current_owner())
    if parent_id is not None:
        qs = qs.filter(parent_id=parent_id)
    return list(qs.order_by("-updated_at"))


def delete(id):
    Document.objects.filter(id=id, owner_id=current_owner()).update(deleted=True)
