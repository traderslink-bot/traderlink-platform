import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import type { Metadata } from "next";

import { createJournalAdminReadContext } from "@/src/modules/journal/server/administration/journal-admin-read-helpers";
import { PlatformAdminSystemService } from "@/src/modules/platform/server/administration/platform-admin-system-service";
import { PlatformDashboardMemberAccessRepository } from "@/src/modules/platform/server/authentication/platform-dashboard-member-access-repository";
import { withJournalAdminPageDatabase } from "@/src/modules/platform/server/administration/require-journal-admin-page";
import {
  JournalAdminMetricCard,
  JournalAdminMetricGrid,
  JournalAdminPage,
  JournalAdminPageHeader,
  JournalAdminPanel,
  JournalAdminStatus,
  JournalAdminTable,
  formatAdminBytes,
  formatAdminDuration,
  formatAdminInteger,
  formatAdminUtc,
} from "../journal-admin-ui";
import { DashboardMemberAccessControl } from "./dashboard-member-access-control";

export const metadata: Metadata = { title: "System diagnostics | Journal Administration" };
export const dynamic = "force-dynamic";

function formatOperationalDetails(counts: Readonly<Record<string, number>>): string {
  const details: string[] = [];
  if (counts.http_status !== undefined) details.push(`HTTP ${counts.http_status}`);
  if (counts.provider_code !== undefined) {
    const providerCode = counts.provider_code_negative === 1
      ? -counts.provider_code
      : counts.provider_code;
    details.push(`Provider ${providerCode}`);
  }
  return details.length > 0 ? details.join(" · ") : "—";
}

export default async function JournalAdminSystemPage() {
  const state = await withJournalAdminPageDatabase((database, scope) => Object.freeze({
    system: new PlatformAdminSystemService(createJournalAdminReadContext({ database, scope })).read(),
    dashboardMemberAccess: new PlatformDashboardMemberAccessRepository(database).read(),
  }));
  const system = state.system;
  const fileDetails = system.storage.fileDetails;
  return (
    <JournalAdminPage>
      <JournalAdminPageHeader
        description="Understand how much storage the app uses, what needs attention, and whether its core services are configured correctly."
        eyebrow="Owner administration"
        title="System diagnostics"
      />

      <JournalAdminPanel title="Database and storage">
        <Stack spacing={2}>
          <Typography color="text.secondary" variant="body2">
            These are the current file and storage measurements. The database stores application data, while the volume also holds other files, including recovery copies. The write-ahead log (WAL) is a separate SQLite file used to record recent changes.
          </Typography>
          <JournalAdminMetricGrid>
            <JournalAdminMetricCard caption="Main SQLite file, including indexes and unused pages" label="Database size" value={formatAdminBytes(system.storage.databaseBytes)} />
            <JournalAdminMetricCard caption="Recent database changes recorded separately" label="Write-ahead log" value={formatAdminBytes(system.storage.walBytes)} />
            <JournalAdminMetricCard caption="Total filesystem capacity" label="Storage capacity" value={formatAdminBytes(system.storage.volumeTotalBytes)} />
            <JournalAdminMetricCard caption="Space available to the application" label="Available storage" value={formatAdminBytes(system.storage.volumeFreeBytes)} />
          </JournalAdminMetricGrid>
          {system.storage.note ? <Alert severity="info">{system.storage.note}</Alert> : null}
          {fileDetails ? (
            <Box component="details">
              <Typography component="summary" sx={{ cursor: "pointer", fontWeight: 700, mb: 1 }}>Show storage file details</Typography>
              <JournalAdminMetricGrid>
                <JournalAdminMetricCard caption="Disk blocks allocated to the main database file" label="Database allocated" value={formatAdminBytes(fileDetails.databaseAllocatedBytes)} />
                <JournalAdminMetricCard caption="Disk blocks allocated to the write-ahead log" label="WAL allocated" value={formatAdminBytes(fileDetails.walAllocatedBytes)} />
                <JournalAdminMetricCard caption="SQLite shared-memory sidecar" label="Shared memory file" value={formatAdminBytes(fileDetails.shmBytes)} />
                <JournalAdminMetricCard caption="SQLite rollback journal, if present" label="Rollback journal" value={formatAdminBytes(fileDetails.journalBytes)} />
                <JournalAdminMetricCard caption="All used space on the database filesystem, not just SQLite" label="Filesystem used" value={formatAdminBytes(fileDetails.volumeUsedBytes)} />
              </JournalAdminMetricGrid>
              <Typography color="text.secondary" variant="body2" sx={{ mt: 1.5 }}>
                The apparent file size can differ from allocated disk space. The filesystem total also includes files outside the database. Measurements are approximate observations, not an atomic database snapshot.
              </Typography>
              <Typography color="text.secondary" variant="caption">Measured: {formatAdminUtc(fileDetails.measuredAtUtc)}</Typography>
            </Box>
          ) : null}
          <Typography color="text.secondary" variant="caption">
            File sizes do not identify which tables consume the space. This overview does not run a table-size scan or create a database backup.
          </Typography>
        </Stack>
      </JournalAdminPanel>

      <JournalAdminPanel title="Needs attention">
        {system.unresolvedOperationalFailureCount > 0 ? (
          <Alert severity="warning">{formatAdminInteger(system.unresolvedOperationalFailureCount)} recorded operational failures need review. See recent operational activity below for details.</Alert>
        ) : (
          <Alert severity="success">No unresolved operational failure is recorded.</Alert>
        )}
        <Typography color="text.secondary" variant="body2" sx={{ mt: 1.5 }}>
          This summarizes recorded failures, not a complete live availability or deployment test.
        </Typography>
      </JournalAdminPanel>

      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr" } }}>
        <JournalAdminPanel title="Application and database version">
          <Stack spacing={1.25} sx={{
            "& > :not(:last-child)": { borderBottom: 1, borderColor: "divider", pb: 1.25 },
          }}>
            <Box>
              <Typography color="text.secondary" variant="caption">Environment</Typography>
              <Typography sx={{ fontWeight: 700, textTransform: "capitalize" }}>{system.application.environment}</Typography>
            </Box>
            <Box>
              <Typography color="text.secondary" variant="caption">Reported application version</Typography>
              <Typography sx={{ fontWeight: 700, overflowWrap: "anywhere" }}>{system.application.version ?? "Not available"}</Typography>
            </Box>
            <Box>
              <Typography color="text.secondary" variant="caption">Applied database migrations</Typography>
              <Typography sx={{ fontWeight: 700 }}>{formatAdminInteger(system.schema.migrationCount)}</Typography>
              <Typography color="text.secondary" variant="body2">A migration is a recorded change to the database structure or data.</Typography>
            </Box>
            <Box>
              <Typography color="text.secondary" variant="caption">Most recent applied migration</Typography>
              <Typography sx={{ overflowWrap: "anywhere" }}>{system.schema.latestMigrationId ?? "Not available"}</Typography>
            </Box>
          </Stack>
        </JournalAdminPanel>
        <JournalAdminPanel title="Login configuration">
          <Stack spacing={1.25} sx={{
            "& > :not(:last-child)": { borderBottom: 1, borderColor: "divider", pb: 1.25 },
          }}>
            <Stack direction="row" spacing={1} sx={{ justifyContent: "space-between", alignItems: "center" }}><Typography>Discord server configured</Typography><JournalAdminStatus state={system.discord.guildConfigured ? "active" : "unavailable"} /></Stack>
            <Stack direction="row" spacing={1} sx={{ justifyContent: "space-between", alignItems: "center" }}><Typography>Discord application configured</Typography><JournalAdminStatus state={system.discord.applicationConfigured ? "active" : "unavailable"} /></Stack>
            <Stack direction="row" spacing={1} sx={{ justifyContent: "space-between", alignItems: "center" }}><Typography>Discord private credential present</Typography><JournalAdminStatus state={system.discord.clientSecretConfigured ? "active" : "unavailable"} /></Stack>
            <Stack direction="row" spacing={1} sx={{ justifyContent: "space-between", alignItems: "center" }}><Typography>Required Discord settings</Typography><JournalAdminStatus state={system.discord.publicLoginReady ? "ready" : "not_ready"} /></Stack>
            <Typography color="text.secondary" variant="body2">These checks confirm that required settings are present. They do not perform a live sign-in test.</Typography>
          </Stack>
        </JournalAdminPanel>
      </Box>

      <JournalAdminPanel title="Trade journal imports">
        <Stack spacing={2}>
          <Typography color="text.secondary" variant="body2">See whether trade imports are progressing normally or waiting for a member to confirm information.</Typography>
          <JournalAdminMetricGrid>
            <JournalAdminMetricCard caption="Imports currently being processed" label="Processing" value={formatAdminInteger(system.processing.machineProcessingCount)} />
            <JournalAdminMetricCard caption="Imports waiting for member input" label="Waiting for members" value={formatAdminInteger(system.processing.userWaitingCount)} />
            <JournalAdminMetricCard caption="Typical time for recent completed imports" label="Median import time" value={formatAdminDuration(system.processing.completedDurationP50Ms)} />
            <JournalAdminMetricCard caption="95% of measured recent imports finished within this time" label="95th percentile" value={formatAdminDuration(system.processing.completedDurationP95Ms)} />
          </JournalAdminMetricGrid>
        </Stack>
      </JournalAdminPanel>

      <JournalAdminPanel title="Dashboard member access">
        <DashboardMemberAccessControl
          initialAllowAllDiscordMembers={state.dashboardMemberAccess.allowAllDiscordMembers}
        />
      </JournalAdminPanel>

      <JournalAdminPanel title="Recent operational activity">
        <Typography color="text.secondary" variant="body2" sx={{ mb: 2 }}>
          Technical records of application operations, including their results and timestamps. Expand this section when investigating a problem.
        </Typography>
        <Box component="details">
          <Typography component="summary" sx={{ cursor: "pointer", fontWeight: 700, mb: 1 }}>
            Show technical records ({formatAdminInteger(system.latestOperations.length)})
          </Typography>
          <JournalAdminTable>
          <Table size="small">
            <TableHead><TableRow><TableCell>Operation</TableCell><TableCell>State</TableCell><TableCell>Outcome</TableCell><TableCell>Details</TableCell><TableCell>Started</TableCell><TableCell>Completed</TableCell></TableRow></TableHead>
            <TableBody>
              {system.latestOperations.map((item) => (
                <TableRow key={item.operationRef}>
                  <TableCell sx={{ textTransform: "capitalize" }}>{item.kind.replaceAll("_", " ")}</TableCell>
                  <TableCell><JournalAdminStatus state={item.state} /></TableCell>
                  <TableCell sx={{ textTransform: "capitalize" }}>{item.outcomeCode.replaceAll("_", " ")}</TableCell>
                  <TableCell>{formatOperationalDetails(item.safeCounts)}</TableCell>
                  <TableCell>{formatAdminUtc(item.startedAtUtc)}</TableCell>
                  <TableCell>{formatAdminUtc(item.completedAtUtc)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </JournalAdminTable>
        </Box>
      </JournalAdminPanel>
    </JournalAdminPage>
  );
}
