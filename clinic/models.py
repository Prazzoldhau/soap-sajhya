import uuid

from django.db import models


def _new_id():
    return uuid.uuid4().hex


class Document(models.Model):
    """One JSON record (patient, SOAP note, plan, assessment, or small bits of meta), the same generic
    shape as the desktop app's encrypted DocumentStore: an id, a kind, an optional parent (a note or
    plan belongs to a patient), and the JSON body itself."""

    id = models.CharField(max_length=32, primary_key=True, default=_new_id, editable=False)
    kind = models.CharField(max_length=32, db_index=True)
    parent_id = models.CharField(max_length=32, null=True, blank=True, db_index=True)
    data = models.JSONField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    deleted = models.BooleanField(default=False)

    class Meta:
        indexes = [models.Index(fields=["kind", "deleted"]), models.Index(fields=["parent_id", "kind", "deleted"])]
