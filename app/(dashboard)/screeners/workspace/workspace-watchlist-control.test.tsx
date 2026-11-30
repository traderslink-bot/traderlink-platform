// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import TradingWorkspacePage from "../../trading-workspace/page";
import ConnectedWorkspacePage from "../../trading-workspace/broker/page";
import { ScannerPageTicker, ScannerPageTickerSelection, WorkspaceWatchlistAccessProvider } from "./scanner-page-ticker";

const fixture = vi.hoisted(() => ({
  identity: { mode: "platform_session", scope: { userId: "fixture" } },
  pilot: vi.fn(),
  workspace: vi.fn(),
  broker: vi.fn(),
  choices: vi.fn(),
}));

vi.mock("@/src/modules/platform/server/authentication/require-platform-request-scope", () => ({
  requireTraderLinkPlatformPageIdentity: async () => fixture.identity,
}));
vi.mock("@/src/modules/watchlist/server/access/watchlist-dashboard-navigation-access", () => ({
  hasWatchlistDashboardNavigationAccess: fixture.pilot,
}));
vi.mock("@/src/modules/market-data/server/market-tools-dashboard-access", () => ({
  hasTradingWorkspaceDashboardAccess: fixture.workspace,
}));
vi.mock("@/src/modules/market-data/server/workspace-moomoo-access", () => ({
  workspaceMoomooAccessForIdentity: fixture.broker,
}));
vi.mock("next/navigation", () => ({
  notFound: () => { throw new Error("not found"); },
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/app/dashboard-template", () => ({
  DashboardPage: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));
vi.mock("../../charts/workspace-broker-chart-context", () => ({
  WorkspaceBrokerChartProvider: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("./live-screeners-client", () => ({
  LiveScreenersClient: () => <ScannerPageTicker symbol="POM"/>,
}));
vi.mock("@/app/(dashboard)/private-watchlist/actions", () => ({
  changePrivateWatchlist: vi.fn(),
  loadPrivateWatchlistChoices: fixture.choices,
}));

it("keeps Watchlist pilot visibility separate from admission to both Workspace pages", async () => {
  const node = document.body.appendChild(document.createElement("div"));
  const root = createRoot(node);
  const addButton = () => node.querySelector('button[aria-label="Add POM to watchlist"]');
  fixture.workspace.mockReturnValue(true);
  fixture.broker.mockReturnValue({ connection: null });
  try {
    for (const page of [TradingWorkspacePage, ConnectedWorkspacePage]) {
      fixture.pilot.mockReturnValue(false);
      await act(async () => root.render(await page()));
      expect(node.textContent).toContain("POM");
      expect(addButton()).toBeNull();
      fixture.pilot.mockReturnValue(true);
      await act(async () => root.render(await page()));
      expect(addButton()).toBeInstanceOf(HTMLButtonElement);
      expect(fixture.pilot).toHaveBeenLastCalledWith(fixture.identity);
    }
    fixture.pilot.mockClear();
    fixture.workspace.mockReturnValue(false);
    fixture.broker.mockReturnValue(null);
    await expect(TradingWorkspacePage()).rejects.toThrow("not found");
    await expect(ConnectedWorkspacePage()).rejects.toThrow("not found");
    expect(fixture.pilot).not.toHaveBeenCalled();
  } finally {
    await act(async () => root.unmount());
    node.remove();
  }
});

it("opens the shared picker for the displayed ticker without opening row or company details", async () => {
  const node = document.body.appendChild(document.createElement("div"));
  const root = createRoot(node);
  const onRowClick = vi.fn();
  const openDetails = vi.fn();
  fixture.choices.mockResolvedValue({ status: "ready", defaultId: "today", lists: [{ id: "today", name: "Today" }] });
  try {
    await act(async () => root.render(
      <WorkspaceWatchlistAccessProvider allowed>
        <ScannerPageTickerSelection value={{ ticker: null, openDetails }}>
          <div onClick={onRowClick}><ScannerPageTicker symbol="BENF" halted/></div>
        </ScannerPageTickerSelection>
      </WorkspaceWatchlistAccessProvider>,
    ));
    const add = node.querySelector<HTMLButtonElement>('button[aria-label="Add BENF to watchlist"]')!;
    const ticker = node.querySelector<HTMLButtonElement>('button[aria-label="Open BENF company details"]')!;
    expect(ticker.contains(add)).toBe(false);
    expect(fixture.choices).not.toHaveBeenCalled();
    await act(async () => add.click());
    const picker = document.body.querySelector('[role="dialog"]');
    expect(picker?.textContent).toContain("Add BENF to watchlist");
    expect(picker?.textContent).toContain("Today");
    expect(picker?.textContent).toContain("Create a watchlist");
    expect(fixture.choices).toHaveBeenCalledOnce();
    expect(onRowClick).not.toHaveBeenCalled();
    expect(openDetails).not.toHaveBeenCalled();
  } finally {
    await act(async () => root.unmount());
    node.remove();
  }
});
