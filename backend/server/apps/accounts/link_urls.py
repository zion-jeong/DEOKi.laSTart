from django.urls import path

from . import links

app_name = "links"

urlpatterns = [
    path("", links.link, name="link"),
    path("code/", links.link_code, name="code"),
]
