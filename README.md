# 코드서버 (DIV Code Server)

동일비전 사내 IT 시스템의 **로그인 통일(OIDC 중앙 IdP)** 과 **고객사·프로젝트 코드 마스터**를 맡는 서버입니다.
자식 시스템(github, cost, note, builder …)은 코드서버가 발급한 사용자·조직·코드의 읽기 전용 복제본을 가지며,
변경은 코드서버에서 버전을 붙여 일괄 배포합니다. 중앙이 멈춰도 자식 시스템은 마지막 버전으로 동작합니다.

> 이번 단계(1단계): 프로젝트 골격, MySQL 스키마, 코드 발급, 사용자·조직 관리, GitHub 팀 자동 등록, 복제 API, 관리 화면.
> 다음 단계: OIDC 인가 서버(로그인·토큰·JWKS), 관리자 인증, DB 계정·LLM 키·Slack 발급.

## 빠르게 시작하기

```bash
npm install
cp .env.example .env          # DATABASE_URL 등 확인
npm run db:up                 # docker compose 로 MySQL 8.4 실행
npm run db:migrate            # db/migrations/*.sql 적용
npm run dev                   # http://localhost:3000
```

| 명령 | 설명 |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js 개발 서버 / 빌드 / 운영 실행 |
| `npm run lint` | TypeScript 타입 검사 |
| `npm test` | 단위 테스트 + MySQL 통합 테스트(`DATABASE_URL` 이 있을 때) |
| `npm run db:migrate` | 마이그레이션 적용 (`schema_migrations` 로 한 번씩만) |

통합 테스트는 `P99xxx`, `T9xxx`, `TDx` 같은 테스트 전용 코드로 데이터를 만듭니다. 운영 DB가 아닌 개발·테스트 DB에서 실행하세요.

## 기술 스택

- Next.js 16 (App Router) · React 19 · TypeScript
- MySQL 8 (`mysql2`, 순수 SQL 마이그레이션) · 입력 검증 `zod`
- 아이콘 `lucide-react` · 글꼴 Pretendard(본문), 시스템 고정폭 글꼴(코드)

## 코드 체계

| 항목 | 형식 | 예시 | 비고 |
| --- | --- | --- | --- |
| 고객사 | `C` + 5자리 | `C00123` | 전체 일련번호 |
| 프로젝트 | `P` + 연도 2자리 + 3자리 | `P26042` | 연도별 일련번호, 연 999개 |
| 파생 코드 | 프로젝트 코드 + `-` + 대문자 2자리 | `P26042-AB` | 프로젝트당 AA~ZZ 676개, 비어 있는 첫 순서로 자동 또는 직접 지정 |

- 번호는 `code_sequences` 행 잠금(`SELECT … FOR UPDATE`)으로 발급해 동시 요청에서도 겹치지 않습니다(테스트로 확인).
- 코드는 삭제·재사용하지 않고 상태(종료)만 바꿉니다. 코드에는 의미를 넣지 않습니다.
- 연도는 한국 시간 기준입니다.

## 디렉터리 구조

```
db/migrations/        SQL 마이그레이션 (001 스키마, 002 연동 시스템 시드)
scripts/migrate.mjs   마이그레이션 실행기
public/brand/         동일비전 로고 (라이트용 원본색 / 다크용 흰 글자)
src/
  app/                라우트: 화면(page.tsx)과 API(api/**/route.ts) — 얇게 유지
  domain/             화면·서버 공용: 코드 규칙(codes.ts), 타입, 입력 스키마
  server/             업무 로직·DB 접근 (server-only)
    integrations/     외부 연동 (GitHub 팀)
  lib/                DB 풀, HTTP 오류 처리, API 클라이언트, 포맷터
  components/         공통 UI: form, data(테이블), overlay(대화상자·우클릭 메뉴), feedback(토스트·스낵바), layout, theme
  features/           화면별 컴포넌트 (dashboard, customers, projects, users, settings, auth)
  styles/             디자인 토큰(테마 6종)과 컴포넌트 스타일
tests/                vitest 테스트
```

## API

모든 응답은 `{ data }`, 오류는 `{ error: { code, message, field? } }` 형식입니다.

| 메서드 · 경로 | 설명 |
| --- | --- |
| `GET/POST /api/customers` · `GET/PATCH /api/customers/{code}` | 고객사 목록·등록(코드 발급)·수정·상태 변경 |
| `GET/POST /api/projects?customer=` · `GET/PATCH /api/projects/{code}` | 프로젝트 목록·등록(코드 발급)·수정 |
| `GET/POST /api/projects/{code}/derived` | 파생 코드 목록·발급 (`suffix` 생략 시 자동) |
| `GET /api/derived-codes` · `GET/PATCH /api/derived-codes/{code}` | 전체 파생 코드, 수정·상태 변경 |
| `GET/POST /api/users` · `GET/PATCH /api/users/{empNo}` | 사용자(사번, 이름, 이메일, 전화번호, Slack ID, Git ID, 조직) |
| `POST /api/users/{empNo}/git-team` | GitHub 팀 등록 다시 맞추기 |
| `GET/POST /api/departments` · `GET/PATCH /api/departments/{code}` | 조직과 연결된 GitHub 팀 |
| `GET /api/systems` | 연동 시스템과 적용 버전 |
| `GET /api/dashboard` · `GET /api/health` | 대시보드 요약, 상태 확인 |

### 자식 시스템 복제 (정책 5. 복제·배포)

1. 처음: `GET /api/sync/snapshot` → `{ version, customers, projects, derivedCodes, users, departments }` 로 복제 테이블을 채웁니다.
2. 이후 주기적으로(예: 5분): `GET /api/sync/changes?since={적용한 버전}&limit=500` → `events[]` 를 순서대로 코드 기준 upsert. `hasMore` 면 이어서 받습니다.
3. 적용 후 보고: `POST /api/sync/ack { "clientId": "sys-cost", "version": 123 }` → 대시보드에서 뒤처진 시스템을 확인합니다.

이벤트 `payload` 는 항상 엔터티 전체 값이라 같은 이벤트를 두 번 적용해도 결과가 같습니다.
등록된 연동 시스템: `sys-github`, `sys-cost`, `sys-note`, `sys-builder`.

`CODESERVER_SYNC_TOKEN` 을 설정하면 `/api/sync/*` 는 `Authorization: Bearer <토큰>` 이 있어야 합니다 (개인정보가 들어 있으므로 운영에서는 설정).

## 로그인 · SSO

설계: [docs/심플SSO설계.txt](docs/심플SSO설계.txt) (발표 자료 `docs/심플SSO설계.pptx`).

- 코드서버가 로그인을 맡습니다(`/login`, 세션 기본 14일). 관리 화면 · 관리 API 는 관리자만 쓰고(`users.role`, 처음 관리자는 `CODESERVER_ADMINS`),
  관리자가 아니면 `/me`(로그인됨 · 로그아웃)만 봅니다. 문지기는 `src/proxy.ts`.
- 연동 시스템은 `GET /sso/authorize?client_id=&redirect_uri=&state=` 로 보내고, 코드서버는 Ed25519 로 서명한 60초 · 1회용 토큰을 붙여 되돌려 보냅니다.
  돌아갈 주소 · 유효기간은 [설정 › 로그인 · SSO] 에서. 모든 시스템 로그아웃은 `/sso/logout?return=`.
- 연동 시스템은 데이터를 복제하지 않고 공유 뷰(`shared_users` · `shared_customers` · `shared_projects` · `shared_sso_keys`)를 직접 읽습니다.
  계정은 `node scripts/sso-grant.mjs --client sys-builder --user sys_builder --host <서버 IP>` 가 찍는 SQL 을 root 로 넣어 만듭니다.
  이 계정은 뷰 읽기와 자기 기록 뷰(`sso_events_<계정>`) 쓰기만 되고 암호 해시는 볼 수 없습니다. 운영 전에 MySQL 3306 을 그 서버 IP 에서만 받게 막으세요.
- 로그인 · 토큰 발급 · 시스템 로그인 · 설정 변경은 `sso_events` 에 남습니다 (`GET /api/sso/events`).

## GitHub 팀 자동 등록

- 조직(부서)마다 GitHub 팀 slug 를 하나 지정합니다(화면: 조직).
- 사용자에게 Git ID와 조직이 있으면 저장할 때 그 팀에 등록합니다. 조직 밖 사용자면 GitHub가 조직 초대를 보내고 상태가 `초대 대기`가 됩니다.
- 조직을 옮기면 이전 팀에서 빼고 새 팀에 넣고, 사용자를 중단하면 팀에서 제외합니다.
- GitHub 호출은 DB 저장 뒤에 하며, 실패해도 사용자 저장은 유지되고 결과가 사용자 목록에 표시됩니다(우클릭 › GitHub 팀 다시 맞추기).
- 설정: `CODESERVER_GITHUB_TOKEN`(조직 Members 읽기·쓰기 권한), `CODESERVER_GITHUB_ORG`. 토큰이 없으면 호출하지 않고 `설정 없음`으로 남깁니다.
  다른 도구의 `GITHUB_TOKEN` 을 실수로 쓰지 않도록 변수 이름을 따로 두었습니다.

## 화면 규칙

- 테마 6종: 라이트(네이비·스카이·그린), 다크(그래파이트·미드나이트·포레스트). 포인트 색은 동일비전 로고에서 가져왔고 설정 화면에서 고릅니다.
- 모든 표는 열 정렬, 검색, 열 필터, 그룹 묶기를 지원합니다(`components/data/DataTable`).
- 브라우저 기본 우클릭 메뉴는 막고 화면 전용 메뉴를 씁니다(입력창 안은 붙여넣기를 위해 기본 메뉴 유지).
- `alert`/`confirm`/`prompt` 같은 브라우저 대화상자는 쓰지 않습니다. 결과는 토스트(우측 상단)·스낵바(하단), 확인은 화면 대화상자로 묻습니다.
- 용어: 고치기 → **수정**, 끄기 → **중단**, 지우기 → **삭제**.
- 로그인 화면(`/login`)은 디자인만 있고, 인증은 OIDC 단계에서 연결합니다.
