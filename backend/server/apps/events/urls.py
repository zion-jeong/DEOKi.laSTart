from django.urls import path

from . import views

app_name = "events"

urlpatterns = [
    path("sos/", views.sos, name="sos"),
    path("<int:event_id>/", views.detail, name="detail"),
    path("<int:event_id>/cancel/", views.cancel, name="cancel"),
]
