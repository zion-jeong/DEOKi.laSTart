from django.urls import path

from . import views

app_name = "auth"

urlpatterns = [
    path("me/", views.me, name="me"),
    path("login/", views.login_view, name="login"),
    path("logout/", views.logout_view, name="logout"),
]
