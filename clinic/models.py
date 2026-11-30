import uuid

from django.conf import settings
from django.db import models


def _new_id():
    return uuid.uuid4().hex


class Document(models.Model):
    """One JSON record (patient, SOAP note, plan, assessment, or small bits of meta), the same generic
    shape as the desktop app's encrypted DocumentStore: an id, a kind, an optional parent (a note or
    plan belongs to a patient), and the JSON body itself.

    owner: the clinic (login account) this record belongs to. Every read and write in store.py is
    scoped to the current request's owner, so one clinic's patients are never visible to another.
    Nullable only because it predates per-clinic separation: existing rows made before this field
    existed have no owner and so are invisible until reassigned (see the Document admin)."""

    id = models.CharField(max_length=32, primary_key=True, default=_new_id, editable=False)
    kind = models.CharField(max_length=32, db_index=True)
    parent_id = models.CharField(max_length=32, null=True, blank=True, db_index=True)
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="documents")
    data = models.JSONField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    deleted = models.BooleanField(default=False)

    class Meta:
        indexes = [models.Index(fields=["owner", "kind", "deleted"]), models.Index(fields=["owner", "parent_id", "kind", "deleted"])]
