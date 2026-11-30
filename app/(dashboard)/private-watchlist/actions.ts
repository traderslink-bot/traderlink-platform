"use server";

import { isTraderLinkPlatformError } from "@/src/modules/platform/server/database/platform-migration-contract";

import { revalidatePath } from "next/cache";
import { readPrivateWatchlistPilotPageIdentity } from "@/src/modules/watchlist/server/access/private-watchlist-owner-pilot-access";
import { withPlatformDatabase } from "@/src/modules/platform/server/database/open-platform-database";
import { withReadonlyPlatformDatabase } from "@/src/modules/platform/server/database/open-readonly-platform-database";
import { isMembershipAccessDenied } from "@/src/modules/platform/server/membership/platform-membership-access";
import { PrivateWatchlistRepository } from "@/src/modules/watchlist/server/member-watchlists/private-watchlist-repository";
import type { MembershipActionState } from "../../admin/journal/memberships/membership-form";
import { PrivateWatchlistGenerationService } from "@/src/modules/watchlist/server/member-watchlists/private-watchlist-generation-service";
import { PrivateWatchlistRuntimeClient } from "@/src/modules/watchlist/server/member-watchlists/private-watchlist-runtime-client";
import { PrivateWatchlistListRepository } from "@/src/modules/watchlist/server/member-watchlists/private-watchlist-lists";
import { hasPressReleaseDashboardAccess } from "@/src/modules/news/server/press-release-dashboard-access";
import { listScannerRecentPressReleases } from "@/src/modules/news/server/scanner-recent-press-releases";
import type { ScannerNewsItem } from "@/src/modules/scanner/live/contracts";
import type { TraderLinkPlatformRequestIdentity } from "@/src/modules/platform/server/authentication/require-platform-request-scope";
import type Database from "better-sqlite3";

const PILOT_UNAVAILABLE: MembershipActionState = Object.freeze({
  error: "Private Watchlist is not available for this account.",
  success: null,
});
export async function loadPrivateWatchlistChoices() {
  const identity = await readPrivateWatchlistPilotPageIdentity();
  if (!identity) return { status: "unavailable" } as const;
  try {
    return withReadonlyPlatformDatabase({}, database => {
      const repository = new PrivateWatchlistListRepository(database);
      const at = new Date().toISOString();
      const lists = repository.list(identity.scope.userId, at).map(({ id, name }) => ({ id, name }));
      const defaultId = repository.readEditableDefaultList(identity.scope.userId, at)?.id ?? "";
      return { status: "ready", lists, defaultId } as const;
    });
  } catch (error) {
    return { status: isMembershipAccessDenied(error) ? "plan-required" : "unavailable" } as const;
  }
}

function readCard(database: Database.Database, identity: TraderLinkPlatformRequestIdentity, listId?: string) {
  const now = new Date();
  const card = new PrivateWatchlistListRepository(database).readCardList(identity.scope.userId, listId, now.toISOString());
  let news = new Map<string, readonly ScannerNewsItem[]>();
  try {
    if (card.rows.length && hasPressReleaseDashboardAccess(identity)) {
      news = new Map(card.rows.map(({ symbol }) => {
        const window = listScannerRecentPressReleases(database, symbol, now);
        const articles = window.holidaysCovered ? window.articles.slice(0, 1) : [];
        return [symbol, articles.map(({ id, headline, createdAt, url, typeLabel }) => ({
          id, headline, createdAt, typeLabel,
          url: url?.startsWith("https://traderslink.pro/news/") ? `/press-releases?article=${encodeURIComponent(id)}` : url,
        }))];
      }));
    }
  } catch { /* The selected list remains usable if News is unavailable. */ }
  return { ...card, rows: card.rows.map(row => ({ ...row, news: news.get(row.symbol) ?? [] })) };
}

export async function loadPersonalWatchlistCard(listId?: string) {
  const identity = await readPrivateWatchlistPilotPageIdentity();
  if (!identity) return null;
  return withReadonlyPlatformDatabase({}, database => readCard(database, identity, listId));
}

export async function updatePersonalWatchlistCard(form: FormData) {
  const identity = await readPrivateWatchlistPilotPageIdentity();
  if (!identity) return { error: PILOT_UNAVAILABLE.error, data: null };
  const operation = form.get("operation");
  const listId = String(form.get("listId") ?? "");
  const symbol = String(form.get("symbol") ?? "");
  try {
    const selectedId = withPlatformDatabase({ mode: "runtime" }, database => {
      const repository = new PrivateWatchlistListRepository(database);
      const userId = identity.scope.userId;
      const at = new Date().toISOString();
      if (operation === "create") {
        const created = repository.create(userId, String(form.get("name") ?? ""), at);
        return created.id;
      }
      if (operation === "add") {
        const saved = repository.saveSymbol(userId, listId, symbol, String(form.get("requestId") ?? ""), at);
        if (saved === "list-unavailable") throw new Error("Choose an available list.");
        if (saved === "saved-limit") throw new Error("Your saved-ticker allowance has been reached.");
      } else if (operation === "move-up" || operation === "move-down") {
        repository.editCardEntry(userId, listId, symbol, { move: operation === "move-up" ? -1 : 1 }, at);
      } else if (operation === "note") {
        repository.editCardEntry(userId, listId, symbol, { note: String(form.get("note") ?? "") }, at);
      } else throw new Error("Invalid watchlist action.");
      return listId;
    });
    revalidatePath("/private-watchlist");
    const data = withReadonlyPlatformDatabase({}, database => readCard(database, identity, selectedId));
    return { data, error: null };
  } catch (error) {
    const messages = ["Choose an available list.", "Choose an active ticker.", "Keep notes to 500 characters.",
      "Enter a valid ticker.", "Enter a list name of 1–64 characters.", "Your saved-ticker allowance has been reached."];
    const message = error instanceof Error && messages.includes(error.message) ? error.message : "Could not update your watchlist.";
    return { data: null, error: message };
  }
}

export async function generatePrivateWatchlist(_previous: MembershipActionState, form: FormData): Promise<MembershipActionState> {
  const identity = await readPrivateWatchlistPilotPageIdentity();
  if (!identity) return PILOT_UNAVAILABLE;
  try {
    const service = new PrivateWatchlistGenerationService(read => withPlatformDatabase({ mode: "runtime" }, database => read(new PrivateWatchlistRepository(database))), new PrivateWatchlistRuntimeClient());
    const operation = String(form.get("operation") ?? "");
    if (operation !== "generate" && operation !== "reconcile") throw new Error("Invalid generation action.");
    const requestId = String(form.get("requestId") ?? "");
    const outcome = operation === "reconcile" ? await service.reconcile(identity.scope.userId, requestId)
      : await service.generate({ userId: identity.scope.userId, requestId, symbol: String(form.get("symbol") ?? "").trim().toUpperCase(),
        selection: { analysis: form.get("analysis") === "on", indicators: form.get("indicators") === "on", levels: form.get("levels") === "on" } });
    revalidatePath("/private-watchlist");
    return { error: null, success: outcome === "failed" ? "Generation failed. Its confirmed provider cost is recorded; the generation allowance is returned. Existing cards are unchanged." : outcome === "completed" ? "Saved cards are ready."
      : outcome === "not_executed" ? "Generation did not start. Its reserved allowances have been released."
        : "Generation is awaiting confirmation. Check this request again; checking does not start another paid request." };
  } catch (error) {
    if (isMembershipAccessDenied(error)) return { error: "Unlock more insights with Private Watchlist cards. Choose a plan or add-on with the cards you want.", success: null,upgradeHref:`/plans?feature=${isTraderLinkPlatformError(error)&&["private_watchlist.access","private_watchlist.analysis","private_watchlist.indicators","private_watchlist.levels"].includes(String(error.safeContext.feature))?error.safeContext.feature:"private_watchlist.access"}` };
    if (error instanceof Error && /allowance reached\.$/.test(error.message)) return { error: "Your generation or spending allowance has been reached.", success: null,upgradeHref:error.message.includes("cost_microusd")?"/plans?feature=private_watchlist.cost_microusd":"/plans?feature=private_watchlist.generations" };
    return { error: "Generation is unavailable or the request could not be confirmed. Existing saved cards are unchanged. Check any pending request before starting another.", success: null };
  }
}

export async function changePrivateWatchlist(_previous: MembershipActionState, form: FormData): Promise<MembershipActionState> {
  const identity = await readPrivateWatchlistPilotPageIdentity();
  if (!identity) return PILOT_UNAVAILABLE;
  try {
    const symbol = String(form.get("symbol") ?? "");
    const operation = String(form.get("operation") ?? "");
    if (!/^[A-Za-z][A-Za-z0-9.-]{0,9}$/.test(symbol.trim()) || !["add", "archive", "create-and-add"].includes(operation)) return { error: "Enter a valid ticker and action.", success: null };
    const result = withPlatformDatabase({ mode: "runtime" }, database => {
      const repository = new PrivateWatchlistListRepository(database);
      const at = new Date().toISOString();
      const listId = String(form.get("listId") ?? "");
      if (operation === "archive") { repository.removeTicker(identity.scope.userId, listId, symbol, at); return "removed"; }
      const requestId = String(form.get("requestId") ?? "");
      if (operation === "create-and-add") return repository.createAndSaveSymbol(identity.scope.userId, String(form.get("name") ?? ""), symbol, requestId, at);
      return repository.saveSymbol(identity.scope.userId, listId, symbol, requestId, at);
    });
    if (result === "list-unavailable") return { error: "Choose an available list before adding this ticker.", success: null };
    if (result === "saved-limit") return { error: "Your saved-ticker allowance has been reached. Remove an unused ticker to free a slot or review your plan.", success: null, upgradeHref: "/plans?feature=private_watchlist.active_tickers" };
    revalidatePath("/private-watchlist");
    return { error: null, success: result === "already-saved" ? "Ticker is already saved in this list." : result === "removed" ? "Ticker removed from this list. Saved cards are retained." : "Ticker added to your watchlist." };
  } catch (error) {
    if (isMembershipAccessDenied(error)) return { error: "Build your own ticker list with Private Watchlist. Unlock access with a plan or add-on.", success: null,upgradeHref:"/plans?feature=private_watchlist.access" };
    if (error instanceof Error && ["Enter a list name of 1–64 characters.", "A list already uses that name."].includes(error.message)) return { error: error.message, success: null };
    if (error instanceof Error && /^Private Watchlist (ticker_additions|active_tickers) allowance reached\.$/.test(error.message)) return { error: "Your private Watchlist allowance has been reached. Archive an active ticker to free a slot, or review your plan's addition allowance.", success: null,upgradeHref:error.message.includes("active_tickers")?"/plans?feature=private_watchlist.active_tickers":"/plans?feature=private_watchlist.ticker_additions" };
    return { error: "Your private Watchlist could not be updated. Try again later.", success: null };
  }
}

export async function changePrivateWatchlistList(_previous: MembershipActionState, form: FormData): Promise<MembershipActionState> {
  const identity = await readPrivateWatchlistPilotPageIdentity();
  if (!identity) return PILOT_UNAVAILABLE;
  const operation = String(form.get("operation") ?? "");
  try {
    if (!["create", "watching-today", "default", "rename", "remove"].includes(operation)) return { error: "Choose a list action.", success: null };
    const listId = String(form.get("listId") ?? "");
    const selected = withPlatformDatabase({ mode: "runtime" }, database => {
      const repository = new PrivateWatchlistListRepository(database), at = new Date().toISOString(), user = identity.scope.userId;
      if (operation === "create" || operation === "watching-today") return repository.create(user, operation === "create" ? String(form.get("name") ?? "") : "Watching Today", at, operation === "create" ? "custom" : "watching_today");
      if (operation === "default") repository.setDefault(user, listId, at);
      else if (operation === "rename") repository.rename(user, listId, String(form.get("name") ?? ""), at);
      else repository.removeList(user, listId, at);
      return null;
    });
    revalidatePath("/private-watchlist");
    return { error: null, success: operation === "default" ? "Default list for alert adds saved." : operation === "remove" ? "List removed. If it was your alert default, choose another before adding from alerts." : operation === "rename" ? "List name saved." : "List ready. Your alert default has not changed.",
      ...(selected ? { redirectTo: `/private-watchlist?list=${encodeURIComponent(selected.id)}` } : operation === "remove" ? { redirectTo: "/private-watchlist" } : {}) };
  } catch (error) {
    if (isMembershipAccessDenied(error)) return { error: "Private Watchlist access required.", success: null, upgradeHref: "/plans?feature=private_watchlist.access" };
    const message = error instanceof Error ? error.message : "";
    const safe = ["Choose an available list.", "Enter a list name of 1–64 characters.", "A list already uses that name.", "Keep your main list. You can rename it or remove its tickers.", "Private Watchlist access required."];
    return { error: safe.includes(message) ? message : "Your lists could not be updated. Saved tickers are unchanged.", success: null };
  }
}
