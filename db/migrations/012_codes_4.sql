-- 코드 4자리 (2026-12-19)
--   고객사  C + 5자리(C00123) → C + 4자리(C0123)  — 9999개까지
--   프로젝트 PYYSSS(P26042) → PYYSS(P2642)       — 연도별 99개까지
-- 이미 있는 코드도 바꾼다. 새 자리수에 들어가지 않는 코드가 있으면 CHECK 를 다시 걸 때 실패한다 (일부러 멈춤).
-- 고객사를 먼저 바꿔 프로젝트 변경 기록에 새 고객사 코드가 실리게 한다.

-- ── 고객사 ──
ALTER TABLE customers DROP CHECK ck_customers_code;

CREATE TEMPORARY TABLE tmp_customer_rename AS
  SELECT id, code AS old_code, CONCAT('C', RIGHT(code, 4)) AS new_code
  FROM customers WHERE REGEXP_LIKE(code, '^C0[0-9]{4}$', 'c');

UPDATE customers c JOIN tmp_customer_rename t ON t.id = c.id SET c.code = t.new_code;

INSERT INTO change_events (entity_type, entity_code, action, payload, actor)
  SELECT 'CUSTOMER', c.code, 'UPDATE',
    JSON_OBJECT('code', c.code, 'oldCode', t.old_code, 'name', c.name, 'bizNo', c.biz_no, 'salesOwner', c.sales_owner,
                'status', c.status, 'memo', c.memo,
                'createdAt', DATE_FORMAT(c.created_at, '%Y-%m-%d %H:%i:%s.%f'), 'updatedAt', DATE_FORMAT(c.updated_at, '%Y-%m-%d %H:%i:%s.%f')),
    'MIGRATION'
  FROM tmp_customer_rename t JOIN customers c ON c.id = t.id;
DROP TEMPORARY TABLE tmp_customer_rename;

ALTER TABLE customers ADD CONSTRAINT ck_customers_code CHECK (REGEXP_LIKE(code, '^C[0-9]{4}$', 'c'));

-- ── 프로젝트 ──
ALTER TABLE projects DROP CHECK ck_projects_code;
ALTER TABLE derived_codes DROP CHECK ck_derived_code;

-- 99 를 넘으면 CHECK 를 다시 걸 때 실패한다 (일부러 멈춤)
CREATE TEMPORARY TABLE tmp_project_rename AS
  SELECT id, code AS old_code, CONCAT(LEFT(code, 3), RIGHT(code, 2)) AS new_code
  FROM projects WHERE REGEXP_LIKE(code, '^P[0-9]{2}0[0-9]{2}$', 'c');

UPDATE projects p JOIN tmp_project_rename t ON t.id = p.id SET p.code = t.new_code;
UPDATE derived_codes d JOIN tmp_project_rename t ON t.id = d.project_id
  SET d.code = CONCAT(t.new_code, '-', d.suffix);

-- 연동 시스템용: 평소 UPDATE 와 같은 모양(전체 스냅샷) + oldCode
INSERT INTO change_events (entity_type, entity_code, action, payload, actor)
  SELECT 'PROJECT', p.code, 'UPDATE',
    JSON_OBJECT('code', p.code, 'oldCode', t.old_code, 'customerCode', c.code, 'name', p.name, 'pmEmpNo', p.pm_emp_no,
                'startDate', DATE_FORMAT(p.start_date, '%Y-%m-%d'), 'endDate', DATE_FORMAT(p.end_date, '%Y-%m-%d'),
                'status', p.status, 'memo', p.memo,
                'createdAt', DATE_FORMAT(p.created_at, '%Y-%m-%d %H:%i:%s.%f'), 'updatedAt', DATE_FORMAT(p.updated_at, '%Y-%m-%d %H:%i:%s.%f')),
    'MIGRATION'
  FROM tmp_project_rename t JOIN projects p ON p.id = t.id JOIN customers c ON c.id = p.customer_id;
DROP TEMPORARY TABLE tmp_project_rename;

ALTER TABLE projects ADD CONSTRAINT ck_projects_code CHECK (REGEXP_LIKE(code, '^P[0-9]{4}$', 'c'));
ALTER TABLE derived_codes ADD CONSTRAINT ck_derived_code CHECK (REGEXP_LIKE(code, '^P[0-9]{4}-[A-Z]{2}$', 'c'));
