from django.urls import path

from . import profile, views

app_name = "auth"

urlpatterns = [
    path("me/", views.me, name="me"),
    path("login/", views.login_view, name="login"),
    path("logout/", views.logout_view, name="logout"),
    path("signup/", views.signup, name="signup"),
    path("username-check/", views.username_check, name="username-check"),
    path("find-username/", views.find_username, name="find-username"),
    path("password-reset/verify/", views.password_reset_verify, name="password-reset-verify"),
    path("password-reset/", views.password_reset, name="password-reset"),
    path("profile/", profile.profile, name="profile"),
    path("password-change/", profile.password_change, name="password-change"),
    path("withdraw/", profile.withdraw, name="withdraw"),
]
