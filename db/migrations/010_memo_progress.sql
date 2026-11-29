-- 메모카드 완료율: 0 · 20 · 40 · 60 · 80 · 100 (%)
ALTER TABLE memos
  ADD COLUMN progress TINYINT UNSIGNED NOT NULL DEFAULT 0 AFTER project_code,
  ADD CONSTRAINT ck_memos_progress CHECK (progress IN (0, 20, 40, 60, 80, 100));
