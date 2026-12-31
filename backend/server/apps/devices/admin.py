from django.contrib import admin

from .models import JournalEntry, Robot


@admin.register(Robot)
class RobotAdmin(admin.ModelAdmin):
    list_display = ("robot_id", "device_code", "member", "connected", "battery", "last_seen_at")
    raw_id_fields = ("member",)


@admin.register(JournalEntry)
class JournalEntryAdmin(admin.ModelAdmin):
    list_display = ("log_id", "member", "kind", "text", "at")
    list_filter = ("kind",)
    raw_id_fields = ("member",)
