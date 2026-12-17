#!/usr/bin/env bash
# 새 코드를 받아 앱을 업데이트한다. DB는 먼저 백업하고 그대로 유지한다.
set -euo pipefail
cd "$(dirname "$0")"

# 실행 중에 git pull이 이 파일을 바꿔도 안전하도록 함수로 묶어 먼저 다 읽게 한다.
main() {
  if [[ -n "$(docker compose ps --quiet --status running db)" ]]; then
    ./backup.sh
  fi
  git pull --ff-only
  docker compose up --detach --build --remove-orphans --wait
  docker image prune --force > /dev/null
  echo "배포를 마쳤습니다."
  exit
}
main
