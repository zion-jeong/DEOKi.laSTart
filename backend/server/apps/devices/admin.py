from django.contrib import admin

from .models import Robot


@admin.register(Robot)
class RobotAdmin(admin.ModelAdmin):
    list_display = ("robot_id", "device_code", "member", "connected", "battery", "last_seen_at")
    raw_id_fields = ("member",)
