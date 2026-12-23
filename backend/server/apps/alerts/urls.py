from django.urls import path

from . import views

app_name = "alerts"

urlpatterns = [
    path("", views.alerts, name="list"),
    path("<int:alert_id>/confirm/", views.confirm, name="confirm"),
]
