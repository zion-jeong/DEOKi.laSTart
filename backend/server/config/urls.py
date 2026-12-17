from django.contrib import admin
from django.urls import include, path

from apps.glucose.views import readings

from .views import health

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", health, name="health"),
    path("api/auth/", include("apps.accounts.urls")),
    path("api/cgm/dexcom/", include("apps.glucose.urls")),
    path("api/glucose/readings/", readings, name="glucose-readings"),
]
