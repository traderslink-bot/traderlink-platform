import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DashboardPage } from "@/app/dashboard-template";
import { requireTraderLinkPlatformPageIdentity } from "@/src/modules/platform/server/authentication/require-platform-request-scope";
import { hasTradingWorkspaceDashboardAccess } from "@/src/modules/market-data/server/market-tools-dashboard-access";
import { hasWatchlistDashboardNavigationAccess } from "@/src/modules/watchlist/server/access/watchlist-dashboard-navigation-access";
import { LiveScreenersClient } from "../screeners/workspace/live-screeners-client";
import { WorkspaceWatchlistAccessProvider } from "../screeners/workspace/scanner-page-ticker";

export const metadata: Metadata = { title: "Trading Workspace | TraderLink Platform" };
export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function TradingWorkspacePage() {
  const identity = await requireTraderLinkPlatformPageIdentity();
  if (!hasTradingWorkspaceDashboardAccess(identity)) notFound();
  return <DashboardPage>
    <WorkspaceWatchlistAccessProvider allowed={hasWatchlistDashboardNavigationAccess(identity)}>
      <LiveScreenersClient />
    </WorkspaceWatchlistAccessProvider>
  </DashboardPage>;
}
