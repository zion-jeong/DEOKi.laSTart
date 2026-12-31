import hashlib
import hmac
import json
import re

import httpx
import pytest

from integrations.sms.solapi import SmsError, SolapiClient

SENT = {"groupInfo": {"groupId": "G1"}, "failedMessageList": []}


def make_client(handler):
    return SolapiClient("key", "secret", httpx.MockTransport(handler))


def test_send_signs_request_and_returns_group_id():
    seen = {}

    def handler(request):
        seen["request"] = request
        return httpx.Response(200, json=SENT)

    with make_client(handler) as client:
        assert client.send("01011112222", "01033334444", "시험") == "G1"

    request = seen["request"]
    assert (request.method, str(request.url)) == ("POST", "https://api.solapi.com/messages/v4/send-many/fast")
    assert json.loads(request.content) == {
        "messages": [{"from": "01011112222", "to": "01033334444", "text": "시험", "autoTypeDetect": True}]
    }
    # 솔라피 공식 SDK와 같은 형식: HMAC-SHA256(secret, date + salt) hex
    match = re.fullmatch(
        r"HMAC-SHA256 ApiKey=key, Date=(\S+), salt=([0-9a-f]{32}), signature=([0-9a-f]{64})",
        request.headers["Authorization"],
    )
    date, salt, signature = match.groups()
    assert signature == hmac.new(b"secret", (date + salt).encode(), hashlib.sha256).hexdigest()


@pytest.mark.parametrize(
    "response",
    [
        httpx.Response(400, json={"errorCode": "ValidationError", "errorMessage": "x"}),
        httpx.Response(500, text="down"),
        httpx.Response(200, json={"groupInfo": {}, "failedMessageList": [{"statusCode": "1062"}]}),
        httpx.Response(200, text="not json"),
    ],
)
def test_failures_raise_sms_error(response):
    with make_client(lambda request: response) as client, pytest.raises(SmsError):
        client.send("01011112222", "01033334444", "시험")


def test_connection_error_raises_sms_error():
    def handler(request):
        raise httpx.ConnectError("no network")

    with make_client(handler) as client, pytest.raises(SmsError):
        client.send("01011112222", "01033334444", "시험")
