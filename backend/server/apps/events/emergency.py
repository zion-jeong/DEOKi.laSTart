"""119 문자. 시연 중에는 실제 119가 아니라 SMS_EMERGENCY_TO(사람 휴대폰)로 보낸다.

- 보낼 때: 사용자가 누른 응급 119, 덕이가 응급으로 판단한 낙상·오래 안 움직임(괜찮음으로 끝난 것 제외). 사건마다 한 번
- 사용자에게 묻거나 기다리지 않는다 (12-31 변경)
- 보낸 신고가 취소되면 취소 문자 한 통 (사용자 본인 또는 보호자가 대신 취소)
- 먼저 pending으로 한 줄을 잡고 보낸 뒤 결과를 적는다. 같은 사건이 두 번 와도 한 번만 보낸다
- 휴대폰 번호(01X)가 아니면 보내지 않는다. 119·112 같은 긴급·특수번호로는 설정을 잘못해도 나가지 않는다
- 설정(키·번호)이 없으면 보내지 않고 기록만 남긴다 (로컬·테스트)
"""

import logging
import re
from datetime import timedelta

from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.accounts.models import Guardianship
from integrations.sms.solapi import SmsError, SolapiClient

from .models import EmergencySms, Event

logger = logging.getLogger(__name__)

MOBILE = re.compile(r"01[016789]\d{7,8}")
PENDING_LIMIT = timedelta(minutes=2)  # 이보다 오래 pending이면 화면에는 실패로 알린다


def needs_report(event):
    return event.event_type == Event.Type.SOS or event.result != Event.Result.NORMAL


def address_of(senior):
    return " ".join(part for part in (senior.address, senior.address_detail) if part)


def send_report(event):
    _send(event, EmergencySms.Kind.REPORT, report_text(event), address=address_of(event.member) or "주소 없음")


def send_cancel(event):
    """신고 문자가 나간 사건만 취소 문자를 보낸다."""
    if event.emergency_sms.filter(sms_kind=EmergencySms.Kind.REPORT, status=EmergencySms.Status.SENT).exists():
        who = "본인이 취소함" if event.canceled_by_id == event.member_id else "보호자가 통화 후 취소함"
        _send(event, EmergencySms.Kind.CANCEL, f"[덕이·시연] {event.member.name}님 응급신고 취소 ({who})")


def report_text(event):
    senior = event.member
    if event.event_type == Event.Type.SOS:
        what = "응급 119 버튼"
    elif event.result:
        what = f"{event.get_event_type_display()} 감지, {event.get_result_display()}"
    else:
        what = f"{event.get_event_type_display()} 감지"
    return "\n".join(
        [
            f"[덕이 응급신고·시연] {senior.name}({_age_gender(senior)}) {what}",
            f"{timezone.localtime(event.occurred_at):%m-%d %H:%M} 발생",
            f"주소: {address_of(senior) or '주소 없음'}",
            f"보호자: {_primary_guardian(senior)}",
        ]
    )


def report_status(event):
    """신고 문자 기록 → {status, at, address} 또는 None. pending이 오래 머물면 failed. 설정이 없어 안 보낸 것도 failed."""
    sms = next((row for row in event.emergency_sms.all() if row.sms_kind == EmergencySms.Kind.REPORT), None)
    if sms is None:
        return None
    status = sms.status
    if status == EmergencySms.Status.SKIPPED or (
        status == EmergencySms.Status.PENDING and timezone.now() - sms.sent_at > PENDING_LIMIT
    ):
        status = EmergencySms.Status.FAILED
    return {"status": status, "at": sms.sent_at.isoformat(), "address": sms.address}


def _send(event, kind, text, address=""):
    try:
        with transaction.atomic():
            sms = EmergencySms.objects.create(
                event=event, sms_kind=kind, status=EmergencySms.Status.PENDING, address=address
            )
    except IntegrityError:  # 이미 보냈거나 보내는 중
        return
    sms.status, detail = _deliver(text)
    sms.detail = detail[:200]
    sms.save(update_fields=["status", "detail"])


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
