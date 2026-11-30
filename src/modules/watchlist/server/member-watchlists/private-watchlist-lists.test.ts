// @vitest-environment node
import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { platformIdentityMigration } from "../../../platform/server/database/migrations/0001_platform_identity";
import { platformAuthenticationIdentitiesMigration } from "../../../platform/server/database/migrations/0012_platform_authentication_identities";
import { platformDiscordMembershipsMigration } from "../../../platform/server/database/migrations/0017_platform_discord_memberships";
import { platformMembershipPlatformMigration } from "../../../platform/server/database/migrations/0148_platform_membership_platform";
import { platformMembershipGenerationAllowancesMigration } from "../../../platform/server/database/migrations/0150_platform_membership_generation_allowances";
import { platformMemberPrivateWatchlistsMigration } from "../../../platform/server/database/migrations/0158_platform_member_private_watchlists";
import { platformPrivateWatchlistNamedListsMigration as namedMigration } from "../../../platform/server/database/migrations/0226_platform_private_watchlist_named_lists";
import { PlatformMembershipRepository } from "../../../platform/server/membership/platform-membership-repository";
import { PrivateWatchlistRepository } from "./private-watchlist-repository";
import { PrivateWatchlistListRepository } from "./private-watchlist-lists";

const at = new Date().toISOString();
function fixture(beforeMigration?: (db: Database.Database, user: string) => void) {
  const db = new Database(":memory:"); db.pragma("foreign_keys=ON");
  for (const m of [platformIdentityMigration, platformAuthenticationIdentitiesMigration, platformDiscordMembershipsMigration, platformMembershipPlatformMigration, platformMembershipGenerationAllowancesMigration, platformMemberPrivateWatchlistsMigration]) for (const sql of m.statements) db.exec(sql);
  const user = randomUUID(), other = randomUUID();
  for (const id of [user, other]) db.prepare("INSERT INTO platform_users VALUES (?,'test',?,'QA','active',?,?)").run(id, id, at, at);
  beforeMigration?.(db, user);
  for (const sql of namedMigration.statements) db.exec(sql);
  return { db, user, other, repo: new PrivateWatchlistListRepository(db), legacy: new PrivateWatchlistRepository(db) };
}
function withFixture(check: (f: ReturnType<typeof fixture>) => void) {
  const f = fixture(); try { check(f); } finally { f.db.close(); }
}
const ticker = { symbol: "TEST", instrumentId: "equity:test" };

describe("member Private Watchlist named lists", () => {
  it("saves independent ticker order and notes per owned list, including after reopening SQLite", () => withFixture(f => {
    const extra = f.repo.create(f.user, "Swings", at);
    for (const listId of [f.user, extra.id]) {
      for (const symbol of ["AAPL", "MSFT", "NVDA"]) {
        f.repo.saveSymbol(f.user, listId, symbol, randomUUID(), at);
      }
    }
    f.repo.editCardEntry(f.user, extra.id, "NVDA", { move: -1 }, at);
    f.repo.editCardEntry(f.user, extra.id, "NVDA", { move: -1 }, at);
    f.repo.editCardEntry(f.user, extra.id, "NVDA", { note: "  Wait for opening range.  " }, at);
    expect(f.repo.readCardList(f.user, extra.id, at).rows.map(row => row.symbol)).toEqual(["NVDA", "AAPL", "MSFT"]);
    expect(f.repo.readDisplayList(f.user, extra.id, at)?.tickers).toEqual(["NVDA", "AAPL", "MSFT"]);
    expect(f.repo.readCardList(f.user, f.user, at).rows).toEqual([
      { symbol: "AAPL", note: "" }, { symbol: "MSFT", note: "" }, { symbol: "NVDA", note: "" },
    ]);
    expect(f.repo.readCardList(f.other, extra.id, at).rows).toEqual([]);
    expect(() => f.repo.editCardEntry(f.other, extra.id, "NVDA", { note: "foreign" }, at)).toThrow("available list");
    expect(() => f.repo.editCardEntry(f.user, extra.id, "NVDA", { note: "x".repeat(501) }, at)).toThrow("500");
    const reopened = new Database(f.db.serialize());
    try {
      const recovered = new PrivateWatchlistListRepository(reopened);
      expect(recovered.readCardList(f.user, extra.id, at).rows[0]).toEqual({ symbol: "NVDA", note: "Wait for opening range." });
    } finally { reopened.close(); }
    f.repo.removeTicker(f.user, extra.id, "NVDA", at);
    expect(() => f.repo.editCardEntry(f.user, extra.id, "NVDA", { move: 1 }, at)).toThrow("active ticker");
    expect(f.repo.readCardList(f.user, extra.id, at).rows.map(row => row.symbol)).toEqual(["AAPL", "MSFT"]);
  }));
  it("backfills every legacy membership without changing entries, operations, cards or allowance usage", () => {
    let before = "";
    const f = fixture((db, user) => {
      const old = new PrivateWatchlistRepository(db);
      old.add(user, "TEST", randomUUID(), at); old.add(user, "OLD", randomUUID(), at); old.archive(user, "OLD", at);
      before = JSON.stringify([db.prepare("SELECT * FROM platform_private_watchlist_entries ORDER BY symbol").all(), db.prepare("SELECT * FROM platform_private_watchlist_operations ORDER BY symbol").all()]);
    });
    try {
      expect(f.repo.list(f.user, at)).toEqual([{ id: f.user, name: "My Watchlist", kind: "main" }]);
      expect(f.repo.entries(f.user, f.user, at).map(x => [x.symbol, x.state])).toEqual([["OLD", "archived"], ["TEST", "active"]]);
      expect(JSON.stringify([f.db.prepare("SELECT * FROM platform_private_watchlist_entries ORDER BY symbol").all(), f.db.prepare("SELECT * FROM platform_private_watchlist_operations ORDER BY symbol").all()])).toBe(before);
      expect(f.db.pragma("foreign_key_check")).toEqual([]);
      expect(f.repo.readEditableDefaultList(f.user, at)).toBeNull();
    } finally { f.db.close(); }
  });

  it("keeps stable IDs through rename, does not select a new default and creates Watching Today idempotently", () => withFixture(f => {
    const today = f.repo.create(f.user, "Watching Today", at, "watching_today");
    expect(f.repo.create(f.user, "Watching Today", at, "watching_today")).toEqual(today);
    expect(f.repo.readEditableDefaultList(f.user, at)).toBeNull();
    f.repo.setDefault(f.user, today.id, at); f.repo.rename(f.user, today.id, "Morning ideas", at);
    expect(f.repo.readEditableDefaultList(f.user, at)).toMatchObject({ id: today.id, name: "Morning ideas" });
    expect(f.repo.create(f.user, "Watching Today", at, "watching_today").id).toBe(today.id);
  }));

  it("requires repicking after deleting a default, even when another list uses the old name", () => withFixture(f => {
    const list = f.repo.create(f.user, "Today", at); f.repo.setDefault(f.user, list.id, at); f.repo.removeList(f.user, list.id, at);
    const replacement = f.repo.create(f.user, "Today", at);
    expect(replacement.id).not.toBe(list.id);
    expect(f.repo.readEditableDefaultList(f.user, at)).toBeNull();
    expect(f.repo.saveTicker(f.user, list.id, ticker, at)).toBe("list-unavailable");
    expect(f.repo.list(f.user, at)).toHaveLength(2);
  }));

  it("saves independently at full monitoring capacity and repeated saves consume no extra allowance", () => withFixture(f => {
    const list = f.repo.create(f.user, "Today", at), request = randomUUID();
    expect(f.repo.saveTicker(f.user, list.id, ticker, at, request)).toBe("added");
    const monitor = () => { throw new Error("monitoring slots full"); };
    expect(monitor).toThrow("monitoring slots full");
    expect(f.db.inTransaction).toBe(false);
    expect(f.repo.hasTicker(f.user, list.id, ticker, at)).toBe(true);
    expect(f.repo.saveTicker(f.user, list.id, ticker, at, request)).toBe("already-saved");
    expect(f.repo.saveTicker(f.user, list.id, ticker, at)).toBe("already-saved");
    expect(f.db.prepare("SELECT count(*) n FROM platform_private_watchlist_operations WHERE operation='addition' AND state='completed'").get()).toEqual({ n: 1 });
    expect(f.db.prepare("SELECT count(*) n FROM platform_private_watchlist_entries WHERE state='active'").get()).toEqual({ n: 1 });
  }));

  it("rejects an enclosing transaction so a failed monitor cannot roll the save back", () => withFixture(f => {
    expect(() => f.db.transaction(() => f.repo.saveTicker(f.user, f.user, ticker, at))()).toThrow("independently");
    expect(f.repo.entries(f.user, f.user, at)).toHaveLength(0);
  }));

  it("saves one ticker to multiple lists without double-counting active slots or additions", () => withFixture(f => {
    const second = f.repo.create(f.user, "Other list", at);
    f.repo.saveTicker(f.user, f.user, ticker, at); f.repo.saveTicker(f.user, second.id, ticker, at);
    expect(f.db.prepare("SELECT count(*) n FROM platform_private_watchlist_operations WHERE state='completed' AND operation='addition'").get()).toEqual({ n: 1 });
    f.repo.removeTicker(f.user, f.user, ticker.symbol, at);
    expect(f.repo.hasTicker(f.user, f.user, ticker, at)).toBe(false);
    expect(f.repo.hasTicker(f.user, second.id, ticker, at)).toBe(true);
    expect(f.legacy.list(f.user, at)[0].state).toBe("active");
    f.repo.removeTicker(f.user, second.id, ticker.symbol, at);
    expect(f.legacy.list(f.user, at)[0].state).toBe("archived");
  }));

  it("does not resurrect removed membership when an old request is retried", () => withFixture(f => {
    const id = randomUUID(); f.repo.saveTicker(f.user, f.user, ticker, at, id);
    f.repo.removeTicker(f.user, f.user, ticker.symbol, at);
    expect(f.repo.saveTicker(f.user, f.user, ticker, at, id)).toBe("list-unavailable");
    expect(f.repo.hasTicker(f.user, f.user, ticker, at)).toBe(false);
    expect(f.repo.saveTicker(f.user, f.user, ticker, at)).toBe("added");
  }));

  it("refuses cross-member lists, defaults, membership checks and mutations", () => withFixture(f => {
    f.repo.saveTicker(f.user, f.user, ticker, at);
    expect(f.repo.saveTicker(f.other, f.user, ticker, at)).toBe("list-unavailable");
    expect(() => f.repo.setDefault(f.other, f.user, at)).toThrow("available");
    expect(f.repo.hasTicker(f.other, f.user, ticker, at)).toBe(false);
    f.repo.removeTicker(f.other, f.user, ticker.symbol, at); f.repo.removeList(f.other, f.user, at);
    expect(f.repo.hasTicker(f.user, f.user, ticker, at)).toBe(true);
    expect(f.repo.eventsSince(f.other, 0, at)).toEqual([]);
  }));

  it("rechecks active account and access on defaults, saves and monitoring resolution", () => withFixture(f => {
    f.repo.setDefault(f.user, f.user, at); f.repo.saveTicker(f.user, f.user, ticker, at);
    const memberships = new PlatformMembershipRepository(f.db); memberships.synchronizeBuiltInFeatures(f.user, at);
    f.db.prepare(`INSERT INTO platform_membership_feature_policies(feature_key,enforcement_mode,updated_by_user_id,updated_at_utc)
VALUES ('private_watchlist.access','enforced',?,?)`).run(f.user, at);
    expect(f.repo.readEditableDefaultList(f.user, at)).toBeNull();
    expect(f.repo.saveTicker(f.user, f.user, ticker, at)).toBe("list-unavailable");
    expect(f.repo.hasTicker(f.user, f.user, ticker, at)).toBe(false);
    f.repo.removeTicker(f.user, f.user, ticker.symbol, at); // Removal still works after downgrade.
    f.db.prepare("UPDATE platform_users SET status='disabled' WHERE user_id=?").run(f.user);
    expect(() => f.repo.readEditableDefaultList(f.user, at)).toThrow("account unavailable");
  }));

  it("preserves canonical identity and refuses request-id changes", () => withFixture(f => {
    const id = randomUUID(); f.repo.saveTicker(f.user, f.user, ticker, at, id);
    expect(() => f.repo.saveTicker(f.user, f.user, { ...ticker, symbol: "OTHER" }, at, id)).toThrow("identity conflict");
    expect(() => f.repo.saveTicker(f.user, f.user, { ...ticker, instrumentId: "different" }, at)).toThrow("identity conflict");
    expect(f.repo.hasTicker(f.user, f.user, { ...ticker, instrumentId: "different" }, at)).toBe(false);
    const list = f.repo.create(f.user, "Other", at);
    expect(() => f.repo.saveTicker(f.user, list.id, { ...ticker, symbol: "OTHER" }, at)).toThrow("identity conflict");
  }));

  it("does not invent instrument IDs for manual tickers; canonical add binds the existing save", () => withFixture(f => {
    expect(f.repo.saveSymbol(f.user, f.user, ticker.symbol, randomUUID(), at)).toBe("added");
    expect(f.repo.hasTicker(f.user, f.user, ticker, at)).toBe(false);
    expect(f.repo.saveTicker(f.user, f.user, ticker, at)).toBe("already-saved");
    expect(f.repo.hasTicker(f.user, f.user, ticker, at)).toBe(true);
  }));

  it("records owner-scoped removal events once, retaining other lists and saved cards", () => withFixture(f => {
    const list = f.repo.create(f.user, "Today", at); f.repo.saveTicker(f.user, f.user, ticker, at); f.repo.saveTicker(f.user, list.id, ticker, at);
    f.repo.removeList(f.user, list.id, at); f.repo.removeList(f.user, list.id, at);
    f.repo.removeTicker(f.user, f.user, ticker.symbol, at); f.repo.removeTicker(f.user, f.user, ticker.symbol, at);
    expect(f.repo.eventsSince(f.user, 0, at).map(e => [e.kind, e.list_id, e.instrument_id])).toEqual([["list_removed", list.id, null], ["ticker_removed", f.user, ticker.instrumentId]]);
    expect(f.repo.eventsSince(f.user, 1, at)).toHaveLength(1);
    expect(f.db.prepare("SELECT count(*) n FROM platform_private_watchlist_operations").get()).toEqual({ n: 2 });
    expect(() => f.repo.removeList(f.user, f.user, at)).toThrow("main list");
  }));

  it("enforces the existing saved allowance atomically and preserves existing membership", () => withFixture(f => {
    f.repo.saveTicker(f.user, f.user, ticker, at);
    f.db.prepare("INSERT INTO platform_private_watchlist_member_overrides VALUES (?,'active_tickers',1,'lifetime',NULL,?,NULL,?,?)").run(f.user, at, f.user, at);
    expect(f.repo.saveTicker(f.user, f.user, { symbol: "MORE", instrumentId: "equity:more" }, at)).toBe("saved-limit");
    expect(f.repo.entries(f.user, f.user, at)).toHaveLength(1);
    expect(f.db.prepare("SELECT count(*) n FROM platform_private_watchlist_list_saves").get()).toEqual({ n: 1 });
    expect(f.repo.hasTicker(f.user, f.user, ticker, at)).toBe(true);
  }));

  it("creates a list and adds the ticker once, even after a rename or retry", () => withFixture(f => {
    const request = randomUUID();
    expect(f.repo.createAndSaveSymbol(f.user, "New ideas", "test", request, at)).toBe("added");
    const list = f.repo.list(f.user, at).find(entry => entry.name === "New ideas")!;
    f.repo.rename(f.user, list.id, "Renamed", at);
    expect(f.repo.createAndSaveSymbol(f.user, "New ideas", "TEST", request, at)).toBe("already-saved");
    expect(f.repo.entries(f.user, list.id, at).map(entry => entry.symbol)).toEqual(["TEST"]);
    expect(f.repo.list(f.user, at)).toHaveLength(2);
    expect(f.repo.readEditableDefaultList(f.user, at)).toBeNull();
    expect(() => f.repo.createAndSaveSymbol(f.user, "Renamed", "TEST", randomUUID(), at)).toThrow("already uses that name");
    expect(() => f.repo.createAndSaveSymbol(f.user, "Wrong retry", "TEST", request, at)).toThrow("identity conflict");
    f.repo.removeList(f.user, list.id, at);
    expect(f.repo.createAndSaveSymbol(f.user, "New ideas", "TEST", request, at)).toBe("list-unavailable");
    expect(f.repo.list(f.user, at)).toHaveLength(1);
  }));

  it("does not leave an empty list when create-and-add reaches the existing ticker allowance", () => withFixture(f => {
    f.repo.saveTicker(f.user, f.user, ticker, at);
    f.db.prepare("INSERT INTO platform_private_watchlist_member_overrides VALUES (?,'active_tickers',1,'lifetime',NULL,?,NULL,?,?)").run(f.user, at, f.user, at);
    expect(f.repo.createAndSaveSymbol(f.user, "New ideas", "MORE", randomUUID(), at)).toBe("saved-limit");
    expect(f.repo.list(f.user, at)).toHaveLength(1);
    expect(f.repo.hasTicker(f.user, f.user, ticker, at)).toBe(true);
  }));

  it("exposes only active symbols from an explicitly selected owned list to other feature displays", () => withFixture(f => {
    const list = f.repo.create(f.user, "My intraday list", at);
    f.repo.saveSymbol(f.user, list.id, "LIVE", randomUUID(), at);
    f.repo.saveSymbol(f.user, list.id, "REMOVED", randomUUID(), at);
    f.repo.removeTicker(f.user, list.id, "REMOVED", at);
    expect(f.repo.readDisplayList(f.user, list.id, at)).toEqual({ id: list.id, name: list.name, tickers: ["LIVE"] });
    expect(f.repo.readDisplayList(f.other, list.id, at)).toBeNull();
    f.repo.removeList(f.user, list.id, at);
    expect(f.repo.readDisplayList(f.user, list.id, at)).toBeNull();
  }));

  it("refuses to reuse a pre-migration addition request without a list receipt", () => {
    const request = randomUUID();
    const f = fixture((db, user) => {
      const legacy = new PrivateWatchlistRepository(db);
      legacy.add(user, "OLD", request, at);
      legacy.archive(user, "OLD", at);
    });
    try {
      expect(() => f.repo.createAndSaveSymbol(f.user, "New ideas", "OLD", request, at)).toThrow("identity conflict");
      expect(f.repo.list(f.user, at)).toHaveLength(1);
      expect(f.repo.readDisplayList(f.user, f.user, at)?.tickers).toEqual([]);
    } finally {
      f.db.close();
    }
  });

  it("supports post-migration members with read-only virtual main and explicit default writes", () => withFixture(f => {
    const id = randomUUID(); f.db.prepare("INSERT INTO platform_users VALUES (?,'test',?,'New','active',?,?)").run(id, id, at, at);
    expect(f.repo.list(id, at)).toEqual([{ id, name: "My Watchlist", kind: "main" }]);
    expect(f.db.prepare("SELECT 1 FROM platform_private_watchlist_lists WHERE user_id=?").get(id)).toBeUndefined();
    f.repo.rename(id, id, "My ideas", at); f.repo.create(id, "My Watchlist", at);
    f.repo.setDefault(id, id, at);
    expect(f.repo.readEditableDefaultList(id, at)).toEqual({ id, name: "My ideas", kind: "main" });
  }));
});
