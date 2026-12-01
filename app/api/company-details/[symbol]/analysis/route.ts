import { requireTraderLinkPlatformRequestIdentity } from "@/src/modules/platform/server/authentication/require-platform-request-scope";
import { requireJournalMutationRequest } from "@/src/modules/platform/server/authentication/journal-mutation-request-security";
import { withPlatformDatabase } from "@/src/modules/platform/server/database/open-platform-database";
import { canAccessCompanyAnalysis } from "@/src/modules/watchlist/member-analysis/company-analysis-access";
import { companySymbol } from "@/src/modules/company/server/company-snapshot";
import { CompanyAnalysisRepository } from "@/src/modules/watchlist/member-analysis/company-analysis-repository";
import { companyAnalysisBoundaries } from "@/src/modules/watchlist/member-analysis/company-analysis-boundaries";
import {
  companyAnalysisActivation,
  companyAnalysisSnapshot,
} from "@/src/modules/watchlist/member-analysis/company-analysis-service";
import { authorizeWatchlistRequest } from "@/src/modules/watchlist/server/access/watchlist-access-service";
import {
  canViewPrivateWatchlistTicker,
  canViewWatchlistTicker,
  canViewWatchlistAnalysisPrices,
} from "@/src/modules/watchlist/server/access/watchlist-analysis-visibility";
import { readWatchlistUpgradeLinks } from "@/src/modules/watchlist/server/access/watchlist-plan-policy";
import { readWatchlistFeatureAccess } from "@/src/modules/watchlist/server/access/watchlist-feature-access";
import { watchlistDetailProjection } from "@/src/lib/live-watchlist/watchlist-member-projection";
import { LiveWatchlistStore } from "@/src/lib/live-watchlist/live-watchlist-store";
import type { MemberWatchlistSymbolState } from "@/src/lib/live-watchlist/watchlist-member-market-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
type Context = { params: Promise<{ symbol: string }> };

async function handler(request: Request, ctx: Context) {
  let identity;
  try {
    identity = requireTraderLinkPlatformRequestIdentity(request.headers);
  } catch {
    return reply({ error: "Sign in required." }, 401);
  }
  if (!canAccessCompanyAnalysis(identity.scope))
    return reply({}, 404);
  const symbol = companySymbol((await ctx.params).symbol);
  if (!symbol) return reply({}, 404);
  const mutation = request.method !== "GET";
  let body: Record<string, unknown> = {};
  if (mutation) {
    try {
      requireJournalMutationRequest(request);
    } catch {
      return reply({}, 403);
    }
    try {
      body = await request.json();
      if (!body || typeof body !== "object" || Array.isArray(body)) throw Error();
    } catch {
      return reply({}, 400);
    }
  }
  try {
    let projected: MemberWatchlistSymbolState | null = null;
    const auth = await authorizeWatchlistRequest(request);
    if (
      auth.ok &&
      canViewPrivateWatchlistTicker(request.headers, symbol) &&
      canViewWatchlistTicker(request.headers, symbol)
    ) {
      const features = readWatchlistFeatureAccess(identity.scope.userId);
      if (features.tickerDetails) {
        const state = await new LiveWatchlistStore().getSymbol(symbol);
        if (state?.firstPostedAt && state.status !== "deactivated" && state.watchlistGroup !== "private") {
          projected = watchlistDetailProjection(
            state,
            features.tradeAnalysis,
            canViewWatchlistAnalysisPrices(request.headers, symbol),
            false,
            readWatchlistUpgradeLinks(symbol),
            false,
            false,
            false,
          );
        }
      }
    }
    return withPlatformDatabase({ mode: "runtime" }, (db) =>
      db.transaction(() => {
        const who = identity.scope,
          key = { ...who, symbol, activation: companyAnalysisActivation };
        const repo = new CompanyAnalysisRepository(db);
        const snapshot = () => companyAnalysisSnapshot(db, who, symbol, projected);
        const current = snapshot();
        if (!current.capabilities.read) return reply({}, 404);
        if (!mutation) return reply(current);
        if (request.method === "POST") {
          if (
            typeof body.requestId !== "string" ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.requestId) ||
            Object.keys(body).length !== 1
          )
            return reply({}, 400);
          repo.enqueue(key, "manual:" + symbol + ":" + body.requestId, Date.now());
          return reply(snapshot(), 202);
        }
        const keys = Object.keys(body);
        if (
          !keys.length ||
          keys.some(
            (k) => (k !== "aboveFarthestTarget" && k !== "belowLowestPullback") || typeof body[k] !== "boolean",
          )
        )
          return reply({}, 400);
        const read = current.analysis?.kind === "full" ? current.analysis.read : null;
        const bounds =
          (current.analysis?.kind === "full" &&
            companyAnalysisBoundaries(current.analysis.read, current.analysis.display.dipBuyPlanVisible)) ||
          null;
        const at = Date.now();
        const quoteAt = projected?.latestPriceObservedAt ?? 0;
        const price = quoteAt <= at && at - quoteAt <= 60_000 ? (projected?.latestPrice ?? null) : null;
        repo.savePreferences(key, body, {
          basis: JSON.stringify([read?.generatedAt, bounds?.farthestTarget, bounds?.lowestPullback]),
          price,
          at,
        });
        return reply(snapshot());
      })(),
    );
  } catch {
    return reply({ error: "Analysis is temporarily unavailable." }, 503);
  }
}
export async function GET(request: Request, context: Context) {
  return handler(request, context);
}

export async function POST(request: Request, context: Context) {
  return handler(request, context);
}

export async function PATCH(request: Request, context: Context) {
  return handler(request, context);
}
