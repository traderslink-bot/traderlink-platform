import { randomUUID } from "node:crypto";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { DashboardPage, DashboardPanel, DashboardUnavailableState } from "../../dashboard-template";
import { MembershipForm } from "../../admin/journal/memberships/membership-form";
import Alert from "@mui/material/Alert";
import { PrivateListForm, PrivateListSelector } from "./private-list-controls";
import { PrivateWatchlistListRepository, type PrivateSavedList } from "@/src/modules/watchlist/server/member-watchlists/private-watchlist-lists";
import { readPrivateWatchlistPilotPageIdentity } from "@/src/modules/watchlist/server/access/private-watchlist-owner-pilot-access";
import { notFound } from "next/navigation";
import { withReadonlyPlatformDatabase } from "@/src/modules/platform/server/database/open-readonly-platform-database";
import { evaluateMembershipFeature, isMembershipAccessDenied } from "@/src/modules/platform/server/membership/platform-membership-access";
import { PrivateWatchlistRepository } from "@/src/modules/watchlist/server/member-watchlists/private-watchlist-repository";
import { formatWatchlistBudget } from "@/src/modules/platform/contracts/membership-watchlist-budget";
import { changePrivateWatchlist, changePrivateWatchlistList } from "./actions";
import { PrivateTicker } from "./private-ticker";
import { AddToWatchlistButton } from "./add-to-watchlist-button";
import type { ComponentProps } from "react";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function PrivateWatchlistPage({ searchParams }: { searchParams: Promise<{ list?: string }> }) {
  const requestedList = (await searchParams).list;
  const identity = await readPrivateWatchlistPilotPageIdentity();
  if (!identity) notFound();
  let entries: ReturnType<PrivateWatchlistListRepository["entries"]>;
  let lists: PrivateSavedList[];
  let selected: PrivateSavedList | null;
  let defaultList: PrivateSavedList | null;
  let usage: ReturnType<PrivateWatchlistRepository["usage"]>;
  let tickers: ComponentProps<typeof PrivateTicker>[];
  try {
    ({ entries, usage, tickers, lists, selected, defaultList } = withReadonlyPlatformDatabase({}, database => {
      const repository = new PrivateWatchlistRepository(database);
      const at = new Date().toISOString();
      const named = new PrivateWatchlistListRepository(database);
      const lists = named.list(identity.scope.userId, at);
      const selected = lists.find(list => list.id === (requestedList ?? identity.scope.userId)) ?? null;
      const defaultList = named.readEditableDefaultList(identity.scope.userId, at);
      const entries = selected ? named.entries(identity.scope.userId, selected.id, at) : [];
      const allowed = { analysis: evaluateMembershipFeature(database, identity.scope.userId, "private_watchlist.analysis", undefined, at).allowed,
        indicators: evaluateMembershipFeature(database, identity.scope.userId, "private_watchlist.indicators", undefined, at).allowed,
        levels: evaluateMembershipFeature(database, identity.scope.userId, "private_watchlist.levels", undefined, at).allowed };
      return { entries, lists, selected, defaultList, usage: repository.usage(identity.scope.userId, at), tickers: entries.map(entry => ({
        symbol: entry.symbol, active: entry.state === "active", allowed,
        cards: repository.readCards(identity.scope.userId, entry.symbol, at), history: repository.generationHistory(identity.scope.userId, entry.symbol, at),
      })) };
    }));
  } catch (error) {
    const denied = isMembershipAccessDenied(error);
    return <DashboardPage><DashboardPanel title="Private Watchlist"><DashboardUnavailableState
      title={denied ? "Private Watchlist access required" : "Private Watchlist unavailable"}
      description={denied ? "View plans that include your own private ticker list." : "Private Watchlist setup is not complete. Your saved data has not been removed."}
      actionHref={denied ? "/plans?feature=private_watchlist.access" : "/account"}
      actionLabel={denied ? "View plans with this feature" : "View account"} />
    </DashboardPanel></DashboardPage>;
  }
  return <DashboardPage>
    <DashboardPanel title="Private Watchlist">
      <Stack spacing={2} sx={{ mb: 2 }}>
        <PrivateListSelector lists={lists} selectedId={selected?.id ?? ""} />
        {!selected ? <Alert severity="info">This list is no longer available. Choose a list above. Your alert default has not been switched.</Alert> : null}
        <details><summary>New watchlist</summary><Stack spacing={2} sx={{ mt: 2 }}>
          <PrivateListForm action={changePrivateWatchlistList} label="Create watchlist">
            <input type="hidden" name="operation" value="create" />
            <TextField required name="name" label="New watchlist name" size="small" slotProps={{ htmlInput: { maxLength: 64 } }} />
          </PrivateListForm>
          {!lists.some(list => list.kind === "watching_today") ? <PrivateListForm action={changePrivateWatchlistList} label="Create Watching Today">
            <input type="hidden" name="operation" value="watching-today" />
          </PrivateListForm> : null}
        </Stack></details>
        <details><summary>Watchlist settings</summary><Stack spacing={2} sx={{ mt: 2 }}>
          <PrivateListForm key={defaultList?.id ?? "choose-default"} action={changePrivateWatchlistList} label="Save alert default">
            <input type="hidden" name="operation" value="default" />
            <TextField select required name="listId" label="Default list for alert adds" defaultValue={defaultList?.id ?? ""} size="small"
              slotProps={{ select: { native: true } }} sx={{ width: { xs: "100%", sm: 280 } }}>
              <option value="" disabled>Choose a list</option>
              {lists.map(list => <option key={list.id} value={list.id}>{list.name}</option>)}
            </TextField>
          </PrivateListForm>
          {!defaultList ? <Typography color="text.secondary">Choose where Add to Watchlist saves tickers from alerts. No list is selected automatically.</Typography> : null}
          {selected ? <>
            <PrivateListForm key={selected.id + selected.name} action={changePrivateWatchlistList} label="Rename list">
              <input type="hidden" name="operation" value="rename" /><input type="hidden" name="listId" value={selected.id} />
              <TextField required name="name" label="List name" defaultValue={selected.name} size="small" slotProps={{ htmlInput: { maxLength: 64 } }} />
            </PrivateListForm>
            {selected.kind !== "main" ? <PrivateListForm action={changePrivateWatchlistList} label="Remove list" danger
              confirmMessage={`Remove ${selected.name}? Tickers saved in other lists and all saved cards will remain.`}>
              <input type="hidden" name="operation" value="remove" /><input type="hidden" name="listId" value={selected.id} />
            </PrivateListForm> : null}
          </> : null}
        </Stack></details>
      </Stack>
      <details><summary>Remaining allowances</summary><ul>
        <li>Ticker additions: {usage.tickerAdditionsRemaining ?? "Unlimited"}</li>
        <li>Active ticker slots: {usage.activeTickerSlotsRemaining ?? "Unlimited"}</li>
        <li>Generations: {usage.generationsRemaining ?? "Unlimited"}</li>
        <li>Generation budget: {formatWatchlistBudget(usage.budgetRemainingMicrousd)}</li>
      </ul><Typography>Each allowance follows its own plan period or owner override. Pending work holds its allowance until its outcome is confirmed.</Typography>
        {usage.pending.count ? <Typography>{usage.pending.count} generation requests are pending confirmation. Retrying does not create a new paid request.</Typography> : null}
      </details>
      {selected ? <PrivateListForm key={selected.id} action={changePrivateWatchlist} label="Add ticker">
        <input type="hidden" name="listId" value={selected.id} />
        <input type="hidden" name="operation" value="add" /><input type="hidden" name="requestId" value={randomUUID()} />
        <TextField required name="symbol" label="Ticker" helperText={`Save to ${selected?.name}. Adding a ticker does not generate analysis, enable monitoring or send notifications.`} size="small" sx={{ maxWidth: 320 }} />
      </PrivateListForm> : null}
      <Stack spacing={2} sx={{ mt: 3 }}>
        {selected && !entries.length ? <Typography>No private tickers yet.</Typography> : null}
        {entries.map(entry => <Stack key={entry.symbol} direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "center" } }}>
          <Typography sx={{ flex: 1, fontWeight: 700 }}>{entry.symbol} · {entry.state === "active" ? "Active" : "Archived"}</Typography>
          {entry.state === "active" ? <AddToWatchlistButton symbol={entry.symbol} /> : null}
          <PrivateListForm action={changePrivateWatchlist} label={entry.state === "active" ? "Remove from list" : "Save again"} danger={entry.state === "active"}>
            <input type="hidden" name="listId" value={selected!.id} />
            <input type="hidden" name="operation" value={entry.state === "active" ? "archive" : "add"} />
            <input type="hidden" name="symbol" value={entry.symbol} /><input type="hidden" name="requestId" value={randomUUID()} />
          </PrivateListForm>
        </Stack>)}
      </Stack>
      <Stack spacing={3} sx={{ mt: 3 }}>{tickers.map(ticker => <details key={ticker.symbol}>
        <summary>{ticker.symbol} saved cards</summary><PrivateTicker {...ticker} />
      </details>)}</Stack>
    </DashboardPanel>
  </DashboardPage>;
}
