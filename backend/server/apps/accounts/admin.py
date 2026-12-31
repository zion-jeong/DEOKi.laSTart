from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as DjangoUserAdmin
from django.contrib.auth.forms import AdminUserCreationForm, UserChangeForm

from .models import Guardianship, User


class MemberCreationForm(AdminUserCreationForm):
    class Meta:
        model = User
        fields = ("username",)


class MemberChangeForm(UserChangeForm):
    class Meta:
        model = User
        fields = "__all__"


@admin.register(User)
class UserAdmin(DjangoUserAdmin):
    """회원 관리: 조회·검색, 비밀번호 바꿔 주기, 계정 막기(사용 가능 여부)."""

    form = MemberChangeForm
    add_form = MemberCreationForm
    list_display = ("member_id", "username", "name", "role", "phone", "is_active", "last_login")
    list_filter = ("role", "is_active", "is_staff")
    search_fields = ("member_id", "username", "name", "phone")
    ordering = ("member_id",)
    readonly_fields = ("member_id", "link_code", "agreed_at", "health_agreed_at", "last_login", "date_joined")
    filter_horizontal = ()
    fieldsets = (
        (None, {"fields": ("member_id", "username", "password")}),
        ("회원 정보", {"fields": ("role", "name", "gender", "phone", "email", "birth_date", "postcode", "address", "address_detail", "link_code")}),
        ("동의", {"fields": ("agreed_at", "health_agreed_at")}),
        ("상태", {"fields": ("is_active", "is_staff", "last_login", "date_joined")}),
    )
    add_fieldsets = (
        (None, {"classes": ("wide",), "fields": ("username", "usable_password", "password1", "password2")}),
        ("회원 정보", {"fields": ("role", "name", "gender", "phone", "birth_date", "is_staff")}),
    )


@admin.register(Guardianship)
class GuardianshipAdmin(admin.ModelAdmin):
    list_display = ("link_id", "guardian", "senior", "relation", "level", "approved", "linked_at")
    list_filter = ("approved", "level")
    raw_id_fields = ("guardian", "senior")
