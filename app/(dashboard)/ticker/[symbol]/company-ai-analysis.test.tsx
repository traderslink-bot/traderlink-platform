// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { CompanyAiAnalysis } from "./company-ai-analysis";

vi.mock("@/app/watchlist/live-watchlist-client", () => ({
  TradersLinkAiReadCard: () => <div>Previous analysis</div>,
}));
vi.mock("@/app/watchlist/premium-analysis-card", () => ({
  PremiumAnalysisCard: () => <div>Restricted preview</div>,
}));

it("keeps the previous analysis during a request and updates the switches independently", async () => {
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const preferences = { aboveFarthestTarget: false, belowLowestPullback: false };
  const capabilities = { read: true, request: true, aboveFarthestTarget: true, belowLowestPullback: true };
  const analysis = { kind: "full", origin: "member", card: {}, display: {} };
  const fetcher = vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method==="PATCH") Object.assign(preferences, JSON.parse(String(init.body)));
    return Response.json({ symbol: "SPY", analysis, capabilities, preferences,
      job: init?.method==="POST" ? { id: "job", status: "running" } : null });
  });
  vi.stubGlobal("fetch", fetcher);
  try {
    await act(async () => root.render(<CompanyAiAnalysis symbol="SPY"/>));
    const switches = [...host.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
    await act(async () => switches[0].click());
    expect(switches.map(input => input.checked)).toEqual([true, false]);
    await act(async () => switches[1].click());
    expect(switches.map(input => input.checked)).toEqual([true, true]);
    const ask = [...host.querySelectorAll("button")].find(button => button.textContent==="Ask AI Analysis")!;
    await act(async () => ask.click());
    expect(ask.disabled).toBe(true);
    expect(host.textContent).toContain("Analysis in progress");
    expect(host.textContent).toContain("Previous analysis");
    const mutations = fetcher.mock.calls.flatMap(([,init]) => init?.method==="PATCH" ? [JSON.parse(String(init.body))] : []);
    expect(mutations).toEqual([{ aboveFarthestTarget: true }, { belowLowestPullback: true }]);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
