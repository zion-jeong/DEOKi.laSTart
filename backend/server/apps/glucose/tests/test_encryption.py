from datetime import timedelta

import pytest
from cryptography.fernet import Fernet
from django.core.exceptions import ImproperlyConfigured
from django.db import connection as db
from django.db.migrations.executor import MigrationExecutor
from django.urls import reverse
from django.utils import timezone

from apps.glucose.encryption import decrypt, encrypt
from apps.glucose.models import CgmConnection, CgmSource
from apps.glucose.services import connect_dexcom
from integrations.cgm.dexcom_sandbox.client import TokenSet

FIELDS = {"source": CgmSource.DEXCOM_SANDBOX, "access_token": "access", "refresh_token": "refresh"}


def new_key():
    return Fernet.generate_key().decode()


def stored_tokens():
    with db.cursor() as cursor:
        cursor.execute("SELECT access_token, refresh_token FROM glucose_cgmconnection")
        return cursor.fetchone()


@pytest.fixture
def connection(django_user_model):
    user = django_user_model.objects.create_user("senior", password="pw", role="senior")
    return CgmConnection.objects.create(
        user=user, access_token_expires_at=timezone.now() + timedelta(hours=2), **FIELDS
    )


@pytest.mark.django_db
def test_tokens_are_encrypted_in_db(connection):
    access, refresh = stored_tokens()
    assert "access" not in access and "refresh" not in refresh
    assert (decrypt(access), decrypt(refresh)) == ("access", "refresh")
    connection.refresh_from_db()
    assert (connection.access_token, connection.refresh_token) == ("access", "refresh")


def test_key_rotation(settings):
    old, new = settings.TOKEN_ENCRYPTION_KEYS[0], new_key()
    before = encrypt("token")
    settings.TOKEN_ENCRYPTION_KEYS = [new, old]
    assert decrypt(before) == "token"
    after = encrypt("token")
    settings.TOKEN_ENCRYPTION_KEYS = [new]
    assert decrypt(after) == "token"


@pytest.mark.parametrize("keys", [[], ["too-short"]])
def test_missing_or_malformed_key(settings, keys):
    settings.TOKEN_ENCRYPTION_KEYS = keys
    with pytest.raises(ImproperlyConfigured) as error:
        encrypt("token")
    assert "too-short" not in str(error.value)


@pytest.mark.django_db
def test_lost_key_can_be_recovered_by_reconnecting(connection, settings, admin_client):
    settings.TOKEN_ENCRYPTION_KEYS = [new_key()]
    with pytest.raises(ImproperlyConfigured):
        CgmConnection.objects.get(pk=connection.pk)
    assert admin_client.get(reverse("admin:glucose_cgmconnection_changelist")).status_code == 200

    class Client:
        def exchange_code(self, code):
            return TokenSet("access-new", "refresh-new", 7200)

    connect_dexcom(connection.user, "code", Client())
    assert CgmConnection.objects.get(pk=connection.pk).refresh_token == "refresh-new"


@pytest.mark.django_db(transaction=True)
def test_migration_encrypts_existing_tokens_and_reverts():
    # 회원 표도 그때 모양으로 되돌려야 예전 모델로 사용자를 만들 수 있다.
    def migrate(name):
        targets = [("glucose", name), ("accounts", "0001_initial")]
        MigrationExecutor(db).migrate(targets)
        return MigrationExecutor(db).loader.project_state(targets).apps

    try:
        old_apps = migrate("0001_initial")
        user = old_apps.get_model("accounts", "User").objects.create(username="old", role="senior")
        old_apps.get_model("glucose", "CgmConnection").objects.create(
            user=user, access_token_expires_at=timezone.now(), **FIELDS
        )
        assert stored_tokens() == ("access", "refresh")

        migrate("0002_encrypt_cgm_tokens")
        assert stored_tokens() != ("access", "refresh")
        assert CgmConnection.objects.get().refresh_token == "refresh"

        migrate("0001_initial")
        assert stored_tokens() == ("access", "refresh")
    finally:
        executor = MigrationExecutor(db)
        executor.migrate(executor.loader.graph.leaf_nodes())
