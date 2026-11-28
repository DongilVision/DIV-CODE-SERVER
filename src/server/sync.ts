import "server-only";
import { listCustomers } from "./customers";
import { listProjects } from "./projects";
import { listDerivedCodes } from "./derived-codes";
import { listUsers } from "./users";
import { listDepartments } from "./departments";
import { listUrlRewrites } from "./url-rewrites";
import { currentVersion, listChangesSince } from "./changes";

/**
 * 자식 시스템용 전체 스냅샷.
 * 버전을 먼저 읽고 데이터를 읽으므로 데이터는 version 시점과 같거나 더 최신이다.
 * 변경 이벤트의 payload 는 항상 엔터티 전체 값이므로, 자식 시스템이 스냅샷 적용 후
 * version 이후 변경분을 코드 기준 upsert 로 다시 적용해도 결과가 같다(멱등).
 */
export async function getSnapshot() {
  const version = await currentVersion();
  const [customers, projects, derivedCodes, users, departments] = await Promise.all([
    listCustomers(),
    listProjects(),
    listDerivedCodes(),
    listUsers(),
    listDepartments(),
  ]);
  const urlRewrites = await listUrlRewrites();
  return {
    version,
    customers: customers.map(({ projectCount: _a, ...c }) => c),
    projects: projects.map(({ derivedCount: _a, customerName: _b, ...p }) => p),
    derivedCodes,
    users: users.map(({ gitTeamSlug: _a, gitTeamStatus: _b, gitTeamMessage: _c, deptName: _d, role: _e, ...u }) => u),
    departments: departments.map(({ memberCount: _a, ...d }) => d),
    urlRewrites,
  };
}

export async function getChanges(since: number, limit: number) {
  const events = await listChangesSince(since, limit);
  const until = events.at(-1)?.version ?? since;
  return { since, until, hasMore: events.length === limit, events };
}
