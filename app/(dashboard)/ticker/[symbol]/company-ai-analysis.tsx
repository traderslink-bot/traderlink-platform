"use client";

import { useEffect, useRef, useState } from "react";
import { Alert, Button, CircularProgress, FormControlLabel, Stack, Switch, Typography } from "@mui/material";
import { TradersLinkAiReadCard } from "@/app/watchlist/live-watchlist-client";
import { PremiumAnalysisCard } from "@/app/watchlist/premium-analysis-card";
import type { CompanyAnalysisSnapshot as Snapshot } from "@/src/modules/watchlist/member-analysis/company-analysis-contract";
import { JOURNAL_MUTATION_REQUEST_HEADER } from "@/src/modules/platform/contracts/journal-request-security";

const triggers = [
  ["aboveFarthestTarget", "Above the farthest potential target"],
  ["belowLowestPullback", "Below the lowest pullback"],
] as const;

async function readSnapshot(url: string, symbol: string, init?: RequestInit): Promise<Snapshot | null> {
  const response = await fetch(url, { ...init, cache: "no-store" });
  if ([401, 403, 404].includes(response.status)) return null;
  if (!response.ok) throw Error("analysis_unavailable");
  const snapshot = await response.json() as Snapshot;
  if (snapshot.symbol !== symbol) throw Error("analysis_unavailable");
  return snapshot.capabilities.read ? snapshot : null;
}

export function CompanyAiAnalysis({ symbol }: { symbol: string }) {
  const url = `/api/company-details/${encodeURIComponent(symbol)}/analysis`;
  const [snapshot, setSnapshot] = useState<Snapshot | null>();
  const [error, setError] = useState("");
  const [mutationError, setMutationError] = useState("");
  const [retry, setRetry] = useState(0);
  const [pending, setPending] = useState<"POST" | "PATCH" | null>(null);
  const requestId = useRef<string | null>(null);
  const progress = snapshot?.job?.status === "queued" || snapshot?.job?.status === "running";
  const unavailable = snapshot === null;

  useEffect(() => {
    if (pending || unavailable) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const read = async () => {
      try {
        const next = await readSnapshot(url, symbol, { signal: controller.signal });
        if (controller.signal.aborted) return;
        setSnapshot(next);
        setError("");
        if (next?.job?.status === "queued" || next?.job?.status === "running") timer = setTimeout(read, 5000);
      } catch {
        if (controller.signal.aborted) return;
        setError("Could not check analysis status.");
        if (progress) timer = setTimeout(read, 5000);
      }
    };
    if (progress) timer = setTimeout(read, 5000);
    else void read();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [url, symbol, progress, pending, retry, unavailable]);

  async function mutate(method: "POST" | "PATCH", body: object) {
    setPending(method);
    setMutationError("");
    try {
      const next = await readSnapshot(url, symbol, {
        method,
        headers: { "Content-Type": "application/json", [JOURNAL_MUTATION_REQUEST_HEADER]: "1" },
        body: JSON.stringify(body),
      });
      if (method === "POST") requestId.current = null;
      setSnapshot(next);
    } catch {
      setMutationError(method === "POST" ? "Could not confirm the analysis request. Try again." : "Could not save the trigger. Try again.");
    } finally {
      setPending(null);
    }
  }

  if (unavailable) return <Alert severity="info">AI Analysis is unavailable for this ticker.</Alert>;
  return <Stack spacing={1.5} sx={{ py: 1 }}>
    {error && <Alert severity="warning" action={error==="Could not check analysis status." ? <Button onClick={() => setRetry(n=>n+1)}>Retry</Button> : undefined}>{error}</Alert>}
    {mutationError && <Alert severity="warning">{mutationError}</Alert>}
    {!snapshot && !error && <Typography role="status">Loading AI analysis…</Typography>}
    {snapshot && <>
      <Button variant="contained" sx={{ alignSelf: "flex-start" }} disabled={!snapshot.capabilities.request || !!pending || progress}
        onClick={() => { requestId.current ??= crypto.randomUUID(); void mutate("POST", { requestId: requestId.current }); }}>
        Ask AI Analysis
      </Button>
      {(progress || pending==="POST") && <Stack direction="row" sx={{ alignItems: "center" }} spacing={1} role="status">
        <CircularProgress size={16} aria-hidden="true"/>
        <Typography variant="body2">Analysis in progress. This can take a few minutes. You can leave and we’ll notify you when it’s ready.</Typography>
      </Stack>}
      {snapshot.job?.status==="failed" && !pending && <Alert severity="warning">The analysis didn’t complete. You can try again.</Alert>}
      <Stack role="group" aria-label="Automatic analysis">
        {triggers.map(([key,label]) => <FormControlLabel key={key} label={label}
          control={<Switch checked={snapshot.preferences[key]} disabled={!snapshot.capabilities[key] || !!pending}
            onChange={(_, checked) => void mutate("PATCH", { [key]: checked })}/>}/>)}
      </Stack>
      {snapshot.analysis?.kind === "full" && <TradersLinkAiReadCard card={snapshot.analysis.card}
        symbol={snapshot.analysis.display} livePrice={snapshot.analysis.display.livePrice}
        traderNotes={snapshot.analysis.display.traderNotes} dipBuyPlanVisible={snapshot.analysis.display.dipBuyPlanVisible}
        failureRecoveryVisible={snapshot.analysis.display.failureRecoveryVisible}
        historicalRows={snapshot.analysis.origin==="member"?[]:undefined}/>}
      {snapshot.analysis?.kind === "preview" && <PremiumAnalysisCard preview={snapshot.analysis.preview} symbol={symbol}
        premium={snapshot.analysis.premium} upgradeHref={snapshot.analysis.upgradeHref}/>}
      {!snapshot.analysis && !progress && <Typography variant="body2">No completed analysis yet.</Typography>}
    </>}
  </Stack>;
}
