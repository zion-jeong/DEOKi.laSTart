from django.urls import path

from . import views

app_name = "schedules"

urlpatterns = [
    path("", views.schedules, name="list"),
    path("<int:schedule_id>/", views.schedule_detail, name="detail"),
    path("<int:schedule_id>/done/", views.done, name="done"),
]
