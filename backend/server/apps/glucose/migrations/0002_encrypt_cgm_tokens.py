from django.db import migrations

import apps.glucose.encryption
from apps.glucose.encryption import decrypt, encrypt


def _convert(convert):
    def run(apps, schema_editor):
        # 이 시점의 모델은 일반 TextField라서 DB에 있는 값을 그대로 읽고 쓴다.
        connections = apps.get_model("glucose", "CgmConnection").objects.using(
            schema_editor.connection.alias
        )
        for row in connections.select_for_update():
            row.access_token = convert(row.access_token)
            row.refresh_token = convert(row.refresh_token)
            row.save(update_fields=["access_token", "refresh_token"])

    return run


class Migration(migrations.Migration):
    """이미 저장된 토큰을 암호화한다. 되돌리면 다시 평문이 된다."""

    dependencies = [("glucose", "0001_initial")]

    operations = [
        migrations.RunPython(_convert(encrypt), _convert(decrypt)),
        migrations.AlterField(
            model_name="cgmconnection",
            name="access_token",
            field=apps.glucose.encryption.EncryptedTextField(),
        ),
        migrations.AlterField(
            model_name="cgmconnection",
            name="refresh_token",
            field=apps.glucose.encryption.EncryptedTextField(),
        ),
    ]
