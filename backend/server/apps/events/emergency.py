"""119 문자. 시연 중에는 실제 119가 아니라 SMS_EMERGENCY_TO(사람 휴대폰)로 보낸다.

- 보낼 때: SOS, 그리고 낙상·오래 안 움직임 중 확인 결과가 도움 필요·응답 없음일 때. 사건마다 한 번
- 보낸 신고가 취소되면 취소 문자 한 통
- 휴대폰 번호(01X)가 아니면 보내지 않는다. 119·112 같은 긴급·특수번호로는 설정을 잘못해도 나가지 않는다
- 설정(키·번호)이 없으면 보내지 않고 기록만 남긴다 (로컬·테스트)
"""

import logging
import re

from django.conf import settings
from django.utils import timezone

from apps.accounts.models import Guardianship
from integrations.sms.solapi import SmsError, SolapiClient

from .models import EmergencySms, Event

logger = logging.getLogger(__name__)

MOBILE = re.compile(r"01[016789]\d{7,8}")
HELP_RESULTS = {Event.Result.NEED_HELP, Event.Result.NO_RESPONSE}


def needs_report(event):
    return event.event_type == Event.Type.SOS or event.result in HELP_RESULTS


def send_report(event):
    _send(event, EmergencySms.Kind.REPORT, report_text(event))


def send_cancel(event):
    """신고 문자가 나간 사건만 취소 문자를 보낸다."""
    if event.emergency_sms.filter(sms_kind=EmergencySms.Kind.REPORT, status=EmergencySms.Status.SENT).exists():
        _send(event, EmergencySms.Kind.CANCEL, f"[덕이·시연] {event.member.name}님 응급신고 취소 (본인이 SOS를 취소함)")


def report_text(event):
    senior = event.member
    what = "SOS" if event.event_type == Event.Type.SOS else f"{event.get_event_type_display()}, {event.get_result_display()}"
    address = " ".join(part for part in (senior.address, senior.address_detail) if part) or "미등록"
    return "\n".join(
        [
            f"[덕이 응급신고·시연] {senior.name}({_age_gender(senior)}) {what}",
            f"{timezone.localtime(event.occurred_at):%m-%d %H:%M} 발생",
            f"주소: {address}",
            f"보호자: {_primary_guardian(senior)}",
        ]
    )


def _send(event, kind, text):
    if event.emergency_sms.filter(sms_kind=kind).exists():
        return
    status, detail = _deliver(text)
    EmergencySms.objects.create(event=event, sms_kind=kind, status=status, detail=detail[:200])


def _deliver(text):
    to = settings.SMS_EMERGENCY_TO.replace("-", "")
    if not (settings.SOLAPI_API_KEY and settings.SOLAPI_API_SECRET and settings.SMS_FROM and to):
        return EmergencySms.Status.SKIPPED, "문자 설정이 없음"
    if not MOBILE.fullmatch(to):
        return EmergencySms.Status.FAILED, "받는 번호가 휴대폰 번호가 아니라 보내지 않음"
    try:
        with SolapiClient(settings.SOLAPI_API_KEY, settings.SOLAPI_API_SECRET) as client:
            return EmergencySms.Status.SENT, client.send(settings.SMS_FROM.replace("-", ""), to, text)
    except SmsError as exc:
        logger.warning("119 문자 발송 실패: %s", exc)
        return EmergencySms.Status.FAILED, str(exc)


def _age_gender(senior):
    age = age_of(senior.birth_date)
    parts = [f"만 {age}세" if age is not None else "", senior.get_gender_display() if senior.gender else ""]
    return ", ".join(part for part in parts if part) or "정보 없음"


def age_of(born):
    """만 나이. 생년월일이 없으면 None."""
    if born is None:
        return None
    today = timezone.localdate()
    return today.year - born.year - ((today.month, today.day) < (born.month, born.day))


def _primary_guardian(senior):
    link = (
        Guardianship.objects.filter(senior=senior, level=Guardianship.Level.PRIMARY, approved=True)
        .select_related("guardian")
        .first()
    )
    if link is None:
        return "없음"
    phone = link.guardian.phone
    if len(phone) == 11:
        phone = f"{phone[:3]}-{phone[3:7]}-{phone[7:]}"
    return f"{link.guardian.name}({link.relation}) {phone}"
