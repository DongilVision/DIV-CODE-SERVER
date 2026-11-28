import "server-only";

/*
 * GitHub 조직 팀 자동 등록.
 *  - 등록: PUT  /orgs/{org}/teams/{team}/memberships/{username}  → state: active | pending(조직 초대 수락 대기)
 *  - 회수: DELETE /orgs/{org}/teams/{team}/memberships/{username}
 * 팀은 사용자 소속 조직(부서)에 연결된 팀 slug 이다.
 * 설정(CODESERVER_GITHUB_TOKEN, CODESERVER_GITHUB_ORG)이 없으면 호출하지 않고 SKIPPED 를 돌려준다.
 */

export type GitTeamStatus = "NONE" | "PENDING" | "ACTIVE" | "FAILED" | "SKIPPED" | "REMOVED";

export interface GitTeamResult {
  status: GitTeamStatus;
  message: string | null;
}

interface GithubConfig {
  token: string;
  org: string;
}

export function githubConfig(): GithubConfig | null {
  const token = process.env.CODESERVER_GITHUB_TOKEN?.trim();
  const org = process.env.CODESERVER_GITHUB_ORG?.trim();
  return token && org ? { token, org } : null;
}

async function call(cfg: GithubConfig, method: "PUT" | "DELETE", team: string, username: string): Promise<Response> {
  const url = `https://api.github.com/orgs/${encodeURIComponent(cfg.org)}/teams/${encodeURIComponent(team)}/memberships/${encodeURIComponent(username)}`;
  return fetch(url, {
    method,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${cfg.token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "div-code-server",
      ...(method === "PUT" ? { "Content-Type": "application/json" } : {}),
    },
    body: method === "PUT" ? JSON.stringify({ role: "member" }) : undefined,
    signal: AbortSignal.timeout(10_000),
  });
}

async function failure(res: Response): Promise<GitTeamResult> {
  const body = (await res.json().catch(() => null)) as { message?: string } | null;
  const reason =
    res.status === 404
      ? "GitHub 사용자·조직·팀 중 하나를 찾을 수 없습니다"
      : res.status === 401 || res.status === 403
        ? "GitHub 토큰 권한이 부족합니다"
        : body?.message ?? `GitHub 응답 ${res.status}`;
  return { status: "FAILED", message: reason.slice(0, 250) };
}

export async function addToTeam(team: string, username: string): Promise<GitTeamResult> {
  const cfg = githubConfig();
  if (!cfg) return { status: "SKIPPED", message: "GitHub 연동 설정(CODESERVER_GITHUB_TOKEN)이 없습니다" };
  try {
    const res = await call(cfg, "PUT", team, username);
    if (!res.ok) return failure(res);
    const body = (await res.json()) as { state?: string };
    return body.state === "active"
      ? { status: "ACTIVE", message: `${cfg.org}/${team} 팀 등록됨` }
      : { status: "PENDING", message: `${cfg.org} 조직 초대 수락 대기` };
  } catch (e) {
    return { status: "FAILED", message: e instanceof Error ? e.message.slice(0, 250) : "GitHub 호출 실패" };
  }
}

export async function removeFromTeam(team: string, username: string): Promise<GitTeamResult> {
  const cfg = githubConfig();
  if (!cfg) return { status: "SKIPPED", message: "GitHub 연동 설정(CODESERVER_GITHUB_TOKEN)이 없습니다" };
  try {
    const res = await call(cfg, "DELETE", team, username);
    if (!res.ok && res.status !== 404) return failure(res);
    return { status: "REMOVED", message: `${cfg.org}/${team} 팀에서 제외됨` };
  } catch (e) {
    return { status: "FAILED", message: e instanceof Error ? e.message.slice(0, 250) : "GitHub 호출 실패" };
  }
}
