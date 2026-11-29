import { isTradingWorkspaceReviewAccount } from "@/src/modules/market-data/server/market-tools-dashboard-access";
import { earningsMonthRange, type EarningsMonth } from "@/src/modules/earnings/calendar.mjs";
import { requireTraderLinkPlatformRequestIdentity } from "@/src/modules/platform/server/authentication/require-platform-request-scope";

export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const reply = (body: unknown, status = 200) => Response.json(body, { headers, status });
  let identity;
  try {
    identity = requireTraderLinkPlatformRequestIdentity(request.headers);
  } catch {
    return reply({ error: "Sign in to view earnings." }, 401);
  }

  if (!isTradingWorkspaceReviewAccount(identity)) return reply({ error: "Earnings Calendar is unavailable." }, 404);

  const months = new URL(request.url).searchParams.getAll("month");
  const month = months[0];
  if (months.length !== 1 || !earningsMonthRange(month)) return reply({ error: "Choose a month the calendar covers." }, 400);

  const base = process.env.TRADERLINK_COMPANY_DATA_GATEWAY_URL;
  const token = process.env.TRADERLINK_COMPANY_DATA_GATEWAY_TOKEN;
  if (base && token) {
    try {
      const url = new URL(base);
      const local = process.env.NODE_ENV !== "production" && url.protocol === "http:" && url.hostname === "127.0.0.1";
      if (!url.username && !url.password && !url.search && !url.hash && (url.protocol === "https:" || local)) {
        url.pathname = url.pathname.replace(/\/company-data\/?$/u, "").replace(/\/$/u, "") + "/company-data";
        url.search = new URLSearchParams({ kind: "earnings", key: month }).toString();
        const response = await fetch(url, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]),
        });
        if (response.ok) {
          const data: EarningsMonth = await response.json();
          if (typeof data?.from === "string" && typeof data.to === "string" && Array.isArray(data.events)) return reply(data);
        }
      }
    } catch {
      // The browser can retain its last successful result while the source recovers.
    }
  }
  return reply({ error: "Earnings data is temporarily unavailable." }, 503);
}
