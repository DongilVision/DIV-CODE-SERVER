-- 코드서버 글자 설정 (auth_settings 는 숫자 전용)
--  public_url  대표 URL: SSO 토큰의 iss. 연동 시스템의 CODESERVER_URL 과 같아야 한다. 없으면 CODESERVER_PUBLIC_URL → 요청이 들어온 주소
CREATE TABLE server_settings (
  `key`       VARCHAR(40)  NOT NULL PRIMARY KEY,
  value       VARCHAR(500) NOT NULL,
  updated_by  VARCHAR(20)  NULL,
  updated_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB;
