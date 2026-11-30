import type { PlatformMigration } from "../platform-migration-contract";

/** Additive named-list storage. Legacy entries remain the allowance/card ledger. */
export const platformPrivateWatchlistNamedListsMigration: PlatformMigration = Object.freeze({
  moduleNamespace: "platform", migrationId: "0226_platform_private_watchlist_named_lists", executionOrder: 312,
  statements: Object.freeze([`
CREATE TABLE platform_private_watchlist_lists (
  list_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES platform_users(user_id),
  name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 64),
  name_key TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('main','custom','watching_today')),
  created_at_utc TEXT NOT NULL,
  updated_at_utc TEXT NOT NULL,
  deleted_at_utc TEXT,
  UNIQUE(user_id,list_id),
  CHECK(kind<>'main' OR (list_id=user_id AND deleted_at_utc IS NULL))
) STRICT;
CREATE UNIQUE INDEX platform_private_watchlist_list_names ON platform_private_watchlist_lists(user_id,name_key) WHERE deleted_at_utc IS NULL;
CREATE UNIQUE INDEX platform_private_watchlist_main_list ON platform_private_watchlist_lists(user_id) WHERE kind='main';
CREATE UNIQUE INDEX platform_private_watchlist_today_list ON platform_private_watchlist_lists(user_id) WHERE kind='watching_today' AND deleted_at_utc IS NULL;
CREATE TABLE platform_private_watchlist_list_tickers (
  user_id TEXT NOT NULL,
  list_id TEXT NOT NULL,
  symbol TEXT NOT NULL,
  instrument_id TEXT CHECK(instrument_id IS NULL OR length(instrument_id) BETWEEN 1 AND 200),
  state TEXT NOT NULL CHECK(state IN ('active','archived')),
  created_at_utc TEXT NOT NULL,
  updated_at_utc TEXT NOT NULL,
  sort_position INTEGER CHECK(sort_position IS NULL OR sort_position >= 0),
  note TEXT NOT NULL DEFAULT '' CHECK(length(note) <= 500),
  PRIMARY KEY(user_id,list_id,symbol),
  FOREIGN KEY(user_id,list_id) REFERENCES platform_private_watchlist_lists(user_id,list_id),
  FOREIGN KEY(user_id,symbol) REFERENCES platform_private_watchlist_entries(user_id,symbol)
) STRICT;
CREATE UNIQUE INDEX platform_private_watchlist_list_instruments ON platform_private_watchlist_list_tickers(user_id,list_id,instrument_id) WHERE instrument_id IS NOT NULL;
CREATE TABLE platform_private_watchlist_list_preferences (
  user_id TEXT PRIMARY KEY REFERENCES platform_users(user_id),
  default_list_id TEXT NOT NULL,
  updated_at_utc TEXT NOT NULL,
  FOREIGN KEY(user_id,default_list_id) REFERENCES platform_private_watchlist_lists(user_id,list_id)
) STRICT;
CREATE TABLE platform_private_watchlist_list_saves (
  user_id TEXT NOT NULL,
  request_id TEXT NOT NULL,
  list_id TEXT NOT NULL,
  symbol TEXT NOT NULL,
  instrument_id TEXT,
  create_name_key TEXT,
  created_at_utc TEXT NOT NULL,
  PRIMARY KEY(user_id,request_id),
  FOREIGN KEY(user_id,list_id,symbol) REFERENCES platform_private_watchlist_list_tickers(user_id,list_id,symbol)
) STRICT;
CREATE TABLE platform_private_watchlist_list_events (
  sequence INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  list_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('ticker_removed','list_removed')),
  symbol TEXT,
  instrument_id TEXT,
  created_at_utc TEXT NOT NULL,
  FOREIGN KEY(user_id,list_id) REFERENCES platform_private_watchlist_lists(user_id,list_id),
  CHECK((kind='ticker_removed' AND symbol IS NOT NULL) OR (kind='list_removed' AND symbol IS NULL AND instrument_id IS NULL))
) STRICT;
CREATE INDEX platform_private_watchlist_events_owner ON platform_private_watchlist_list_events(user_id,sequence);
INSERT INTO platform_private_watchlist_lists(list_id,user_id,name,name_key,kind,created_at_utc,updated_at_utc)
SELECT user_id,user_id,'My Watchlist','my watchlist','main',created_at_utc,updated_at_utc FROM platform_users;
INSERT INTO platform_private_watchlist_list_tickers(user_id,list_id,symbol,state,created_at_utc,updated_at_utc)
SELECT user_id,user_id,symbol,state,created_at_utc,updated_at_utc FROM platform_private_watchlist_entries;
`]),
});
