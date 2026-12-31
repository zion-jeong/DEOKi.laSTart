"""Django 설정. 환경별 값과 비밀값은 저장소 루트의 .env에서 읽는다."""

import os
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = BASE_DIR.parent.parent

# 이미 설정된 OS 환경변수가 .env보다 우선한다 (테스트·배포 환경에서 덮어쓰기 위함).
load_dotenv(REPO_ROOT / ".env")


def required_env(name):
    value = os.environ.get(name)
    if not value:
        raise ImproperlyConfigured(f"환경변수 {name} 값이 필요합니다. 루트의 .env를 확인하세요.")
    return value


SECRET_KEY = required_env("DJANGO_SECRET_KEY")
DEBUG = os.environ.get("DJANGO_DEBUG", "").lower() in {"1", "true", "yes"}
ALLOWED_HOSTS = [
    host.strip() for host in os.environ.get("DJANGO_ALLOWED_HOSTS", "").split(",") if host.strip()
]

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "apps.accounts",
    "apps.glucose",
    "apps.events",
    "apps.alerts",
    "apps.devices",
    "apps.schedules",
    "apps.commands",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

if not DEBUG:
    # 개발 서버는 관리자 화면의 스타일 파일을 스스로 보여주고, 배포 서버에서는 WhiteNoise가 맡는다.
    MIDDLEWARE.insert(1, "whitenoise.middleware.WhiteNoiseMiddleware")

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": required_env("POSTGRES_DB"),
        "USER": required_env("POSTGRES_USER"),
        "PASSWORD": os.environ.get("POSTGRES_PASSWORD", ""),
        "HOST": os.environ.get("POSTGRES_HOST") or "localhost",
        "PORT": os.environ.get("POSTGRES_PORT") or "5432",
    }
}

AUTH_USER_MODEL = "accounts.User"
AUTHENTICATION_BACKENDS = ["apps.accounts.login_limit.RateLimitedModelBackend"]
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    # 앱 화면은 길이만 안내한다 (12-31 프론트 전달). 짧은 비밀번호는 로그인 틀린 횟수 제한으로 막는다
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 4}},
]
# 앱 로그인 화면이 생기기 전까지 관리자 로그인 화면을 쓴다.
LOGIN_URL = "admin:login"

LANGUAGE_CODE = "ko-kr"
TIME_ZONE = "Asia/Seoul"
USE_TZ = True

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

SESSION_COOKIE_SECURE = not DEBUG
CSRF_COOKIE_SECURE = not DEBUG

# 배포 서버처럼 Caddy 뒤에서만 접속되는 환경에서만 켠다.
# 직접 접속되는 서버에서 켜면 요청 헤더로 HTTPS 여부와 접속 주소를 속일 수 있다.
BEHIND_PROXY = os.environ.get("DJANGO_BEHIND_PROXY", "").lower() in {"1", "true", "yes"}
if BEHIND_PROXY:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

# DB에 저장하는 CGM 토큰의 암호화 키. 쉼표로 여러 개를 넣으면 첫 번째로 암호화한다 (키 교체용).
TOKEN_ENCRYPTION_KEYS = [
    key.strip() for key in os.environ.get("TOKEN_ENCRYPTION_KEYS", "").split(",") if key.strip()
]

# 덱스콤 샌드박스. 값이 없어도 서버는 뜨고, 연동 기능을 쓸 때만 오류가 난다.
DEXCOM_CLIENT_ID = os.environ.get("DEXCOM_CLIENT_ID", "")
DEXCOM_CLIENT_SECRET = os.environ.get("DEXCOM_CLIENT_SECRET", "")
DEXCOM_REDIRECT_URI = os.environ.get("DEXCOM_REDIRECT_URI", "")

# 119 문자 (솔라피). 비어 있으면 보내지 않고 기록만 남긴다. 시연 중 받는 번호는 사람 휴대폰
SOLAPI_API_KEY = os.environ.get("SOLAPI_API_KEY", "")
SOLAPI_API_SECRET = os.environ.get("SOLAPI_API_SECRET", "")
SMS_FROM = os.environ.get("SMS_FROM", "")
SMS_EMERGENCY_TO = os.environ.get("SMS_EMERGENCY_TO", "")

# 웹 푸시 VAPID 키. 비어 있으면 푸시를 보내지 않는다 (알림 목록에는 남는다). 만드는 법은 infra/README.md
VAPID_PUBLIC_KEY = os.environ.get("VAPID_PUBLIC_KEY", "")
VAPID_PRIVATE_KEY = os.environ.get("VAPID_PRIVATE_KEY", "")
VAPID_SUBJECT = os.environ.get("VAPID_SUBJECT", "")
