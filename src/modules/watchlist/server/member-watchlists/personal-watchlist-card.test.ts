// @vitest-environment jsdom
import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ScannerNewsItem } from "@/src/modules/scanner/live/contracts";

const actions = vi.hoisted(() => ({ load: vi.fn(), update: vi.fn() }));
vi.mock("@/app/(dashboard)/private-watchlist/actions", () => ({
  loadPersonalWatchlistCard: actions.load, updatePersonalWatchlistCard: actions.update,
}));
import { PersonalWatchlistCard } from "@/app/(dashboard)/private-watchlist/personal-watchlist-card";

const initial = {
  lists: [{ id: "main", name: "My Watchlist" }, { id: "other", name: "Other list" }],
  selectedId: "main",
  rows: [
    { symbol: "AAPL", note: "", news: [{ id: "article", headline: "AAPL news", url: null, typeLabel: "Press Release", createdAt: "2026-11-25T12:00:00Z" }] },
    { symbol: "NVDA", note: "Opening range", news: [] },
  ],
};
let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
let observers: IntersectionObserverCallback[];
const drawer = vi.fn<(symbol: string) => void>();
const company = vi.fn<(symbol: string) => void>();
const active = vi.fn<(symbol: string) => void>();
const mini = vi.fn((symbol: string) => createElement("span", {}, `Chart for ${symbol}`));
const news = vi.fn<(symbol: string, news: readonly ScannerNewsItem[]) => ReactNode>();

beforeEach(async () => {
  vi.resetAllMocks();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  observers = [];
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback: IntersectionObserverCallback) { observers.push(callback); }
    observe() {}
    disconnect() {}
  });
  actions.load.mockResolvedValue(initial);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  news.mockReturnValue(createElement("span", {}, "PR"));
  await act(async () => root.render(createElement(PersonalWatchlistCard, {
    onOpenChartDrawer: drawer, onOpenCompanyDetails: company, onOpenWorkspaceChart: active,
    renderMiniChart: mini, renderPressRelease: news,
  })));
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
const click = async (label: string) => {
  const button = container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
  expect(button).not.toBeNull();
  await act(async () => button!.click());
};

it("starts with no chart mounts, dispatches distinct chart and details actions, and passes only available PR", async () => {
  expect(mini).not.toHaveBeenCalled();
  expect(news).toHaveBeenCalledWith("AAPL", initial.rows[0].news);
  expect(news).not.toHaveBeenCalledWith("NVDA", expect.anything());
  await click("AAPL company details");
  await click("Open AAPL chart drawer");
  await click("Load NVDA in active chart");
  expect(company).toHaveBeenCalledWith("AAPL");
  expect(drawer).toHaveBeenCalledWith("AAPL");
  expect(active).toHaveBeenCalledWith("NVDA");
  await click("Show NVDA mini chart");
  expect(mini).toHaveBeenCalledWith("NVDA");
  expect(mini).not.toHaveBeenCalledWith("AAPL");
  await click("Hide NVDA mini chart");
  expect(container.textContent).not.toContain("Chart for NVDA");
});

it("mounts mini charts only after their rows intersect", async () => {
  const select = Array.from(container.querySelectorAll("select")).find(node => node.value === "table")!;
  await act(async () => {
    select.value = "mini";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(observers).toHaveLength(2);
  expect(mini).not.toHaveBeenCalled();
  await act(async () => observers[1]([{ isIntersecting: true }] as IntersectionObserverEntry[], {} as IntersectionObserver));
  expect(mini).toHaveBeenCalledWith("NVDA");
  expect(mini).not.toHaveBeenCalledWith("AAPL");
  await act(async () => observers[1]([{ isIntersecting: false }] as IntersectionObserverEntry[], {} as IntersectionObserver));
  expect(container.textContent).not.toContain("Chart for NVDA");
});

it("sends scoped reorder and note actions and renders the saved response", async () => {
  const reordered = { ...initial, rows: [...initial.rows].reverse() };
  actions.update.mockResolvedValueOnce({ data: reordered, error: null })
    .mockResolvedValueOnce({ data: { ...reordered, rows: [{ ...reordered.rows[0], note: "Updated plan" }, reordered.rows[1]] }, error: null });
  await click("Move NVDA up");
  const order = actions.update.mock.calls[0][0] as FormData;
  expect([order.get("listId"), order.get("symbol"), order.get("operation")]).toEqual(["main", "NVDA", "move-up"]);
  expect(container.querySelector("li")?.textContent).toContain("NVDA");
  await click("Edit note for NVDA");
  const note = container.querySelector<HTMLTextAreaElement>('textarea[name="note"]')!;
  expect(note.value).toBe("Opening range");
  await act(async () => {
    note.value = "Updated plan";
    note.form!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
  expect((actions.update.mock.calls[1][0] as FormData).get("note")).toBe("Updated plan");
  expect(container.textContent).toContain("Updated plan");
});
