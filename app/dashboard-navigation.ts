import { PLATFORM_HOME_PAGES } from "@/src/modules/platform/contracts/platform-home-page";

export type DashboardNavigationIconKey =
  | "admin"
  | "account"
  | "analytics"
  | "aiReviews"
  | "aiChat"
  | "calendar"
  | "compareArrows"
  | "tradingDay"
  | "swing"
  | "roundTrips"
  | "marketCharts"
  | "stockGainers"
  | "data"
  | "execution"
  | "halt"
  | "help"
  | "home"
  | "import"
  | "lab"
  | "manualEntry"
  | "newspaper"
  | "notifications"
  | "overview"
  | "openPositions"
  | "tradeAnalyzer"
  | "tradeBreakdown"
  | "dayTradeAnalysis"
  | "entryExit"
  | "greenToRed"
  | "mfeMae"
  | "reflection"
  | "results"
  | "rules"
  | "scanner"
  | "screener"
  | "tradeJournal"
  | "ticker"
  | "timing"
  | "tradeAnalysis"
  | "tradeExplorer"
  | "tradeGroup"
  | "trades"
  | "trendMomentum"
  | "watchlist"
  | "workspace";

export type DashboardNavigationItem = Readonly<{
  href: string;
  label: string;
  icon: DashboardNavigationIconKey;
  depth?: 1 | 2;
  statusLabel?: "Coming soon";
  subLabel?: string;
}>;

export type DashboardNavigationDrawerItem = Readonly<{
  id: "marketHaltAlerts";
  label: string;
  icon: DashboardNavigationIconKey;
}>;

export type DashboardNavigationGroupItem =
  | DashboardNavigationDrawerItem
  | DashboardNavigationItem;

export function isDashboardNavigationItem(
  item: DashboardNavigationGroupItem,
): item is DashboardNavigationItem {
  return "href" in item;
}

export type DashboardNavigationGroup = Readonly<{
  id: "tradeJournal" | "tradeEntry" | "trades" | "rules" | "pressReleases" | "analytics" | "tradeAnalyzer" | "stockTools" | "communities" | "coaching";
  label: string;
  icon: DashboardNavigationIconKey;
  items: readonly DashboardNavigationGroupItem[];
  subgroups?: readonly DashboardNavigationGroup[];
}>;

export const DASHBOARD_MARKET_HALT_ALERTS_ITEM: DashboardNavigationDrawerItem =
  Object.freeze({
    id: "marketHaltAlerts",
    label: "Halt Alerts",
    icon: "halt",
  });

export const DASHBOARD_HOME_ITEM: DashboardNavigationItem = Object.freeze({
  href: "/workspace",
  label: "Workspace",
  icon: "workspace",
});

export const DASHBOARD_MAIN_NAVIGATION_GROUPS: readonly DashboardNavigationGroup[] =
  Object.freeze([
    Object.freeze({
      id: "tradeEntry" as const,
      label: "Trade Entry",
      icon: "manualEntry" as const,
      items: Object.freeze([
        Object.freeze({
          href: "/trade-tracker",
          label: "Session Tracker",
          icon: "tradingDay" as const,
        }),
        Object.freeze({
          href: "/quick-trade-entry",
          label: "Add Trade",
          icon: "manualEntry" as const,
        }),
        Object.freeze({
          href: "/imports",
          label: "Import Trades",
          icon: "import" as const,
        }),
      ]),
    }),
    Object.freeze({
      id: "trades" as const,
      label: "Trades",
      icon: "tradeGroup" as const,
      items: Object.freeze([
        Object.freeze({
          href: "/calendar",
          label: "Calendar",
          icon: "calendar" as const,
        }),
        Object.freeze({
          href: "/analytics/trade-explorer",
          label: "Trade Explorer",
          icon: "tradeExplorer" as const,
        }),
        Object.freeze({
          href: "/analytics/trade-explorer/compare",
          label: "Compare Trades",
          icon: "compareArrows" as const,
        }),
        Object.freeze({
          href: "/trades/open",
          label: "Open Positions",
          icon: "openPositions" as const,
        }),
      ]),
    }),
    Object.freeze({
      id: "tradeAnalyzer" as const,
      label: "Trade Analyzer",
      icon: "tradeAnalyzer" as const,
      items: Object.freeze([
        Object.freeze({
          href: "/trade-analyzer",
          label: "Trade Analyzer",
          icon: "tradeAnalyzer" as const,
        }),
        Object.freeze({
          href: "/analytics/trade-analyzer/day",
          label: "Day Trade Analysis",
          icon: "dayTradeAnalysis" as const,
          depth: 1 as const,
        }),
        Object.freeze({
          href: "/analytics/trade-analyzer/day/entry-exit",
          label: "Entries and exits",
          icon: "entryExit" as const,
          depth: 2 as const,
        }),
        Object.freeze({
          href: "/analytics/trade-analyzer/day/mfe-mae",
          label: "Room after entry",
          icon: "mfeMae" as const,
          depth: 2 as const,
        }),
        Object.freeze({
          href: "/analytics/trade-analyzer/day/green-to-red",
          label: "Green to red",
          icon: "greenToRed" as const,
          depth: 2 as const,
        }),
        Object.freeze({
          href: "/analytics/trade-analyzer/day/scaling-out",
          label: "Scaling out",
          icon: "entryExit" as const,
          depth: 2 as const,
        }),
        Object.freeze({
          href: "/analytics/trade-analyzer/day/candle-patterns",
          label: "Candle patterns",
          icon: "marketCharts" as const,
          depth: 2 as const,
        }),
        Object.freeze({
          href: "/analytics/trade-analyzer/day/trend-momentum",
          label: "Trend & Momentum",
          icon: "trendMomentum" as const,
          depth: 2 as const,
        }),
        Object.freeze({
          href: "/analytics/trade-analyzer/day/trades",
          label: "Your analyzed trades",
          icon: "trades" as const,
          depth: 2 as const,
        }),
      ]),
    }),
    Object.freeze({
      id: "analytics" as const,
      label: "Analytics",
      icon: "analytics" as const,
      items: Object.freeze([
        Object.freeze({
          href: "/analytics",
          label: "Overview",
          icon: "overview" as const,
        }),
        Object.freeze({
          href: "/analytics/results",
          label: "Ticker",
          icon: "ticker" as const,
        }),
        Object.freeze({
          href: "/analytics/timing",
          label: "Timing",
          icon: "timing" as const,
        }),
        Object.freeze({
          href: "/analytics/execution",
          label: "Trade Breakdown",
          icon: "tradeBreakdown" as const,
        }),
      ]),
    }),
    Object.freeze({
      id: "stockTools" as const,
      label: "Trading Tools",
      icon: "marketCharts" as const,
      items: Object.freeze([
        Object.freeze({ href: "/trading-workspace", label: "Trading Workspace", icon: "workspace" as const }),
        Object.freeze({ href: "/trading-workspace/broker", label: "Connected Workspace", icon: "workspace" as const }),
        Object.freeze({ href: "/press-releases/news-filtered", label: "News Scanner", icon: "newspaper" as const }),
        Object.freeze({ href: "/scanner", label: "Scanner", icon: "scanner" as const }),
        Object.freeze({ href: "/watchlist", label: "Watchlist", icon: "watchlist" as const }),
        Object.freeze({ href: "/screeners", label: "Screeners", icon: "screener" as const }),
        Object.freeze({ href: "/private-watchlist", label: "Private Watchlist", icon: "watchlist" as const }),
        Object.freeze({ href: "/reverse-splits", label: "Reverse Splits", icon: "compareArrows" as const }),
        Object.freeze({ href: "/levels", label: "Levels Generator", icon: "marketCharts" as const }),
        Object.freeze({ href: "/admin/watchlist", label: "Watchlist Admin", icon: "admin" as const }),
        Object.freeze({ href: "/admin/scanners", label: "Scanner Admin", icon: "admin" as const }),
        Object.freeze({ href: "/admin/trading-workspace", label: "Trading Workspace Admin", icon: "admin" as const }),
        Object.freeze({ href: "/market-data", label: "Market Data", icon: "marketCharts" as const }),
        Object.freeze({ href: "/charts", label: "Market Charts", icon: "marketCharts" as const }),
        Object.freeze({ href: "/earnings", label: "Earnings Calendar", icon: "calendar" as const }),
        Object.freeze({ href: "/stock-tools/gainers", label: "Stock Gainers", icon: "stockGainers" as const }),
        DASHBOARD_MARKET_HALT_ALERTS_ITEM,
      ]),
    }),
    Object.freeze({
      id: "pressReleases" as const,
      label: "Market News",
      icon: "newspaper" as const,
      items: Object.freeze([
        Object.freeze({ href: "/market-news/week-ahead", label: "The Week Ahead", icon: "newspaper" as const }),
        Object.freeze({ href: "/market-news/general", label: "General Market News", icon: "newspaper" as const }),
        Object.freeze({ href: "/press-releases", label: "Press Releases", icon: "newspaper" as const }),
      ]),
    }),
    Object.freeze({
      id: "communities" as const,
      label: "Communities",
      icon: "account" as const,
      items: Object.freeze([
        Object.freeze({ href: "/communities", label: "My Communities", icon: "account" as const }),
        Object.freeze({ href: "/partner-channels", label: "Partner Channels", icon: "notifications" as const }),
      ]),
    }),
    Object.freeze({
      id: "coaching" as const,
      label: "Coaching",
      icon: "reflection" as const,
      items: Object.freeze([
        Object.freeze({ href: "/coaching", label: "Coaching", icon: "reflection" as const }),
      ]),
    }),
  ]);

export const DASHBOARD_STANDALONE_ITEMS: readonly DashboardNavigationItem[] =
  Object.freeze([
    Object.freeze({ ...PLATFORM_HOME_PAGES.welcome, icon: "home" as const }),
  ]);

export type DashboardSidebarNavigationSection = Readonly<
  {
    kind: "group";
    group: DashboardNavigationGroup;
    dividerBefore?: boolean;
  }
>;

const journalGroupIds = new Set<DashboardNavigationGroup["id"]>(["tradeEntry", "trades", "analytics"]);
const tradeJournalGroup: DashboardNavigationGroup = Object.freeze({
  id: "tradeJournal",
  label: "Trade Journal",
  icon: "tradeJournal",
  items: Object.freeze([DASHBOARD_HOME_ITEM]),
  subgroups: Object.freeze(DASHBOARD_MAIN_NAVIGATION_GROUPS.filter(group => journalGroupIds.has(group.id))),
});

export const DASHBOARD_SIDEBAR_NAVIGATION_SECTIONS: readonly DashboardSidebarNavigationSection[] =
  Object.freeze([
    ...DASHBOARD_MAIN_NAVIGATION_GROUPS.filter(({ id }) => id !== "tradeAnalyzer" && !journalGroupIds.has(id)),
    ...DASHBOARD_MAIN_NAVIGATION_GROUPS.filter(({ id }) => id === "tradeAnalyzer"),
    tradeJournalGroup,
  ].map(group => Object.freeze({ kind: "group" as const, group })));

export const DASHBOARD_ROUTE_TITLES: Readonly<Record<string, string>> =
  Object.freeze({
    "/trading-workspace": "Trading Workspace",
    "/workspace": "Journal Workspace",
    [PLATFORM_HOME_PAGES.welcome.href]: PLATFORM_HOME_PAGES.welcome.label,
    "/workspace/readiness": "Platform Readiness",
    "/calendar": "Calendar",
    "/scanner": "Scanner",
    "/stock-tools/gainers": "Stock Gainers",
    "/scanners": "Scanners",
    "/screeners": "Screeners",
    "/watchlist": "Watchlist",
    "/private-watchlist": "Private Watchlist",
    "/levels": "Stock Levels",
    "/admin/watchlist": "Watchlist Admin",
    "/admin/scanners": "Scanner Admin",
    "/admin/trading-workspace": "Trading Workspace Admin",
    "/trading-workspace/broker": "Connected Workspace",
    "/market-data": "Market Data",
    "/communities": "Communities",
    "/partner-channels": "Partner Channels",
    "/admin/journal/communities": "Communities Administration",
    "/admin/journal/communities/admission": "Community admission",
    "/admin/journal/coaching": "Coaching commercial settings",
    "/trade-analyzer": "Trade Analyzer",
    "/trade-tracker": "Session Tracker",
    "/trade-tracker/swings": "Swing Trade Tracker",
    "/quick-trade-entry": "Quick Trade Entry",
    "/trades/open": "Open Positions",
    "/analytics": "Analytics Overview",
    "/analytics/results": "Ticker",
    "/analytics/timing": "Timing",
    "/analytics/execution": "Trade Breakdown",
    "/analytics/trade-analysis": "Day Trade Analysis",
    "/analytics/trade-analyzer/day": "Day Trade Analysis",
    "/analytics/trade-analyzer/day/entry-exit": "Entries and exits",
    "/analytics/trade-analyzer/day/mfe-mae": "Room after entry",
    "/analytics/trade-analyzer/day/green-to-red": "Green to red",
    "/analytics/trade-analyzer/day/scaling-out": "Scaling out",
    "/analytics/trade-analyzer/day/candle-patterns": "Candle patterns",
    "/analytics/trade-analyzer/day/trend-momentum": "Trend & Momentum",
    "/analytics/trade-analyzer/day/trades": "Your analyzed trades",
    "/analytics/trade-explorer": "Trade Explorer",
    "/analytics/trade-explorer/compare": "Compare Trades",
    "/charts": "Market Charts",
    "/earnings": "Earnings Calendar",
    "/help": "Help Center",
    "/ai-reviews": "AI Reviews",
    "/ai-chat": "Links AI Chat",
    "/rules": "Trading Rules",
    "/rules/results": "Rule Results",
    "/imports": "Import Trades",
    "/manual-entry": "Manual Entry",
    "/data-decisions": "Data Decisions",
    "/account": "Account",
    "/account/membership": "Plan & billing",
    "/notifications": "Notifications",
    "/press-releases": "Press Releases",
    "/press-releases/news-filtered": "News Scanner",
    "/market-news/week-ahead": "The Week Ahead",
    "/market-news/general": "General Market News",
    "/reverse-splits": "Reverse Splits",
    "/reverse-splits/help": "Reverse Splits Help",
    "/press-releases/market-cap": "All Market Cap",
    "/press-releases/market-cap/under-30m": "Under $30M Market Cap",
    "/press-releases/market-cap/30m-50m": "$30M–$50M Market Cap",
    "/press-releases/market-cap/50m-100m": "$50M–$100M Market Cap",
  });

export const DASHBOARD_NAVIGATION_HREFS: readonly string[] = Object.freeze([
  DASHBOARD_HOME_ITEM.href,
  ...DASHBOARD_STANDALONE_ITEMS.map(item => item.href),
  ...DASHBOARD_MAIN_NAVIGATION_GROUPS.flatMap((group) =>
    group.items.filter(isDashboardNavigationItem).map((item) => item.href),
  ),
]);

const tradeJournalHrefs = new Set(
  [tradeJournalGroup, ...(tradeJournalGroup.subgroups ?? [])].flatMap(group =>
    group.items.filter(isDashboardNavigationItem).map(item => item.href),
  ),
);

export function isTradeJournalNavigationPath(pathname: string): boolean {
  const activeHref = DASHBOARD_NAVIGATION_HREFS
    .filter(href => pathname === href || pathname.startsWith(`${href}/`))
    .sort((left, right) => right.length - left.length)[0];
  return activeHref !== undefined && tradeJournalHrefs.has(activeHref);
}

export function isTradeAnalyzerNavigationPath(pathname: string): boolean {
  return /^\/(?:trade-analyzer|analytics\/trade-analyzer)(?:\/|$)/u.test(pathname);
}

export type DashboardHelpTarget = Readonly<{
  href: string;
  label: string;
}>;

const DASHBOARD_HELP_TARGETS: readonly Readonly<DashboardHelpTarget & { route: string }>[] =
  Object.freeze([
    Object.freeze({ route: "/partner-channels", href: "/help/paid-plan/partner-channels", label: "Partner Channels" }),
    Object.freeze({ route: "/admin/scanners", href: "/help/tools/live-screeners", label: "Scanner Admin" }),
    Object.freeze({ route: "/scanner", href: "/help/tools/live-screeners", label: "Scanner" }),
    Object.freeze({ route: "/trade-analyzer", href: "/help/trade-analyzer/analyzed-trades#enter-trades", label: "Trade Analyzer" }),
    Object.freeze({ route: "/analytics/trade-analyzer/day/candle-patterns", href: "/help/trade-analyzer/candle-patterns", label: "Candle patterns" }),
    Object.freeze({ route: "/reverse-splits", href: "/reverse-splits/help", label: "Reverse Splits" }),
    Object.freeze({ route: "/analytics/trade-analyzer/day/trend-momentum", href: "/help/trade-analyzer/trend-momentum", label: "Trend & Momentum" }),
    Object.freeze({ route: "/analytics/trade-analyzer/day/green-to-red", href: "/help/trade-analyzer/green-to-red-analysis", label: "Green to red" }),
    Object.freeze({ route: "/analytics/trade-analyzer/day/scaling-out", href: "/help/trade-analyzer/day-trade-analysis", label: "Scaling out" }),
    Object.freeze({ route: "/analytics/trade-analyzer/day/entry-exit", href: "/help/trade-analyzer/entry-exit-analysis", label: "Entries and exits" }),
    Object.freeze({ route: "/analytics/trade-analyzer/day/mfe-mae", href: "/help/trade-analyzer/mfe-mae", label: "Room after entry" }),
    Object.freeze({ route: "/analytics/trade-analyzer/day/trades", href: "/help/trade-analyzer/analyzed-trades", label: "Your analyzed trades" }),
    Object.freeze({ route: "/analytics/trade-analyzer/day", href: "/help/trade-analyzer/day-trade-analysis", label: "Day Trade Analysis" }),
    Object.freeze({ route: "/analytics/trade-analysis", href: "/help/trade-analyzer/day-trade-analysis", label: "Day Trade Analysis" }),
    Object.freeze({ route: "/analytics/trade-explorer/compare", href: "/help/trade-explorer", label: "Compare Trades" }),
    Object.freeze({ route: "/analytics/trade-explorer", href: "/help/trade-explorer", label: "Trade Explorer" }),
    Object.freeze({ route: "/analytics/results", href: "/help/core-analytics/compare-results-by-ticker", label: "Ticker" }),
    Object.freeze({ route: "/analytics/timing", href: "/help/core-analytics/timing-and-execution", label: "Timing" }),
    Object.freeze({ route: "/analytics/execution", href: "/help/core-analytics/timing-and-execution", label: "Trade Breakdown" }),
    Object.freeze({ route: "/analytics", href: "/help/core-analytics/overview-and-date-range", label: "Analytics Overview" }),
    Object.freeze({ route: "/trade-tracker/swings", href: "/help/swing-trade-tracker", label: "Swing Trade Tracker" }),
    Object.freeze({ route: "/trade-tracker", href: "/help/daily-trade-tracker", label: "Session Tracker" }),
    Object.freeze({ route: "/quick-trade-entry", href: "/help/quick-trade-entry", label: "Quick Trade Entry" }),
    Object.freeze({ route: "/manual-entry", href: "/help/quick-trade-entry", label: "Quick Trade Entry" }),
    Object.freeze({ route: "/trades/ticker", href: "/help/core-analytics/compare-results-by-ticker", label: "Ticker" }),
    Object.freeze({ route: "/trades/day-session", href: "/help/daily-trade-tracker", label: "Session Tracker" }),
    Object.freeze({ route: "/trades/day-sessions", href: "/help/daily-trade-tracker", label: "Session Tracker" }),
    Object.freeze({ route: "/trades/roundtrips", href: "/help/daily-trade-tracker", label: "Session Tracker" }),
    Object.freeze({ route: "/trades/candle-review", href: "/help/candle-review", label: "Candle Review" }),
    Object.freeze({ route: "/trades/open", href: "/help/open-positions", label: "Open Positions" }),
    Object.freeze({ route: "/trades", href: "/help/daily-trade-tracker", label: "Session Tracker" }),
    Object.freeze({ route: "/rules/results", href: "/help/trading-rules/results-history", label: "Rule Results" }),
    Object.freeze({ route: "/rules", href: "/help/trading-rules", label: "Trading Rules" }),
    Object.freeze({ route: "/calendar", href: "/help/calendar", label: "Trading Calendar" }),
    Object.freeze({ route: "/levels", href: "/help/stock-levels", label: "Stock Levels" }),
    Object.freeze({ route: "/imports", href: "/help/notifications-and-imports", label: "Import Trades" }),
    Object.freeze({ route: "/notifications", href: "/help/notifications-and-imports/notifications", label: "Notifications" }),
    Object.freeze({ route: "/press-releases", href: "/help/notifications-and-imports/notifications", label: "Press Releases" }),
    Object.freeze({ route: "/data-decisions", href: "/help/data-decisions", label: "Data Decisions" }),
    Object.freeze({ route: "/ai-chat", href: "/help/ai-chat", label: "Links AI Chat" }),
    Object.freeze({ route: "/ai-reviews", href: "/help/ai-reviews", label: "AI Reviews" }),
    Object.freeze({ route: "/trade-tags", href: "/help/trade-tags", label: "Trade Tags" }),
    Object.freeze({ route: "/account", href: "/help/account", label: "Account" }),
  ]);

export function dashboardHelpTarget(pathname: string): DashboardHelpTarget | null {
  if (pathname === "/help" || pathname.startsWith("/help/")) {
    return null;
  }
  const exactOrParent = DASHBOARD_HELP_TARGETS.find((target) =>
    pathname === target.route || pathname.startsWith(`${target.route}/`));
  if (exactOrParent) {
    return Object.freeze({ href: exactOrParent.href, label: exactOrParent.label });
  }
  return null;
}
