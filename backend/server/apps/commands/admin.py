from django.contrib import admin

from .models import RobotCommand


@admin.register(RobotCommand)
class RobotCommandAdmin(admin.ModelAdmin):
    list_display = ("command_id", "robot", "command_type", "status", "created_at")
    list_filter = ("command_type", "status")
    # 이력이라 관리자 화면에서 고치지 않는다
    readonly_fields = [field.name for field in RobotCommand._meta.fields]
