"use client";

import Box from "@mui/material/Box";
import Autocomplete from "@mui/material/Autocomplete";
import InputBase from "@mui/material/InputBase";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import { useEffect, useRef, useState } from "react";
import { CHART_TICKER_QUERY_LIMIT, type ChartTickerListing } from "@/src/modules/market-data/chart-ticker-search";
import { chartSymbol, type ChartTimeframe } from "@/src/modules/scanner/alpaca/candles";

const noListings: ChartTickerListing[] = [];

export function ChartTickerField({ symbol, timeframe, onSubmit, disabled }: {
  symbol: string;
  timeframe: ChartTimeframe;
  onSubmit: (symbol: string) => string | undefined;
  disabled: boolean;
}) {
  const [value, setValue] = useState(symbol);
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<{ query: string; results: ChartTickerListing[] }>();
  const inputRef = useRef<HTMLInputElement>(null);
  const query = value.trim();

  useEffect(() => {
    if (!open || !query || disabled) return;
    const controller = new AbortController();
    const search = async () => {
      let results = noListings;
      try {
        const response = await fetch(`/api/charts/ticker-search?${new URLSearchParams({ q: query })}`, {
          credentials: "same-origin", cache: "no-store", signal: controller.signal,
        });
        if (response.ok) {
          const payload: { results: ChartTickerListing[] } = await response.json();
          if (Array.isArray(payload.results)) results = payload.results;
        }
      } catch {
        // The typed symbol can still be submitted when suggestions are unavailable.
      }
      if (!controller.signal.aborted) setSuggestions({ query, results });
    };
    const timer = setTimeout(() => void search(), 220);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [disabled, open, query]);

  const submit = (ticker: string) => {
    const input = inputRef.current;
    if (!input || disabled) return;
    let normalized: string;
    let message: string | undefined;
    try {
      normalized = chartSymbol(ticker);
      message = onSubmit(normalized);
    } catch {
      input.setCustomValidity("Enter a valid ticker symbol.");
      input.reportValidity();
      return;
    }
    input.setCustomValidity(message ?? "");
    if (message) input.reportValidity();
    else {
      setValue(normalized);
      setOpen(false);
      input.blur();
    }
  };

  return <Box component="form" onSubmit={event => { event.preventDefault(); submit(value); }} sx={{ minWidth: 0 }}>
    <Autocomplete
      freeSolo selectOnFocus clearOnBlur={false}
      open={open} onOpen={() => setOpen(true)} onClose={() => setOpen(false)}
      disabled={disabled} value={null} inputValue={value}
      options={suggestions?.query === query ? suggestions.results : noListings}
      filterOptions={options => options}
      getOptionLabel={option => typeof option === "string" ? option : option.symbol}
      onInputChange={(_, text, reason) => {
        if (reason !== "input") return;
        inputRef.current?.setCustomValidity("");
        setValue(text);
      }}
      onChange={(event, option) => {
        event.preventDefault();
        if (option !== null) submit(typeof option === "string" ? option : option.symbol);
      }}
      slotProps={{
        popper: { placement: "bottom-start", style: { width: "min(300px, calc(100vw - 16px))" } },
        listbox: { sx: { maxHeight: 232 } },
      }}
      renderOption={({ key, ...props }, option) => <Box component="li" key={key} {...props}>
        <Box sx={{ display: "grid", minWidth: 0, width: "100%" }}>
          <Box sx={{ display: "flex", gap: 1, fontSize: 12, alignItems: "baseline" }}>
            <Box component="strong">{option.symbol}</Box>
            <Box component="span" sx={{ color: "text.secondary" }}>
              {option.exchange === "ARCA" ? "NYSE Arca" : option.exchange}
              {option.securityType && ` · ${option.securityType}`}
            </Box>
          </Box>
          {option.name && <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 12, color: "text.secondary" }}>
            {option.name}
          </Box>}
        </Box>
      </Box>}
      renderInput={({ slotProps }) => <InputBase
        ref={slotProps.input.ref} inputRef={inputRef} onMouseDown={slotProps.input.onMouseDown}
        name="symbol" disabled={disabled} title="Search ticker" placeholder="Ticker"
        startAdornment={<SearchOutlined aria-hidden sx={{ fontSize: 14, ml: 0.375, color: "text.secondary" }} />}
        inputProps={{
          ...slotProps.htmlInput,
          "aria-label": `Ticker for ${symbol} ${timeframe} chart`,
          maxLength: CHART_TICKER_QUERY_LIMIT, enterKeyHint: "search",
        }}
        sx={{ width: 80, maxWidth: "100%", height: 24, fontSize: 12, fontWeight: 700, color: "text.primary",
          border: 1, borderColor: "divider", borderRadius: 0.5,
          "& input": { pl: 0.25, pr: 0.5, py: 0, minWidth: 0 }, "&:hover": { borderColor: "text.secondary" },
          "&:focus-within": { borderColor: "primary.main", outline: "1px solid", outlineColor: "primary.main" } }}
      />}
    />
  </Box>;
}
