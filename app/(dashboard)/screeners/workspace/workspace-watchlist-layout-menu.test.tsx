// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { AddWorkspaceCardButton } from "./scanner-layout-editor";

it("offers Breakouts even when only its original slot is open", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  const onAdd = vi.fn();
  const onOpen = vi.fn();
  try {
    await act(async () => root.render(
      <AddWorkspaceCardButton available={false} breakoutsAvailable watchlistAvailable onAdd={onAdd} onOpen={onOpen}/>,
    ));
    const add = host.querySelector("button")!;
    vi.spyOn(add, "getBoundingClientRect").mockReturnValue(new DOMRect(8, 8, 92, 28));
    await act(async () => add.click());
    const options = Array.from(document.querySelectorAll('[role="menuitem"]'));
    expect(options.map(option => option.textContent)).toEqual(["Watchlist", "Breakouts"]);
    expect(onOpen).not.toHaveBeenCalled();
    await act(async () => (options[1] as HTMLElement).click());
    expect(onAdd).toHaveBeenCalledWith({ scanner: "breakouts" });
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
