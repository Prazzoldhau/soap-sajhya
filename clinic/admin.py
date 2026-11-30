from django.contrib import admin

from .models import Document


@admin.register(Document)
class DocumentAdmin(admin.ModelAdmin):
    """Mainly for reassigning a document's owner by hand (for example recovering test data created
    before per-clinic separation, which has no owner and so is invisible to every clinic)."""

    list_display = ("id", "kind", "owner", "parent_id", "updated_at", "deleted")
    list_filter = ("kind", "owner", "deleted")
    search_fields = ("id", "parent_id")
    autocomplete_fields = ("owner",)
