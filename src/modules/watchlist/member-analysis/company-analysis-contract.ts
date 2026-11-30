import type {
  LiveWatchlistCardContent,
  LiveWatchlistSymbolState,
  TradersLinkAiReadPayload,
} from "@/src/lib/live-watchlist/live-watchlist-types";
import type { PremiumAnalysisPreview } from "@/src/lib/live-watchlist/premium-analysis-preview";

export type CompanyAnalysisPreferences = Readonly<{
  aboveFarthestTarget: boolean;
  belowLowestPullback: boolean;
}>;

export type CompanyAnalysisSnapshot = Readonly<{
  symbol: string;
  analysis:
    | {
        kind: "full";
        read: TradersLinkAiReadPayload;
        card: LiveWatchlistCardContent;
        origin: "watchlist" | "member";
        display: {
          marketDataStatus: LiveWatchlistSymbolState["marketDataStatus"];
          firstPostedAt?: number;
          livePrice: number | null;
          traderNotes: string | null;
          dipBuyPlanVisible: boolean;
          failureRecoveryVisible: boolean;
        };
      }
    | { kind: "preview"; preview: PremiumAnalysisPreview; upgradeHref?: string | null; premium: boolean }
    | null;
  job: { id: string; status: "queued" | "running" | "succeeded" | "failed" } | null;
  preferences: CompanyAnalysisPreferences;
  capabilities: {
    read: boolean;
    request: boolean;
    aboveFarthestTarget: boolean;
    belowLowestPullback: boolean;
  };
}>;

export function companyAnalysisDestination(symbol: string): string {
  return `/company-details/${encodeURIComponent(symbol)}?tab=ai-analysis`;
}
