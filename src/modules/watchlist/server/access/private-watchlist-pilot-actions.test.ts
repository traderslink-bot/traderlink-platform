// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  identity: vi.fn(),
  read: vi.fn(),
  write: vi.fn(),
  revalidate: vi.fn(),
}));

vi.mock("@/src/modules/watchlist/server/access/private-watchlist-owner-pilot-access", () => ({
  readPrivateWatchlistPilotPageIdentity: mocks.identity,
}));
vi.mock("@/src/modules/platform/server/database/open-readonly-platform-database", () => ({
  withReadonlyPlatformDatabase: mocks.read,
}));
vi.mock("@/src/modules/platform/server/database/open-platform-database", () => ({
  withPlatformDatabase: mocks.write,
}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));

import { changePrivateWatchlist, changePrivateWatchlistList, generatePrivateWatchlist, loadPersonalWatchlistCard,
  loadPrivateWatchlistChoices, updatePersonalWatchlistCard } from "@/app/(dashboard)/private-watchlist/actions";

beforeEach(() => vi.resetAllMocks());

it("denies direct picker reads and all writes for a signed-in account outside the pilot", async () => {
  mocks.identity.mockResolvedValue(null);
  const fields = new FormData();
  fields.set("operation", "create-and-add");
  fields.set("symbol", "TEST");
  const state = { error: null, success: null };
  await expect(loadPrivateWatchlistChoices()).resolves.toEqual({ status: "unavailable" });
  await expect(loadPersonalWatchlistCard("other-list")).resolves.toBeNull();
  await expect(updatePersonalWatchlistCard(fields)).resolves.toEqual({ data: null, error: expect.any(String) });
  for (const action of [changePrivateWatchlist, changePrivateWatchlistList, generatePrivateWatchlist]) {
    await expect(action(state, fields)).resolves.toMatchObject({ error: expect.any(String), success: null });
  }
  expect(mocks.read).not.toHaveBeenCalled();
  expect(mocks.write).not.toHaveBeenCalled();
  expect(mocks.revalidate).not.toHaveBeenCalled();
});

it("requires authentication even for a direct picker read or create-and-add action", async () => {
  mocks.identity.mockRejectedValue(new Error("Invalid or missing session"));
  await expect(loadPrivateWatchlistChoices()).rejects.toThrow("Invalid or missing session");
  await expect(loadPersonalWatchlistCard()).rejects.toThrow("Invalid or missing session");
  await expect(updatePersonalWatchlistCard(new FormData())).rejects.toThrow("Invalid or missing session");
  await expect(changePrivateWatchlist({ error: null, success: null }, new FormData())).rejects.toThrow("Invalid or missing session");
  expect(mocks.read).not.toHaveBeenCalled();
  expect(mocks.write).not.toHaveBeenCalled();
});
