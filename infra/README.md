# infra
인터넷 서버에 앱을 올리는 파일을 모은 곳. AWS Lightsail 서울 서버 한 대에 전부 올림.

```
인터넷 ──HTTPS──▶ web (Caddy: 앱 화면, 인증서) ──▶ server (Django) ──▶ db (PostgreSQL)
```

| 파일 | 역할 |
|---|---|
| `compose.yaml` | web, server, db를 한 번에 켜는 구성 |
| `Caddyfile` | 어떤 주소를 앱 화면과 Django 중 어디로 보낼지 정함 |
| `setup.sh` | 처음 한 번 실행. `.env`를 만들고 비밀번호를 자동으로 정함 |
| `deploy.sh` | 새 코드를 받아 앱을 업데이트 |
| `backup.sh` | DB 백업. 14일 지난 백업은 삭제 |
| `.env.example` | 필요한 키 이름 |

이미지를 만드는 방법은 `backend/server/Dockerfile`과 `frontend/Dockerfile`에 있음.

## 처음 올리기

### 1. 서버 빌리기 (Lightsail 웹 화면)
1. 인스턴스 생성: 지역 **서울**, **Linux**, OS 전용 **Ubuntu 24.04 LTS**, 메모리 **2GB** 권장
2. 네트워킹 탭에서 **고정 IP**를 만들어 연결. 서버를 껐다 켜도 주소가 바뀌지 않음
3. 방화벽(IPv4, IPv6)에 **HTTPS(443)** 추가. HTTP(80)는 남겨 둠. **5432와 8000은 열지 않음**
4. **자동 스냅샷** 켜기. 서버가 통째로 고장 나도 복구할 수 있음 (저장 요금 별도)

### 2. 앱 주소 연결 (도메인 업체 화면)
DNS에 **A 레코드**로 앱 주소 → 고정 IP를 등록. 서버에서 앱을 켜기 **전에** 해야 HTTPS 인증서를 받을 수 있음.

### 3. 서버에 설치 (Lightsail의 "SSH를 사용하여 연결" 창)
Docker 설치. 끝나면 창을 닫고 다시 연결해야 권한이 적용됨.
```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
```

메모리가 부족할 때 쓸 공간(스왑) 2GB 만들기
```bash
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

코드를 받고 비밀값 만들기. `앱주소`는 `https://` 없이 입력.
```bash
git clone --branch main https://github.com/zion-jeong/JINDOL.LASTART.git jindol
cd jindol/infra
./setup.sh 앱주소
```

덱스콤을 쓰려면 `nano .env`로 `DEXCOM_CLIENT_ID`, `DEXCOM_CLIENT_SECRET`을 넣고, 덱스콤 개발자 사이트의 Redirect URI에 `https://앱주소/api/cgm/dexcom/callback/`을 추가.

### 4. 켜기
```bash
docker compose up --detach --build --wait
docker compose exec server python manage.py createsuperuser
```
`https://앱주소`에서 로그인되면 완료. 관리자 비밀번호는 인터넷에 공개되는 만큼 길고 다른 곳에서 안 쓰는 것으로 정함.

### 5. 매일 자동 백업
```bash
(crontab -l 2>/dev/null; echo "0 18 * * * $PWD/backup.sh >> $HOME/jindol-backup.log 2>&1") | crontab -
./backup.sh
```
서버 시계가 UTC라서 18시는 한국 시각 새벽 3시. 백업도 같은 서버에 저장되므로 1번의 자동 스냅샷을 함께 켜야 함.

## 업데이트
`main`에 새 코드가 병합된 뒤 서버에서 실행. 업데이트 중에는 앱이 잠깐 멈춤.
```bash
~/jindol/infra/deploy.sh
```
설치한 앱은 다시 깔지 않아도 새 버전으로 바뀜.

## 자주 쓰는 명령 (`~/jindol/infra`에서)

| 할 일 | 명령 |
|---|---|
| 상태 보기 | `docker compose ps` |
| 오류 보기 | `docker compose logs --tail 100 server` (`web`, `db`도 가능) |
| 혈당 받아오기 | `docker compose exec server python manage.py sync_dexcom --days 1` |
| `.env`를 바꾼 뒤 적용 | `docker compose up --detach --wait` |

## 백업으로 되돌리기
**지금 DB 내용이 백업 시점으로 덮어써짐.** 먼저 `./backup.sh`로 현재 상태를 저장한 뒤 실행.
```bash
docker compose stop server
docker compose exec -T db pg_restore --username jindol --dbname jindol --clean --if-exists --single-transaction < backups/파일이름.dump
docker compose up --detach --wait
```

## 주의
- `.env`와 `backups/`는 GitHub에 올리지 않음. `.env`를 잃어버리지 않도록 비밀번호 관리자에 따로 보관
- `docker compose down --volumes`는 **DB를 통째로 지움.** 실행 금지
- `POSTGRES_PASSWORD`는 DB를 처음 만들 때만 적용됨. 나중에 `.env`만 바꾸면 접속이 안 됨
- 덱스콤 토큰은 `.env`의 `TOKEN_ENCRYPTION_KEYS`로 암호화해 저장함. 이 키를 잃어버리거나 바꾸면 덱스콤을 다시 연결해야 함
- 혈당 기록 자체는 암호화하지 않음. 지금은 샌드박스(가짜) 데이터만 사용하고 실제 환자 데이터는 넣지 않음
