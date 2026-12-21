from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as DjangoUserAdmin

from .models import Guardianship, LinkCode, User


@admin.register(User)
class UserAdmin(DjangoUserAdmin):
    list_display = (*DjangoUserAdmin.list_display, "role")
    list_filter = (*DjangoUserAdmin.list_filter, "role")
    fieldsets = (
        *DjangoUserAdmin.fieldsets,
        ("돌봄 역할", {"fields": ("role",)}),
        ("앱 회원 정보", {"fields": ("name", "birth_date", "phone")}),
    )
    add_fieldsets = (*DjangoUserAdmin.add_fieldsets, ("돌봄 역할", {"fields": ("role",)}))
    search_fields = (*DjangoUserAdmin.search_fields, "name")


@admin.register(Guardianship)
class GuardianshipAdmin(admin.ModelAdmin):
    list_display = ("guardian", "senior", "created_at")
    raw_id_fields = ("guardian", "senior")


@admin.register(LinkCode)
class LinkCodeAdmin(admin.ModelAdmin):
    list_display = ("senior", "code", "expires_at")
    raw_id_fields = ("senior",)
