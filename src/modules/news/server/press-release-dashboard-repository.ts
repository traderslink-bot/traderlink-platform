import { newsCategoryPredicate } from "./news-category-memberships";
import { DEFAULT_NEWS_FILTERS, NEWS_FILTERS_FEATURE, parseNewsFilters } from "../contracts/press-release-filters";
import { pressReleaseFilterQuery } from "./press-release-filter-query";
import { newsSummaryUnavailable } from "../contracts/news-outbound-link";
import { registerPressReleaseFilterFunctions } from "./press-release-filter-functions";
import { assertMembershipFeature, evaluateMembershipFeature } from "../../platform/server/membership/platform-membership-access";
import "server-only";
import { readMembershipNewsDelaySeconds } from "../../platform/server/membership/membership-news-delay";
import { assertMembershipNotification, canReceiveMembershipNotification } from "../../platform/server/membership/membership-notification-access";
import { notificationPreferenceEnabled } from "../../platform/server/notifications/platform-notification-defaults";

import type Database from "better-sqlite3";

import {
  PRESS_RELEASE_CHANNELS,
  PRESS_RELEASE_PUSH_CHANNELS,
  type PressReleaseArticle,
  type PressReleaseChannel,
  type PressReleasePushChannel,
  type PressReleaseUnreadCounts,
  isPressReleasePushChannel,
} from "../contracts/press-release-dashboard-contracts";
import type { WorkspaceAccessScope } from "../../platform/contracts/workspace-access-scope";
import {
  assertCanonicalUtcTimestamp,
  platformFailure,
} from "../../platform/server/database/platform-migration-contract";

type ArticleRow = Readonly<{
  article_text: string | null;
  event_type: string | null;
  headline: string;
  id: string;
  is_read: number;
  metadata_json: string;
  negatives_json: string;
  positives_json: string;
  published_at: string;
  risk_flags_json: string;
  route_tag: string | null;
  slug: string;
  source_url: string | null;
  summary: string | null;
  ticker: string;
}>;

const ALL_ELIGIBLE_ROUTE_TAGS = Object.freeze([
  "default",
  "spike",
  "market_cap_under_30m",
  "market_cap_30m_to_50m",
  "market_cap_50m_to_100m",
  "market_cap_100m_to_300m",
  "market_cap_300m_to_500m",
] as const);

function routeTags(channel: PressReleaseChannel): readonly string[] {
  switch (channel) {
    case "all": return ALL_ELIGIBLE_ROUTE_TAGS;
    case "news_filtered": return Object.freeze(["default", "spike"]);
    case "market_cap_all": return Object.freeze([
      "market_cap_under_30m",
      "market_cap_30m_to_50m",
      "market_cap_50m_to_100m",
      "market_cap_100m_to_300m",
      "market_cap_300m_to_500m",
    ]);
    case "market_cap_under_30m": return Object.freeze([channel]);
    case "market_cap_30m_to_50m": return Object.freeze([channel]);
    case "market_cap_50m_to_100m": return Object.freeze([channel]);
  }
}

function parseRecord(value: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(value) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : {};
  } catch {
    return {};
  }
}

function parseStrings(value: string): readonly string[] {
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed)
      ? Object.freeze(parsed.filter((item): item is string => typeof item === "string" && item.trim().length > 0))
      : Object.freeze([]);
  } catch {
    return Object.freeze([]);
  }
}

function cleanDisplayText(value: unknown, maximum: number): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/\s+/gu, " ").trim();
  return cleaned ? cleaned.slice(0, maximum) : null;
}

function supportResistanceLevels(metadata: Record<string, unknown>): readonly string[] {
  const value = metadata.supportResistanceLevels;
  if (typeof value === "string") {
    return Object.freeze(value.split(/\r?\n/gu).map((part) => part.trim()).filter(Boolean));
  }
  if (Array.isArray(value)) {
    return Object.freeze(value.filter((part): part is string => typeof part === "string" && part.trim().length > 0));
  }
  return Object.freeze([]);
}

function rowToArticle(row: ArticleRow): PressReleaseArticle {
  const metadata = parseRecord(row.metadata_json);
  const summaryUnavailable = newsSummaryUnavailable(row.summary, row.event_type, metadata);
  return Object.freeze({
    articleText: row.article_text,
    eventType: row.event_type,
    headline: row.headline,
    id: row.id,
    isRead: row.is_read === 1,
    marketCap: cleanDisplayText(metadata.marketCap, 80),
    negatives: parseStrings(row.negatives_json),
    positives: parseStrings(row.positives_json),
    publishedAt: row.published_at,
    publicPath: `/news/${encodeURIComponent(row.ticker)}/${encodeURIComponent(row.slug)}`,
    riskFlags: parseStrings(row.risk_flags_json),
    routeTag: row.route_tag,
    sourceUrl: row.source_url,
    summary: summaryUnavailable ? null : row.summary,
    summaryUnavailable,
    supportResistanceLevels: supportResistanceLevels(metadata),
    ticker: row.ticker,
  });
}

function assertActiveUser(database: Database.Database, scope: WorkspaceAccessScope): void {
  const active = database.prepare<[string, string], { found: number }>(`SELECT 1 AS found
FROM platform_workspace_memberships membership
JOIN platform_users user ON user.user_id = membership.user_id
JOIN platform_workspaces workspace ON workspace.workspace_id = membership.workspace_id
WHERE membership.user_id = ? AND membership.workspace_id = ?
  AND membership.status = 'active' AND user.status = 'active'
  AND workspace.status = 'active'`).get(scope.userId, scope.workspaceId);
  if (!active) platformFailure("TRADERLINK_WORKSPACE_ACCESS_DENIED");
}

export class PressReleaseDashboardRepository {
  constructor(private readonly database: Database.Database) {}

  /** Parent-authorized plan only; the child never accepts SQL from HTTP input. */
  headlineQueryPlan(input: Readonly<{
    channel: PressReleaseChannel; limit?: number; scope: WorkspaceAccessScope; includePublishedAt: boolean;
    since?: string; before?: { publishedAt: string; id: string };
    windows?: readonly { from: string; to: string }[];
    newsType?: "press" | "sec"; cap?: { min: number; max: number; under: boolean };
  }>): Readonly<{ sql: string; parameters: readonly (string | number)[] }> {
    assertActiveUser(this.database, input.scope);
    assertMembershipFeature(this.database, input.scope.userId, "news.access");
    const tags = routeTags(input.channel);
    const limit = Math.max(1, Math.min(250, input.limit ?? 100));
    const delaySeconds = readMembershipNewsDelaySeconds(this.database, input.scope.userId, "news.visibility_delay_seconds");
    const capValue = "CASE WHEN json_valid(article.metadata_json) THEN traderlink_news_cap(json_extract(article.metadata_json, '$.marketCap'), json_extract(article.metadata_json, '$.marketCapValue')) END";
    const typePredicate = "substr(lower(coalesce(article.event_type, '')), 1, 4) = 'sec_'";
    return Object.freeze({
      sql: `SELECT
  article.id, article.ticker, article.headline,
  CASE WHEN json_valid(article.metadata_json) THEN CAST(json_extract(article.metadata_json, '$.marketCap') AS TEXT) ELSE NULL END AS market_cap,
  ${input.includePublishedAt ? "article.published_at," : ""}
  CASE WHEN receipt.article_id IS NULL THEN 0 ELSE 1 END AS is_read
FROM news_articles article
LEFT JOIN news_article_read_receipts receipt
  ON receipt.article_id = article.id AND receipt.user_id = ?
WHERE ${newsCategoryPredicate(this.database, tags)}
  AND julianday(article.created_at) <= julianday('now') - ? / 86400.0
  AND julianday(article.published_at) <= julianday('now') - ? / 86400.0
${input.since ? "AND julianday(article.published_at) >= julianday(?)" : ""}
  ${input.windows?.length ? `AND (${input.windows.map(() =>
    "(julianday(article.published_at) >= julianday(?) AND julianday(article.published_at) < julianday(?))").join(" OR ")})` : ""}
  ${input.before ? "AND (article.published_at < ? OR (article.published_at = ? AND article.id > ?))" : ""}
  ${input.newsType ? `AND (${typePredicate}) = ?` : ""}
  ${input.cap ? `AND ${capValue} >= ? AND ${capValue} ${input.cap.under ? "<" : "<="} ?` : ""}
ORDER BY article.published_at DESC, article.id
LIMIT ?`,
      parameters: Object.freeze([input.scope.userId, ...tags, delaySeconds, delaySeconds, ...(input.since ? [input.since] : []),
        ...(input.windows?.flatMap(window => [window.from, window.to]) ?? []),
        ...(input.before ? [input.before.publishedAt, input.before.publishedAt, input.before.id] : []),
        ...(input.newsType ? [input.newsType === "sec" ? 1 : 0] : []),
        ...(input.cap ? [input.cap.min, input.cap.max] : []), limit]),
    });
  }

  /** The scanner headline response does not need article bodies or analysis. */
  listHeadlines(input: Readonly<{
    channel: PressReleaseChannel;
    limit?: number;
    scope: WorkspaceAccessScope;
    includePublishedAt: boolean;
    onTiming?: (phase: "access" | "sql" | "mapping", elapsedMs: number) => void;
  }>): readonly Readonly<{
    id: string; ticker: string; headline: string; isRead: boolean; marketCap: string | null; publishedAt?: string;
  }>[] {
    const measure = <T>(phase: "access" | "sql" | "mapping", operation: () => T): T => {
      const started = performance.now();
      try { return operation(); }
      finally {
        try { input.onTiming?.(phase, performance.now() - started); }
        catch { /* Diagnostics cannot change access or query behavior. */ }
      }
    };
    const { tags, limit, delaySeconds } = measure("access", () => {
      assertActiveUser(this.database, input.scope);
      assertMembershipFeature(this.database, input.scope.userId, "news.access");
      return {
        tags: routeTags(input.channel),
        limit: Math.max(1, Math.min(250, input.limit ?? 100)),
        delaySeconds: readMembershipNewsDelaySeconds(this.database, input.scope.userId, "news.visibility_delay_seconds"),
      };
    });
    const rows = measure("sql", () => this.database.prepare(`SELECT
  article.id, article.ticker, article.headline,
  CASE WHEN json_valid(article.metadata_json) THEN CAST(json_extract(article.metadata_json, '$.marketCap') AS TEXT) ELSE NULL END AS market_cap,
  ${input.includePublishedAt ? "article.published_at," : ""}
  CASE WHEN receipt.article_id IS NULL THEN 0 ELSE 1 END AS is_read
FROM news_articles article
LEFT JOIN news_article_read_receipts receipt
  ON receipt.article_id = article.id AND receipt.user_id = ?
WHERE ${newsCategoryPredicate(this.database, tags)}
  AND julianday(article.created_at) <= julianday('now') - ? / 86400.0
  AND julianday(article.published_at) <= julianday('now') - ? / 86400.0
ORDER BY article.published_at DESC, article.id
LIMIT ?`).all(input.scope.userId, ...tags, delaySeconds, delaySeconds, limit) as Readonly<{
      id: string; ticker: string; headline: string; is_read: number; market_cap: string | null; published_at?: string;
    }>[]);
    return measure("mapping", () => Object.freeze(rows.map(row => ({
      id: row.id, ticker: row.ticker, headline: row.headline, isRead: row.is_read === 1, marketCap: row.market_cap,
      ...(input.includePublishedAt ? { publishedAt: row.published_at! } : {}),
    }))));
  }

  list(input: Readonly<{
    channel: PressReleaseChannel;
    limit?: number;
    ticker?: string;
    scope: WorkspaceAccessScope;
  }>): readonly PressReleaseArticle[] {
    assertActiveUser(this.database, input.scope);
    assertMembershipFeature(this.database, input.scope.userId, "news.access");
    const tags = routeTags(input.channel);
    const limit = Math.max(1, Math.min(250, input.limit ?? 100));
    const rows = this.database.prepare(`SELECT
  article.id, article.ticker, article.slug, article.headline, article.summary,
  article.article_text, article.source_url, article.event_type, article.route_tag,
  article.published_at, article.metadata_json, article.positives_json,
  article.negatives_json, article.risk_flags_json,
  CASE WHEN receipt.article_id IS NULL THEN 0 ELSE 1 END AS is_read
FROM news_articles article
LEFT JOIN news_article_read_receipts receipt
  ON receipt.article_id = article.id AND receipt.user_id = ?
WHERE ${newsCategoryPredicate(this.database, tags)}
  ${input.ticker ? "AND article.ticker = ?" : ""}
  AND julianday(article.created_at) <= julianday('now') - ? / 86400.0
  AND julianday(article.published_at) <= julianday('now') - ? / 86400.0
ORDER BY article.published_at DESC, article.id
LIMIT ?`).all(input.scope.userId, ...tags, ...(input.ticker ? [input.ticker] : []),
      ...Array(2).fill(readMembershipNewsDelaySeconds(this.database, input.scope.userId, "news.visibility_delay_seconds")), limit) as ArticleRow[];
    return Object.freeze(rows.map(rowToArticle));
  }

  listPage(input: Readonly<{
    channel: PressReleaseChannel;
    filters?: unknown; offset?: number; asOf?: string;
    limit?: number;
    ticker?: string;
    scope: WorkspaceAccessScope;
  }>) {
    assertActiveUser(this.database, input.scope);
    assertMembershipFeature(this.database, input.scope.userId, "news.access");
    const filtersAllowed = evaluateMembershipFeature(this.database, input.scope.userId, NEWS_FILTERS_FEATURE).allowed;
    const asOf = input.asOf ?? new Date().toISOString();
    if (!Number.isFinite(Date.parse(asOf)) || new Date(asOf).toISOString() !== asOf || Date.parse(asOf) > Date.now()) throw new Error("Invalid page time.");
    const filters = filtersAllowed ? parseNewsFilters(input.filters ?? DEFAULT_NEWS_FILTERS, new Date(asOf)) : DEFAULT_NEWS_FILTERS;
    const query = pressReleaseFilterQuery(filters);
    const requested = input.filters ?? DEFAULT_NEWS_FILTERS;
    const resetRestrictedView = !filtersAllowed && JSON.stringify(requested) !== JSON.stringify(DEFAULT_NEWS_FILTERS);
    const offset = resetRestrictedView ? 0 : input.offset ?? 0;
    if (!Number.isSafeInteger(offset) || offset < 0 || offset > 100000) throw new Error("Invalid page.");
    registerPressReleaseFilterFunctions(this.database);
    const tags = routeTags(input.channel);
    const limit = Math.max(1, Math.min(250, input.limit ?? 100));
    const delaySeconds = readMembershipNewsDelaySeconds(this.database, input.scope.userId, "news.visibility_delay_seconds");
    const rows = this.database.prepare(`SELECT
  article.id, article.ticker, article.slug, article.headline, article.summary,
  article.article_text, article.source_url, article.event_type, article.route_tag,
  article.published_at, article.metadata_json, article.positives_json,
  article.negatives_json, article.risk_flags_json,
  CASE WHEN receipt.article_id IS NULL THEN 0 ELSE 1 END AS is_read
FROM news_articles article
LEFT JOIN news_article_read_receipts receipt
  ON receipt.article_id = article.id AND receipt.user_id = ?
LEFT JOIN news_article_read_receipts snapshot_receipt
  ON snapshot_receipt.article_id = article.id AND snapshot_receipt.user_id = ? AND snapshot_receipt.read_at_utc <= ?
WHERE ${newsCategoryPredicate(this.database, tags)}
  ${input.ticker ? "AND article.ticker = ?" : ""}
  AND julianday(article.created_at) <= julianday(?) - ? / 86400.0
  AND julianday(article.published_at) <= julianday(?) - ? / 86400.0
  AND article.created_at <= ?
  ${query.where}
ORDER BY ${query.order}
LIMIT ? OFFSET ?`).all(input.scope.userId, input.scope.userId, asOf, ...tags, ...(input.ticker ? [input.ticker] : []),
      asOf, delaySeconds, asOf, delaySeconds, asOf, ...query.parameters, limit + 1, offset) as ArticleRow[];
    return { articles: Object.freeze(rows.slice(0, limit).map(rowToArticle)), more: rows.length > limit, nextOffset: offset + Math.min(limit, rows.length), offset, asOf, filtersAllowed, filters };
  }

  find(input: Readonly<{
    articleId: string;
    channel: PressReleaseChannel;
    scope: WorkspaceAccessScope;
  }>): PressReleaseArticle | null {
    assertActiveUser(this.database, input.scope);
    assertMembershipFeature(this.database, input.scope.userId, "news.access");
    const tags = routeTags(input.channel);
    const row = this.database.prepare(`SELECT
  article.id, article.ticker, article.slug, article.headline, article.summary,
  article.article_text, article.source_url, article.event_type, article.route_tag,
  article.published_at, article.metadata_json, article.positives_json,
  article.negatives_json, article.risk_flags_json,
  CASE WHEN receipt.article_id IS NULL THEN 0 ELSE 1 END AS is_read
FROM news_articles article
LEFT JOIN news_article_read_receipts receipt
  ON receipt.article_id = article.id AND receipt.user_id = ?
WHERE article.id = ? AND ${newsCategoryPredicate(this.database, tags)}
  AND julianday(article.created_at) <= julianday('now') - ? / 86400.0
  AND julianday(article.published_at) <= julianday('now') - ? / 86400.0
LIMIT 1`).get(input.scope.userId, input.articleId, ...tags,
      ...Array(2).fill(readMembershipNewsDelaySeconds(this.database, input.scope.userId, "news.visibility_delay_seconds"))) as ArticleRow | undefined;
    return row ? rowToArticle(row) : null;
  }


  /** Server-only, already-authorized query plan for the bounded readonly child. */
  unreadCountQueryPlan(scope: WorkspaceAccessScope): Readonly<{
    sql: string; parameters: readonly (string | number)[];
  }> {
    assertActiveUser(this.database, scope);
    assertMembershipFeature(this.database, scope.userId, "news.access");
    const channelTags = PRESS_RELEASE_CHANNELS.map(channel => routeTags(channel));
    const delaySeconds = readMembershipNewsDelaySeconds(
      this.database, scope.userId, "news.visibility_delay_seconds",
    );
    return Object.freeze({
      sql: `SELECT
${PRESS_RELEASE_CHANNELS.map((channel, index) =>
  `COALESCE(SUM(CASE WHEN ${newsCategoryPredicate(this.database, channelTags[index])} THEN 1 ELSE 0 END), 0) AS "${channel}"`).join(",\n")}
FROM news_articles article
LEFT JOIN news_article_read_receipts receipt
  ON receipt.article_id = article.id AND receipt.user_id = ?
WHERE receipt.article_id IS NULL
  AND ${newsCategoryPredicate(this.database, ALL_ELIGIBLE_ROUTE_TAGS)}
  AND julianday(article.created_at) <= julianday('now') - ? / 86400.0
  AND julianday(article.published_at) <= julianday('now') - ? / 86400.0`,
      parameters: Object.freeze([...channelTags.flat(), scope.userId,
        ...ALL_ELIGIBLE_ROUTE_TAGS, delaySeconds, delaySeconds]),
    });
  }

  unreadCounts(scope: WorkspaceAccessScope): PressReleaseUnreadCounts {
    assertActiveUser(this.database, scope);
    assertMembershipFeature(this.database, scope.userId, "news.access");
    const counts = Object.fromEntries(PRESS_RELEASE_CHANNELS.map((channel) => {
      const tags = routeTags(channel);
      const count = this.database.prepare(`SELECT COUNT(*) AS count
FROM news_articles article
LEFT JOIN news_article_read_receipts receipt
  ON receipt.article_id = article.id AND receipt.user_id = ?
WHERE receipt.article_id IS NULL
  AND ${newsCategoryPredicate(this.database, tags)}
  AND julianday(article.created_at) <= julianday('now') - ? / 86400.0
  AND julianday(article.published_at) <= julianday('now') - ? / 86400.0`).get(scope.userId, ...tags,
        ...Array(2).fill(readMembershipNewsDelaySeconds(this.database, scope.userId, "news.visibility_delay_seconds"))) as { count: number };
      return [channel, count.count];
    })) as Record<PressReleaseChannel, number>;
    return Object.freeze(counts);
  }

  markRead(input: Readonly<{
    articleId: string;
    readAtUtc: string;
    scope: WorkspaceAccessScope;
  }>): void {
    assertActiveUser(this.database, input.scope);
    assertMembershipFeature(this.database, input.scope.userId, "news.access");
    assertCanonicalUtcTimestamp(input.readAtUtc, "newsArticleReadAt");
    const eligible = this.database.prepare(`SELECT 1 AS found FROM news_articles article
WHERE id = ? AND ${newsCategoryPredicate(this.database, ALL_ELIGIBLE_ROUTE_TAGS)}
  AND julianday(created_at) <= julianday('now') - ? / 86400.0
  AND julianday(published_at) <= julianday('now') - ? / 86400.0`).get(
      input.articleId,
      ...ALL_ELIGIBLE_ROUTE_TAGS,
      ...Array(2).fill(readMembershipNewsDelaySeconds(this.database, input.scope.userId, "news.visibility_delay_seconds")),
    );
    if (!eligible) platformFailure("TRADERLINK_PLATFORM_STORAGE_VALIDATION_FAILED");
    this.database.prepare(`INSERT OR IGNORE INTO news_article_read_receipts (
  article_id, user_id, read_at_utc
) VALUES (?, ?, ?)`).run(input.articleId, input.scope.userId, input.readAtUtc);
  }

  markChannelRead(input: Readonly<{
    channel: PressReleaseChannel;
    readAtUtc: string;
    scope: WorkspaceAccessScope;
  }>): number {
    assertActiveUser(this.database, input.scope);
    assertMembershipFeature(this.database, input.scope.userId, "news.access");
    assertCanonicalUtcTimestamp(input.readAtUtc, "newsChannelReadAt");
    const tags = routeTags(input.channel);
    const result = this.database.prepare(`INSERT OR IGNORE INTO news_article_read_receipts (
  article_id, user_id, read_at_utc
)
SELECT article.id, ?, ? FROM news_articles article
WHERE ${newsCategoryPredicate(this.database, tags)}
  AND julianday(article.created_at) <= julianday('now') - ? / 86400.0
  AND julianday(article.published_at) <= julianday('now') - ? / 86400.0`).run(
      input.scope.userId,
      input.readAtUtc,
      ...tags,
      ...Array(2).fill(readMembershipNewsDelaySeconds(this.database, input.scope.userId, "news.visibility_delay_seconds")),
    );
    return result.changes;
  }

  readPushPreferences(scope: WorkspaceAccessScope): readonly PressReleasePushChannel[] {
    assertActiveUser(this.database, scope);
    if (!canReceiveMembershipNotification(this.database, scope.userId, "press_release")) return Object.freeze([]);
    const rows = this.database.prepare<[string], { channel: string; enabled: number }>(`SELECT channel, enabled
FROM news_press_release_push_preferences
WHERE user_id = ? ORDER BY channel`).all(scope.userId);
    const saved = new Map(rows.map(row => [row.channel, row.enabled]));
    return Object.freeze(PRESS_RELEASE_PUSH_CHANNELS.filter(channel => notificationPreferenceEnabled(this.database, saved.get(channel))));
  }

  replacePushPreferences(input: Readonly<{
    channels: readonly string[];
    scope: WorkspaceAccessScope;
    updatedAtUtc: string;
  }>): readonly PressReleasePushChannel[] {
    assertActiveUser(this.database, input.scope);
    assertCanonicalUtcTimestamp(input.updatedAtUtc, "newsPushPreferenceUpdatedAt");
    if (input.channels.length) assertMembershipNotification(this.database, input.scope.userId, "press_release");
    const requested = new Set<PressReleasePushChannel>();
    for (const channel of input.channels) {
      if (!isPressReleasePushChannel(channel)) {
        platformFailure("TRADERLINK_PLATFORM_STORAGE_VALIDATION_FAILED");
      }
      requested.add(channel);
    }
    this.database.transaction(() => {
      if (!canReceiveMembershipNotification(this.database, input.scope.userId, "press_release")) return;
      for (const channel of PRESS_RELEASE_PUSH_CHANNELS) {
        this.database.prepare(`INSERT INTO news_press_release_push_preferences (
  user_id, channel, enabled, updated_at_utc
) VALUES (?, ?, ?, ?)
ON CONFLICT(user_id, channel) DO UPDATE SET
  enabled = excluded.enabled, updated_at_utc = excluded.updated_at_utc`).run(
          input.scope.userId,
          channel,
          requested.has(channel) ? 1 : 0,
          input.updatedAtUtc,
        );
      }
    }).immediate();
    return Object.freeze([...requested].sort());
  }
}
