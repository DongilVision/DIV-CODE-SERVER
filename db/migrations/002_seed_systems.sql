-- 프로젝트 코드를 쓰는 소비 시스템 (재영님 지정: github, cost, note, builder)
-- client_id = 시스템 코드. 리다이렉트 URI·시크릿은 OIDC 연동 단계에서 채운다.
INSERT INTO systems (client_id, name, redirect_uris) VALUES
  ('sys-github',  'GitHub',  JSON_ARRAY()),
  ('sys-cost',    'Cost',    JSON_ARRAY()),
  ('sys-note',    'Note',    JSON_ARRAY()),
  ('sys-builder', 'Builder', JSON_ARRAY());
