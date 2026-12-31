from django.contrib import admin

from .models import EmergencySms, Event


@admin.register(Event)
class EventAdmin(admin.ModelAdmin):
    list_display = ("event_id", "member", "event_type", "occurred_at", "result", "canceled_at")
    list_filter = ("event_type", "result")
    raw_id_fields = ("member",)


@admin.register(EmergencySms)
class EmergencySmsAdmin(admin.ModelAdmin):
    list_display = ("sms_id", "event", "sms_kind", "status", "detail", "sent_at")
    list_filter = ("sms_kind", "status")
    raw_id_fields = ("event",)
