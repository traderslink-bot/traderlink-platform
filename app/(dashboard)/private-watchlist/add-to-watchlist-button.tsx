"use client";

import { Suspense, use, useActionState, useId, useState } from "react";
import { useRouter } from "next/navigation";
import PlaylistAddIcon from "@mui/icons-material/PlaylistAdd";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { changePrivateWatchlist, loadPrivateWatchlistChoices } from "./actions";

type Picker = {
  symbol: string;
  requestId: string;
  choices: ReturnType<typeof loadPrivateWatchlistChoices>;
};
type SaveResult = Awaited<ReturnType<typeof changePrivateWatchlist>>;

/** Mount beside the ticker after the feature's server has confirmed viewer access. */
export function AddToWatchlistButton({ symbol }: { symbol: string }) {
  const [picker, setPicker] = useState<Picker | null>(null);
  const titleId = useId();
  const close = () => setPicker(null);

  return <>
    <Tooltip title="Add to watchlist">
      <IconButton aria-label={`Add ${symbol} to watchlist`} onClick={() => setPicker({
        symbol,
        requestId: crypto.randomUUID(),
        choices: loadPrivateWatchlistChoices().catch(() => ({ status: "unavailable" as const })),
      })}>
        <PlaylistAddIcon />
      </IconButton>
    </Tooltip>
    {picker ? <Dialog open onClose={close} aria-labelledby={titleId} fullWidth maxWidth="xs">
      <DialogTitle id={titleId}>Add {picker.symbol} to watchlist</DialogTitle>
      <Suspense fallback={<DialogContent><Typography role="status">Loading watchlists…</Typography></DialogContent>}>
        <WatchlistPicker picker={picker} close={close} />
      </Suspense>
    </Dialog> : null}
  </>;
}

function WatchlistPicker({ picker, close }: { picker: Picker; close: () => void }) {
  const data = use(picker.choices);
  if (data.status !== "ready") return <>
    <DialogContent><Alert severity="info">{data.status === "plan-required" ? "Your plan does not include Personal Watchlists." : "Your watchlists are unavailable right now."}</Alert></DialogContent>
    <DialogActions>
      <Button onClick={close}>Close</Button>
      {data.status === "plan-required" ? <Button href="/plans?feature=private_watchlist.access">View plans</Button> : null}
    </DialogActions>
  </>;
  return <SaveTickerForm data={data} picker={picker} close={close} />;
}

function SaveTickerForm({ data, picker, close }: {
  data: Extract<Awaited<Picker["choices"]>, { status: "ready" }>;
  picker: Picker;
  close: () => void;
}) {
  const [destination, setDestination] = useState(data.defaultId);
  const [name, setName] = useState("");
  const router = useRouter();
  const [result, save, pending] = useActionState<SaveResult, FormData>(async (previous, form) => {
    const next = await changePrivateWatchlist(previous, form).catch(() => ({
      error: "Could not confirm the save. Try again.", success: null,
    }));
    if (next.success) router.refresh();
    return next;
  }, { error: null, success: null });
  const creating = destination === "new";

  return <form action={save}>
    <input type="hidden" name="symbol" value={picker.symbol} />
    <input type="hidden" name="requestId" value={picker.requestId} />
    <input type="hidden" name="operation" value={creating ? "create-and-add" : "add"} />
    <DialogContent>
      {result.success ? <Alert severity="success" role="status">{result.success}</Alert> : <Stack spacing={2} sx={{ pt: 1 }}>
        <TextField select required autoFocus name="listId" label="Watchlist" value={destination} disabled={pending}
          onChange={event => setDestination(event.target.value)} slotProps={{ select: { native: true } }}>
          <option value="" disabled>Choose a watchlist</option>
          {data.lists.map(list => <option key={list.id} value={list.id}>{list.name}</option>)}
          <option value="new">Create a watchlist</option>
        </TextField>
        {creating ? <TextField required name="name" label="New watchlist name" value={name} disabled={pending}
          onChange={event => setName(event.target.value)} slotProps={{ htmlInput: { maxLength: 64 } }} /> : null}
        {result.error ? <Alert severity="error">{result.error}</Alert> : null}
        {result.upgradeHref ? <Button href={result.upgradeHref} sx={{ alignSelf: "flex-start" }}>View plans</Button> : null}
      </Stack>}
    </DialogContent>
    <DialogActions>
      {result.success ? <Button onClick={close} autoFocus>Done</Button> : <>
        <Button onClick={close} disabled={pending}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={pending || !destination || (creating && !name.trim())}>
          {pending ? "Saving…" : creating ? "Create and add" : "Add ticker"}
        </Button>
      </>}
    </DialogActions>
  </form>;
}
