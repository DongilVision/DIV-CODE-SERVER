import "server-only";

/** 요청한 사람의 사번 (src/proxy.ts 가 세션을 확인하고 넣는다). 브라우저가 보낸 같은 이름의 머리글은 proxy 가 지운다 */
export const ACTOR_HEADER = "x-cs-emp-no";
export const actorOf = (req: Request): string | null => req.headers.get(ACTOR_HEADER);
