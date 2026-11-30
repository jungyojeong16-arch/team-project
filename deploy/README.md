# ViewFit 서버 구축 안내 (AWS EC2 · 서버 안에 DB·백엔드·프론트)

교수님 지적(11/24·11/30): localhost 가 아니라 **서버를 구축하고, 서버 안에 DB 를 만들고, 백엔드·프론트를 올려서 실행**해 보기.
이 폴더의 스크립트로 **서버 1대 안에 MariaDB · Django · Next.js · nginx** 를 한 번에 설치합니다.

| 파일 | 하는 일 |
|---|---|
| `setup_server.sh` | 처음 한 번: 설치 → DB 만들기 → 코드 받기 → 데이터 넣기 → 빌드 → 자동 실행 등록 → `http://서버주소` |
| `update.sh` | GitHub 공용 브랜치에 새 코드가 올라올 때마다: 받기 → migrate → 다시 빌드 → 다시 켜기 |

```
브라우저 ──▶ http://서버주소 (nginx, 80번)
               ├─ /api/ · /admin/  ──▶ 백엔드 Django (gunicorn, 서버 안 8000번)  ──▶ MariaDB (서버 안, DB 이름 viewfit)
               └─ 나머지 화면       ──▶ 프론트 Next.js (서버 안 3000번)
```

> 11/30 정준교 요청으로 만든 뒤, 같은 Ubuntu 24.04 에서 설치·DB·migrate·시연 데이터·랭킹 집계·빌드·gunicorn·nginx·로그인·화면까지 리허설로 확인했습니다 (AWS 콘솔 작업과 TMDB 수집은 실제 서버에서 처음 실행).

---

## 1단계 — AWS 콘솔에서 서버 만들기 (정준교, 약 30분)

| 순서 | 할 일 |
|---|---|
| 1 | AWS 로그인 → 오른쪽 위 지역을 **아시아 태평양(서울)** 으로 |
| 2 | **Billing → Budgets** 에서 월 예산 알림 만들기 (예: 30달러) — 요금이 넘으면 메일이 옴 |
| 3 | **EC2 → 인스턴스 시작** — 아래 표대로 고르고 [인스턴스 시작] |
| 4 | **EC2 → 탄력적 IP → 할당 → 연결** (방금 만든 서버에) — 서버를 껐다 켜도 주소가 안 바뀜 |

| 항목 | 고를 것 |
|---|---|
| 이름 | `viewfit-server` |
| OS 이미지 | **Ubuntu Server 24.04 LTS** (64비트 x86) |
| 인스턴스 유형 | **t3.medium** (메모리 4GB, 팀원 3명 동시 사용) — 아끼려면 t3.small(2GB, 스크립트가 스왑 2GB 를 붙임) |
| 키 페어 | [새 키 페어 생성] → 이름 `viewfit-key`, RSA, **.pem** → 다운로드 |
| 네트워크 설정 | SSH(22) 허용 — 소스 **내 IP** / **HTTP(80) 허용** — 어디서나 / HTTPS(443) 허용 — 어디서나 |
| 스토리지 | **30 GiB**, gp3 |

- `.pem` 키는 **`C:\keys\` 처럼 프로젝트 밖 폴더**에 두기. `C:\team-project` 안에 두면 실수로 GitHub 에 올라갈 수 있음 (저장소 공개). 잃어버리면 다시 받을 수 없음. 팀원에게도 보내지 않기.
- 다른 장소(학교·집)에서 접속이 안 되면: EC2 → 보안 그룹 → 인바운드 규칙의 SSH 소스를 **내 IP** 로 다시 저장.

## 2단계 — 내 PC 에서 서버 접속 (PowerShell, 약 5분)

```powershell
# .pem 권한 정리 (처음 한 번) — 안 하면 "UNPROTECTED PRIVATE KEY FILE" 오류
icacls C:\keys\viewfit-key.pem /inheritance:r /grant:r "$($env:USERNAME):(R)"

# 접속 (서버주소 = 탄력적 IP)
ssh -i C:\keys\viewfit-key.pem ubuntu@서버주소
```
`ubuntu@ip-…:~$` 가 보이면 성공. 처음 접속할 때 "Are you sure you want to continue connecting" 이 나오면 `yes`.

## 3단계 — 서버 안에서 설치 스크립트 실행 (약 15~25분, 대부분 기다리기)

서버에 접속한 상태에서 먼저 `tmux new -s viewfit` (접속이 끊겨도 설치가 계속됨 — 다시 접속해서 `tmux attach -t viewfit` 으로 이어 보기), 그다음 두 줄:
```bash
curl -fsSL https://raw.githubusercontent.com/jungyojeong16-arch/team-project/claude/viewfit-project-planning-qiqv1h/deploy/setup_server.sh -o setup_server.sh
bash setup_server.sh
```
- 중간에 **`TMDB_API_TOKEN:`** 이 나오면 TMDB 키를 붙여 넣고 Enter (화면에 안 보이는 게 정상). 키는 서버의 `backend/.env` 에만 저장됨.
- 끝에 아래처럼 나오면 성공:
  ```
  백엔드  /api/v1/health/  → 200
  프론트  /                → 200
  ▶ 브라우저에서 열기:   http://서버주소
  ```
- 관리자 계정이 필요하면: `cd /srv/viewfit/backend && .venv/bin/python manage.py createsuperuser` → `http://서버주소/admin/`

## 4단계 — localhost 화면과 똑같이 보이는지 확인 (약 15분)

내 PC 브라우저에서 `http://서버주소` 를 열고 아래를 하나씩 확인 → 단톡방에 주소 공유 → 팀원도 같은 순서로 확인.

| # | 확인 | 정상이면 |
|---|---|---|
| 1 | 처음 화면 → **회원가입** → 설문 5문항 | 가입 완료 후 홈으로 |
| 2 | **홈** | 오늘의 추천·맞춤 추천 줄·통합 랭킹 TOP 10 에 실제 포스터 |
| 3 | **통합 랭킹** → 주간/월간 · 영화 · NETFLIX · 펼치기 | 1위부터 다시 번호 |
| 4 | **세대별 랭킹** → 20대 → 40대 | 순위가 바뀜 |
| 5 | **맞춤 추천** → 상황 버튼 | 추천 이유 한 줄 |
| 6 | 상단 **검색** "스파이더맨" → 상세 팝업 → [바로 보기] | OTT 가 새 탭 |
| 7 | 프로필 메뉴 → **나의 평점** (5-1) | 평점이 없으면 "아직 남긴 평점이 없어요" |
| 8 | `http://서버주소/admin/` | 관리자 로그인 화면 (디자인 깨지지 않음) |

- 서버 DB 는 내 PC DB 와 **다른 DB** 라서 회원·평점은 새로 시작합니다 (작품·시연 평점은 스크립트가 다시 넣음).
- 개발자 도구 콘솔의 `/_vercel/insights/script.js` 404 는 Vercel 전용 통계 스크립트라 무시해도 됩니다.

## 이후 — 새 코드 반영 (팀원이 GitHub 에 올릴 때마다)
```bash
ssh -i C:\keys\viewfit-key.pem ubuntu@서버주소
bash /srv/viewfit/deploy/update.sh
```

## 문제가 생기면
| 증상 | 확인 |
|---|---|
| 화면이 안 열림 | EC2 보안 그룹에 HTTP(80) 가 있는지 / `sudo systemctl status viewfit-frontend` |
| 화면은 뜨는데 "서버에 연결할 수 없어요" | `sudo systemctl status viewfit-backend` / `sudo journalctl -u viewfit-backend -n 50` |
| 502 Bad Gateway | 방금 다시 켜는 중 → 10초 뒤 새로고침. 계속되면 위 두 명령 |
| 탄력적 IP 를 나중에 바꿈 | `backend/.env` 의 `DJANGO_ALLOWED_HOSTS`·`CORS_ALLOWED_ORIGINS`, `/srv/viewfit/.env.production.local` 주소를 바꾸고 `bash /srv/viewfit/deploy/update.sh` |
| 설치 중 `client_loop: send disconnect: Connection reset` | SSH 가 끊겨 설치가 멈춘 것. 다시 접속 → `tmux new -s viewfit` → 3단계 두 줄을 다시 실행 (끝난 단계는 건너뛰고 이어서 함). 접속할 때 `ssh -o ServerAliveInterval=30 -i …` 를 쓰면 덜 끊김 |
| 작품이 0개 | TMDB 키를 `backend/.env` 에 넣고 `cd /srv/viewfit/backend && .venv/bin/python manage.py import_tmdb && .venv/bin/python manage.py seed_demo && .venv/bin/python manage.py build_rankings` |

## 비용 · 끝낼 때
- t3.medium 서울 기준 대략 **한 달 5만 원 안팎** (정확한 값은 AWS 요금 계산기). 탄력적 IP 도 연결돼 있는 동안 작은 요금이 붙음.
- 12/8 발표가 끝나면 **EC2 인스턴스 종료 + 탄력적 IP 릴리스** 를 꼭 해야 요금이 멈춤.
