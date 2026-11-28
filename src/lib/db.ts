import "server-only";
import mysql from "mysql2/promise";

type Queryable = mysql.Pool | mysql.PoolConnection;

const globalForDb = globalThis as unknown as { __codeServerPool?: mysql.Pool };

/** 커넥션 풀 (개발 서버 핫리로드에서도 하나만 유지) */
export function getPool(): mysql.Pool {
  if (!globalForDb.__codeServerPool) {
    const uri = process.env.DATABASE_URL;
    if (!uri) throw new Error("DATABASE_URL 이 설정되지 않았습니다.");
    globalForDb.__codeServerPool = mysql.createPool({
      uri,
      connectionLimit: 10,
      dateStrings: true,
      timezone: "+09:00",
      supportBigNumbers: true,
      bigNumberStrings: false,
    });
    // 시각은 한국 시간으로 저장·표시한다 (DB 서버 시간대 설정과 무관하게)
    globalForDb.__codeServerPool.on("connection", (conn) => {
      conn.query("SET time_zone = '+09:00'");
    });
  }
  return globalForDb.__codeServerPool;
}

export async function query<T>(sql: string, params: unknown[] = [], db: Queryable = getPool()): Promise<T[]> {
  const [rows] = await db.query(sql, params);
  return rows as T[];
}

export async function execute(sql: string, params: unknown[] = [], db: Queryable = getPool()) {
  const [result] = await db.execute(sql, params as never);
  return result as mysql.ResultSetHeader;
}

/** 트랜잭션 안에서 fn 을 실행. 예외가 나면 롤백 */
export async function withTransaction<T>(fn: (conn: mysql.PoolConnection) => Promise<T>): Promise<T> {
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
