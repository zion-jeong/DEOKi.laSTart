from django.urls import path

from . import views

app_name = "dexcom"

urlpatterns = [
    path("connect/", views.connect, name="connect"),
    path("callback/", views.callback, name="callback"),
]
