#!/usr/bin/env bash
# =============================================================================
# ViewFit 서버 구축 (AWS EC2 · Ubuntu 24.04) — 서버 안에 DB·백엔드·프론트를 한 번에 설치
#
#   사용법 (서버에 SSH 로 접속한 뒤):
#     curl -fsSL https://raw.githubusercontent.com/jungyojeong16-arch/team-project/claude/viewfit-project-planning-qiqv1h/deploy/setup_server.sh -o setup_server.sh
#     bash setup_server.sh                # 서버 주소는 자동으로 찾음
#     bash setup_server.sh 13.125.xx.xx   # 직접 줄 수도 있음 (탄력적 IP)
#
#   하는 일
#     1) 메모리가 모자라지 않게 스왑 2GB
#     2) 설치: git · nginx · MariaDB · Python · Node.js 22
#     3) MariaDB 안에 viewfit DB 와 계정 만들기 (비밀번호는 무작위 → backend/.env 에만 저장)
#     4) GitHub 공용 브랜치를 /srv/viewfit 에 받기
#     5) 백엔드: 가상환경 · 패키지 · migrate · 관리자 화면용 static
#     6) 데이터: TMDB 작품 수집 → 시연용 가상 회원·평점 → 랭킹 집계 (DB 가 비어 있을 때만)
#     7) 프론트: npm ci · npm run build (API 주소 = http://서버주소)
#     8) 서비스 등록: 서버를 다시 켜도 백엔드(gunicorn)·프론트(next start)가 자동으로 켜짐
#     9) nginx: http://서버주소 하나로  /api/·/admin/ → 백엔드,  나머지 → 프론트
#
#   다시 실행해도 됩니다 (이미 한 것은 건너뜀). 코드만 새로 받을 때는 deploy/update.sh
#   비밀값(.env, TMDB 키, DB 비밀번호)은 서버 안에만 있고 GitHub 에 올라가지 않습니다.
# =============================================================================
set -euo pipefail

REPO_URL="https://github.com/jungyojeong16-arch/team-project.git"
BRANCH="claude/viewfit-project-planning-qiqv1h"
APP_DIR="/srv/viewfit"
DB_NAME="viewfit"
DB_USER="viewfit"
RUN_USER="$(whoami)"

step() { printf '\n\033[1;35m==> %s\033[0m\n' "$*"; }
ok() { printf '\033[1;32m    ✓ %s\033[0m\n' "$*"; }

if [ "$RUN_USER" = "root" ]; then
  echo "root 가 아니라 ubuntu 계정으로 실행해 주세요:  bash setup_server.sh"
  exit 1
fi

# --- 서버 주소 -----------------------------------------------------------------
PUBLIC_HOST="${1:-}"
if [ -z "$PUBLIC_HOST" ]; then
  TOKEN="$(curl -s -m 3 -X PUT http://169.254.169.254/latest/api/token -H 'X-aws-ec2-metadata-token-ttl-seconds: 60' || true)"
  PUBLIC_HOST="$(curl -s -m 3 -H "X-aws-ec2-metadata-token: $TOKEN" http://169.254.169.254/latest/meta-data/public-ipv4 || true)"
fi
if [ -z "$PUBLIC_HOST" ]; then
  PUBLIC_HOST="$(curl -s -m 5 https://checkip.amazonaws.com | tr -d '[:space:]' || true)"
fi
if [ -z "$PUBLIC_HOST" ]; then
  echo "서버 주소를 찾지 못했어요. 이렇게 직접 넣어 주세요:  bash setup_server.sh 서버주소"
  exit 1
fi
echo "서버 주소: $PUBLIC_HOST   →   완료되면 http://$PUBLIC_HOST 로 접속"

# --- 1) 스왑 -------------------------------------------------------------------
step "1/9 스왑 2GB (프론트 빌드할 때 메모리 부족 방지)"
if ! swapon --show | grep -q '/swapfile'; then
  sudo fallocate -l 2G /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile >/dev/null
  sudo swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi
ok "스왑 $(free -h | awk '/Swap/ {print $2}')"

# --- 2) 프로그램 설치 ----------------------------------------------------------
step "2/9 설치: git · nginx · MariaDB · Python · Node.js 22"
sudo apt-get update -qq
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq \
  git curl nginx mariadb-server python3-venv python3-dev build-essential pkg-config libmariadb-dev >/dev/null
if ! command -v node >/dev/null || [ "$(node -v | cut -d. -f1 | tr -d v)" -lt 20 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - >/dev/null
  sudo apt-get install -y -qq nodejs >/dev/null
fi
sudo systemctl enable --now mariadb nginx >/dev/null 2>&1
ok "python $(python3 --version | cut -d' ' -f2) · node $(node -v) · $(mariadb --version | awk '{print $5}' | tr -d ,)"

# --- 4) 코드 받기 (DB 비밀번호를 .env 에서 다시 읽으려고 3번보다 먼저) ----------
step "3/9 GitHub 공용 브랜치 받기 → $APP_DIR"
if [ ! -d "$APP_DIR/.git" ]; then
  sudo mkdir -p "$APP_DIR"
  sudo chown "$RUN_USER":"$RUN_USER" "$APP_DIR"
  git clone -q --branch "$BRANCH" "$REPO_URL" "$APP_DIR"
else
  git -C "$APP_DIR" pull -q origin "$BRANCH"
fi
ok "$(git -C "$APP_DIR" log --oneline -1)"

# --- 3) DB 만들기 + backend/.env -----------------------------------------------
step "4/9 MariaDB 안에 DB 만들기"
ENV_FILE="$APP_DIR/backend/.env"
if [ -f "$ENV_FILE" ]; then
  DB_PASSWORD="$(grep '^DB_PASSWORD=' "$ENV_FILE" | cut -d= -f2-)"
else
  DB_PASSWORD="$(python3 -c 'import secrets; print(secrets.token_urlsafe(18))')"
fi
sudo mariadb <<SQL
CREATE DATABASE IF NOT EXISTS \`$DB_NAME\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '$DB_USER'@'localhost' IDENTIFIED BY '$DB_PASSWORD';
ALTER USER '$DB_USER'@'localhost' IDENTIFIED BY '$DB_PASSWORD';
GRANT ALL PRIVILEGES ON \`$DB_NAME\`.* TO '$DB_USER'@'localhost';
-- 자동 테스트(python manage.py test core)가 test_viewfit DB 를 만들 수 있게
GRANT ALL PRIVILEGES ON \`test_$DB_NAME\`.* TO '$DB_USER'@'localhost';
FLUSH PRIVILEGES;
SQL
ok "DB $DB_NAME (utf8mb4), 계정 $DB_USER"

if [ ! -f "$ENV_FILE" ]; then
  echo
  echo "TMDB 키를 붙여 넣고 Enter (화면에 안 보여요. 없으면 그냥 Enter → 작품 수집은 나중에)"
  read -rsp "TMDB_API_TOKEN: " TMDB_TOKEN
  echo
  SECRET="$(python3 -c 'import secrets; print(secrets.token_urlsafe(48))')"
  umask 077
  cat >"$ENV_FILE" <<ENV
# 서버 전용 (setup_server.sh 가 만듦) — GitHub 에 올리지 않음
DJANGO_SECRET_KEY=$SECRET
DJANGO_DEBUG=False
DJANGO_ALLOWED_HOSTS=$PUBLIC_HOST,127.0.0.1,localhost
DB_NAME=$DB_NAME
DB_USER=$DB_USER
DB_PASSWORD=$DB_PASSWORD
DB_HOST=127.0.0.1
DB_PORT=3306
CORS_ALLOWED_ORIGINS=http://$PUBLIC_HOST
TMDB_API_TOKEN=$TMDB_TOKEN
ENV
  umask 022
fi
ok "backend/.env (본인만 읽을 수 있게 저장)"

# --- 5) 백엔드 -----------------------------------------------------------------
step "5/9 백엔드: 패키지 · migrate · static"
cd "$APP_DIR/backend"
[ -d .venv ] || python3 -m venv .venv
.venv/bin/pip install -q --upgrade pip
.venv/bin/pip install -q -r requirements.txt gunicorn
.venv/bin/python manage.py migrate --noinput
.venv/bin/python manage.py collectstatic --noinput >/dev/null
ok "테이블 준비 완료"

# --- 6) 데이터 -----------------------------------------------------------------
step "6/9 데이터: 작품 수집 → 시연용 가상 평점 → 랭킹 집계"
# 중간에 접속이 끊겨도 다시 실행하면 빠진 것만 이어서 함 (영화·시리즈 / 가상 회원 / 랭킹 따로 확인)
read -r MOVIES SERIES DEMO RANKS < <(.venv/bin/python manage.py shell -c '
from core import models as m
print(m.Content.objects.filter(content_type="movie").count(), m.Content.objects.filter(content_type="series").count(),
      m.Member.objects.filter(email__endswith="@demo.viewfit.local").count(), m.Ranking.objects.count())' 2>/dev/null | tail -1)
if grep -q '^TMDB_API_TOKEN=.\+' "$ENV_FILE"; then
  # 영화·시리즈가 100개 미만이면 수집 (import_tmdb 기본값은 각각 인기 150 + 한국 100 + 명작 50 — 12/1). 중간에 끊겨 덜 모였으면 모자란 쪽만 다시 (12/1 홍준화 — 시리즈 11개로 멈춘 일)
  if [ "${MOVIES:-0}" -lt 100 ] || [ "${SERIES:-0}" -lt 100 ]; then
    NEED_M=150; NEED_S=150
    [ "${MOVIES:-0}" -lt 100 ] || NEED_M=0
    [ "${SERIES:-0}" -lt 100 ] || NEED_S=0
    .venv/bin/python manage.py import_tmdb --movies "$NEED_M" --series "$NEED_S"   # 같은 작품은 덮어써서 다시 해도 안전
    DEMO=0; RANKS=0
  fi
  [ "${DEMO:-0}" -gt 0 ] || .venv/bin/python manage.py seed_demo
  [ "${RANKS:-0}" -gt 0 ] || .venv/bin/python manage.py build_rankings || .venv/bin/python manage.py build_rankings --offline
  ok "데이터 준비 완료 (영화·시리즈·가상 평점·랭킹)"
else
  echo "    ! TMDB 키가 없어서 건너뜀 → backend/.env 에 넣고: cd $APP_DIR/backend && .venv/bin/python manage.py import_tmdb && .venv/bin/python manage.py seed_demo && .venv/bin/python manage.py build_rankings"
fi

# --- 7) 프론트 -----------------------------------------------------------------
step "7/9 프론트: npm ci · npm run build (몇 분 걸려요)"
cd "$APP_DIR"
echo "NEXT_PUBLIC_API_BASE_URL=http://$PUBLIC_HOST" >"$APP_DIR/.env.production.local"
npm ci --no-audit --no-fund --loglevel=error
npm run build
ok "빌드 완료"

# --- 8) 서비스 등록 ------------------------------------------------------------
step "8/9 서비스 등록 (서버를 다시 켜도 자동 실행)"
sudo tee /etc/systemd/system/viewfit-backend.service >/dev/null <<UNIT
[Unit]
Description=ViewFit backend (Django · gunicorn)
After=network.target mariadb.service

[Service]
User=$RUN_USER
WorkingDirectory=$APP_DIR/backend
ExecStart=$APP_DIR/backend/.venv/bin/gunicorn config.wsgi:application --bind 127.0.0.1:8000 --workers 3 --timeout 120
Restart=always

[Install]
WantedBy=multi-user.target
UNIT
sudo tee /etc/systemd/system/viewfit-frontend.service >/dev/null <<UNIT
[Unit]
Description=ViewFit frontend (Next.js)
After=network.target viewfit-backend.service

[Service]
User=$RUN_USER
WorkingDirectory=$APP_DIR
Environment=NODE_ENV=production
ExecStart=/usr/bin/npm start -- -p 3000 -H 127.0.0.1
Restart=always

[Install]
WantedBy=multi-user.target
UNIT
sudo systemctl daemon-reload
sudo systemctl enable --now viewfit-backend viewfit-frontend >/dev/null 2>&1
sudo systemctl restart viewfit-backend viewfit-frontend
ok "viewfit-backend · viewfit-frontend"

# --- 9) nginx ------------------------------------------------------------------
step "9/9 nginx: http://$PUBLIC_HOST 하나로 묶기"
sudo tee /etc/nginx/sites-available/viewfit >/dev/null <<NGINX
server {
    listen 80 default_server;
    server_name _;
    client_max_body_size 10m;

    location /static/ { alias $APP_DIR/backend/staticfiles/; }

    location ~ ^/(api|admin)/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_read_timeout 120s;
    }

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
NGINX
sudo ln -sf /etc/nginx/sites-available/viewfit /etc/nginx/sites-enabled/viewfit
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t -q
sudo systemctl reload nginx
ok "nginx"

# --- 확인 ----------------------------------------------------------------------
sleep 3
API="$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1/api/v1/health/ || true)"
WEB="$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1/ || true)"
echo
echo "  백엔드  /api/v1/health/  → $API   (200 이면 정상)"
echo "  프론트  /                → $WEB   (200 이면 정상)"
echo
echo "  ▶ 브라우저에서 열기:   http://$PUBLIC_HOST"
echo "  ▶ 관리자 계정 만들기:  cd $APP_DIR/backend && .venv/bin/python manage.py createsuperuser"
echo "  ▶ 코드 새로 받기:      bash $APP_DIR/deploy/update.sh"
