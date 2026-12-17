#!/usr/bin/env bash
# 배포 서버에서 처음 한 번 실행. 앱 주소를 받아 .env를 만들고 비밀번호를 자동으로 정한다.
set -euo pipefail
cd "$(dirname "$0")"

domain="${1:-}"
if [[ ! "$domain" =~ ^[a-z0-9-]+(\.[a-z0-9-]+)+$ ]]; then
  echo "사용법: ./setup.sh 앱주소   (예: ./setup.sh jindol.example.com)" >&2
  exit 1
fi
if [[ -e .env ]]; then
  echo ".env가 이미 있습니다. 비밀번호를 잃지 않도록 그대로 두었습니다." >&2
  exit 1
fi

umask 077
cat > .env <<ENV
DOMAIN=$domain
DJANGO_SECRET_KEY=$(openssl rand -hex 50)
POSTGRES_PASSWORD=$(openssl rand -hex 32)
TOKEN_ENCRYPTION_KEYS=$(openssl rand -base64 32 | tr '+/' '-_')
DEXCOM_CLIENT_ID=
DEXCOM_CLIENT_SECRET=
ENV
echo "infra/.env를 만들었습니다. 덱스콤 키는 nano .env로 직접 넣으세요."
