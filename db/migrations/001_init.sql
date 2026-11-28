-- 코드서버 초기 스키마 (MySQL 8.x, utf8mb4)
-- 원칙
--  * 코드는 코드서버만 발급하고, 한 번 발급한 코드는 삭제·재사용하지 않는다(상태만 변경).
--  * 모든 마스터 변경은 change_events에 버전과 함께 기록되어 자식 시스템이 일괄 복제한다.

-- 일련번호 발급기: seq_key 예) CUSTOMER, PROJECT:26
CREATE TABLE code_sequences (
  seq_key     VARCHAR(40)  NOT NULL PRIMARY KEY,
  seq_value   INT UNSIGNED NOT NULL DEFAULT 0,
  updated_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB;

-- 고객사: C + 5자리 일련번호 (예: C00123)
CREATE TABLE customers (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  code         CHAR(6)       NOT NULL,
  name         VARCHAR(200)  NOT NULL,
  biz_no       VARCHAR(20)   NULL COMMENT '사업자등록번호',
  sales_owner  VARCHAR(20)   NULL COMMENT '담당 영업 사번',
  status       ENUM('ACTIVE','CLOSED') NOT NULL DEFAULT 'ACTIVE',
  memo         TEXT          NULL,
  created_at   DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at   DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_customers_code (code),
  CONSTRAINT ck_customers_code CHECK (REGEXP_LIKE(code, '^C[0-9]{5}$', 'c'))
) ENGINE=InnoDB;

-- 프로젝트: PYYSSS (P + 연도 2자리 + 일련번호 3자리, 예: P26042)
CREATE TABLE projects (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  code         CHAR(6)       NOT NULL,
  customer_id  BIGINT UNSIGNED NOT NULL,
  name         VARCHAR(200)  NOT NULL,
  pm_emp_no    VARCHAR(20)   NULL COMMENT 'PM 사번',
  start_date   DATE          NULL,
  end_date     DATE          NULL,
  status       ENUM('PLANNED','ACTIVE','CLOSED') NOT NULL DEFAULT 'PLANNED',
  memo         TEXT          NULL,
  created_at   DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at   DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_projects_code (code),
  KEY ix_projects_customer (customer_id),
  CONSTRAINT fk_projects_customer FOREIGN KEY (customer_id) REFERENCES customers (id),
  CONSTRAINT ck_projects_code CHECK (REGEXP_LIKE(code, '^P[0-9]{5}$', 'c'))
) ENGINE=InnoDB;

-- 파생 코드: PYYSSS-TT (TT = 대문자 알파벳 2자리, 예: P26042-AB)
CREATE TABLE derived_codes (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  code         CHAR(9)       NOT NULL,
  project_id   BIGINT UNSIGNED NOT NULL,
  suffix       CHAR(2)       NOT NULL,
  name         VARCHAR(200)  NOT NULL,
  status       ENUM('ACTIVE','CLOSED') NOT NULL DEFAULT 'ACTIVE',
  memo         TEXT          NULL,
  created_at   DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at   DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_derived_code (code),
  UNIQUE KEY uk_derived_project_suffix (project_id, suffix),
  CONSTRAINT fk_derived_project FOREIGN KEY (project_id) REFERENCES projects (id),
  CONSTRAINT ck_derived_code CHECK (REGEXP_LIKE(code, '^P[0-9]{5}-[A-Z]{2}$', 'c'))
) ENGINE=InnoDB;

-- 조직(부서). 조직마다 GitHub 팀을 하나 연결해 사용자 Git ID를 자동 등록한다
CREATE TABLE departments (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  code            VARCHAR(20)   NOT NULL,
  name            VARCHAR(100)  NOT NULL,
  git_team_slug   VARCHAR(100)  NULL COMMENT 'GitHub 조직 내 팀 slug',
  status          ENUM('ACTIVE','CLOSED') NOT NULL DEFAULT 'ACTIVE',
  created_at      DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at      DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_departments_code (code)
) ENGINE=InnoDB;

-- 사용자 (중앙 IdP 소유, 자식 시스템에 비밀번호 해시까지 복제)
CREATE TABLE users (
  id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  emp_no         VARCHAR(20)   NOT NULL COMMENT '사번 = 모든 시스템의 사용자 키',
  name           VARCHAR(100)  NOT NULL,
  email          VARCHAR(200)  NULL,
  phone          VARCHAR(20)   NULL COMMENT '휴대전화 (숫자와 - 만 저장)',
  dept_code      VARCHAR(20)   NULL,
  password_hash  VARCHAR(255)  NULL COMMENT 'bcrypt/argon2 단방향 해시',
  slack_id       VARCHAR(32)   NULL,
  git_id         VARCHAR(39)   NULL COMMENT 'GitHub 사용자명',
  git_team_slug     VARCHAR(100) NULL COMMENT '현재 등록된 GitHub 팀 (조직 변경 시 이전 팀 제외용)',
  git_team_status   ENUM('NONE','PENDING','ACTIVE','FAILED','SKIPPED','REMOVED') NOT NULL DEFAULT 'NONE'
                    COMMENT 'GitHub 팀 자동 등록 결과',
  git_team_message  VARCHAR(255) NULL,
  git_team_synced_at DATETIME(3) NULL,
  status         ENUM('ACTIVE','DISABLED') NOT NULL DEFAULT 'ACTIVE',
  created_at     DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at     DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_users_emp_no (emp_no),
  UNIQUE KEY uk_users_email (email),
  UNIQUE KEY uk_users_slack (slack_id),
  UNIQUE KEY uk_users_git (git_id),
  CONSTRAINT fk_users_dept FOREIGN KEY (dept_code) REFERENCES departments (code) ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 연동 시스템(OIDC 클라이언트). client_id = 시스템 코드 (예: sys-pms)
CREATE TABLE systems (
  id                  BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  client_id           VARCHAR(40)   NOT NULL,
  name                VARCHAR(100)  NOT NULL,
  client_secret_hash  VARCHAR(255)  NULL,
  redirect_uris       JSON          NOT NULL,
  status              ENUM('ACTIVE','DISABLED') NOT NULL DEFAULT 'ACTIVE',
  created_at          DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at          DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_systems_client (client_id)
) ENGINE=InnoDB;

-- 시스템별 역할
CREATE TABLE roles (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  system_id   BIGINT UNSIGNED NULL COMMENT 'NULL = 전사 공통 역할',
  role_key    VARCHAR(40)  NOT NULL,
  name        VARCHAR(100) NOT NULL,
  UNIQUE KEY uk_roles (system_id, role_key),
  CONSTRAINT fk_roles_system FOREIGN KEY (system_id) REFERENCES systems (id)
) ENGINE=InnoDB;

CREATE TABLE user_roles (
  user_id  BIGINT UNSIGNED NOT NULL,
  role_id  BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (user_id, role_id),
  CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id) REFERENCES users (id),
  CONSTRAINT fk_user_roles_role FOREIGN KEY (role_id) REFERENCES roles (id)
) ENGINE=InnoDB;

-- 프로젝트 참여
CREATE TABLE project_members (
  project_id  BIGINT UNSIGNED NOT NULL,
  user_id     BIGINT UNSIGNED NOT NULL,
  role        ENUM('PM','DEV','VIEWER') NOT NULL DEFAULT 'DEV',
  joined_on   DATE NULL,
  left_on     DATE NULL,
  PRIMARY KEY (project_id, user_id),
  CONSTRAINT fk_pm_project FOREIGN KEY (project_id) REFERENCES projects (id),
  CONSTRAINT fk_pm_user FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE=InnoDB;

-- 발급 자원: DB 계정, LLM API 키 (원문 비밀값은 저장하지 않음)
CREATE TABLE issued_credentials (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  kind         ENUM('DB_ACCOUNT','LLM_API_KEY') NOT NULL,
  user_id      BIGINT UNSIGNED NOT NULL,
  project_id   BIGINT UNSIGNED NULL,
  identifier   VARCHAR(200) NOT NULL COMMENT 'DB 사용자명 또는 키 접두어',
  secret_hash  VARCHAR(255) NULL,
  expires_at   DATETIME(3)  NULL,
  revoked_at   DATETIME(3)  NULL,
  created_at   DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY ix_cred_user (user_id),
  KEY ix_cred_project (project_id),
  CONSTRAINT fk_cred_user FOREIGN KEY (user_id) REFERENCES users (id),
  CONSTRAINT fk_cred_project FOREIGN KEY (project_id) REFERENCES projects (id)
) ENGINE=InnoDB;

-- URL 대치 규칙: 공유기(NAT) 뒤라서 내부 주소와 외부 주소가 다를 때,
-- 외부에서 접속한 사용자에게 내부 주소 대신 외부 주소를 보여 준다
CREATE TABLE url_rewrites (
  id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name           VARCHAR(100)  NOT NULL,
  internal_base  VARCHAR(500)  NOT NULL COMMENT '예) http://192.168.0.10:3000',
  external_base  VARCHAR(500)  NOT NULL COMMENT '예) https://code.dongilvision.com:8443',
  enabled        TINYINT(1)    NOT NULL DEFAULT 1,
  created_at     DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at     DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_url_internal (internal_base)
) ENGINE=InnoDB;

-- 변경 이벤트 = 복제 버전. version이 곧 데이터 버전(단조 증가)
CREATE TABLE change_events (
  version      BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  entity_type  ENUM('CUSTOMER','PROJECT','DERIVED_CODE','USER','DEPARTMENT','URL_REWRITE','ROLE','MEMBERSHIP') NOT NULL,
  entity_code  VARCHAR(40)  NOT NULL,
  action       ENUM('CREATE','UPDATE','STATUS','DELETE') NOT NULL,
  payload      JSON         NOT NULL,
  actor        VARCHAR(40)  NULL,
  created_at   DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY ix_change_entity (entity_type, entity_code)
) ENGINE=InnoDB;

-- 자식 시스템이 적용한 버전 보고
CREATE TABLE replica_status (
  system_id        BIGINT UNSIGNED NOT NULL PRIMARY KEY,
  applied_version  BIGINT UNSIGNED NOT NULL DEFAULT 0,
  reported_at      DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_replica_system FOREIGN KEY (system_id) REFERENCES systems (id)
) ENGINE=InnoDB;
