"use client";

import { useId, useState, useSyncExternalStore } from "react";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import { Button, Checkbox, FormControl, FormControlLabel, IconButton, InputLabel, Link, MenuItem, Select, Stack, Switch, TextField, Tooltip, Typography } from "@mui/material";
import { PressReleaseDrawer } from "../press-releases/press-release-article-drawer";
import {
  DEFAULT_MARKET_EVENTS_SETTINGS, MARKET_EVENTS_CAP_PRESETS, type MarketEventsCap,
  type MarketEventsNewsType, type MarketEventsSettings, parseMarketEventsCap, selectedMarketEventsHaltCodes,
} from "@/src/modules/scanner/live/market-events-settings";

const settingsEvent = "traderslink.market-events.settings";
function subscribeMarketEventsSettings(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(settingsEvent, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(settingsEvent, notify);
  };
}
const emptySnapshot = () => null;

export function useMarketEventsSettings(ownerKey?: string, scope = "market-events") {
  const key = ownerKey ? `traderslink.${scope}.v1:${ownerKey}` : undefined;
  const [volatile, setVolatile] = useState<{ key: string | undefined; value: MarketEventsSettings }>();
  const raw = useSyncExternalStore(subscribeMarketEventsSettings, () => {
    try { return key ? localStorage.getItem(key) : null; } catch { return null; }
  }, emptySnapshot);
  let value = volatile && volatile.key === key ? volatile.value : DEFAULT_MARKET_EVENTS_SETTINGS;
  if (raw) {
    try { value = { ...DEFAULT_MARKET_EVENTS_SETTINGS, ...JSON.parse(raw) }; } catch { /* Retain defaults. */ }
  }
  const customized = Boolean(raw || volatile && volatile.key === key);
  return { value, customized, reset() {
    if (key) {
      try {
        localStorage.removeItem(key);
        window.dispatchEvent(new Event(settingsEvent));
      } catch { /* Storage is optional. */ }
    }
    setVolatile(undefined);
  }, change(next: MarketEventsSettings) {
    if (key) {
      try {
        localStorage.setItem(key, JSON.stringify(next));
        window.dispatchEvent(new Event(settingsEvent));
        return;
      } catch { /* Keep the current edit usable. */ }
    }
    setVolatile({ key, value: next });
  }};
}

export function validCap(cap: MarketEventsCap) {
  if (cap.choice !== "custom") return true;
  const min = parseMarketEventsCap(cap.min || "0");
  const max = parseMarketEventsCap(cap.max || "500");
  return min !== null && max !== null && min <= max;
}

export function CapFields({ cap, onChange }: { cap: MarketEventsCap; onChange: (cap: MarketEventsCap) => void }) {
  return <Stack spacing={1}>
    <TextField select size="small" label="Market cap" value={cap.choice} onChange={event => onChange({ ...cap, choice: event.target.value })}>
      <MenuItem value="default">Default</MenuItem>
      {MARKET_EVENTS_CAP_PRESETS.map(amount => <MenuItem key={amount} value={String(amount)}>Under ${amount}M</MenuItem>)}
      <MenuItem value="custom">Custom range</MenuItem>
    </TextField>
    {cap.choice === "custom" && <>
      <Stack direction="row" spacing={1}>
        <TextField size="small" fullWidth label="Minimum ($M)" value={cap.min} onChange={event => onChange({ ...cap, min: event.target.value })} />
        <TextField size="small" fullWidth label="Maximum ($M)" value={cap.max} onChange={event => onChange({ ...cap, max: event.target.value })} />
      </Stack>
      {!validCap(cap) && <Typography color="error" variant="caption">Enter a range from $0M to $500M with the minimum at or below the maximum.</Typography>}
    </>}
  </Stack>;
}

export function NewsTypeField({ value, onChange }: { value: MarketEventsNewsType; onChange: (value: MarketEventsNewsType) => void }) {
  return <TextField select size="small" label="News type" value={value}
    onChange={event => onChange(event.target.value as MarketEventsNewsType)}>
    <MenuItem value="both">Press releases and SEC filings</MenuItem>
    <MenuItem value="press">Press releases only</MenuItem>
    <MenuItem value="sec">SEC filings only</MenuItem>
  </TextField>;
}

export function MarketEventsSettingsControl({ settings, haltCodeOptions }: {
  settings: ReturnType<typeof useMarketEventsSettings>;
  haltCodeOptions: readonly string[];
}) {
  const haltCodesLabel = useId();
  const [draft, setDraft] = useState<MarketEventsSettings | null>(null);
  const selectedCodes = selectedMarketEventsHaltCodes(draft?.haltCodes ?? null, haltCodeOptions) ?? haltCodeOptions;
  const allCodes = selectedCodes.length === haltCodeOptions.length;
  const close = () => setDraft(null);
  return <>
    <Tooltip title="Market Events settings"><IconButton aria-label="Market Events settings" size="small" sx={{ p: 0.2 }}
      onClick={() => setDraft(settings.value)}><SettingsOutlinedIcon sx={{ fontSize: 15 }} /></IconButton></Tooltip>
    <PressReleaseDrawer open={draft !== null} label="Market Events settings" onClose={close}>
      {draft && <Stack spacing={2} sx={{ p: 2, overflow: "auto" }}>
        <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between" }}>
          <Typography component="h2" variant="h6">Market Events settings</Typography>
          <IconButton aria-label="Close settings" onClick={close}><CloseRoundedIcon /></IconButton>
        </Stack>
        <Typography component="h3" variant="subtitle1">Press Release Settings</Typography>
        <Tooltip describeChild title="On shows news with a market reaction. Off shows all news that matches the selected filters.">
          <FormControlLabel label="News Scanner only" control={<Switch checked={draft.scannerOnly}
            onChange={(_, scannerOnly) => setDraft({ ...draft, scannerOnly })} />} />
        </Tooltip>
        <CapFields cap={draft.newsCap} onChange={newsCap => setDraft({ ...draft, newsCap })} />
        <NewsTypeField value={draft.newsType} onChange={newsType => setDraft({ ...draft, newsType })} />
        <Typography component="h3" variant="subtitle1">Halt Settings</Typography>
        <FormControlLabel label="Halts" control={<Switch checked={draft.showHalts} onChange={(_, showHalts) => setDraft({ ...draft, showHalts })} />} />
        <CapFields cap={draft.haltCap} onChange={haltCap => setDraft({ ...draft, haltCap })} />
        <FormControl size="small" disabled={!haltCodeOptions.length}>
          <InputLabel id={haltCodesLabel}>Halt codes</InputLabel>
          <Select multiple labelId={haltCodesLabel} label="Halt codes" value={selectedCodes}
            renderValue={codes => allCodes ? "All supported codes" : codes.join(", ")}
            onChange={event => {
              const values = event.target.value;
              if (typeof values === "string") return;
              if (values.includes("all")) setDraft({ ...draft, haltCodes: null });
              else if (values.length) setDraft({ ...draft, haltCodes: values.length === haltCodeOptions.length ? null : values });
            }}>
            <MenuItem value="all">Select all</MenuItem>
            {haltCodeOptions.map(code => <MenuItem key={code} value={code}>
              <Checkbox size="small" checked={selectedCodes.includes(code)} tabIndex={-1}
                slotProps={{ input: { "aria-hidden": true } }} />
              {code}
            </MenuItem>)}
          </Select>
        </FormControl>
        <Link href="https://nasdaqtrader.com/Trader.aspx?id=TradeHaltCodes" target="_blank" rel="noopener noreferrer"
          aria-label="Halt Code Definitions (opens in a new tab)" variant="caption"
          sx={{ display: "inline-flex", gap: 0.5, alignItems: "center", alignSelf: "flex-start" }}>
          Halt Code Definitions <OpenInNewIcon sx={{ fontSize: 13 }} />
        </Link>
        <Button variant="contained" disabled={!validCap(draft.newsCap) || !validCap(draft.haltCap)}
          onClick={() => { settings.change(draft); close(); }}>Apply</Button>
      </Stack>}
    </PressReleaseDrawer>
  </>;
}
