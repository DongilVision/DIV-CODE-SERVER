-- 재물관리: 회사 물품 (PC 등). 관리번호(예: DV66)는 사람이 정해 넣고 겹치지 않는다.
-- 관리자는 사용자(사번) — 그 사람이 지워지면 비워 둔다. 세부규격은 여러 줄 (CPU · 메모리 …)
CREATE TABLE assets (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  asset_no        VARCHAR(20)  NOT NULL,
  name            VARCHAR(100) NOT NULL COMMENT '품명',
  manager_emp_no  VARCHAR(20)  NULL     COMMENT '관리자 사번',
  serial          VARCHAR(100) NULL     COMMENT '시리얼 또는 MAC',
  spec            TEXT         NULL     COMMENT '세부규격 (여러 줄)',
  created_at      DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at      DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_assets_no (asset_no),
  INDEX ix_assets_manager (manager_emp_no),
  CONSTRAINT fk_assets_manager FOREIGN KEY (manager_emp_no) REFERENCES users (emp_no) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;
