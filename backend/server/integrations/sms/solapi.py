"""솔라피(SOLAPI) 문자 발송. 요청 형식은 공식 Python SDK(github.com/solapi/solapi-python)와 같다.

API 키에 허용 IP(배포 서버 고정 IP)가 등록돼 있어 다른 곳에서는 발송이 거절된다.
"""

import hashlib
import hmac
import uuid
from datetime import datetime

import httpx

BASE_URL = "https://api.solapi.com"
SEND_PATH = "/messages/v4/send-many/fast"


class SmsError(Exception):
    """보내지 못함. 메시지는 기록에 남길 수 있는 짧은 설명 (키·번호 없음)."""


class SolapiClient:
    def __init__(self, api_key, api_secret, transport=None):
        self._api_key = api_key
        self._api_secret = api_secret
        self._http = httpx.Client(base_url=BASE_URL, timeout=10, transport=transport)

    def __enter__(self):
        return self

    def __exit__(self, *exc_info):
        self._http.close()

    def send(self, sender, to, text):
        """한 통 보내고 그룹 ID를 돌려준다. 단문·장문은 솔라피가 길이로 고른다."""
        body = {"messages": [{"from": sender, "to": to, "text": text, "autoTypeDetect": True}]}
        try:
            response = self._http.post(SEND_PATH, json=body, headers={"Authorization": self._authorization()})
        except httpx.HTTPError as exc:
            raise SmsError(f"솔라피에 연결하지 못함 ({type(exc).__name__})") from exc
        if not response.is_success:
            raise SmsError(f"솔라피 발송 거절 (HTTP {response.status_code})")
        try:
            data = response.json()
        except ValueError as exc:
            raise SmsError("솔라피 응답이 JSON이 아님") from exc
        failed = data.get("failedMessageList") or []
        if failed:
            raise SmsError(f"솔라피 발송 실패 ({failed[0].get('statusCode')} {failed[0].get('statusMessage')})")
        return (data.get("groupInfo") or {}).get("groupId", "")

    def _authorization(self):
        date = datetime.now().astimezone().isoformat()
        salt = uuid.uuid4().hex
        signature = hmac.new(self._api_secret.encode(), (date + salt).encode(), hashlib.sha256).hexdigest()
        return f"HMAC-SHA256 ApiKey={self._api_key}, Date={date}, salt={salt}, signature={signature}"
