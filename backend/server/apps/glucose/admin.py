from django.contrib import admin

from .models import CgmConnection, CgmSensor, GlucoseReading


class ReadOnlyAdmin(admin.ModelAdmin):
    """외부에서 받아온 데이터라 손으로 만들거나 고치지 않는다."""

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False


@admin.register(CgmConnection)
class CgmConnectionAdmin(ReadOnlyAdmin):
    list_display = ("user", "source", "created_at", "last_synced_at")
    fields = ("user", "source", "created_at", "last_synced_at")  # 토큰은 표시하지 않음

    def get_queryset(self, request):
        return super().get_queryset(request).defer("access_token", "refresh_token")


@admin.register(GlucoseReading)
class GlucoseReadingAdmin(ReadOnlyAdmin):
    list_display = ("member", "measured_at", "value_mg_dl", "glucose_level", "reading_source")
    list_filter = ("reading_source", "glucose_level")
    date_hierarchy = "measured_at"


@admin.register(CgmSensor)
class CgmSensorAdmin(admin.ModelAdmin):
    """앱에서 등록한다."""

    list_display = ("member", "sensor_name", "serial_no", "connected_on", "wear_days", "connected", "last_received_at")
    raw_id_fields = ("member",)
