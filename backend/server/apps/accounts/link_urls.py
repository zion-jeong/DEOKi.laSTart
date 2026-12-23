from django.urls import path

from . import links

app_name = "links"

urlpatterns = [
    path("", links.links, name="links"),
    path("code/", links.link_code, name="code"),
    path("<int:link_id>/", links.link_detail, name="detail"),
    path("<int:link_id>/approve/", links.approve, name="approve"),
    path("<int:link_id>/primary/", links.make_primary, name="primary"),
]
