import type { Metadata } from "next";
import Typography from "@mui/material/Typography";
import { DashboardPage } from "@/app/dashboard-template";
import { calendarBounds, earningsToday } from "@/src/modules/earnings/calendar.mjs";
import { requireTraderLinkPlatformPageIdentity } from "@/src/modules/platform/server/authentication/require-platform-request-scope";
import { EarningsCalendar } from "./earnings-calendar";

export const metadata: Metadata = { title: "Earnings Calendar | TraderLink Platform" };
export const dynamic = "force-dynamic";

export default async function EarningsPage() {
  await requireTraderLinkPlatformPageIdentity();
  const now = new Date();
  return (
    <DashboardPage>
      <Typography component="h1" variant="h1">Earnings Calendar</Typography>
      <EarningsCalendar today={earningsToday(now)} bounds={calendarBounds(now)} />
    </DashboardPage>
  );
}
