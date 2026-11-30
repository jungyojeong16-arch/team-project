#!/usr/bin/env bash
# =============================================================================
# ViewFit 서버에 새 코드 반영 — GitHub 공용 브랜치 받기 → migrate → 프론트 다시 빌드 → 다시 켜기
#   사용법 (서버 안에서):  bash /srv/viewfit/deploy/update.sh
#   팀원이 GitHub 에 올린 기능을 서버에서 확인하고 싶을 때마다 실행
# =============================================================================
set -euo pipefail
APP_DIR="/srv/viewfit"
BRANCH="claude/viewfit-project-planning-qiqv1h"

cd "$APP_DIR"
BEFORE="$(git rev-parse HEAD)"
git pull -q origin "$BRANCH"
echo "코드: $(git log --oneline -1)"

cd backend
.venv/bin/pip install -q -r requirements.txt gunicorn
.venv/bin/python manage.py migrate --noinput
.venv/bin/python manage.py collectstatic --noinput >/dev/null

cd "$APP_DIR"
if ! git diff --quiet "$BEFORE" HEAD -- package-lock.json package.json; then
  npm ci --no-audit --no-fund --loglevel=error
fi
npm run build

sudo systemctl restart viewfit-backend viewfit-frontend
sleep 3
echo "백엔드 $(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1/api/v1/health/) · 프론트 $(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1/)  (둘 다 200 이면 정상)"
