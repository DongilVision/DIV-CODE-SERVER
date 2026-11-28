-- 공유 DB 암호를 코드서버 비밀키로 암호화하지 않고 그대로 둔다 (비밀키 파일을 잃으면 풀 수 없게 되는 문제를 없앤다)
--  보호는 MySQL 계정의 접속 IP 제한 (계정이 묶인 서버에서만 이 암호로 로그인된다). systems 표는 연동 시스템 계정이 볼 수 없다.
--  암호화된 값(db_password_enc)은 옮길 수 없으므로 버린다 → 그 시스템은 scripts/sso-grant.mjs 로 다시 발급한다
ALTER TABLE systems
  ADD COLUMN db_password VARCHAR(255) NULL AFTER db_host,
  DROP COLUMN db_password_enc;
