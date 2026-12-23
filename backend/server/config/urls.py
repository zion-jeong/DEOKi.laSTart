from django.contrib import admin
from django.urls import include, path

from apps.glucose.views import readings, sensor

from .views import health

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", health, name="health"),
    path("api/auth/", include("apps.accounts.urls")),
    path("api/links/", include("apps.accounts.link_urls")),
    path("api/cgm/dexcom/", include("apps.glucose.urls")),
    path("api/cgm/sensor/", sensor, name="cgm-sensor"),
    path("api/glucose/readings/", readings, name="glucose-readings"),
    path("api/events/", include("apps.events.urls")),
    path("api/alerts/", include("apps.alerts.urls")),
]
