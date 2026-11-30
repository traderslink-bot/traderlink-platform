import { notFound } from "next/navigation";
import { requireTraderLinkPlatformPageIdentity } from "@/src/modules/platform/server/authentication/require-platform-request-scope";
import { hasChartsDashboardAccess } from "@/src/modules/market-data/server/chart-dashboard-access";
import { hasSharedWorkspaceAccess } from "@/src/modules/market-data/server/market-tools-dashboard-access";
import { companySymbol } from "@/src/modules/company/server/company-snapshot";
import { canAccessCompanyAnalysis } from "@/src/modules/watchlist/member-analysis/company-analysis-access";
import { CompanyDetailsDestination } from "./company-details-destination";

export default async function CompanyDetailsPage({ params, searchParams }: {
  params: Promise<{ symbol: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const [identity, input, { tab }] = await Promise.all([
    requireTraderLinkPlatformPageIdentity(), params, searchParams,
  ]);
  const charts = hasChartsDashboardAccess(identity);
  if (!charts && !hasSharedWorkspaceAccess(identity)) notFound();
  if (tab==="ai-analysis" && !canAccessCompanyAnalysis(identity.scope)) notFound();
  const symbol = companySymbol(input.symbol);
  if (!symbol) notFound();
  return <CompanyDetailsDestination symbol={symbol} initialTab={tab==="ai-analysis"?"ai-analysis":"technicals"}
    returnTo={charts?"/charts":"/trading-workspace"}/>;
}
