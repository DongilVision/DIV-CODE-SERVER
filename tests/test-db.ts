// DB 테스트가 쓸 DB. 테스트는 시험 데이터를 만들고 지우므로 운영 DB 를 쓰면 안 된다.
//  1) TEST_DATABASE_URL 이 있으면 그것
//  2) 없으면 .env 의 DATABASE_URL 이 로컬(127.0.0.1 · localhost) 일 때만 (docker compose 의 개발 DB)
//  3) 그 밖(회사 MySQL 등)이면 DB 테스트를 건너뛴다
import fs from "node:fs";

function pick(): string | undefined {
  if (process.env.TEST_DATABASE_URL) return process.env.TEST_DATABASE_URL;
  const fromEnv = process.env.DATABASE_URL ?? (fs.existsSync(".env") ? fs.readFileSync(".env", "utf8").match(/^DATABASE_URL=(.+)$/m)?.[1]?.trim() : undefined);
  if (!fromEnv) return undefined;
  const host = new URL(fromEnv).hostname;
  return host === "127.0.0.1" || host === "localhost" ? fromEnv : undefined;
}

export const TEST_DB = pick();
if (TEST_DB) process.env.DATABASE_URL = TEST_DB;
else delete process.env.DATABASE_URL;
