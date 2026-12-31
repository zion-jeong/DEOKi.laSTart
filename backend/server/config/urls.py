from django.contrib import admin
from django.urls import include, path

from apps.accounts.profile import health_info
from apps.alerts.views import my_settings, push_key, push_subscriptions
from apps.devices import views as devices
from apps.glucose.views import reading_detail, readings, sensor

from .views import health

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", health, name="health"),
    path("api/auth/", include("apps.accounts.urls")),
    path("api/links/", include("apps.accounts.link_urls")),
    path("api/cgm/dexcom/", include("apps.glucose.urls")),
    path("api/cgm/sensor/", sensor, name="cgm-sensor"),
    path("api/glucose/readings/", readings, name="glucose-readings"),
    path("api/glucose/readings/<int:reading_id>/", reading_detail, name="glucose-reading"),
    path("api/health-info/", health_info, name="health-info"),
    path("api/schedules/", include("apps.schedules.urls")),
    path("api/settings/alerts/", my_settings, name="settings-alerts"),
    path("api/push/key/", push_key, name="push-key"),
    path("api/push/subscriptions/", push_subscriptions, name="push-subscriptions"),
    path("api/care/", include("apps.accounts.care_urls")),
    path("api/care/<int:link_id>/robot/", devices.care_robot, name="care-robot"),
    path("api/care/<int:link_id>/journal/", devices.journal, name="care-journal"),
    path("api/robot/", devices.robot, name="robot"),
    path("api/robot/reconnect/", devices.reconnect, name="robot-reconnect"),
    path("api/events/", include("apps.events.urls")),
    path("api/alerts/", include("apps.alerts.urls")),
]
