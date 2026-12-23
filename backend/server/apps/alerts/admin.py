from django.contrib import admin

from .models import Alert


@admin.register(Alert)
class AlertAdmin(admin.ModelAdmin):
    list_display = ("alert_id", "member", "alert_type", "sent_at", "confirmed_at")
    list_filter = ("alert_type",)
    raw_id_fields = ("member", "event", "reading")
