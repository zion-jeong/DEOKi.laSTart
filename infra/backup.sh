#!/usr/bin/env bash
# DB를 backups/에 저장하고 14일이 지난 백업을 지운다.
set -euo pipefail
cd "$(dirname "$0")"
umask 077

mkdir -p backups
file="backups/jindol-$(date +%Y%m%d-%H%M%S).dump"
# 도중에 실패한 파일이 정상 백업처럼 남지 않게 다 받은 뒤 이름을 바꾼다.
trap 'rm -f "$file.tmp"' EXIT
docker compose exec -T db pg_dump --username jindol --format custom jindol > "$file.tmp"
mv "$file.tmp" "$file"
find backups -name "jindol-*.dump" -mtime +14 -delete
echo "백업: infra/$file"
