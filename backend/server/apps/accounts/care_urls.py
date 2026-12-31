from django.urls import path

from . import care

app_name = "care"

urlpatterns = [
    path("", care.seniors, name="seniors"),
    path("<int:link_id>/profile/", care.profile, name="profile"),
    path("<int:link_id>/health/", care.health, name="health"),
    path("<int:link_id>/glucose/readings/", care.readings, name="readings"),
    path("<int:link_id>/cgm/sensor/", care.sensor, name="sensor"),
    path("<int:link_id>/schedules/", care.schedules, name="schedules"),
    path("<int:link_id>/schedules/<int:schedule_id>/", care.schedule_detail, name="schedule"),
    path("<int:link_id>/guardians/", care.guardians, name="guardians"),
    path("<int:link_id>/hand-over/", care.hand_over, name="hand-over"),
    path("<int:link_id>/alert-settings/", care.alert_settings, name="alert-settings"),
]
