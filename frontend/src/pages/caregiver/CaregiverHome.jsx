import { ArrowDown, ArrowRight, ArrowUp, ChevronRight, MessageSquare, Phone, Plus, Siren } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";

import { confirmAlert } from "../../api/alerts.js";
import { kindOf } from "../../api/schedules.js";
import { TARGET } from "../../components/charts/bands.js";
import { formatTime } from "../../components/charts/format.js";
import BottomSheet, { SheetClose } from "../../components/ui/BottomSheet.jsx";
import Button from "../../components/ui/Button.jsx";
import { Face, statusDot } from "../../components/ui/list.jsx";
import { Page } from "../../components/ui/Screen.jsx";
import { DeokiFace } from "../../components/ui/Art.jsx";
import { SensorOff } from "../../components/ui/SensorConnect.jsx";
import { LoadState } from "../../components/ui/States.jsx";
import { isEmergency } from "../../hooks/useAlertWatch.js";
import { useAuth } from "../../hooks/useAuth.js";
import { useCare } from "../../hooks/useCare.js";
import { dailyPoints, dayRange, minuteOfDay, readingsOfDay, todayKey } from "../senior/dailyReport.js";
import { trendOf } from "../senior/glucoseText.js";
import { call119 } from "./call119.js";
import { alertOf, autoReported, byUrgency, careLine, careStatus, emergencyName } from "./care.js";
import { careLevelOf, STATUS_TEXT } from "./level.js";

const RELOAD_MS = 60 * 1000;

/*
 * 보호자 홈 (Figma A′: 홈 · 연락하기 시트 · 응급 상황)
 * 위에는 돌보는 분 얼굴 줄(테두리 색 = 상태), 아래에는 한 분마다 카드 한 장. 급한 분부터 보여줘요.
 */
export default function CaregiverHome() {
  const care = useCare();
  const { alerts, reload: reloadAlerts } = useOutletContext();
  const { reload } = care;
  const [calling, setCalling] = useState(null);
  const [shown, setShown] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const cards = useRef(null);
  const urgent = alerts.find(isEmergency);
  const seniors = useMemo(() => byUrgency(care.seniors, alerts), [care.seniors, alerts]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
      reload();
    }, RELOAD_MS);
    return () => clearInterval(timer);
  }, [reload]);

  // 가장 왼쪽에 보이는 카드가 몇 번째인지
  const onScroll = (e) => {
    const { scrollLeft, scrollWidth, clientWidth } = e.currentTarget;
    const end = scrollWidth - clientWidth;
    if (end > 0) setShown(Math.round((scrollLeft / end) * (seniors.length - 1)));
  };
  const goTo = (i) => cards.current?.children[i]?.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });

  return (
    <Page title={<span className="sr-only">홈</span>} tab="guardian" chatbot={false} className="px-0!">
      {urgent && (
        <EmergencyBanner alert={urgent} seniors={care.seniors} onCall={setCalling} onConfirmed={reloadAlerts} />
      )}
      <LoadState state={care}>
        {() =>
          care.seniors.length === 0 ? (
            <NoSenior />
          ) : (
            <>
              <Stories seniors={seniors} alerts={alerts} onPick={goTo} />
              <div className="flex items-baseline justify-between px-lg">
                <h2 className="text-title2 font-bold text-ink">오늘 한눈에</h2>
                <p className="text-mini text-muted">
                  {seniors.length > 1 ? `${shown + 1} / ${seniors.length}명 · 좌우로 보기` : "돌보는 분 1명"}
                </p>
              </div>
              <div
                ref={cards}
                onScroll={onScroll}
                className="flex snap-x snap-mandatory scroll-px-lg [scrollbar-width:none] gap-md overflow-x-auto px-lg"
              >
                {seniors.map((s) => (
                  <div
                    key={s.link_id}
                    className={`flex shrink-0 snap-start flex-col gap-md ${seniors.length > 1 ? "w-[342px] max-w-[92%]" : "w-full"}`}
                  >
                    <SeniorCard
                      senior={s}
                      alert={alertOf(alerts, s, seniors.length)}
                      now={now}
                      onCall={() => setCalling(s)}
                    />
                    {s.schedules && <Upcoming senior={s} />}
                  </div>
                ))}
              </div>
              {seniors.length > 1 && (
                <span className="flex items-center justify-center gap-sm" aria-hidden>
                  {seniors.map((s, i) => (
                    <span key={s.link_id} className={`rounded-full ${i === shown ? "size-[8px] bg-brand" : "size-[6px] bg-line"}`} />
                  ))}
                </span>
              )}
            </>
          )
        }
      </LoadState>
      {calling && <CallSheet person={calling} onClose={() => setCalling(null)} />}
    </Page>
  );
}

/** 얼굴 줄. 누르면 그 분 카드로 넘어가요 */
function Stories({ seniors, alerts, onPick }) {
  const navigate = useNavigate();
  const item = "flex w-[68px] shrink-0 cursor-pointer flex-col items-center gap-[2px] text-center";
  return (
    <div className="no-scrollbar flex gap-lg overflow-x-auto px-xl">
      {seniors.map((s, i) => {
        const { status, last } = careStatus(s, alertOf(alerts, s, seniors.length));
        const level = careStatus(s);
        return (
          <button key={s.link_id} type="button" onClick={() => onPick(i)} className={item} aria-label={`${s.name}님 ${level.text}, 카드 보기`}>
            <Face name={s.name} status={status} size={68} />
            <span className={`mt-xs max-w-full truncate text-sub text-ink ${status === "danger" ? "font-bold" : "font-medium"}`}>{s.name}</span>
            <span className={`text-mini leading-[1rem] font-bold ${last ? STATUS_TEXT[level.status] : "font-medium text-muted"}`}>
              {last ? level.text : level.status === "none" ? "기록 없음" : (s.relation ?? "")}
            </span>
          </button>
        );
      })}
      <button type="button" onClick={() => navigate("/link")} className={item}>
        <span className="flex size-[68px] items-center justify-center rounded-full border-2 border-dashed border-line-strong text-muted">
          <Plus size={24} aria-hidden />
        </span>
        <span className="mt-xs text-sub font-medium text-muted">추가</span>
      </button>
    </div>
  );
}

function EmergencyBanner({ alert, seniors, onCall, onConfirmed }) {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const person = alert.senior ?? (seniors.length === 1 ? seniors[0] : null);
  const auto = autoReported(alert);
  const place = [formatTime(alert.sent_at), alert.place, auto ? "119 자동 신고됨" : alert.state].filter(Boolean).join(" · ");
  const confirm = () =>
    confirmAlert(alert.alert_id).then(
      () => {
        onConfirmed();
        navigate(`/g/emergency/${alert.alert_id}`); // 처리 완료 화면
      },
      (failure) => setError(failure.message),
    );

  return (
    <section role="alert" className="-mt-lg flex flex-col gap-md bg-sos px-lg py-lg text-white">
      <Link to={`/g/emergency/${alert.alert_id}`} className="flex items-center gap-md">
        <Siren size={28} className="shrink-0" aria-hidden />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-title1 font-bold">{alert.message}</span>
          <span className="text-body">{place}</span>
        </span>
        <ChevronRight size={22} aria-hidden />
      </Link>
      <div className="flex gap-sm">
        {person?.phone && (
          <button
            type="button"
            onClick={() => onCall(person)}
            className="min-h-[48px] flex-1 cursor-pointer rounded-xl bg-white text-title2 font-bold text-sos active:bg-sos-subtle"
          >
            전화하기
          </button>
        )}
        <button
          type="button"
          onClick={() => (auto ? navigate(`/g/emergency/${alert.alert_id}`) : setError(call119(alert.event_id)))}
          className="min-h-[48px] flex-1 cursor-pointer rounded-xl border-2 border-white bg-sos text-title2 font-bold active:bg-sos-pressed"
        >
          {auto ? "신고 상황 보기" : "119 신고"}
        </button>
      </div>
      <button type="button" onClick={confirm} className="min-h-[40px] cursor-pointer self-start text-body font-medium underline underline-offset-4">
        확인했어요 · 알림 끄기
      </button>
      {error && <p className="text-body">{error}</p>}
    </section>
  );
}

const SOURCE = { cgm: "연속혈당측정기", manual: "직접 입력" };

/** "방금 · 연속혈당측정기". 출처는 서버가 알려 준 것만 써요 */
function sourceText(readings, last, now) {
  const minutes = Math.floor((now - new Date(last.at).getTime()) / 60000);
  const when = minutes < 5 ? "방금" : minutes < 60 ? `${minutes}분 전` : formatTime(last.at);
  const source = SOURCE[readings.find((r) => r.measured_at === last.at)?.reading_source];
  return [when, source].filter(Boolean).join(" · ");
}

const TREND = { up: [ArrowUp, "오르는 중"], down: [ArrowDown, "내려가는 중"], flat: [ArrowRight, "그대로"] };

function SeniorCard({ senior, alert, now, onCall }) {
  const { pick } = useCare();
  const navigate = useNavigate();
  const { status, last } = careStatus(senior, alert);
  const manual = Boolean(last) && senior.readings.every((r) => r.reading_source === "manual");
  const source = last && [sourceText(senior.readings, last, now), manual && senior.sensor_connected === false && "측정기 연결 안 됨"].filter(Boolean).join(" · ");
  const glucose = careStatus(senior).status;
  const [Trend, trendLabel] = TREND[trendOf(senior.readings ?? [])] ?? [];

  return (
    <section
      aria-label={`${senior.name}님`}
      className={`flex flex-1 flex-col gap-sm rounded-2xl bg-subtle p-lg ${alert ? "border-2 border-sos" : "border border-line"}`}
    >
      <div className="flex min-h-[36px] items-center gap-sm">
        {/* 글씨가 크거나 화면이 좁으면 상태 문구가 이름 아래로 내려가요 (이름이 잘리지 않게) */}
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-sm gap-y-xs">
          <span className="flex max-w-full min-w-0 items-center gap-sm">
            <span className={`size-[10px] shrink-0 rounded-full ${statusDot(status)}`} aria-hidden />
            <h3 className="truncate text-title2 font-bold text-ink">{senior.name}님</h3>
          </span>
          {alert && (
            <span className="shrink-0 rounded-full bg-sos-subtle px-sm py-xs text-status text-sos">
              {emergencyName(alert)} · {formatTime(alert.sent_at)}
            </span>
          )}
        </div>
        {senior.phone && (
          <button
            type="button"
            aria-label={`${senior.name}님께 연락하기`}
            onClick={onCall}
            className={`ml-auto flex size-[40px] shrink-0 cursor-pointer items-center justify-center rounded-full ${alert ? "bg-sos-soft text-sos" : "bg-brand-subtle text-brand"}`}
          >
            <Phone size={20} aria-hidden />
          </button>
        )}
      </div>
      {!last && senior.sensor_connected === false && <SensorOff name={senior.name} />}
      {last && (
        <>
          <p className="flex flex-wrap items-center gap-xs">
            <span className={`text-title2 font-bold ${STATUS_TEXT[glucose]}`}>{last.value}</span>
            <span className="text-caption text-muted">mg/dL</span>
            {Trend && <Trend size={18} strokeWidth={2.5} className={STATUS_TEXT[glucose]} aria-label={trendLabel} />}
            <span className="pl-xs text-mini text-muted">{source}</span>
          </p>
          <MiniChart readings={senior.readings} status={glucose} now={now} manual={manual} />
          <Link
            to="/g/report/daily"
            onClick={() => pick(senior.link_id)}
            className="flex min-h-[36px] items-center self-start text-sub font-medium text-brand-dark"
          >
            자세히 보기 <ChevronRight size={16} aria-hidden />
          </Link>
        </>
      )}
      <div className="mt-auto flex items-center gap-md px-xs text-body font-medium text-ink">
        <DeokiFace size={26} />
        <span className="min-w-0 flex-1 whitespace-pre-line">{careLine(senior, alert)}</span>
        <button
          type="button"
          aria-label={`${senior.name}님에 대해 덕이와 채팅하기`}
          onClick={() => {
            pick(senior.link_id);
            navigate("/g/talk");
          }}
          className="flex size-[40px] shrink-0 cursor-pointer items-center justify-center rounded-full bg-brand-soft text-brand active:bg-brand-pressed"
        >
          <MessageSquare size={20} aria-hidden />
        </button>
      </div>
    </section>
  );
}

const LINE = { ok: "var(--color-ok)", warn: "var(--color-glucose-high)", danger: "var(--color-glucose-very-high)" };
const dotColor = (value) => {
  const { status } = careLevelOf(value);
  return status === "ok" ? "var(--color-brand-dark)" : LINE[status];
};
const HOUR = 60 * 60 * 1000;
const [TOP, BOTTOM] = [300, 40];
const yOf = (value) => ((TOP - Math.min(TOP, Math.max(BOTTOM, value))) / (TOP - BOTTOM)) * 100;

/** 오늘 아침부터 지금까지 작은 그래프. 측정기 기록은 선, 직접 입력은 점 */
function MiniChart({ readings, status, now, manual }) {
  const { points, from, to } = useMemo(() => {
    const today = dailyPoints(readingsOfDay(readings, todayKey()));
    const midnight = dayRange(todayKey()).start.getTime();
    const start = now - midnight > 7 * HOUR ? midnight + 6 * HOUR : midnight;
    return { points: today.filter((p) => new Date(p.at).getTime() >= start), from: start, to: now };
  }, [readings, now]);
  const xy = points.map((p) => [((new Date(p.at).getTime() - from) / (to - from)) * 100, yOf(p.value)]);
  const end = xy.at(-1);

  return (
    <figure>
      <div className="relative h-[80px]" aria-hidden>
        <span
          className="absolute inset-x-0 rounded-sm bg-ok-subtle"
          style={{ top: `${yOf(TARGET[1])}%`, height: `${yOf(TARGET[0]) - yOf(TARGET[1])}%` }}
        />
        {manual ? (
          points.map((p, i) => (
            <span
              key={p.at}
              className="absolute size-[8px] -translate-1/2 rounded-full"
              style={{ left: `${xy[i][0]}%`, top: `${xy[i][1]}%`, background: dotColor(p.value) }}
            />
          ))
        ) : (
          <>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
              <polyline
                points={xy.map((p) => p.join(",")).join(" ")}
                fill="none"
                stroke={LINE[status]}
                strokeWidth="2"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            {end && (
              <span
                className="absolute size-[6px] -translate-1/2 rounded-full"
                style={{ left: `${end[0]}%`, top: `${end[1]}%`, background: LINE[status] }}
              />
            )}
          </>
        )}
      </div>
      <figcaption className="mt-xs flex justify-between text-[12px] text-muted">
        <span>{minuteOfDay(from) === 0 ? "00:00" : "06:00"}</span>
        <span className="flex items-center gap-xs">
          {manual ? (
            "점 = 직접 입력한 기록"
          ) : (
            <>
              <span className="size-[11px] border border-tone-ok bg-ok-subtle" aria-hidden /> = 목표 범위
            </>
          )}
        </span>
        <span>지금</span>
      </figcaption>
    </figure>
  );
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

const CHIPS = 3; // 다가오는 일정은 3개까지

/** 오늘 날짜 + 다가오는 일정. 누르면 일정 관리로 */
function Upcoming({ senior }) {
  const today = todayKey();
  const minute = minuteOfDay(new Date());
  const left = senior.schedules.filter((s) => {
    const [h, m] = s.time.split(":").map(Number);
    return s.date === today && !s.done && h * 60 + m >= minute;
  }).length;
  const next = senior.schedules.filter((s) => s.date > today).slice(0, CHIPS);
  const days = [...new Set(next.map((s) => s.date))];
  const weekday = (key) => `${WEEKDAYS[new Date(key).getUTCDay()]}요일`;

  return (
    <Link
      to={`/g/care/${senior.link_id}/calendar`}
      aria-label={`${senior.name}님 일정 보기`}
      className="flex min-h-[150px] gap-md rounded-[20px] border border-line bg-page p-lg active:bg-subtle"
    >
      <span className="flex w-[88px] shrink-0 flex-col">
        <span className="text-sub font-bold text-brand-dark">{weekday(today)}</span>
        <span className="text-[2.75rem] leading-[3.25rem] text-ink">{Number(today.slice(8))}</span>
        <span className="mt-auto text-caption text-muted">{left > 0 ? `오늘 ${left}개 남음` : "오늘 일정 끝"}</span>
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-sm">
        {days.length === 0 && <span className="my-auto text-caption text-muted">다가오는 일정이 없어요</span>}
        {days.map((key) => (
          <span key={key} className="flex flex-col gap-xs">
            <span className="text-mini font-bold text-muted">
              {weekday(key)} · {Number(key.slice(5, 7))}월 {Number(key.slice(8))}일
            </span>
            {next
              .filter((s) => s.date === key)
              .map((s) => {
                const kind = kindOf(s.kind);
                return (
                  <span key={`${s.schedule_id}${s.time}`} className={`flex items-center gap-[6px] rounded-full py-[4px] pr-[10px] pl-[6px] text-caption font-medium ${kind.tag}`}>
                    <span className={`size-[14px] shrink-0 rounded-full ${kind.dot}`} aria-hidden />
                    <span className="truncate">
                      {s.time} {s.title || kind.label}
                    </span>
                  </span>
                );
              })}
          </span>
        ))}
      </span>
    </Link>
  );
}

/** 전화 · 문자 고르기 */
function CallSheet({ person, onClose }) {
  const number = person.phone.replace(/\D/g, "");
  const ways = [
    { href: `tel:${number}`, icon: Phone, title: "전화하기", desc: "휴대폰으로 전화 걸기", main: true },
    { href: `sms:${number}`, icon: MessageSquare, title: "문자 보내기", desc: "짧은 안부 · 확인 문자 보내기" },
  ];
  return (
    <BottomSheet onClose={onClose} label={`${person.name}님께 연락하기`}>
      <h2 className="text-title1 font-bold text-ink">{person.name}님께 연락하기</h2>
      <p className="mb-md text-body text-muted">{person.phone}</p>
      <div className="flex flex-col gap-md">
        {ways.map(({ href, icon: Icon, title, desc, main }) => (
          <a
            key={title}
            href={href}
            className={`flex min-h-[72px] items-center gap-lg rounded-xl px-lg ${main ? "bg-brand-subtle text-brand-dark" : "bg-subtle text-ink"}`}
          >
            <span className={`flex size-[44px] shrink-0 items-center justify-center rounded-full ${main ? "bg-brand text-white" : "bg-page"}`}>
              <Icon size={22} aria-hidden />
            </span>
            <span className="flex flex-col">
              <span className="text-title2 font-bold">{title}</span>
              <span className="text-caption text-muted">{desc}</span>
            </span>
          </a>
        ))}
      </div>
      <SheetClose onClick={onClose} />
    </BottomSheet>
  );
}

/** 연결된 분이 없을 때 (연결 전 · 승인 기다리는 중) */
export function NoSenior() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const waiting = user.waiting_count > 0;
  return (
    <section className="mx-lg flex flex-col items-center gap-md rounded-2xl bg-subtle px-xl py-3xl text-center">
      <DeokiFace size={72} />
      <h2 className="text-title1 font-bold text-ink">{waiting ? "승인을 기다리고 있어요" : "아직 연결된 분이 없어요"}</h2>
      <p className="text-body text-muted">
        {waiting ? "사용자가 앱에서 승인하면 여기에 보여요" : "사용자 앱에 나온 연결 코드로 연결해요"}
      </p>
      <Button
        className="mt-md"
        variant={waiting ? "secondary" : "primary"}
        onClick={() => navigate(waiting ? "/g/settings/roles" : "/link")}
      >
        {waiting ? "요청 확인하기" : "돌보는 분 연결하기"}
      </Button>
    </section>
  );
}
