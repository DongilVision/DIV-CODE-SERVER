import { ok, handle } from "@/lib/http";
import { AppError } from "@/lib/errors";
import { isExternalHost } from "@/domain/url-rewrite";
import { listUrlRewrites, resolveUrl } from "@/server/url-rewrites";

/**
 * 주소 대치: GET /api/url-rewrites/resolve?url=<주소>&direction=external|internal
 * direction 을 생략하면 요청 Host 가 외부 주소일 때 external, 아니면 그대로 돌려준다.
 */
export const GET = handle(async (req: Request) => {
  const params = new URL(req.url).searchParams;
  const url = params.get("url");
  if (!url) throw new AppError("url 을 지정하세요.");
  let direction = params.get("direction");
  if (direction && direction !== "external" && direction !== "internal") throw new AppError("direction 은 external 또는 internal 입니다.");
  if (!direction) {
    const external = isExternalHost(req.headers.get("x-forwarded-host") ?? req.headers.get("host"), await listUrlRewrites());
    if (!external) return ok({ url, result: url, direction: null });
    direction = "external";
  }
  return ok({ url, result: await resolveUrl(url, direction as "external" | "internal"), direction });
});
