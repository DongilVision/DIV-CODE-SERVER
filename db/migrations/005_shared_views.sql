-- 공유 DB 뷰 (docs/심플SSO설계.txt 5-8). 자식 시스템 계정은 이 뷰만 읽는다 — 표 권한은 주지 않는다.
-- 뷰가 코드서버와 자식 시스템 사이의 약속이다: 열을 더하는 것은 괜찮고, 빼거나 뜻을 바꿀 때는 새 뷰(_v2)를 만든다.

CREATE OR REPLACE SQL SECURITY DEFINER VIEW shared_users AS
  SELECT emp_no, name, email, status, updated_at
  FROM users;

CREATE OR REPLACE SQL SECURITY DEFINER VIEW shared_customers AS
  SELECT code, name, status, updated_at
  FROM customers;

CREATE OR REPLACE SQL SECURITY DEFINER VIEW shared_projects AS
  SELECT p.code, c.code AS customer_code, c.name AS customer_name, p.name, p.status,
         GREATEST(p.updated_at, c.updated_at) AS updated_at
  FROM projects p JOIN customers c ON c.id = p.customer_id;

CREATE OR REPLACE SQL SECURITY DEFINER VIEW shared_sso_keys AS
  SELECT kid, public_key_b64url
  FROM sso_keys
  WHERE status = 'ACTIVE';
