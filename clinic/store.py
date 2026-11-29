"""Generic document access, mirroring the desktop app's DocumentStore: put/get/list/delete by kind,
with an optional parent (a note or plan belongs to a patient). No per-document encryption here (MySQL
itself is the encrypted-at-rest layer); only the patient's name is additionally encrypted, see fields.py."""

from .models import Document


def put(kind, parent_id, data, id=None):
    if id:
        doc, _ = Document.objects.update_or_create(
            id=id, kind=kind, defaults={"parent_id": parent_id, "data": data, "deleted": False}
        )
    else:
        doc = Document.objects.create(kind=kind, parent_id=parent_id, data=data)
    return doc.id


def get(id, kind=None):
    qs = Document.objects.filter(id=id, deleted=False)
    if kind:
        qs = qs.filter(kind=kind)
    doc = qs.first()
    return doc.data if doc else None


def exists(id, kind):
    return Document.objects.filter(id=id, kind=kind, deleted=False).exists()


def list_kind(kind, parent_id=None):
    qs = Document.objects.filter(kind=kind, deleted=False)
    if parent_id is not None:
        qs = qs.filter(parent_id=parent_id)
    return list(qs.order_by("-updated_at"))


def delete(id):
    Document.objects.filter(id=id).update(deleted=True)
