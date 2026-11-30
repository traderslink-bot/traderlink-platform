import type Database from "better-sqlite3";
import type { MemberWatchlistSymbolState as LiveWatchlistSymbolState } from "@/src/lib/live-watchlist/watchlist-member-market-data";
import { parseTradersLinkAiRead } from "@/src/lib/live-watchlist/traderslink-ai-read";
import { CompanyAnalysisRepository, type AnalysisRecipient } from "./company-analysis-repository";
import type { CompanyAnalysisSnapshot } from "./company-analysis-contract";
import { companyAnalysisBoundaries, crossedCompanyAnalysisBoundaries } from "./company-analysis-boundaries";
import { canNotifyWatchlistTicker } from "../server/access/watchlist-plan-policy";
import { companyAnalysisOwner } from "./company-analysis-access";

export const companyAnalysisActivation = "company";

export function companyAnalysisSnapshot(
  db: Database.Database,
  who: AnalysisRecipient,
  symbol: string,
  projected: LiveWatchlistSymbolState | null,
): CompanyAnalysisSnapshot {
  if (!companyAnalysisOwner(db, who)) {
    return {
      symbol,
      analysis: null,
      job: null,
      preferences: { aboveFarthestTarget: false, belowLowestPullback: false },
      capabilities: { read: false, request: false, aboveFarthestTarget: false, belowLowestPullback: false },
    };
  }
  const repo = new CompanyAnalysisRepository(db),
    key = { ...who, symbol, activation: companyAnalysisActivation };
  const job = repo.latest(key),
    last = repo.latest(key, true);
  const personal = last?.result_json ? parseTradersLinkAiRead(last.result_json) : null;
  const shown =
    projected?.tradersLinkAiReadCardVisible !== false && projected?.membershipAnalysisAllowed !== false;
  const officialCard = shown ? projected?.cards.tradersLinkAiRead : null;
  const official = officialCard ? parseTradersLinkAiRead(officialCard.body) : null;
  const usePersonal =
    personal?.symbol === symbol && (!official || personal.generatedAt >= official.generatedAt);
  const read = usePersonal ? personal : official;
  const card =
    usePersonal && read
      ? {
          source: "member",
          title: "TradersLink Analysis",
          body: last!.result_json!,
          updatedAt: read.generatedAt,
          priceWhenPosted: read.currentPrice,
        }
      : officialCard;
  const analysis: CompanyAnalysisSnapshot["analysis"] =
    read && card
      ? {
          kind: "full",
          read,
          card,
          origin: usePersonal ? "member" : "watchlist",
          display: {
            marketDataStatus: projected?.marketDataStatus,
            firstPostedAt: projected?.firstPostedAt ?? undefined,
            livePrice: projected?.latestPrice ?? null,
            traderNotes: usePersonal ? null : (projected?.cards.traderNotes?.body ?? null),
            dipBuyPlanVisible: projected?.tradersLinkAiReadDipBuyPlanVisible !== false,
            failureRecoveryVisible: projected?.failureRecoveryVisible === true,
          },
        }
      : projected?.tradersLinkAiReadCardVisible !== false && projected?.premiumAnalysisPreview
        ? {
            kind: "preview",
            preview: projected.premiumAnalysisPreview,
            upgradeHref: projected.watchlistUpgradeLinks?.analysis,
            premium: projected.membershipAnalysisAllowed !== false,
          }
        : null;
  const prefs = repo.preferences(key);
  return {
    symbol,
    analysis,
    job: job ? { id: job.id, status: job.status } : null,
    preferences: { aboveFarthestTarget: !!prefs?.above, belowLowestPullback: !!prefs?.below },
    capabilities: { read: true, request: true, aboveFarthestTarget: true, belowLowestPullback: true },
  };
}

export function observeCompanyAnalysisPrice(
  db: Database.Database,
  symbol: string,
  price: number,
  at: number,
  official: LiveWatchlistSymbolState | null,
) {
  if (!Number.isFinite(price) || price <= 0 || !Number.isSafeInteger(at) || at <= 0 || at > Date.now() + 2000)
    return;
  const listing = { symbol, activation: companyAnalysisActivation },
    repo = new CompanyAnalysisRepository(db);
  db.transaction(() => {
    for (const p of repo.subscribers(listing)) {
      if (p.previous_at !== null && at <= p.previous_at) continue;
      const who = { userId: p.user_id, workspaceId: p.workspace_id };
      if (!companyAnalysisOwner(db, who)) continue;
      const accessible =
        !!official?.firstPostedAt &&
        official.status !== "deactivated" &&
        official.watchlistGroup !== "private" &&
        canNotifyWatchlistTicker(db, who.userId, symbol, "analysis");
      const snap = companyAnalysisSnapshot(db, who, symbol, accessible ? official : null);
      if (snap.analysis?.kind !== "full") continue;
      const read = snap.analysis.read,
        b = companyAnalysisBoundaries(read, snap.analysis.display.dipBuyPlanVisible);
      const basis = JSON.stringify([read.generatedAt, b.farthestTarget, b.lowestPullback]);
      // A changed analysis/owner edit starts a new baseline. Older trades cannot cross a new plan.
      if (at < Math.max(read.generatedAt, read.dataAsOf)) continue;
      const move = crossedCompanyAnalysisBoundaries(
        b,
        p.basis === basis ? p.previous_price : read.currentPrice,
        price,
      );
      repo.advanceQuote({ ...who, ...listing }, basis, price, at);
      if ((p.above && move.above) || (p.below && move.below)) {
        repo.enqueue(
          { ...who, ...listing },
          `cross:${symbol}:${basis}:${move.above ? "up" : "down"}`,
          Date.now(),
        );
      }
    }
  }).immediate();
}
