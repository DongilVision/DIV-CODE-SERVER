-- 재물관리: 용도 (예: 사무용) — 품명 다음
ALTER TABLE assets ADD COLUMN purpose VARCHAR(100) NULL COMMENT '용도' AFTER name;
