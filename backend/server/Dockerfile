FROM python:3.14-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .
# 관리자 화면의 스타일 파일을 모은다. 여기 적은 값은 빌드할 때만 쓰고 이미지에 남지 않는다.
RUN DJANGO_SECRET_KEY=build-only POSTGRES_DB=build POSTGRES_USER=build python manage.py collectstatic --noinput

RUN useradd --system --no-create-home app
USER app

EXPOSE 8000
# 시작할 때 DB 표를 최신 설계로 맞춘 뒤 서버를 켠다.
# 로그인 시도 횟수를 프로세스 메모리에 세므로 프로세스는 하나만 두고 스레드로 처리한다.
CMD ["sh", "-c", "python manage.py migrate --noinput && exec gunicorn config.wsgi --bind 0.0.0.0:8000 --workers 1 --threads 8 --worker-tmp-dir /dev/shm"]
