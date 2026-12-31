from django.contrib import admin

from .models import Schedule, ScheduleDone


@admin.register(Schedule)
class ScheduleAdmin(admin.ModelAdmin):
    list_display = ("schedule_id", "member", "kind", "title", "date", "time", "repeat")
    list_filter = ("kind", "repeat")
    raw_id_fields = ("member",)


@admin.register(ScheduleDone)
class ScheduleDoneAdmin(admin.ModelAdmin):
    list_display = ("done_id", "schedule", "done_on", "done_at")
    raw_id_fields = ("schedule",)
