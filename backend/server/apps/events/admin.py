from django.contrib import admin

from .models import Event


@admin.register(Event)
class EventAdmin(admin.ModelAdmin):
    list_display = ("event_id", "member", "event_type", "occurred_at", "result", "canceled_at")
    list_filter = ("event_type", "result")
    raw_id_fields = ("member",)
