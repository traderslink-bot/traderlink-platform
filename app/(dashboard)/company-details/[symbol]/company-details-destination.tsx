"use client";

import { useRouter } from "next/navigation";
import { ScannerCompanyDrawer } from "../../screeners/workspace/scanner-company-drawer";

export function CompanyDetailsDestination({ symbol, initialTab, returnTo }: {
  symbol: string;
  initialTab: "technicals" | "ai-analysis";
  returnTo: "/charts" | "/trading-workspace";
}) {
  const router = useRouter();
  return <ScannerCompanyDrawer symbol={symbol} initialTab={initialTab} onClose={() => router.replace(returnTo)}/>;
}
