-- 연동 시스템이 CODESERVER_URL 만으로 공유 DB 접속 정보를 받아 가게 (GET /api/sso/connect)
--  db_host          그 시스템 DB 계정이 묶인 접속 IP ('%' 이면 내주지 않는다)
--  db_password_enc  암호를 코드서버 비밀키(SECRET_KEY_FILE, 기본 ./data/secret.key)로 AES-256-GCM 암호화한 값
--  scripts/sso-grant.mjs 가 계정을 만들 때 함께 넣는다
ALTER TABLE systems
  ADD COLUMN db_host         VARCHAR(60)  NULL AFTER db_user,
  ADD COLUMN db_password_enc VARCHAR(255) NULL AFTER db_host;
