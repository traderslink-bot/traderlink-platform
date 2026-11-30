"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import ArrowDownward from "@mui/icons-material/ArrowDownward";
import ArrowUpward from "@mui/icons-material/ArrowUpward";
import CandlestickChartRounded from "@mui/icons-material/CandlestickChartRounded";
import InsertChartOutlined from "@mui/icons-material/InsertChartOutlined";
import KeyboardArrowDown from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUp from "@mui/icons-material/KeyboardArrowUp";
import NotesOutlined from "@mui/icons-material/NotesOutlined";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import type { ScannerNewsItem } from "@/src/modules/scanner/live/contracts";
import { loadPersonalWatchlistCard, updatePersonalWatchlistCard } from "./actions";

export type PersonalWatchlistCardProps = {
  onOpenChartDrawer(symbol: string): void;
  onOpenCompanyDetails(symbol: string): void;
  onOpenWorkspaceChart?(symbol: string): void;
  renderMiniChart?(symbol: string): ReactNode;
  renderPressRelease?(symbol: string, news: readonly ScannerNewsItem[]): ReactNode;
};

type Card = NonNullable<Awaited<ReturnType<typeof loadPersonalWatchlistCard>>>;

function VisibleMiniChart({ render }: { render: () => ReactNode }) {
  const container = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!container.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  return <Box ref={container} sx={{ minHeight: 120 }}>{visible ? render() : null}</Box>;
}

export function PersonalWatchlistCard({
  onOpenChartDrawer, onOpenCompanyDetails, onOpenWorkspaceChart, renderMiniChart, renderPressRelease,
}: PersonalWatchlistCardProps) {
  const [card, setCard] = useState<Card | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, begin] = useTransition();
  const [view, setView] = useState<"table" | "mini">("table");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [entryForm, setEntryForm] = useState<"create" | "add" | null>(null);

  useEffect(() => {
    let current = true;
    void loadPersonalWatchlistCard().then(value => {
      if (!current) return;
      if (value) setCard(value);
      else setError("Personal Watchlists are unavailable for this account.");
    }).catch(() => { if (current) setError("Could not load your watchlists."); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, []);

  const select = (id: string) => {
    setError(null);
    begin(async () => {
      try {
        const next = await loadPersonalWatchlistCard(id);
        if (!next) throw Error();
        setCard(next);
        setExpanded(null);
        setEditing(null);
        setEntryForm(null);
      } catch { setError("Could not open that watchlist."); }
    });
  };
  const update = (operation: string, form: FormData, afterSave?: () => void) => {
    form.set("operation", operation);
    if (card?.selectedId) form.set("listId", card.selectedId);
    setError(null);
    begin(async () => {
      try {
        const result = await updatePersonalWatchlistCard(form);
        if (result.data) {
          setCard(result.data);
          afterSave?.();
        } else setError(result.error ?? "Could not update your watchlist.");
      } catch { setError("Could not update your watchlist."); }
    });
  };
  const move = (symbol: string, direction: "move-up" | "move-down") => {
    const form = new FormData();
    form.set("symbol", symbol);
    update(direction, form);
  };
  const submitEntry = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!entryForm) return;
    const form = new FormData(event.currentTarget);
    if (entryForm === "add") form.set("requestId", crypto.randomUUID());
    update(entryForm, form, () => {
      setEntryForm(null);
      setExpanded(null);
      setEditing(null);
    });
  };

  if (loading) return <Typography role="status" variant="body2">Loading watchlists…</Typography>;
  if (!card) return <Alert severity="info">{error ?? "Personal Watchlists are unavailable."}</Alert>;
  return <Stack spacing={1.25} sx={{ minHeight: 0, minWidth: 0, flex: 1 }}>
    <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
      <TextField select size="small" label="Watchlist" value={card.selectedId ?? ""} disabled={busy || !card.lists.length}
        onChange={event => select(event.target.value)} slotProps={{ select: { native: true } }} sx={{ minWidth: 150, maxWidth: "100%" }}>
        {!card.selectedId ? <option value="">Choose a watchlist</option> : null}
        {card.lists.map(list => <option key={list.id} value={list.id}>{list.name}</option>)}
      </TextField>
      {renderMiniChart ? <TextField select size="small" label="View" value={view}
        onChange={event => { setView(event.target.value === "mini" ? "mini" : "table"); setExpanded(null); }}
        slotProps={{ select: { native: true } }}>
        <option value="table">Table</option>
        <option value="mini">Mini Chart</option>
      </TextField> : null}
      <Button size="small" variant="outlined" disabled={busy} onClick={() => setEntryForm(entryForm === "create" ? null : "create")}>New list</Button>
      {card.selectedId ? <Button size="small" variant="outlined" disabled={busy} onClick={() => setEntryForm(entryForm === "add" ? null : "add")}>Add ticker</Button> : null}
    </Stack>
    {entryForm ? <Stack component="form" direction="row" spacing={1} key={entryForm} onSubmit={submitEntry} sx={{ alignItems: "center" }}>
      {entryForm === "create" ? <TextField name="name" label="List name" size="small" required disabled={busy} slotProps={{ htmlInput: { maxLength: 64 } }} />
        : <TextField name="symbol" label="Ticker" size="small" required disabled={busy} slotProps={{ htmlInput: { maxLength: 10 } }} />}
      <Button type="submit" variant="contained" size="small" disabled={busy}>{entryForm === "create" ? "Create" : "Add"}</Button>
      <Button size="small" disabled={busy} onClick={() => setEntryForm(null)}>Cancel</Button>
    </Stack> : null}
    {error ? <Alert severity="error">{error}</Alert> : null}
    {!card.selectedId ? <Typography variant="body2">Choose a watchlist or create one to get started.</Typography>
      : !card.rows.length ? <Typography variant="body2">Add a ticker to start this watchlist.</Typography> : null}
    <Stack component="ul" spacing={1} aria-label="Saved tickers" sx={{
      listStyle: "none", m: 0, p: 0, minHeight: 0, flex: 1, maxHeight: "min(55vh, 480px)", overflowY: "auto",
    }}>
      {card.rows.map(({ symbol, note, news }, index) => <Box component="li" key={`${card.selectedId}:${symbol}`}>
        <Stack direction="row" spacing={0.25} useFlexGap sx={{
          alignItems: "center", overflowX: "auto", whiteSpace: "nowrap", "& > *": { flexShrink: 0 },
        }}>
          {view === "table" && renderMiniChart ? <Tooltip title={expanded === symbol ? "Hide mini chart" : "Show mini chart"}>
            <IconButton size="small" aria-label={`${expanded === symbol ? "Hide" : "Show"} ${symbol} mini chart`}
              aria-expanded={expanded === symbol} onClick={() => setExpanded(expanded === symbol ? null : symbol)}>
              {expanded === symbol ? <KeyboardArrowUp fontSize="small" /> : <KeyboardArrowDown fontSize="small" />}
            </IconButton>
          </Tooltip> : null}
          <Button size="small" aria-label={`${symbol} company details`} onClick={() => onOpenCompanyDetails(symbol)}>{symbol}</Button>
          {news.length ? renderPressRelease?.(symbol, news) : null}
          <Tooltip title="Open chart drawer"><IconButton size="small" color="success" aria-label={`Open ${symbol} chart drawer`}
            onClick={() => onOpenChartDrawer(symbol)}><CandlestickChartRounded fontSize="small" /></IconButton></Tooltip>
          {onOpenWorkspaceChart ? <Tooltip title="Load in active chart"><IconButton size="small" color="info"
            aria-label={`Load ${symbol} in active chart`} onClick={() => onOpenWorkspaceChart(symbol)}>
            <InsertChartOutlined fontSize="small" /></IconButton></Tooltip> : null}
          <Tooltip title="Edit note"><span><IconButton size="small" disabled={busy} aria-label={`Edit note for ${symbol}`}
            onClick={() => setEditing(editing === symbol ? null : symbol)}><NotesOutlined fontSize="small" /></IconButton></span></Tooltip>
          <IconButton size="small" disabled={busy || index === 0} aria-label={`Move ${symbol} up`}
            onClick={() => move(symbol, "move-up")}><ArrowUpward fontSize="small" /></IconButton>
          <IconButton size="small" disabled={busy || index === card.rows.length - 1} aria-label={`Move ${symbol} down`}
            onClick={() => move(symbol, "move-down")}><ArrowDownward fontSize="small" /></IconButton>
        </Stack>
        {note && editing !== symbol ? <Typography noWrap variant="caption" color="text.secondary">{note}</Typography> : null}
        {editing === symbol ? <Stack component="form" spacing={1} onSubmit={event => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          form.set("symbol", symbol);
          update("note", form, () => setEditing(null));
        }}>
          <TextField name="note" label={`Note for ${symbol}`} defaultValue={note} multiline minRows={2}
            disabled={busy} size="small" slotProps={{ htmlInput: { maxLength: 500 } }} />
          <Stack direction="row" spacing={1}>
            <Button type="submit" size="small" variant="contained" disabled={busy}>Save note</Button>
            <Button size="small" disabled={busy} onClick={() => setEditing(null)}>Cancel</Button>
          </Stack>
        </Stack> : null}
        {renderMiniChart && view === "mini" ? <VisibleMiniChart render={() => renderMiniChart(symbol)} />
          : renderMiniChart && expanded === symbol ? renderMiniChart(symbol) : null}
      </Box>)}
    </Stack>
  </Stack>;
}
