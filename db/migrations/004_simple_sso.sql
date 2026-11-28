-- 심플 SSO (docs/심플SSO설계.txt 5장): 로그인 세션 · 관리자 · 서명 키 · 유효기간 · SSO 기록

-- 코드서버 관리 화면은 관리자만 (5-4). 처음 관리자는 환경 변수 CODESERVER_ADMINS 로도 정한다
ALTER TABLE users
  ADD COLUMN role ENUM('USER','ADMIN') NOT NULL DEFAULT 'USER' AFTER status,
  ADD INDEX ix_users_updated (updated_at);

ALTER TABLE customers ADD INDEX ix_customers_updated (updated_at);
ALTER TABLE projects  ADD INDEX ix_projects_updated (updated_at);

-- 코드서버 세션 (5-1). 쿠키 값은 저장하지 않고 SHA-256 만 둔다
CREATE TABLE auth_sessions (
  id_hash       CHAR(64)     NOT NULL PRIMARY KEY,
  emp_no        VARCHAR(20)  NOT NULL,
  created_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  expires_at    DATETIME(3)  NOT NULL,
  last_seen_at  DATETIME(3)  NULL,
  ip            VARCHAR(45)  NULL,
  user_agent    VARCHAR(255) NULL,
  revoked_at    DATETIME(3)  NULL COMMENT '로그아웃 · 사용자 중단 · 암호 초기화',
  INDEX ix_auth_sessions_emp (emp_no, revoked_at),
  CONSTRAINT fk_auth_sessions_user FOREIGN KEY (emp_no) REFERENCES users (emp_no) ON UPDATE CASCADE
) ENGINE=InnoDB;

-- SSO 서명 공개키 (5-3). 개인키는 파일(SSO_PRIVATE_KEY_FILE)에만 있다
CREATE TABLE sso_keys (
  kid               CHAR(16)    NOT NULL PRIMARY KEY,
  public_key_b64url VARCHAR(64) NOT NULL COMMENT 'Ed25519 공개키 32바이트 (JWK x)',
  status            ENUM('ACTIVE','RETIRED') NOT NULL DEFAULT 'ACTIVE',
  created_at        DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  retired_at        DATETIME(3) NULL
) ENGINE=InnoDB;

-- 유효기간 기본값 (5-7)
CREATE TABLE auth_settings (
  `key`       VARCHAR(40) NOT NULL PRIMARY KEY,
  value       INT         NOT NULL,
  updated_by  VARCHAR(20) NULL,
  updated_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB;
INSERT INTO auth_settings (`key`, value) VALUES
  ('sso_token_ttl_sec', 60),
  ('idp_session_ttl_min', 20160),
  ('system_session_ttl_min', 20160);

-- 연동 시스템별 유효기간 · 공유 DB 계정 (5-5 · 5-7)
ALTER TABLE systems
  ADD COLUMN sso_token_ttl_sec INT NULL COMMENT 'NULL 이면 기본값',
  ADD COLUMN session_ttl_min   INT NULL COMMENT 'NULL 이면 기본값',
  ADD COLUMN db_user           VARCHAR(32) NULL COMMENT '공유 DB 계정 이름',
  ADD UNIQUE KEY uk_systems_db_user (db_user);

-- SSO 기록 (5-6). 자식 시스템은 시스템별 기록 뷰(sso_events_<계정>, WITH CHECK OPTION)로만 쓴다 — scripts/sso-grant.mjs
CREATE TABLE sso_events (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  occurred_at  DATETIME(3)  NOT NULL,
  created_at   DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  event        ENUM('LOGIN','LOGOUT','SESSION_REVOKE','TOKEN_ISSUE','SETTING_CHANGE',
                    'SYSTEM_LOGIN','SYSTEM_LOGOUT','SYSTEM_REVOKE') NOT NULL,
  result       ENUM('OK','FAIL') NOT NULL,
  reason       VARCHAR(40)  NULL,
  client_id    VARCHAR(40)  NULL,
  emp_no       VARCHAR(20)  NULL,
  jti          CHAR(32)     NULL,
  session_ref  CHAR(16)     NULL,
  ip           VARCHAR(45)  NULL,
  user_agent   VARCHAR(255) NULL,
  detail       JSON         NULL,
  UNIQUE KEY uk_sso_events_once (client_id, jti, event, result),  -- 같은 기록을 다시 보내도 한 번 (성공 뒤 같은 토큰의 실패 = 재사용 시도는 따로 남는다)
  INDEX ix_sso_events_time (occurred_at),
  INDEX ix_sso_events_emp (emp_no, occurred_at),
  INDEX ix_sso_events_client (client_id, occurred_at),
  INDEX ix_sso_events_jti (jti)
) ENGINE=InnoDB;
