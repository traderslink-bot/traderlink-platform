import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import { assertCanonicalUtcTimestamp, assertCanonicalUuidV4, platformFailure } from "../../../platform/server/database/platform-migration-contract";
import { evaluateMembershipFeature } from "../../../platform/server/membership/platform-membership-access";
import { PrivateWatchlistRepository } from "./private-watchlist-repository";

export type PrivateSavedList = Readonly<{ id: string; name: string; kind: "main" | "custom" | "watching_today" }>;
export type PrivateSavedTicker = Readonly<{ instrumentId: string; symbol: string }>;
export type PrivateTickerSaveOutcome = "added" | "already-saved" | "list-unavailable" | "saved-limit";
type Membership = { symbol: string; instrument_id: string | null; state: "active" | "archived" };
type SaveReceipt = { list_id: string; symbol: string; instrument_id: string | null; create_name_key: string | null };

/** Members' own lists, separate from the owner-published and Community lists.
 * Callers supply the authenticated member; canonical instruments come from the
 * trusted Alerts resolver, never an unverified Discord/button payload.
 * This class never calls a provider, monitors a ticker or sends a notification.
 */
export class PrivateWatchlistListRepository {
  constructor(private readonly database: Database.Database) {}

  private assertUser(userId: string, at: string) {
    assertCanonicalUuidV4(userId, "userId"); assertCanonicalUtcTimestamp(at, "atUtc");
    if (!this.database.prepare("SELECT 1 FROM platform_users WHERE user_id=? AND status='active'").get(userId)) throw new Error("Private Watchlist account unavailable.");
  }

  private allowed(userId: string, at: string) {
    this.assertUser(userId, at);
    return evaluateMembershipFeature(this.database, userId, "private_watchlist.access", undefined, at).allowed;
  }

  private requireAccess(userId: string, at: string) {
    if (!this.allowed(userId, at)) {
      platformFailure("TRADERLINK_ACCOUNT_ACCESS_DENIED", { reason: "membership_feature_required", feature: "private_watchlist.access" });
    }
  }

  private symbol(value: string) {
    const symbol = value.trim().toUpperCase();
    if (!/^[A-Z][A-Z0-9.-]{0,9}$/.test(symbol)) throw new Error("Enter a valid ticker.");
    return symbol;
  }

  private name(value: string) {
    const name = value.normalize("NFKC").trim();
    if (!name || name.length > 64 || /[\u0000-\u001f\u007f]/u.test(name)) throw new Error("Enter a list name of 1–64 characters.");
    return { name, key: name.toLowerCase() };
  }

  /** Stable main ID also works for a newly registered member without a GET write. */
  private main(userId: string): PrivateSavedList {
    return this.database.prepare("SELECT list_id id,name,kind FROM platform_private_watchlist_lists WHERE user_id=? AND kind='main'").get(userId) as PrivateSavedList | undefined
      ?? { id: userId, name: "My Watchlist", kind: "main" };
  }

  private ensureMain(userId: string, at: string) {
    this.database.prepare(`INSERT INTO platform_private_watchlist_lists(list_id,user_id,name,name_key,kind,created_at_utc,updated_at_utc)
SELECT ?,?,'My Watchlist','my watchlist','main',?,? WHERE NOT EXISTS (SELECT 1 FROM platform_private_watchlist_lists WHERE user_id=? AND kind='main')`).run(userId, userId, at, at, userId);
  }

  list(userId: string, at: string): PrivateSavedList[] {
    this.requireAccess(userId, at);
    const rows = this.database.prepare("SELECT list_id id,name,kind FROM platform_private_watchlist_lists WHERE user_id=? AND deleted_at_utc IS NULL AND kind<>'main' ORDER BY name_key,list_id").all(userId) as PrivateSavedList[];
    return [this.main(userId), ...rows];
  }

  readEditableList(userId: string, listId: string, at: string): PrivateSavedList | null {
    if (!this.allowed(userId, at)) return null;
    assertCanonicalUuidV4(listId, "listId");
    if (listId === userId) return this.main(userId);
    return this.database.prepare("SELECT list_id id,name,kind FROM platform_private_watchlist_lists WHERE user_id=? AND list_id=? AND deleted_at_utc IS NULL").get(userId, listId) as PrivateSavedList | undefined ?? null;
  }

  readEditableDefaultList(userId: string, at: string): PrivateSavedList | null {
    if (!this.allowed(userId, at)) return null;
    const row = this.database.prepare("SELECT default_list_id FROM platform_private_watchlist_list_preferences WHERE user_id=?").get(userId) as { default_list_id: string } | undefined;
    return row ? this.readEditableList(userId, row.default_list_id, at) : null;
  }

  setDefault(userId: string, listId: string, at: string): void {
    this.database.transaction(() => {
      if (!this.readEditableList(userId, listId, at)) throw new Error("Choose an available list.");
      this.ensureMain(userId, at);
      this.database.prepare(`INSERT INTO platform_private_watchlist_list_preferences VALUES (?,?,?)
ON CONFLICT(user_id) DO UPDATE SET default_list_id=excluded.default_list_id,updated_at_utc=excluded.updated_at_utc`).run(userId, listId, at);
    }).immediate();
  }

  create(userId: string, value: string, at: string, kind: "custom" | "watching_today" = "custom"): PrivateSavedList {
    this.requireAccess(userId, at);
    const { name, key } = this.name(value);
    return this.database.transaction(() => {
      this.ensureMain(userId, at);
      const existing = this.database.prepare("SELECT list_id id,name,kind FROM platform_private_watchlist_lists WHERE user_id=? AND deleted_at_utc IS NULL AND (name_key=? OR (kind='watching_today' AND ?='watching_today'))").get(userId, key, kind) as PrivateSavedList | undefined;
      if (existing) return existing; // Double submit cannot create another named list.
      const id = randomUUID();
      this.database.prepare(`INSERT INTO platform_private_watchlist_lists(list_id,user_id,name,name_key,kind,created_at_utc,updated_at_utc)
VALUES (?,?,?,?,?,?,?)`).run(id, userId, name, key, kind, at, at);
      return { id, name, kind };
    }).immediate();
  }

  rename(userId: string, listId: string, value: string, at: string): void {
    const { name, key } = this.name(value);
    this.database.transaction(() => {
      if (!this.readEditableList(userId, listId, at)) throw new Error("Choose an available list.");
      this.ensureMain(userId, at);
      if (this.database.prepare("SELECT 1 FROM platform_private_watchlist_lists WHERE user_id=? AND name_key=? AND list_id<>? AND deleted_at_utc IS NULL").get(userId, key, listId)) throw new Error("A list already uses that name.");
      this.database.prepare("UPDATE platform_private_watchlist_lists SET name=?,name_key=?,updated_at_utc=? WHERE user_id=? AND list_id=?").run(name, key, at, userId, listId);
    }).immediate();
  }

  entries(userId: string, listId: string, at: string) {
    if (!this.readEditableList(userId, listId, at)) throw new Error("Choose an available list.");
    return this.database.prepare(`SELECT t.symbol,t.instrument_id,t.state,t.created_at_utc,t.updated_at_utc,t.note
FROM platform_private_watchlist_list_tickers t WHERE t.user_id=? AND t.list_id=?
ORDER BY t.sort_position IS NULL,t.sort_position,t.updated_at_utc DESC,t.symbol`).all(userId, listId) as (Membership & { created_at_utc: string; updated_at_utc: string; note: string })[];
  }

  readDisplayList(userId: string, listId: string, at: string) {
    const list = this.readEditableList(userId, listId, at);
    if (!list) return null;
    const tickers = this.database.prepare(`SELECT symbol FROM platform_private_watchlist_list_tickers
WHERE user_id=? AND list_id=? AND state='active' ORDER BY sort_position IS NULL,sort_position,updated_at_utc DESC,symbol`).all(userId, listId) as { symbol: string }[];
    return { id: list.id, name: list.name, tickers: tickers.map(({ symbol }) => symbol) };
  }

  readCardList(userId: string, requestedId: string | undefined, at: string) {
    return this.database.transaction(() => {
      const lists = this.list(userId, at);
      const selected = requestedId ? lists.find(list => list.id === requestedId) : lists[0];
      const rows = selected ? this.entries(userId, selected.id, at)
        .filter(entry => entry.state === "active")
        .map(({ symbol, note }) => ({ symbol, note })) : [];
      return { lists: lists.map(({ id, name }) => ({ id, name })), selectedId: selected?.id ?? null, rows };
    })();
  }

  editCardEntry(userId: string, listId: string, symbol: string,
    edit: { note: string } | { move: -1 | 1 }, at: string) {
    const ticker = this.symbol(symbol);
    this.database.transaction(() => {
      const entries = this.entries(userId, listId, at).filter(entry => entry.state === "active");
      const index = entries.findIndex(entry => entry.symbol === ticker);
      if (index < 0) throw new Error("Choose an active ticker.");
      if ("note" in edit) {
        const note = edit.note.trim();
        if (note.length > 500) throw new Error("Keep notes to 500 characters.");
        this.database.prepare(`UPDATE platform_private_watchlist_list_tickers SET note=?
WHERE user_id=? AND list_id=? AND symbol=?`).run(note, userId, listId, ticker);
        return;
      }
      const next = index + edit.move;
      if (next < 0 || next >= entries.length) return;
      [entries[index], entries[next]] = [entries[next], entries[index]];
      const update = this.database.prepare(`UPDATE platform_private_watchlist_list_tickers SET sort_position=?
WHERE user_id=? AND list_id=? AND symbol=?`);
      entries.forEach((entry, position) => update.run(position, userId, listId, entry.symbol));
    }).immediate();
  }

  /** Standalone transaction: optional monitoring MUST run after this returns. */
  saveTicker(userId: string, listId: string, ticker: PrivateSavedTicker, at: string, requestId = randomUUID()): PrivateTickerSaveOutcome {
    if (!ticker.instrumentId || ticker.instrumentId.length > 200 || /[\s\u0000-\u001f\u007f]/u.test(ticker.instrumentId)) throw new Error("Invalid canonical instrument.");
    return this.save(userId, listId, ticker.symbol, ticker.instrumentId, requestId, at);
  }

  /** Manual ticker entry does not fabricate a canonical instrument identity. */
  saveSymbol(userId: string, listId: string, symbol: string, requestId: string, at: string): PrivateTickerSaveOutcome {
    return this.save(userId, listId, symbol, null, requestId, at);
  }

  createAndSaveSymbol(userId: string, name: string, value: string, requestId: string, at: string): PrivateTickerSaveOutcome {
    const symbol = this.symbol(value);
    const normalized = this.name(name);
    return this.writeSave(requestId, () => {
      this.requireAccess(userId, at);
      const previous = this.saveReceipt(userId, requestId);
      if (previous) return this.saveInTransaction(userId, previous.list_id, symbol, null, requestId, at, normalized.key);
      this.ensureMain(userId, at);
      if (this.database.prepare("SELECT 1 FROM platform_private_watchlist_lists WHERE user_id=? AND name_key=? AND deleted_at_utc IS NULL").get(userId, normalized.key)) {
        throw new Error("A list already uses that name.");
      }
      const list = this.create(userId, normalized.name, at);
      return this.saveInTransaction(userId, list.id, symbol, null, requestId, at, normalized.key);
    });
  }

  private save(userId: string, listId: string, value: string, instrumentId: string | null, requestId: string, at: string): PrivateTickerSaveOutcome {
    const symbol = this.symbol(value);
    return this.writeSave(requestId, () => this.saveInTransaction(userId, listId, symbol, instrumentId, requestId, at));
  }

  private writeSave(requestId: string, write: () => PrivateTickerSaveOutcome): PrivateTickerSaveOutcome {
    if (this.database.inTransaction) throw new Error("Save a Watchlist ticker independently before enabling monitoring.");
    assertCanonicalUuidV4(requestId, "requestId");
    try {
      return this.database.transaction(write).immediate();
    } catch (error) {
      if (error instanceof Error && /^Private Watchlist (ticker_additions|active_tickers) allowance reached\.$/u.test(error.message)) return "saved-limit";
      throw error;
    }
  }

  private saveReceipt(userId: string, requestId: string): SaveReceipt | undefined {
    return this.database.prepare(`SELECT list_id,symbol,instrument_id,create_name_key
FROM platform_private_watchlist_list_saves WHERE user_id=? AND request_id=?`).get(userId, requestId) as SaveReceipt | undefined;
  }

  private saveInTransaction(userId: string, listId: string, symbol: string, instrumentId: string | null,
    requestId: string, at: string, createNameKey: string | null = null): PrivateTickerSaveOutcome {
    if (!this.readEditableList(userId, listId, at)) return "list-unavailable";
    this.ensureMain(userId, at);
    const previous = this.saveReceipt(userId, requestId);
    if (previous && (previous.list_id !== listId || previous.symbol !== symbol ||
      previous.instrument_id !== instrumentId || previous.create_name_key !== createNameKey)) {
      throw new Error("Watchlist request identity conflict.");
    }
    const membership = this.database.prepare("SELECT symbol,instrument_id,state FROM platform_private_watchlist_list_tickers WHERE user_id=? AND list_id=? AND symbol=?").get(userId, listId, symbol) as Membership | undefined;
    if (membership?.instrument_id && instrumentId && membership.instrument_id !== instrumentId) throw new Error("Ticker instrument identity conflict.");
    if (instrumentId && this.database.prepare("SELECT 1 FROM platform_private_watchlist_list_tickers WHERE user_id=? AND instrument_id=? AND symbol<>?").get(userId, instrumentId, symbol)) throw new Error("Ticker instrument identity conflict.");
    if (previous) return membership?.state === "active" ? "already-saved" : "list-unavailable";
    const ledger = new PrivateWatchlistRepository(this.database);
    if (ledger.operation(userId, requestId)) throw new Error("Watchlist request identity conflict.");
    ledger.add(userId, symbol, requestId, at);
    this.database.prepare(`INSERT INTO platform_private_watchlist_list_tickers(user_id,list_id,symbol,instrument_id,state,created_at_utc,updated_at_utc)
VALUES (?,?,?,?,'active',?,?) ON CONFLICT(user_id,list_id,symbol) DO UPDATE SET state='active',instrument_id=COALESCE(excluded.instrument_id,instrument_id),updated_at_utc=excluded.updated_at_utc`).run(userId, listId, symbol, instrumentId, at, at);
    this.database.prepare(`INSERT INTO platform_private_watchlist_list_saves(user_id,request_id,list_id,symbol,instrument_id,create_name_key,created_at_utc)
VALUES (?,?,?,?,?,?,?)`).run(userId, requestId, listId, symbol, instrumentId, createNameKey, at);
    return membership?.state === "active" ? "already-saved" : "added";
  }

  hasTicker(userId: string, listId: string, ticker: PrivateSavedTicker, at: string): boolean {
    if (!this.readEditableList(userId, listId, at)) return false;
    return Boolean(this.database.prepare(`SELECT 1 FROM platform_private_watchlist_list_tickers t JOIN platform_private_watchlist_entries e USING(user_id,symbol)
WHERE t.user_id=? AND t.list_id=? AND t.symbol=? AND t.instrument_id=? AND t.state='active' AND e.state='active'`).get(userId, listId, this.symbol(ticker.symbol), ticker.instrumentId));
  }

  private archiveUnused(userId: string, at: string) {
    this.database.prepare(`UPDATE platform_private_watchlist_entries SET state='archived',updated_at_utc=? WHERE user_id=? AND state='active'
AND NOT EXISTS (SELECT 1 FROM platform_private_watchlist_list_tickers t JOIN platform_private_watchlist_lists l USING(user_id,list_id)
WHERE t.user_id=platform_private_watchlist_entries.user_id AND t.symbol=platform_private_watchlist_entries.symbol AND t.state='active' AND l.deleted_at_utc IS NULL)`).run(at, userId);
  }

  removeTicker(userId: string, listId: string, value: string, at: string): void {
    this.assertUser(userId, at); assertCanonicalUuidV4(listId, "listId");
    const symbol = this.symbol(value);
    this.database.transaction(() => {
      const membership = this.database.prepare("SELECT instrument_id FROM platform_private_watchlist_list_tickers WHERE user_id=? AND list_id=? AND symbol=? AND state='active'").get(userId, listId, symbol) as { instrument_id: string | null } | undefined;
      if (!membership) return;
      this.database.prepare("UPDATE platform_private_watchlist_list_tickers SET state='archived',updated_at_utc=? WHERE user_id=? AND list_id=? AND symbol=?").run(at, userId, listId, symbol);
      this.database.prepare("INSERT INTO platform_private_watchlist_list_events(user_id,list_id,kind,symbol,instrument_id,created_at_utc) VALUES (?,?,'ticker_removed',?,?,?)").run(userId, listId, symbol, membership.instrument_id, at);
      this.archiveUnused(userId, at);
    }).immediate();
  }

  removeList(userId: string, listId: string, at: string): void {
    this.assertUser(userId, at); assertCanonicalUuidV4(listId, "listId");
    if (listId === userId) throw new Error("Keep your main list. You can rename it or remove its tickers.");
    this.database.transaction(() => {
      const removed = this.database.prepare("UPDATE platform_private_watchlist_lists SET deleted_at_utc=?,updated_at_utc=? WHERE user_id=? AND list_id=? AND deleted_at_utc IS NULL").run(at, at, userId, listId);
      if (!removed.changes) return;
      this.database.prepare("UPDATE platform_private_watchlist_list_tickers SET state='archived',updated_at_utc=? WHERE user_id=? AND list_id=?").run(at, userId, listId);
      this.database.prepare("INSERT INTO platform_private_watchlist_list_events(user_id,list_id,kind,created_at_utc) VALUES (?,?,'list_removed',?)").run(userId, listId, at);
      this.archiveUnused(userId, at);
      // Preserve the old default pointer: the next alert add must ask, not switch.
    }).immediate();
  }

  /** Alerts consumes these persisted events with a member-scoped cursor. */
  eventsSince(userId: string, afterSequence: number, at: string) {
    this.assertUser(userId, at);
    if (!Number.isSafeInteger(afterSequence) || afterSequence < 0) throw new Error("Invalid list event cursor.");
    return this.database.prepare(`SELECT sequence,list_id,kind,symbol,instrument_id,created_at_utc FROM platform_private_watchlist_list_events
WHERE user_id=? AND sequence>? ORDER BY sequence LIMIT 100`).all(userId, afterSequence) as {
      sequence: number; list_id: string; kind: "ticker_removed" | "list_removed"; symbol: string | null; instrument_id: string | null; created_at_utc: string;
    }[];
  }
}
