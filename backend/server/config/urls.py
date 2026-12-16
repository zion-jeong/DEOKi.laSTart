from django.contrib import admin
from django.urls import include, path

from apps.glucose.views import readings

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("apps.accounts.urls")),
    path("api/cgm/dexcom/", include("apps.glucose.urls")),
    path("api/glucose/readings/", readings, name="glucose-readings"),
]
