# 정부지원사업 매칭 앱

기업 정보를 한 번 입력하면 맞는 정부지원사업을 자동으로 추천하고, 마감 전에 메일로 알려주는 서비스입니다.

| 영역 | 기술 |
|---|---|
| 프론트엔드 | React + Vite → Cloudflare Workers 정적 사이트 |
| API | Hono → Cloudflare Workers |
| DB | Cloudflare D1 (SQLite) |
| 세션 | Cloudflare KV |
| 정기 작업 | Workers Cron Triggers (공고 수집 6시간마다, 마감 알림 매일 09시) |
| 메일 | Resend |
| CI/CD | GitHub Actions |

## 폴더 구조

```
apps/api      Workers API (routes, services/collector, services/matcher, services/notifier)
apps/web      프론트엔드
packages/shared  공통 상수·타입 (지역, 분야, 인증 등)
.github/workflows  CI(타입체크·빌드), Deploy(main 푸시 시 자동 배포)
api.http      VSCode REST Client용 API 예시
```

## 로컬 실행

```powershell
npm install
copy apps\api\.dev.vars.example apps\api\.dev.vars   # API 키 입력 (없어도 실행 가능)
npm run db:migrate:local    # 로컬 D1 테이블 생성
npm run db:seed:local       # 예시 공고 5건 입력

# 터미널 2개에서 각각
npm run dev:api             # http://localhost:8787
npm run dev:web             # http://localhost:5173
```

Cron을 로컬에서 실행하려면 `dev:api`가 켜진 상태에서 아래 주소를 엽니다.
- 수집·매칭·알림: `http://localhost:8787/__scheduled?cron=30+*/6+*+*+*`
- 마감 알림: `http://localhost:8787/__scheduled?cron=0+0+*+*+*`

## 공공 API 키 발급

1. **기업마당**: bizinfo.go.kr → 활용정보 → 정책정보 개방 → API 신청 → `BIZINFO_API_KEY`
2. **K-Startup**: data.go.kr → "창업진흥원_K-Startup 조회서비스" 활용신청 → Decoding 키 → `KSTARTUP_API_KEY`

> ⚠ `services/collector/*.ts`의 응답 필드명은 각 API 명세서와 대조해서 확인하세요.

## Cloudflare 최초 설정 (1회)

```powershell
cd apps\api
npx wrangler login
npx wrangler d1 create gov-db                 # 출력된 database_id → wrangler.toml
npx wrangler kv namespace create SESSIONS     # 출력된 id → wrangler.toml
npx wrangler secret put BIZINFO_API_KEY
npx wrangler secret put KSTARTUP_API_KEY
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put ADMIN_TOKEN
```

## 배포

프로젝트 폴더에서 아래 한 줄로 타입 검사 → DB 마이그레이션 → API 배포 → 웹 배포를 차례로 실행합니다.

```powershell
npm run deploy
```

(`npx wrangler login`이 되어 있어야 합니다. 프론트엔드가 호출하는 API 주소는 `apps/web/.env.production`)

## GitHub 자동 배포 (선택, 현재 꺼져 있음)

1. GitHub에서 새 저장소 생성 (Private 권장)
2. Settings → Secrets and variables → Actions
   - Secrets: `CLOUDFLARE_API_TOKEN` ("Edit Cloudflare Workers" 템플릿 + D1 편집 권한), `CLOUDFLARE_ACCOUNT_ID`
3. 브랜치 전략: `feature/*` → `dev` (PR, CI 통과) → `main` (자동 배포)

## 매칭 규칙

- **필수 조건** (하나라도 불충족이면 제외): 지역, 사업자 유형, 업력, 대표자 연령, 규모, 필수 인증
- **적합도 점수**: 업종 30 + 규모 20 + 인증 15 + 연령 15 + 관심분야 10 + 마감임박 10
- 조건 정보가 없으면 중간 점수, 40점 미만은 추천하지 않음 (`MIN_SCORE`)

## 다음 단계

- [ ] 공고문 자격조건을 LLM으로 구조화해 `program_criteria` 정확도 향상
- [ ] 지자체 공고 수집기 추가
- [ ] 비밀번호 재설정, 이메일 인증
- [ ] 카카오 알림톡
- [ ] 개인정보처리방침·이용약관 페이지
