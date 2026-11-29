"use client";

import {installCoachingHistoryTracking} from "./coaching-review-history";

import {CommunityNavigationProvider,useCommunityNavigation} from "./community-navigation-context";
import {CommunitySidebar,CommunityBreadcrumbs} from "./community-sidebar";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import AirlineStopsIcon from "@mui/icons-material/AirlineStops";
import AdminPanelSettingsRoundedIcon from "@mui/icons-material/AdminPanelSettingsRounded";
import AnalyticsRoundedIcon from "@mui/icons-material/AnalyticsRounded";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import BookmarksRoundedIcon from "@mui/icons-material/BookmarksRounded";
import CalendarMonthRoundedIcon from "@mui/icons-material/CalendarMonthRounded";
import CandlestickChartIcon from "@mui/icons-material/CandlestickChart";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import CompareArrowsIcon from "@mui/icons-material/CompareArrows";
import DashboardRoundedIcon from "@mui/icons-material/DashboardRounded";
import ExpandLessRoundedIcon from "@mui/icons-material/ExpandLessRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import EventRepeatIcon from "@mui/icons-material/EventRepeat";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import FileUploadOffIcon from "@mui/icons-material/FileUploadOff";
import GavelRoundedIcon from "@mui/icons-material/GavelRounded";
import HelpOutlineRoundedIcon from "@mui/icons-material/HelpOutlineRounded";
import HomeRoundedIcon from "@mui/icons-material/HomeRounded";
import InsightsRoundedIcon from "@mui/icons-material/InsightsRounded";
import LeaderboardIcon from "@mui/icons-material/Leaderboard";
import LegendToggleIcon from "@mui/icons-material/LegendToggle";
import LockRoundedIcon from "@mui/icons-material/LockRounded";
import MenuOpenRoundedIcon from "@mui/icons-material/MenuOpenRounded";
import MenuRoundedIcon from "@mui/icons-material/MenuRounded";
import MultilineChartRoundedIcon from "@mui/icons-material/MultilineChartRounded";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";
import NoteAltRoundedIcon from "@mui/icons-material/NoteAltRounded";
import NewspaperRoundedIcon from "@mui/icons-material/NewspaperRounded";
import NotificationsRoundedIcon from "@mui/icons-material/NotificationsRounded";
import PauseCircleOutlineRoundedIcon from "@mui/icons-material/PauseCircleOutlineRounded";
import PanoramaFishEyeIcon from "@mui/icons-material/PanoramaFishEye";
import PersonRoundedIcon from "@mui/icons-material/PersonRounded";
import QueryBuilderIcon from "@mui/icons-material/QueryBuilder";
import QueryStatsRoundedIcon from "@mui/icons-material/QueryStatsRounded";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import RttIcon from "@mui/icons-material/Rtt";
import ScienceRoundedIcon from "@mui/icons-material/ScienceRounded";
import RadarRoundedIcon from "@mui/icons-material/RadarRounded";
import FilterListRoundedIcon from "@mui/icons-material/FilterListRounded";
import MenuBookRoundedIcon from "@mui/icons-material/MenuBookRounded";
import ShowChartRoundedIcon from "@mui/icons-material/ShowChartRounded";
import TrendingUpRoundedIcon from "@mui/icons-material/TrendingUpRounded";
import SmartToyOutlinedIcon from "@mui/icons-material/SmartToyOutlined";
import SpaceDashboardRoundedIcon from "@mui/icons-material/SpaceDashboardRounded";
import SwapVertRoundedIcon from "@mui/icons-material/SwapVertRounded";
import TableRowsRoundedIcon from "@mui/icons-material/TableRowsRounded";
import TodayIcon from "@mui/icons-material/Today";
import TroubleshootIcon from "@mui/icons-material/Troubleshoot";
import TravelExploreRoundedIcon from "@mui/icons-material/TravelExploreRounded";
import ViewDayRoundedIcon from "@mui/icons-material/ViewDayRounded";
import WifiOffRoundedIcon from "@mui/icons-material/WifiOffRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Badge from "@mui/material/Badge";
import Chip from "@mui/material/Chip";
import Collapse from "@mui/material/Collapse";
import Divider from "@mui/material/Divider";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Snackbar from "@mui/material/Snackbar";
import Stack from "@mui/material/Stack";
import Toolbar from "@mui/material/Toolbar";
import Tooltip from "@mui/material/Tooltip";
import { useTheme } from "@mui/material/styles";
import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { PLATFORM_ENTRY_PATH } from "@/src/modules/platform/contracts/platform-home-page";
import type { PlatformNotification } from "@/src/modules/platform/contracts/platform-notification-contracts";
import {
  DASHBOARD_MARKET_HALT_ALERTS_ITEM,
  DASHBOARD_NAVIGATION_HREFS,
  DASHBOARD_SIDEBAR_NAVIGATION_SECTIONS,
  DASHBOARD_STANDALONE_ITEMS,
  isDashboardNavigationItem,
  type DashboardNavigationDrawerItem,
  type DashboardNavigationGroup,
  type DashboardNavigationGroupItem,
  type DashboardNavigationIconKey,
  type DashboardNavigationItem,
} from "./dashboard-navigation";
import { NotificationCenter } from "./(dashboard)/notifications/notification-center";
import {
  TRADERLINK_OPEN_AI_CHAT_EVENT,
  type TraderLinkOpenAiChatEventDetail,
} from "./ai-chat-drawer-events";
import type { CoachAiDailyCompanionContextSelector } from "@/src/modules/coach/contracts/ai-daily-companion-contracts";
import { PushNotificationSetupBanner } from "./pwa/push-notification-setup-banner";
import {
  PRESS_RELEASE_CHANNEL_DEFINITIONS,
  PRESS_RELEASE_CHANNELS,
  type PressReleaseUnreadCounts,
} from "@/src/modules/news/contracts/press-release-dashboard-contracts";
import { areTraderLinkPlatformAiFeaturesEnabled } from
  "@/src/modules/platform/contracts/platform-ai-launch-state";
import { DashboardAppearanceSwitch } from "./dashboard-appearance-switch";
import { InstallTradersLinkPwaMethods } from "./pwa/install-traderslink-pwa-card";
import {
  loadWorkspaceTradeEntryContext,
} from "./(dashboard)/workspace/workspace-trade-library-actions";
import { WorkspaceTradeDrawer } from "./(dashboard)/workspace/workspace-trade-library-client";
import {
  TRADERLINK_OPEN_WORKSPACE_TRADE_DRAWER_EVENT,
} from "./(dashboard)/workspace/workspace-trade-drawer-events";

installCoachingHistoryTracking();

const expandedWidth = 272;
const collapsedWidth = 76;
const desktopNavigationPreferenceKey = "traderlink:dashboard-navigation-collapsed";
const aiFeaturesEnabled = areTraderLinkPlatformAiFeaturesEnabled();
const AiChatClient = dynamic(() =>
  import("./(dashboard)/ai-chat/ai-chat-client").then((module) => module.AiChatClient));
const MarketHaltAlertDrawerContent = dynamic(() =>
  import("./(dashboard)/market-halts/market-halt-alert-drawer-content").then(
    (module) => module.MarketHaltAlertDrawerContent,
  ));

function navigationIcon(icon: DashboardNavigationIconKey): ReactNode {
  const icons: Record<DashboardNavigationIconKey, ReactNode> = {
    admin: <AdminPanelSettingsRoundedIcon />,
    account: <PersonRoundedIcon />,
    aiChat: <SmartToyOutlinedIcon />,
    aiReviews: <AutoAwesomeRoundedIcon />,
    analytics: <AnalyticsRoundedIcon />,
    calendar: <CalendarMonthRoundedIcon />,
    compareArrows: <CompareArrowsIcon />,
    tradingDay: <TodayIcon />,
    swing: <EventRepeatIcon />,
    roundTrips: <RestartAltIcon />,
    marketCharts: <CandlestickChartIcon />,
    stockGainers: <TrendingUpRoundedIcon />,
    data: <ViewDayRoundedIcon />,
    dayTradeAnalysis: <TodayIcon />,
    entryExit: <AirlineStopsIcon />,
    execution: <InsightsRoundedIcon />,
    greenToRed: <FileUploadOffIcon />,
    halt: <PauseCircleOutlineRoundedIcon />,
    help: <HelpOutlineRoundedIcon />,
    home: <HomeRoundedIcon />,
    import: <FileDownloadIcon />,
    lab: <ScienceRoundedIcon />,
    manualEntry: <NoteAltRoundedIcon />,
    newspaper: <NewspaperRoundedIcon />,
    notifications: <NotificationsRoundedIcon />,
    overview: <SpaceDashboardRoundedIcon />,
    openPositions: <PanoramaFishEyeIcon />,
    reflection: <NoteAltRoundedIcon />,
    results: <QueryStatsRoundedIcon />,
    rules: <GavelRoundedIcon />,
    scanner: <RadarRoundedIcon />,
    screener: <FilterListRoundedIcon />,
    tradeJournal: <MenuBookRoundedIcon />,
    ticker: <RttIcon />,
    timing: <QueryBuilderIcon />,
    tradeAnalysis: <ShowChartRoundedIcon />,
    tradeAnalyzer: <LeaderboardIcon />,
    tradeBreakdown: <LegendToggleIcon />,
    tradeExplorer: <TravelExploreRoundedIcon />,
    tradeGroup: <SwapVertRoundedIcon />,
    trades: <TableRowsRoundedIcon />,
    trendMomentum: <MultilineChartRoundedIcon />,
    mfeMae: <TroubleshootIcon />,
    workspace: <DashboardRoundedIcon />,
    watchlist: <BookmarksRoundedIcon />,
  };
  return icons[icon];
}

function isActive(pathname: string, href: string): boolean {
  const activeHref = DASHBOARD_NAVIGATION_HREFS
    .filter((candidate) =>
      pathname === candidate || pathname.startsWith(`${candidate}/`))
    .sort((left, right) => right.length - left.length)[0];
  return activeHref === href;
}

function pressReleaseUnreadCount(
  href: string,
  counts: PressReleaseUnreadCounts | null,
): number {
  const channel = PRESS_RELEASE_CHANNEL_DEFINITIONS.find(
    (definition) => definition.href === href,
  )?.channel;
  return channel ? counts?.[channel] ?? 0 : 0;
}

function NavigationLink({
  collapsed,
  grouped = false,
  offline,
  item,
  onNavigate,
  onOpenTradeDrawer,
  onOpenAiChat,
  pathname,
  unreadCount = 0,
}: {
  collapsed: boolean;
  grouped?: boolean;
  offline: boolean;
  item: DashboardNavigationItem;
  onNavigate: () => void;
  onOpenTradeDrawer: () => void;
  onOpenAiChat: () => void;
  pathname: string;
  unreadCount?: number;
}) {
  const opensAiChat = aiFeaturesEnabled && !offline && item.href === "/ai-chat";
  const opensTradeDrawer = !offline && item.href === "/quick-trade-entry";
  const link = (
    <ListItemButton
      aria-current={isActive(pathname, item.href) ? "page" : undefined}
      component={Link}
      href={item.href}
      prefetch={false}
      onClick={(event) => {
        if (offline) {
          event.preventDefault();
          onNavigate();
          window.location.assign(item.href);
          return;
        }
        if (opensAiChat) {
          event.preventDefault();
          onOpenAiChat();
          return;
        }
        if (opensTradeDrawer) {
          event.preventDefault();
          onOpenTradeDrawer();
          return;
        }
        onNavigate();
      }}
      selected={isActive(pathname, item.href)}
      sx={{
        borderRadius: 2,
        minHeight: 44,
        mx: 1,
        my: 0.25,
        pl: collapsed ? 1.25 : item.depth === 2 ? 4.75 : item.depth === 1 ? 3 : grouped ? 2.75 : 1.5,
        pr: collapsed ? 1.25 : 1.5,
        justifyContent: collapsed ? "center" : "initial",
        "&.Mui-selected": {
          bgcolor: (theme) => theme.palette.traderLink.navigationSelected,
          color: (theme) => theme.palette.traderLink.navigationSelectedText,
          "&:hover": { bgcolor: (theme) => theme.palette.traderLink.navigationSelected },
          "& .MuiListItemIcon-root": { color: "inherit" },
        },
      }}
    >
      <ListItemIcon
        sx={{
          color: "text.secondary",
          minWidth: collapsed ? 0 : 38,
          justifyContent: "center",
        }}
      >
        {collapsed && unreadCount > 0 ? (
          <Badge badgeContent={unreadCount} color="error" max={99}>
            {navigationIcon(item.icon)}
          </Badge>
        ) : navigationIcon(item.icon)}
      </ListItemIcon>
      {collapsed ? null : (
        <ListItemText
          primary={(
            <Stack direction="row" spacing={1} sx={{ alignItems: "center", justifyContent: "space-between" }}>
              <span>{item.label}</span>
              {item.statusLabel ? (
                <Chip
                  color="primary"
                  label={item.statusLabel}
                  size="small"
                  sx={{ fontSize: 10, fontWeight: 800, height: 20 }}
                  variant="outlined"
                />
              ) : null}
              {unreadCount > 0 ? (
                <Box
                  component="span"
                  sx={{
                    bgcolor: "error.main",
                    borderRadius: 5,
                    color: "error.contrastText",
                    fontSize: 11,
                    fontWeight: 800,
                    lineHeight: "20px",
                    minWidth: 20,
                    px: 0.75,
                    textAlign: "center",
                  }}
                >
                  {unreadCount > 99 ? "99+" : unreadCount}
                </Box>
              ) : null}
            </Stack>
          )}
          secondary={item.subLabel}
          slotProps={{
            primary: {
              sx: {
                fontSize: item.depth === 2 ? 12.5 : grouped ? 13 : 14.5,
                fontWeight: item.depth === 1 ? 760 : 620,
              },
            },
            secondary: { sx:{fontSize:10.5,lineHeight:1.1,mt:0.15} },
          }}
        />
      )}
    </ListItemButton>
  );

  return collapsed ? (
    <Tooltip
      arrow
      placement="right"
      title={item.statusLabel ? `${item.label} — ${item.statusLabel}` : item.label}
    >
      {link}
    </Tooltip>
  ) : (
    link
  );
}

function NavigationDrawerButton({
  collapsed,
  grouped = false,
  item,
  onOpen,
}: {
  collapsed: boolean;
  grouped?: boolean;
  item: DashboardNavigationDrawerItem;
  onOpen: () => void;
}) {
  const button = (
    <ListItemButton
      onClick={onOpen}
      sx={{
        borderRadius: 2,
        minHeight: 44,
        mx: 1,
        my: 0.25,
        pl: collapsed ? 1.25 : grouped ? 2.75 : 1.5,
        pr: collapsed ? 1.25 : 1.5,
        justifyContent: collapsed ? "center" : "initial",
      }}
    >
      <ListItemIcon
        sx={{
          color: "text.secondary",
          minWidth: collapsed ? 0 : 38,
          justifyContent: "center",
        }}
      >
        {navigationIcon(item.icon)}
      </ListItemIcon>
      {collapsed ? null : (
        <ListItemText
          primary={item.label}
          slotProps={{ primary: { sx: { fontSize: grouped ? 13 : 14, fontWeight: 620 } } }}
        />
      )}
    </ListItemButton>
  );

  return collapsed ? (
    <Tooltip arrow placement="right" title={item.label}>
      {button}
    </Tooltip>
  ) : button;
}

export function DashboardShell(props:Parameters<typeof DashboardShellContent>[0]) {
 return <CommunityNavigationProvider><DashboardShellContent {...props}/></CommunityNavigationProvider>;
}

function DashboardShellContent({
  children,
  initialMarketHaltAlertsEnabled = false,
  initialMutedMarketHaltTickers = [],
  notifications = [],
  offline = false,
  pressReleaseUnreadCounts: initialPressReleaseUnreadCounts = null,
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
  children: ReactNode;
  initialMarketHaltAlertsEnabled?: boolean;
  initialMutedMarketHaltTickers?: readonly string[];
  notifications?: readonly PlatformNotification[];
  offline?: boolean;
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
  const theme = useTheme();
  const pathname = usePathname();
  const chartWorkspacePage = pathname === "/charts";
  const compactMarketPage = chartWorkspacePage || ["/trading-workspace", "/trading-workspace/broker", "/scanner", "/screeners", "/admin/scanners"].includes(pathname);

  const [loadedUnreadCounts, setLoadedUnreadCounts] = useState<{
    pathname: string; counts: PressReleaseUnreadCounts;
  } | null>(null);
  const pressReleaseUnreadCounts = deferPressReleaseUnreadCounts
    ? loadedUnreadCounts?.pathname === pathname ? loadedUnreadCounts.counts : null
    : initialPressReleaseUnreadCounts;
  useEffect(() => {
    if (!deferPressReleaseUnreadCounts || offline) return;
    const controller = new AbortController();
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    const deadline = setTimeout(() => controller.abort(), 35_000);
    const load = async (retry: boolean): Promise<void> => {
      try {
        const response = await fetch("/api/platform/news/unread-counts", {
          credentials: "same-origin", cache: "no-store", signal: controller.signal,
        });
        if (response.status === 503 && retry && !controller.signal.aborted) {
          retryTimer = setTimeout(() => void load(false), 3_000);
          return;
        }
        if (!response.ok) return;
        const payload: unknown = await response.json();
        const counts = payload && typeof payload === "object" && "counts" in payload
          ? payload.counts : null;
        if (!counts || typeof counts !== "object" || !PRESS_RELEASE_CHANNELS.every(channel =>
          channel in counts && Number.isSafeInteger((counts as Record<string, unknown>)[channel]) &&
          Number((counts as Record<string, unknown>)[channel]) >= 0)) return;
        if (!controller.signal.aborted) {
          setLoadedUnreadCounts({ pathname, counts: counts as PressReleaseUnreadCounts });
        }
      } catch {
        // Unknown counts stay absent; do not fabricate a zero or cache another scope.
      }
    };
    // Defer until after the shell's initial paint; server rendering never waits here.
    const timer = setTimeout(() => void load(true), 150);
    return () => {
      controller.abort(); clearTimeout(timer); clearTimeout(deadline); clearTimeout(retryTimer);
    };
  }, [deferPressReleaseUnreadCounts, offline, pathname]);

  const helpDestination = offline ? "/help" : "https://traderslink.pro/help";
  const helpLabel = "Open Help Center";
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [marketHaltAlertsOpen, setMarketHaltAlertsOpen] = useState(false);
  const [marketHaltAlertsEnabled, setMarketHaltAlertsEnabled] = useState(initialMarketHaltAlertsEnabled);
  const [mutedMarketHaltTickers, setMutedMarketHaltTickers] = useState(initialMutedMarketHaltTickers);
  const [notificationMuteHaltTicker, setNotificationMuteHaltTicker] = useState<string | null>(null);
  const [aiChatOpen, setAiChatOpen] = useState(false);
  const [aiChatContext, setAiChatContext] = useState<CoachAiDailyCompanionContextSelector | null>(null);
  const [aiChatSuggestedQuestion, setAiChatSuggestedQuestion] = useState<string | null>(null);
  const [aiChatContextRequestId, setAiChatContextRequestId] = useState(0);
  const [workspaceTradeContext, setWorkspaceTradeContext] = useState<Awaited<ReturnType<typeof loadWorkspaceTradeEntryContext>> | null>(null);
  const [accountMenuAnchor, setAccountMenuAnchor] = useState<HTMLElement | null>(null);
  const [signOutPending, setSignOutPending] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [expandedGroups, setExpandedGroups] = useState<
    Readonly<Partial<Record<DashboardNavigationGroup["id"], boolean>>>
  >({});

  const communityContext=useCommunityNavigation();
  const communityMenu=[...(communityContext?.menus.values()??[])].reverse().find(menu=>pathname===menu.base||pathname.startsWith(menu.base+"/"));
  const [communityMode,setCommunityMode]=useState<{base:string;show:boolean}|null>(null);
  const [navigationPreference,setNavigationPreference]=useState<{viewerId:string;showTraderLink:boolean}|null>(null);
  const communityViewerId=communityMenu?.viewerId;
  useEffect(()=>{if(!communityViewerId)return;let showTraderLink=false;try{showTraderLink=localStorage.getItem(`traderlink:community-navigation:${communityViewerId}`)==="traderlink";}catch{}setNavigationPreference({viewerId:communityViewerId,showTraderLink});},[communityViewerId]);
  const prefersTraderLink=navigationPreference?.viewerId===communityViewerId&&navigationPreference?.showTraderLink;
  const showCommunity=Boolean(communityMenu&&(communityMode?.base===communityMenu.base?communityMode.show:communityMenu.focused&&!prefersTraderLink));
  const toggleNavigationPreference=()=>{if(!communityMenu)return;const showTraderLink=!prefersTraderLink;setNavigationPreference({viewerId:communityMenu.viewerId,showTraderLink});setCommunityMode(null);try{localStorage.setItem(`traderlink:community-navigation:${communityMenu.viewerId}`,showTraderLink?"traderlink":"community");}catch{}};
  const desktopWidth = showCommunity ? expandedWidth : collapsed ? collapsedWidth : expandedWidth;
  const accountMenuOpen = Boolean(accountMenuAnchor);
  async function signOut() {
    if (signOutPending) return;
    setAccountMenuAnchor(null);
    setSignOutPending(true);
    setSignOutError(null);
    try {
      // Native POST navigation under no-referrer sends Origin:null. Keep the
      // real same-origin POST origin, but never send the private page's URL.
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        mode: "same-origin",
        credentials: "same-origin",
        referrer: "",
        referrerPolicy: "same-origin",
        cache: "no-store",
      });
      const destination = new URL(response.url);
      if (!response.ok || !response.redirected || destination.origin !== window.location.origin || destination.pathname !== "/signed-out") {
        throw new Error("sign_out_unconfirmed");
      }
      window.location.assign("/signed-out");
    } catch {
      setSignOutError("Could not confirm sign-out. Please try again.");
      setSignOutPending(false);
    }
  }
  const stockToolsNavigationSections = DASHBOARD_SIDEBAR_NAVIGATION_SECTIONS.map((section) =>
    section.group.id !== "stockTools" && section.group.id !== "pressReleases"
      ? section
      : Object.freeze({
        ...section,
        group: Object.freeze({
          ...section.group,
          items: Object.freeze(section.group.items.filter((item) =>
            !isDashboardNavigationItem(item) || (
              (item.href !== "/market-news/general" || generalMarketNewsAccess) &&
              (item.href !== "/watchlist" || watchlistMemberNavigationAccess) &&
              (item.href !== "/private-watchlist" || watchlistAdminNavigationAccess) &&
              (item.href !== "/scanner" || scannerDashboardAccess) &&
              (item.href !== "/trading-workspace" || tradingWorkspaceDashboardAccess) &&
              (item.href !== "/trading-workspace/broker" || brokerWorkspaceAccess) &&
              (item.href !== "/admin/trading-workspace" || tradingWorkspaceAdminAccess) &&
              (item.href !== "/screeners" || screenersDashboardAccess) &&
              (item.href !== "/charts" || chartsDashboardAccess) &&
              (item.href !== "/earnings" || earningsDashboardAccess) &&
              (item.href !== "/admin/watchlist" || watchlistAdminNavigationAccess) &&
              (item.href !== "/admin/scanners" || watchlistAdminNavigationAccess) &&
              (item.href !== "/market-data" || ownerMarketDataAccess) &&
              (item.href !== "/reverse-splits" || ownerMarketDataAccess)
            ))),
        }),
      }));
  const sidebarNavigationSections = stockToolsNavigationSections
    .filter(section => section.group.id === "communities" ? communityNavigationHref !== null || partnerChannelsNavigationAccess : section.group.id === "coaching" ? watchlistAdminNavigationAccess && coachingNavigationHref === "/coaching" : true)
    .map(section => section.group.id !== "communities" && section.group.id !== "coaching" ? section : Object.freeze({
      ...section,
      group: Object.freeze({
        ...section.group,
        items: Object.freeze(section.group.items.flatMap<DashboardNavigationGroupItem>(item => {
          if (!isDashboardNavigationItem(item)) return [item];
          if (item.href === "/communities") return communityNavigationHref ? [Object.freeze({ ...item, href: communityNavigationHref })] : [];
          if (item.href === "/partner-channels") return partnerChannelsNavigationAccess && watchlistAdminNavigationAccess ? [item] : [];
          if (item.href === "/coaching") {
            return watchlistAdminNavigationAccess && coachingNavigationHref === "/coaching" ? [item] : [];
          }
          return [item];
        })),
      }),
    }));
  const closeMobile = () => setMobileOpen(false);
  const setDesktopNavigationCollapsed = (nextCollapsed: boolean) => {
    setCollapsed(nextCollapsed);
    try {
      window.localStorage.setItem(
        desktopNavigationPreferenceKey,
        nextCollapsed ? "true" : "false",
      );
    } catch {
      // The navigation still works when device storage is unavailable.
    }
  };
  const openAiChat = () => {
    closeMobile();
    if (offline) return;
    setAiChatContext(null);
    setAiChatSuggestedQuestion(null);
    setAiChatContextRequestId((current) => current + 1);
    setAiChatOpen(true);
  };
  const openMarketHaltAlerts = () => {
    closeMobile();
    if (offline) return;
    setMarketHaltAlertsOpen(true);
  };
  const openWorkspaceTradeDrawer = async () => {
    closeMobile();
    if (offline) return;
    const context = await loadWorkspaceTradeEntryContext();
    if (context.ok) setWorkspaceTradeContext(context);
  };

  useEffect(() => {
    let restoreFrame: number | undefined;
    try {
      if (window.localStorage.getItem(desktopNavigationPreferenceKey) === "true") {
        restoreFrame = window.requestAnimationFrame(() => setCollapsed(true));
      }
    } catch {
      // Keep the default expanded state when device storage is unavailable.
    }
    return () => {
      if (restoreFrame !== undefined) {
        window.cancelAnimationFrame(restoreFrame);
      }
    };
  }, []);

  useEffect(() => {
    const openFromDashboard = () => { void openWorkspaceTradeDrawer(); };
    window.addEventListener(TRADERLINK_OPEN_WORKSPACE_TRADE_DRAWER_EVENT, openFromDashboard);
    return () => window.removeEventListener(TRADERLINK_OPEN_WORKSPACE_TRADE_DRAWER_EVENT, openFromDashboard);
  }, [offline]);

  useEffect(() => {
    const url = new URL(window.location.href);
    const ticker = url.searchParams.get("muteHaltTicker");
    if (!ticker || offline) return;
    url.searchParams.delete("muteHaltTicker");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    setNotificationMuteHaltTicker(ticker);
    setMarketHaltAlertsOpen(true);
  }, [offline]);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (pathname !== "/workspace" || url.searchParams.get("tradeDrawer") !== "add") return;
    url.searchParams.delete("tradeDrawer");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    void openWorkspaceTradeDrawer();
  }, [pathname, offline]);

  useEffect(() => {
    const openFromDashboard = (event: Event) => {
      const detail = (event as CustomEvent<TraderLinkOpenAiChatEventDetail>).detail;
      setAiChatContext(detail?.dailyContext ?? null);
      setAiChatSuggestedQuestion(detail?.suggestedQuestion ?? null);
      setAiChatContextRequestId((current) => current + 1);
      setMobileOpen(false);
      setAiChatOpen(true);
    };
    window.addEventListener(TRADERLINK_OPEN_AI_CHAT_EVENT, openFromDashboard);
    return () => window.removeEventListener(TRADERLINK_OPEN_AI_CHAT_EVENT, openFromDashboard);
  }, []);

  const navigation = (mobile: boolean) => {
    const compact = showCommunity ? false : mobile ? false : collapsed;
    const hasActiveRoute = (group: DashboardNavigationGroup): boolean =>
      group.items.some(item => isDashboardNavigationItem(item) && isActive(pathname, item.href)) ||
      Boolean(group.subgroups?.some(hasActiveRoute));
    const renderGroup = (group: DashboardNavigationGroup, divider: ReactNode, nested = false): ReactNode => {
      const open = expandedGroups[group.id] ?? hasActiveRoute(group);
      const groupUnreadCount = group.id === "pressReleases"
        ? pressReleaseUnreadCounts?.all ?? 0
        : 0;
      if (compact) return (
        <Box key={group.id} component="li">
          {divider}
          <Tooltip title={group.label} placement="right">
            <ListItemButton
              aria-label={group.label}
              aria-expanded={false}
              selected={hasActiveRoute(group)}
              onClick={() => {
                setExpandedGroups(current => ({ ...current, [group.id]: true }));
                setDesktopNavigationCollapsed(false);
              }}
              sx={{ mx: 1, minHeight: 44, borderRadius: 2, justifyContent: "center", px: 1 }}
            >
              <ListItemIcon sx={{ minWidth: 0 }}>{navigationIcon(group.icon)}</ListItemIcon>
            </ListItemButton>
          </Tooltip>
        </Box>
      );
      return (
        <Box
          key={group.id}
          component="li"
          sx={{ my: 0.5, py: 0.5 }}
        >
          {divider}
          <ListItemButton
              aria-expanded={open}
              onClick={() =>
                setExpandedGroups((current) => ({
                  ...current,
                  [group.id]: !open,
                }))
              }
              sx={{ borderRadius: 2, minHeight: nested ? 38 : 42, mx: 1, mt: 0.25 }}
            >
              <ListItemIcon sx={{ minWidth: 38 }}>
                {navigationIcon(group.icon)}
              </ListItemIcon>
              <ListItemText
                primary={(
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center", justifyContent: "space-between" }}>
                    <span>{group.label}</span>
                    {groupUnreadCount > 0 ? (
                      <Box
                        component="span"
                        sx={{
                          bgcolor: "error.main",
                          borderRadius: 5,
                          color: "error.contrastText",
                          fontSize: 11,
                          fontWeight: 800,
                          lineHeight: "20px",
                          minWidth: 20,
                          px: 0.75,
                          textAlign: "center",
                        }}
                      >
                        {groupUnreadCount > 99 ? "99+" : groupUnreadCount}
                      </Box>
                    ) : null}
                  </Stack>
                )}
                slotProps={{
                  primary: {
                    sx: { fontSize: 14.5, fontWeight: 820 },
                  },
                }}
              />
              {open ? (
                <ExpandLessRoundedIcon fontSize="small" />
              ) : (
                <ExpandMoreRoundedIcon fontSize="small" />
              )}
            </ListItemButton>
          <Collapse in={open} timeout="auto" unmountOnExit>
            <List
              disablePadding
              sx={{
                borderLeft: (theme) => `2px solid ${theme.palette.mode === "dark" ? theme.palette.divider : "#d4dae3"}`,
                ml: 2.5,
                mr: 0.5,
              }}
            >
              {group.items.map((item) => isDashboardNavigationItem(item) ? (
                <Box component="li" key={item.href} sx={{ listStyle: "none" }}>
                  <NavigationLink
                    collapsed={false}
                    grouped
                    offline={offline}
                    item={item}
                    onNavigate={closeMobile}
                    onOpenTradeDrawer={openWorkspaceTradeDrawer}
                    onOpenAiChat={openAiChat}
                    pathname={pathname}
                    unreadCount={pressReleaseUnreadCount(
                      item.href,
                      pressReleaseUnreadCounts,
                    )}
                  />
                </Box>
              ) : offline || item.id !== DASHBOARD_MARKET_HALT_ALERTS_ITEM.id ? null : (
                <NavigationDrawerButton
                  collapsed={false}
                  grouped
                  item={item}
                  key={item.id}
                  onOpen={openMarketHaltAlerts}
                />
              ))}
              {group.subgroups?.map(subgroup => renderGroup(subgroup, null, true))}
            </List>
          </Collapse>
        </Box>
      );
    };

    return (
      <Stack sx={{ height: "100%" }}>
        {mobile ? (
          <>
            <Toolbar
              disableGutters
              sx={{
                justifyContent: "space-between",
                minHeight: 72,
                px: 2,
              }}
            >
              <a
                aria-label={offline ? "TradersLink workspace" : "TradersLink home"}
                href={offline ? "/workspace" : PLATFORM_ENTRY_PATH}
                onClick={closeMobile}
              >
                <Image
                  alt="TradersLink"
                  height={35}
                  priority
                  src={theme.palette.mode === "dark" ? "/logo-horizontal-dark.png" : "/logo-horizontal-light.png"}
                  style={{
                    display: "block",
                    height: 35,
                    objectFit: "contain",
                    width: "auto",
                  }}
                  unoptimized
                  width={170}
                />
              </a>
              <Tooltip title="Close navigation">
                <IconButton
                  aria-label="Close navigation"
                  onClick={closeMobile}
                  sx={{ minHeight: 44, minWidth: 44 }}
                >
                  <CloseRoundedIcon />
                </IconButton>
              </Tooltip>
            </Toolbar>
            <Divider />
          </>
        ) : null}
        <Box
          component="nav"
          id={
            mobile ? "dashboard-mobile-navigation" : "dashboard-desktop-navigation"
          }
          sx={{ flexGrow: 1, overflowY: "auto", py: 1.25 }}
        >
          {showCommunity&&communityMenu?<CommunitySidebar key={`${communityMenu.base}:${pathname}`} menu={communityMenu} path={pathname} onNavigate={closeMobile} onShowTraderLink={()=>setCommunityMode({base:communityMenu.base,show:false})}/>:<>
          {communityMenu?<Button onClick={()=>setCommunityMode({base:communityMenu.base,show:true})} sx={{mx:1,mb:1}}>{compact?(communityMenu.kind==="coaching"?"Coaching":"Community"):`${communityMenu.name} menu`}</Button>:null}
          <List disablePadding>
            {offline || !watchlistAdminNavigationAccess ? null : DASHBOARD_STANDALONE_ITEMS.map(item => (
              <Box component="li" key={item.href}>
                <NavigationLink
                  collapsed={compact}
                  item={item}
                  offline={false}
                  onNavigate={closeMobile}
                  onOpenAiChat={openAiChat}
                  onOpenTradeDrawer={openWorkspaceTradeDrawer}
                  pathname={pathname}
                />
              </Box>
            ))}
            {sidebarNavigationSections.map((section, index) => renderGroup(section.group,
              section.dividerBefore ? <Divider sx={{ my: 1.25 }} /> :
                compact && index > 0 ? <Divider sx={{ mx: 2, my: 0.75 }} /> : null))}
          </List>
          </>}
        </Box>
        <Stack spacing={0.5} sx={{ px: compact ? 1 : 2, py: 1 }}>
          <DashboardAppearanceSwitch compact={compact} />
          {!compact && <InstallTradersLinkPwaMethods compact={false} />}
        </Stack>
      </Stack>
    );
  };

  return (
    <Box sx={{ bgcolor: "background.default", minHeight: "100vh" }}>
      <Box
        component="header"
        sx={{
          bgcolor: (theme) => theme.palette.traderLink.appBar,
          borderBottom: 1,
          borderColor: "divider",
          left: 0,
          position: "fixed",
          right: 0,
          top: 0,
          zIndex: (theme) => theme.zIndex.appBar,
        }}
      >
        <Toolbar
          sx={{
            gap: { xs: 0.5, sm: 1.5 },
            minHeight: {
              xs: "calc(64px + env(safe-area-inset-top))",
              sm: 64,
            },
            pt: { xs: "env(safe-area-inset-top)", sm: 0 },
            px: { xs: 1.5, sm: 2.5 },
            "& .MuiIconButton-root": {
              flexShrink: 0,
              minHeight: 44,
              minWidth: 44,
            },
            "& .MuiInputBase-root": { minHeight: 44 },
          }}
        >
          <IconButton
            aria-label={showCommunity?(communityMenu?.kind==="coaching"?"Open coaching menu":"Open community menu"):"Open navigation"}
            onClick={() => setMobileOpen(true)}
            sx={{ display: { lg: "none" } }}
          >
            <MenuRoundedIcon />
          </IconButton>
          <Tooltip title="Toggle sidebar">
            <IconButton
              aria-controls="dashboard-desktop-navigation"
              aria-expanded={!collapsed}
              aria-label="Toggle sidebar"
              onClick={() => setDesktopNavigationCollapsed(!collapsed)}
              sx={{ display: { xs: "none", lg: showCommunity ? "none" : "inline-flex" } }}
            >
              {collapsed ? <MenuRoundedIcon /> : <MenuOpenRoundedIcon />}
            </IconButton>
          </Tooltip>
          <Box sx={{ display: { xs: "none", lg: "block" }, flexShrink: 0 }}>
            <a aria-label={offline ? "TradersLink workspace" : "TradersLink home"} href={offline ? "/workspace" : PLATFORM_ENTRY_PATH}>
              <Image
                alt="TradersLink"
                height={35}
                priority
                src={theme.palette.mode === "dark" ? "/logo-horizontal-dark.png" : "/logo-horizontal-light.png"}
                style={{
                  display: "block",
                  height: 35,
                  objectFit: "contain",
                  width: "auto",
                }}
                unoptimized
                width={170}
              />
            </a>
          </Box>
          {offline ? (
            <Chip
              icon={<WifiOffRoundedIcon />}
              label="Offline"
              size="small"
              sx={{ flexShrink: 0 }}
              variant="outlined"
            />
          ) : null}
          <Box id={chartWorkspacePage ? "dashboard-chart-toolbar" : ["/scanner", "/trading-workspace", "/trading-workspace/broker"].includes(pathname) ? "dashboard-scanner-toolbar" : undefined} sx={{ flex: 1, minWidth: 0 }} />
          <NotificationCenter notifications={notifications} />
          <Tooltip title={helpLabel}>
            <IconButton
              aria-label={helpLabel}
              component={Link}
              href={helpDestination}
              prefetch={false}
              sx={{
                color: "primary.main",
                "&:hover": { bgcolor: (theme) => theme.palette.mode === "dark" ? theme.palette.action.hover : "rgba(1, 30, 86, 0.04)" },
              }}
            >
              <HelpOutlineRoundedIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title="Account">
            <IconButton
              aria-controls={accountMenuOpen ? "dashboard-account-menu" : undefined}
              aria-expanded={accountMenuOpen ? "true" : undefined}
              aria-haspopup="menu"
              aria-label="Open Account menu"
              onClick={(event) => setAccountMenuAnchor(event.currentTarget)}
              sx={{
                color: "primary.main",
                "&:hover": { bgcolor: (theme) => theme.palette.mode === "dark" ? theme.palette.action.hover : "rgba(1, 30, 86, 0.04)" },
              }}
            >
              <PersonRoundedIcon />
            </IconButton>
          </Tooltip>
          <Menu
            anchorEl={accountMenuAnchor}
            anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
            id="dashboard-account-menu"
            onClose={() => setAccountMenuAnchor(null)}
            open={accountMenuOpen}
            slotProps={{ paper: { sx: { minWidth: 220 } } }}
            transformOrigin={{ horizontal: "right", vertical: "top" }}
          >
            <MenuItem component={Link} href="/account/trading" onClick={() => setAccountMenuAnchor(null)} prefetch={false}>
              <ListItemIcon><PersonRoundedIcon fontSize="small" /></ListItemIcon>
              Account settings
            </MenuItem>
            {communityMenu?.focused?<MenuItem role="menuitemcheckbox" aria-checked={Boolean(prefersTraderLink)} onClick={toggleNavigationPreference}><ListItemIcon>{prefersTraderLink?<CheckRoundedIcon fontSize="small"/>:null}</ListItemIcon><ListItemText primary="Show TraderLink navigation" secondary="Saved in this browser"/></MenuItem>:null}
            <MenuItem component={Link} href="/account/security" onClick={() => setAccountMenuAnchor(null)} prefetch={false}>
              <ListItemIcon><LockRoundedIcon fontSize="small" /></ListItemIcon>
              Security
            </MenuItem>
            <Divider />
            <MenuItem component="button" disabled={signOutPending} onClick={() => { void signOut(); }} type="button">
              <ListItemIcon><LogoutRoundedIcon fontSize="small" /></ListItemIcon>
              Log out
            </MenuItem>
          </Menu>
          <Snackbar open={Boolean(signOutError)} onClose={() => setSignOutError(null)} message={signOutError} />
        </Toolbar>
      </Box>
      <Drawer
        ModalProps={{ keepMounted: true }}
        onClose={closeMobile}
        open={mobileOpen}
        sx={{
          display: { xs: "block", lg: "none" },
          "& .MuiDrawer-paper": {
            bgcolor: (theme) => theme.palette.traderLink.navigation,
            boxSizing: "border-box",
            pb: "env(safe-area-inset-bottom)",
            pt: "env(safe-area-inset-top)",
            width: expandedWidth,
          },
        }}
        variant="temporary"
      >
        {navigation(true)}
      </Drawer>
      <Drawer
        open
        sx={{
          display: { xs: "none", lg: "block" },
          width: desktopWidth,
          flexShrink: 0,
          "& .MuiDrawer-paper": {
            bgcolor: (theme) => theme.palette.traderLink.navigation,
            borderRightColor: "divider",
            boxSizing: "border-box",
            height: "calc(100% - 64px)",
            overflowX: "hidden",
            top: 64,
            transition: (theme) =>
              theme.transitions.create("width", {
                duration: theme.transitions.duration.shorter,
              }),
            width: desktopWidth,
          },
        }}
        variant="permanent"
      >
        {navigation(false)}
      </Drawer>
      <Box
        sx={{
          ml: { xs: 0, lg: `${desktopWidth}px` },
          minWidth: 0,
          ...(chartWorkspacePage ? { height: "100dvh", boxSizing: "border-box", display: "flex", flexDirection: "column" } : {}),
          pt: {
            xs: "calc(64px + env(safe-area-inset-top))",
            sm: "64px",
          },
          transition: (theme) =>
            theme.transitions.create("margin-left", {
              duration: theme.transitions.duration.shorter,
            }),
        }}
      >
        <Box
          component="main"
          sx={{
            minWidth: 0,
            pb: chartWorkspacePage ? 0 : compactMarketPage ? { xs: "max(8px, env(safe-area-inset-bottom))", sm: 1 } : { xs: "max(16px, env(safe-area-inset-bottom))", sm: 2.5 },
            position: "relative",
            px: chartWorkspacePage ? 0 : pathname === "/trading-workspace" ? { xs: "env(safe-area-inset-left, 0px)", sm: 0 } : compactMarketPage ? 1 : { xs: 1.5, sm: 2.5, xl: 3 },
            pr: pathname === "/trading-workspace" ? { xs: "env(safe-area-inset-right, 0px)", sm: 0 } : undefined,
            pt: chartWorkspacePage || pathname === "/trading-workspace" ? 0 : compactMarketPage ? 1 : { xs: 2, sm: 2.5 },
            ...(chartWorkspacePage ? {
              flex: 1,
              minHeight: 0,
              display: "flex",
              flexDirection: "column",
              // The signed-in dashboard wraps the page in a display: contents element.
              "& [data-traderlink-platform-dashboard-page]": { flex: 1, minHeight: 0 },
            } : {}),
            ...(compactMarketPage ? {
              '& [data-traderlink-platform-dashboard-page] > :not(style) ~ :not(style)': { marginTop: 0 },
            } : {}),
            width: "100%",
          }}
        >
          <PushNotificationSetupBanner
            enabled={!offline}
            pathname={pathname}
          />
          {communityMenu?<CommunityBreadcrumbs menu={communityMenu} path={pathname}/>:null}
          {children}
        </Box>
      </Box>
      {workspaceTradeContext?.ok ? (
        <WorkspaceTradeDrawer
          accountCurrency={workspaceTradeContext.accountCurrency}
          accountTimezone={workspaceTradeContext.accountTimezone}
          addOpen
          expectedAccountSelectionRef={workspaceTradeContext.expectedAccountSelectionRef}
          offlineScopeRef={workspaceTradeContext.offlineScopeRef}
          onAddTradeSaved={() => undefined}
          onClose={() => {
            setWorkspaceTradeContext(null);
            window.location.reload();
          }}
        />
      ) : null}
      {offline ? null : (
        <Drawer
          anchor="right"
          onClose={() => setMarketHaltAlertsOpen(false)}
          open={marketHaltAlertsOpen}
          slotProps={{
            paper: {
              id: "market-halt-alert-drawer",
              sx: {
                boxSizing: "border-box",
                height: "100dvh",
                maxWidth: "100%",
                pb: { xs: "env(safe-area-inset-bottom)", md: 0 },
                pt: { xs: "env(safe-area-inset-top)", md: 0 },
                width: { xs: "100%", sm: 440 },
              },
            },
          }}
          variant="temporary"
        >
          {marketHaltAlertsOpen ? (
            <MarketHaltAlertDrawerContent
              enabled={marketHaltAlertsEnabled}
              mutedTickers={mutedMarketHaltTickers}
              onClose={() => setMarketHaltAlertsOpen(false)}
              onEnabledChange={setMarketHaltAlertsEnabled}
              onNotificationMuteHandled={() => setNotificationMuteHaltTicker(null)}
              onMutedTickersChange={setMutedMarketHaltTickers}
              notificationMuteTicker={notificationMuteHaltTicker}
            />
          ) : null}
        </Drawer>
      )}
      {offline || !aiFeaturesEnabled ? null : (
        <Drawer
          anchor="right"
          onClose={() => {
            setAiChatContext(null);
            setAiChatSuggestedQuestion(null);
            setAiChatContextRequestId((current) => current + 1);
            setAiChatOpen(false);
          }}
          open={aiChatOpen}
          sx={{ overflowX: "hidden" }}
          slotProps={{
            paper: {
              id: "ai-chat-drawer",
              sx: {
                boxSizing: "border-box",
                height: "100dvh",
                maxWidth: "100%",
                pb: { xs: "env(safe-area-inset-bottom)", md: 0 },
                pt: { xs: "env(safe-area-inset-top)", md: 0 },
                width: {
                  xs: "100%",
                  md: "min(860px, calc(100vw - 80px))",
                  xl: 960,
                },
              },
            },
          }}
          variant="temporary"
        >
          {aiChatOpen ? (
            <AiChatClient
              contextRequestId={aiChatContextRequestId}
              initialContext={aiChatContext}
              initialQuestion={aiChatSuggestedQuestion}
              onClose={() => {
                setAiChatContext(null);
                setAiChatSuggestedQuestion(null);
                setAiChatContextRequestId((current) => current + 1);
                setAiChatOpen(false);
              }}
              presentation="drawer"
            />
          ) : null}
        </Drawer>
      )}
    </Box>
  );
}
