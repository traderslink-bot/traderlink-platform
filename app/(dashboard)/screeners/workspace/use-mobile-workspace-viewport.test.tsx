import { act, useRef } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { useMobileWorkspaceViewport } from "./use-mobile-workspace-viewport";

it("responds to viewport geometry and ignores changing rows and visual viewport scroll", async () => {
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  const visualViewport = new EventTarget();
  const observed = vi.fn();
  let resize: ResizeObserverCallback;
  let viewportHeight = 700;
  let gridTop = 60;
  class Observer {
    constructor(callback: ResizeObserverCallback) { resize = callback; }
    observe = observed;
    disconnect() {}
  }
  vi.stubGlobal("ResizeObserver", Observer);
  vi.stubGlobal("visualViewport", visualViewport);
  const rect = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    return this.hasAttribute("data-grid") ? new DOMRect(0, gridTop, 390, 500) : new DOMRect(0, 0, 0, viewportHeight);
  });
  function Fixture({ rows }: { rows: number }) {
    const grid = useRef<HTMLDivElement>(null);
    const height = useMobileWorkspaceViewport(grid, true, false);
    return <div ref={grid} data-grid data-height={height}>{rows} rows</div>;
  }
  const current = () => host.querySelector("[data-grid]")?.getAttribute("data-height");
  const paint = () => act(async () => { await new Promise(resolve => requestAnimationFrame(resolve)); });

  try {
    await act(async () => root.render(<Fixture rows={5} />));
    await paint();
    expect(current()).toBe("632");
    expect(observed).toHaveBeenCalledWith(document.body.lastElementChild);
    gridTop = 90;
    await act(async () => {
      root.render(<Fixture rows={20} />);
      visualViewport.dispatchEvent(new Event("scroll"));
      visualViewport.dispatchEvent(new Event("resize"));
    });
    await paint();
    expect(current()).toBe("632");
    viewportHeight = 420;
    await act(async () => resize([], {} as ResizeObserver));
    await paint();
    expect(current()).toBe("322");
  } finally {
    await act(async () => root.unmount());
    rect.mockRestore();
    vi.unstubAllGlobals();
    host.remove();
  }
});
