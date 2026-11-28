import "server-only";
import type { PoolConnection } from "mysql2/promise";
import { query, execute } from "@/lib/db";

/**
 * seq_key 의 다음 번호를 예약한다. 반드시 트랜잭션 안에서 호출해야 하며,
 * 행 잠금(FOR UPDATE)으로 동시 발급에서도 번호가 겹치지 않는다.
 * max 를 넘으면 onExhausted 오류를 던지고 번호를 올리지 않는다.
 */
export async function reserveNext(
  conn: PoolConnection,
  seqKey: string,
  max: number,
  onExhausted: () => Error,
): Promise<number> {
  await execute("INSERT IGNORE INTO code_sequences (seq_key, seq_value) VALUES (?, 0)", [seqKey], conn);
  const [row] = await query<{ seq_value: number }>(
    "SELECT seq_value FROM code_sequences WHERE seq_key = ? FOR UPDATE",
    [seqKey],
    conn,
  );
  const next = Number(row.seq_value) + 1;
  if (next > max) throw onExhausted();
  await execute("UPDATE code_sequences SET seq_value = ? WHERE seq_key = ?", [next, seqKey], conn);
  return next;
}
