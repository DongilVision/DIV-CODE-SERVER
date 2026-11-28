// db/migrations/*.sql 을 파일명 순서로 한 번씩 적용한다.
// 사용: DATABASE_URL=mysql://... node scripts/migrate.mjs
import fs from "node:fs";
import path from "node:path";
import mysql from "mysql2/promise";

function loadDotEnv() {
  const file = path.resolve(".env");
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

loadDotEnv();
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL 이 설정되지 않았습니다.");
  process.exit(1);
}

const dir = path.resolve("db/migrations");
const conn = await mysql.createConnection({ uri: url, multipleStatements: true });
try {
  await conn.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name VARCHAR(200) NOT NULL PRIMARY KEY,
    applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
  ) ENGINE=InnoDB`);
  const [rows] = await conn.query("SELECT name FROM schema_migrations");
  const applied = new Set(rows.map((r) => r.name));
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  for (const f of files) {
    if (applied.has(f)) continue;
    console.log(`적용: ${f}`);
    await conn.query(fs.readFileSync(path.join(dir, f), "utf8"));
    await conn.query("INSERT INTO schema_migrations (name) VALUES (?)", [f]);
  }
  console.log("마이그레이션 완료");
} finally {
  await conn.end();
}
