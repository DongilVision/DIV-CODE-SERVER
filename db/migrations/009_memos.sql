-- 메모카드: 사람마다 따로 쓰는 메모. 우선순위 S·A·B·C, 별표, 관련 프로젝트(선택), 손으로 정한 순서(sort_order 오름차순)
CREATE TABLE memos (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  emp_no      VARCHAR(20)  NOT NULL,
  title       VARCHAR(200) NOT NULL,
  content     TEXT         NOT NULL,
  priority    ENUM('S','A','B','C') NOT NULL DEFAULT 'B',
  starred     TINYINT(1)   NOT NULL DEFAULT 0,
  project_code CHAR(6)     NULL,
  sort_order  INT          NOT NULL DEFAULT 0,
  created_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX ix_memos_owner (emp_no, sort_order),
  CONSTRAINT fk_memos_user FOREIGN KEY (emp_no) REFERENCES users (emp_no) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_memos_project FOREIGN KEY (project_code) REFERENCES projects (code) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;
