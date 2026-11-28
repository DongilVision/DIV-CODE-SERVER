import "server-only";
import fs from "node:fs";
import path from "node:path";
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, sign, type KeyObject } from "node:crypto";
import { execute } from "@/lib/db";

/**
 * SSO 토큰 서명 키 (docs/심플SSO설계.txt 5-3).
 * 개인키는 파일(SSO_PRIVATE_KEY_FILE, 기본 ./data/sso/ed25519.pem)에만 두고, 공개키는 sso_keys 표 → shared_sso_keys 뷰로 자식 시스템에 보인다.
 */
interface SigningKey {
  kid: string;
  privateKey: KeyObject;
  publicX: string;
}

const g = globalThis as unknown as { __csSigningKey?: Promise<SigningKey> };

export function keyFile(): string {
  return path.resolve(process.env.SSO_PRIVATE_KEY_FILE || "data/sso/ed25519.pem");
}

/** 공개키 32바이트(JWK x) 의 SHA-256 앞 16자 */
export const kidOf = (publicX: string) => createHash("sha256").update(publicX).digest("hex").slice(0, 16);

function loadOrCreate(): { privateKey: KeyObject; publicX: string } {
  const file = keyFile();
  let privateKey: KeyObject;
  if (fs.existsSync(file)) {
    privateKey = createPrivateKey(fs.readFileSync(file));
  } else {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const pair = generateKeyPairSync("ed25519");
    privateKey = pair.privateKey;
    fs.writeFileSync(file, privateKey.export({ format: "pem", type: "pkcs8" }), { mode: 0o600 });
  }
  const jwk = createPublicKey(privateKey).export({ format: "jwk" }) as { x?: string };
  if (!jwk.x) throw new Error("SSO 서명 키가 Ed25519 가 아닙니다.");
  return { privateKey, publicX: jwk.x };
}

/** 서명 키 (처음 쓸 때 파일을 읽거나 만들고, 공개키를 sso_keys 에 ACTIVE 로 올린다) */
export function signingKey(): Promise<SigningKey> {
  g.__csSigningKey ??= (async () => {
    const { privateKey, publicX } = loadOrCreate();
    const kid = kidOf(publicX);
    await execute(
      `INSERT INTO sso_keys (kid, public_key_b64url, status) VALUES (?, ?, 'ACTIVE')
       ON DUPLICATE KEY UPDATE status = 'ACTIVE', retired_at = NULL`,
      [kid, publicX],
    );
    return { kid, privateKey, publicX };
  })().catch((err) => {
    g.__csSigningKey = undefined;
    throw err;
  });
  return g.__csSigningKey;
}

const b64url = (v: string | Buffer) => Buffer.from(v).toString("base64url");

/** JWT (JWS compact, EdDSA) 를 만든다 */
export async function signJwt(claims: Record<string, unknown>): Promise<string> {
  const key = await signingKey();
  const input = `${b64url(JSON.stringify({ alg: "EdDSA", typ: "JWT", kid: key.kid }))}.${b64url(JSON.stringify(claims))}`;
  const sig = sign(null, Buffer.from(input), key.privateKey);
  return `${input}.${b64url(sig)}`;
}
