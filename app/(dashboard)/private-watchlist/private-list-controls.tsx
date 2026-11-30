"use client";

import { useActionState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import type { PrivateSavedList } from "@/src/modules/watchlist/server/member-watchlists/private-watchlist-lists";
import type { MembershipActionState } from "../../admin/journal/memberships/membership-form";

export function PrivateListSelector({ lists, selectedId }: { lists: readonly PrivateSavedList[]; selectedId: string }) {
  return <Stack component="nav" aria-label="Your watchlists" direction="row" useFlexGap spacing={1} sx={{ flexWrap: "wrap" }}>
    {lists.map(list => <Button key={list.id} href={`/private-watchlist?list=${encodeURIComponent(list.id)}`}
      aria-current={list.id === selectedId ? "page" : undefined} variant={list.id === selectedId ? "contained" : "outlined"}
      size="small" sx={{ maxWidth: "100%", overflowWrap: "anywhere" }}>{list.name}</Button>)}
  </Stack>;
}

/** Dedicated compact list form; does not change shared membership UI. */
export function PrivateListForm({ action, label, children, danger = false, confirmMessage }: {
  action: (previous: MembershipActionState, form: FormData) => Promise<MembershipActionState>;
  label: string; children?: ReactNode; danger?: boolean; confirmMessage?: string;
}) {
  const router = useRouter();
  const [state, submit, pending] = useActionState(async (previous: MembershipActionState, form: FormData) => {
    const result = await action(previous, form);
    if (!result.error) {
      if (result.redirectTo?.startsWith("/private-watchlist")) router.replace(result.redirectTo);
      router.refresh();
    }
    return result;
  }, { error: null, success: null } as MembershipActionState);
  return <Stack component="form" action={submit} spacing={1} onSubmit={event => {
    if (confirmMessage && !window.confirm(confirmMessage)) event.preventDefault();
  }} onReset={event => event.preventDefault()}>
    <Box component="fieldset" disabled={pending} sx={{ border: 0, p: 0, m: 0, minWidth: 0, display: "flex", flexWrap: "wrap", gap: 1, alignItems: "center" }}>
      {children}
      <Button type="submit" variant={danger ? "outlined" : "contained"} color={danger ? "error" : "primary"} disabled={pending}>
        {pending ? "Saving…" : label}
      </Button>
    </Box>
    {state.error ? <Alert severity="error">{state.error}</Alert> : null}
    {state.success ? <Alert severity="success" role="status">{state.success}</Alert> : null}
    {state.upgradeHref ? <Button href={state.upgradeHref} variant="outlined" sx={{ alignSelf: "flex-start" }}>View plans</Button> : null}
  </Stack>;
}
