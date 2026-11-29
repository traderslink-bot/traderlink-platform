import type { ReactNode } from "react";

import { DashboardShell } from "./dashboard-shell";
import type { PlatformNotification } from "@/src/modules/platform/contracts/platform-notification-contracts";
import { OfflineProjectionCapture } from "./pwa/offline-projection-capture";
import type { PressReleaseUnreadCounts } from "@/src/modules/news/contracts/press-release-dashboard-contracts";
import { DemoDataAccountIndicator } from "./(dashboard)/demo-data-callout";
import type { PlatformAppearance } from "@/src/modules/platform/contracts/platform-appearance";

export {
  DashboardDataScopeChip,
  DashboardMetricCard,
  DashboardPage,
  DashboardPanel,
  DashboardPrimaryAction,
  DashboardSecondaryAction,
  DashboardUnavailableState,
} from "./dashboard-ui";
export {
  DASHBOARD_HOME_ITEM,
  DASHBOARD_MAIN_NAVIGATION_GROUPS,
  DASHBOARD_NAVIGATION_HREFS,
  DASHBOARD_ROUTE_TITLES,
  DASHBOARD_STANDALONE_ITEMS,
} from "./dashboard-navigation";

export function TraderLinkPlatformDashboardTemplate({
  accountCurrency,
  accountSelectionRef,
  accountTimezone,
  appearance,
  children,
  demoAccountSelectionRef,
  initialMarketHaltAlertsEnabled = false,
  initialMutedMarketHaltTickers = [],
  notifications = [],
  offlineScopeRef,
  pressReleaseUnreadCounts = null,
  deferPressReleaseUnreadCounts = false,
  scannerDashboardAccess = false,
  screenersDashboardAccess = false,
  chartsDashboardAccess = false,
  earningsDashboardAccess = false,
  tradingWorkspaceDashboardAccess = false,
  brokerWorkspaceAccess = false,
  tradingWorkspaceAdminAccess = false,
  watchlistMemberNavigationAccess = false,
  ownerMarketDataAccess = false,
  generalMarketNewsAccess = false,
  watchlistAdminNavigationAccess = false,
  communityNavigationHref = null,
  partnerChannelsNavigationAccess = false,
  coachingNavigationHref = null,
}: {
  accountCurrency: string | null;
  accountSelectionRef: string | null;
  accountTimezone: string | null;
  appearance: PlatformAppearance;
  children: ReactNode;
  demoAccountSelectionRef: string | null;
  initialMarketHaltAlertsEnabled?: boolean;
  initialMutedMarketHaltTickers?: readonly string[];
  notifications?: readonly PlatformNotification[];
  offlineScopeRef: string;
  pressReleaseUnreadCounts?: PressReleaseUnreadCounts | null;
  deferPressReleaseUnreadCounts?: boolean;
  scannerDashboardAccess?: boolean;
  screenersDashboardAccess?: boolean;
  chartsDashboardAccess?: boolean;
  earningsDashboardAccess?: boolean;
  tradingWorkspaceDashboardAccess?: boolean;
  brokerWorkspaceAccess?: boolean;
  tradingWorkspaceAdminAccess?: boolean;
  watchlistMemberNavigationAccess?: boolean;
  ownerMarketDataAccess?: boolean;
  generalMarketNewsAccess?: boolean;
  watchlistAdminNavigationAccess?: boolean;
  communityNavigationHref?: string | null;
  partnerChannelsNavigationAccess?: boolean;
  coachingNavigationHref?: string | null;
}) {
  return (
    <DashboardShell
      initialMarketHaltAlertsEnabled={initialMarketHaltAlertsEnabled}
      initialMutedMarketHaltTickers={initialMutedMarketHaltTickers}
      notifications={notifications}
      pressReleaseUnreadCounts={pressReleaseUnreadCounts}
      deferPressReleaseUnreadCounts={deferPressReleaseUnreadCounts}
      scannerDashboardAccess={scannerDashboardAccess}
      screenersDashboardAccess={screenersDashboardAccess}
      chartsDashboardAccess={chartsDashboardAccess}
      earningsDashboardAccess={earningsDashboardAccess}
      tradingWorkspaceDashboardAccess={tradingWorkspaceDashboardAccess}
      brokerWorkspaceAccess={brokerWorkspaceAccess}
      tradingWorkspaceAdminAccess={tradingWorkspaceAdminAccess}
      watchlistMemberNavigationAccess={watchlistMemberNavigationAccess}
      ownerMarketDataAccess={ownerMarketDataAccess}
      generalMarketNewsAccess={generalMarketNewsAccess}
      watchlistAdminNavigationAccess={watchlistAdminNavigationAccess}
      communityNavigationHref={communityNavigationHref}
      partnerChannelsNavigationAccess={partnerChannelsNavigationAccess}
      coachingNavigationHref={coachingNavigationHref}
    >
      <DemoDataAccountIndicator
        expectedAccountSelectionRef={demoAccountSelectionRef}
      />
      <OfflineProjectionCapture
        accountCurrency={accountCurrency}
        accountSelectionRef={accountSelectionRef}
        accountTimezone={accountTimezone}
        appearance={appearance}
        offlineScopeRef={offlineScopeRef}
      >
        {children}
      </OfflineProjectionCapture>
    </DashboardShell>
  );
}
