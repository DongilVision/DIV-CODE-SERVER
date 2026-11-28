-- 암호가 없는 기존 사용자에게 초기 로그인 암호 1234 를 넣는다 (bcrypt, cost 10).
-- 이후 등록되는 사용자와 [사용자 > 로그인 암호 초기화]도 같은 초기 암호를 쓴다 (src/server/users.ts).
UPDATE users
   SET password_hash = '$2b$10$SCueAhzt6/UDcmrjpDDLPuXMikxw2HWA8DjdKKS9JXjVb1yXX68Bm'
 WHERE password_hash IS NULL;
