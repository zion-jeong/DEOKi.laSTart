"""덱스콤 샌드박스 API v3 클라이언트.

DB를 모르는 순수 HTTP 계층이다. 실제 환자 데이터에 잘못 연결되지 않도록
주소를 샌드박스로 고정한다.
문서: https://developer.dexcom.com/docs/dexcom/authentication
"""

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from urllib.parse import urlencode

import httpx

BASE_URL = "https://sandbox-api.dexcom.com"
MAX_WINDOW = timedelta(days=30)


class DexcomError(Exception):
    """덱스콤 호출 실패. 메시지에 토큰이나 응답 본문을 넣지 않는다."""


class DexcomAuthError(DexcomError):
    """코드·토큰이 더 이상 유효하지 않아 다시 연결해야 한다."""


@dataclass(frozen=True)
class TokenSet:
    access_token: str
    refresh_token: str
    expires_in: int


@dataclass(frozen=True)
class Egv:
    record_id: str
    measured_at: datetime
    value: int | None
    status: str
    trend: str
    trend_rate: float | None
    transmitter_id: str = ""  # 송신기(측정기) 고유 번호. 샌드박스는 64자 해시


def parse_time(value):
    """systemTime은 UTC 기준이지만 표시(Z)가 없을 수 있다."""
    parsed = datetime.fromisoformat(value)
    return parsed.replace(tzinfo=UTC) if parsed.tzinfo is None else parsed.astimezone(UTC)


def format_time(value):
    return value.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%S")


class DexcomClient:
    def __init__(self, client_id, client_secret, redirect_uri, transport=None):
        self._client_id = client_id
        self._client_secret = client_secret
        self._redirect_uri = redirect_uri
        self._http = httpx.Client(base_url=BASE_URL, timeout=15, transport=transport)

    def __enter__(self):
        return self

    def __exit__(self, *exc_info):
        self._http.close()

    def authorize_url(self, state):
        query = urlencode(
            {
                "client_id": self._client_id,
                "redirect_uri": self._redirect_uri,
                "response_type": "code",
                "scope": "offline_access",
                "state": state,
            }
        )
        return f"{BASE_URL}/v3/oauth2/login?{query}"

    def exchange_code(self, code):
        return self._request_token(
            grant_type="authorization_code", code=code, redirect_uri=self._redirect_uri
        )

    def refresh(self, refresh_token):
        return self._request_token(grant_type="refresh_token", refresh_token=refresh_token)

    def get_egv_range(self, access_token):
        """혈당 데이터가 있는 (처음, 마지막) 시각. 데이터가 없으면 None."""
        egvs = self._get("/v3/users/self/dataRange", access_token).get("egvs")
        if not egvs:
            return None
        try:
            return parse_time(egvs["start"]["systemTime"]), parse_time(egvs["end"]["systemTime"])
        except (KeyError, TypeError, ValueError) as exc:
            raise DexcomError("덱스콤 dataRange 응답 형식이 예상과 다릅니다.") from exc

    def get_egvs(self, access_token, start, end):
        """start 이상 end 미만 구간의 혈당 기록."""
        if not timedelta(0) < end - start <= MAX_WINDOW:
            raise ValueError("조회 구간은 0보다 크고 30일 이하여야 합니다.")
        body = self._get(
            "/v3/users/self/egvs",
            access_token,
            params={"startDate": format_time(start), "endDate": format_time(end)},
        )
        try:
            return [self._to_egv(record) for record in body["records"]]
        except (KeyError, TypeError, ValueError) as exc:
            raise DexcomError("덱스콤 egvs 응답 형식이 예상과 다릅니다.") from exc

    @staticmethod
    def _to_egv(record):
        unit = record.get("unit")
        # 단위를 잘못 해석하면 위급 판정이 틀어지므로 수치가 있을 때는 mg/dL만 받는다.
        if record.get("value") is not None and unit != "mg/dL":
            raise ValueError(f"지원하지 않는 혈당 단위: {unit}")
        return Egv(
            record_id=record["recordId"],
            measured_at=parse_time(record["systemTime"]),
            value=record.get("value"),
            status=record.get("status") or "",
            trend=record.get("trend") or "",
            trend_rate=record.get("trendRate"),
            transmitter_id=record.get("transmitterId") or "",
        )

    def _request_token(self, **params):
        response = self._send(
            "POST",
            "/v3/oauth2/token",
            data={"client_id": self._client_id, "client_secret": self._client_secret, **params},
        )
        if response.status_code in (400, 401):
            raise DexcomAuthError("덱스콤 인증이 만료되었거나 거절되었습니다. 다시 연결해 주세요.")
        body = self._json(response)
        try:
            return TokenSet(body["access_token"], body["refresh_token"], int(body["expires_in"]))
        except (KeyError, TypeError, ValueError) as exc:
            raise DexcomError("덱스콤 토큰 응답 형식이 예상과 다릅니다.") from exc

    def _get(self, path, access_token, params=None):
        response = self._send(
            "GET", path, params=params, headers={"Authorization": f"Bearer {access_token}"}
        )
        if response.status_code == 401:
            raise DexcomAuthError("덱스콤 접근 토큰이 유효하지 않습니다. 다시 연결해 주세요.")
        return self._json(response)

    def _send(self, method, path, **kwargs):
        try:
            return self._http.request(method, path, **kwargs)
        except httpx.HTTPError as exc:
            raise DexcomError(f"덱스콤 서버에 연결하지 못했습니다 ({type(exc).__name__}).") from exc

    @staticmethod
    def _json(response):
        if not response.is_success:
            raise DexcomError(f"덱스콤 요청 실패 (HTTP {response.status_code}).")
        try:
            body = response.json()
        except ValueError as exc:
            raise DexcomError("덱스콤 응답이 JSON이 아닙니다.") from exc
        if not isinstance(body, dict):
            raise DexcomError("덱스콤 응답 형식이 예상과 다릅니다.")
        return body
