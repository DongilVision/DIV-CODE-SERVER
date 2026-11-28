import "server-only";
import fs from "node:fs";
import path from "node:path";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * 코드서버가 보관하는 비밀(연동 시스템 DB 암호)을 암호화한다. AES-256-GCM, 형식 "v1:" + base64url(iv 12 | tag 16 | 암호문).
 * 키 파일: SECRET_KEY_FILE (기본 ./data/secret.key, 32바이트). scripts/sso-grant.mjs 도 같은 파일 · 같은 형식을 쓴다.
 */
export function secretKeyFile(): string {
  return path.resolve(process.env.SECRET_KEY_FILE || "data/secret.key");
}

function key(): Buffer {
  const file = secretKeyFile();
  if (!fs.existsSync(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, randomBytes(32), { mode: 0o600 });
  }
  const k = fs.readFileSync(file);
  if (k.length !== 32) throw new Error(`비밀키 파일이 32바이트가 아닙니다: ${file}`);
  return k;
}

export function seal(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return "v1:" + Buffer.concat([iv, c.getAuthTag(), enc]).toString("base64url");
}

export function open(sealed: string): string {
  if (!sealed.startsWith("v1:")) throw new Error("알 수 없는 암호문 형식입니다");
  const raw = Buffer.from(sealed.slice(3), "base64url");
  const d = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8");
}
