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
import { readPlatformAdminStorageReport } from "@/src/modules/platform/server/administration/platform-admin-storage-report";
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
    storageReport: readPlatformAdminStorageReport(database.name),
  }));
  const system = state.system;
  const fileDetails = system.storage.fileDetails;
  const report = state.storageReport.status === "available" ? state.storageReport.report : null;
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

      <JournalAdminPanel title="Database space breakdown and history">
        <Stack spacing={2}>
          <Typography color="text.secondary" variant="body2">
            Detailed measurements come from an offline database snapshot, not a scan of the live application. Opening this page only reads an existing report.
          </Typography>
          {report ? (
            <>
              {report.freshness === "stale" ? <Alert severity="warning">The database snapshot is more than seven days old. The breakdown may no longer represent current storage.</Alert> : null}
              {report.latest.schemaSha256 !== system.schema.schemaDigest ? <Alert severity="info">This report describes a different database schema from the one currently in use.</Alert> : null}
              <Typography color="text.secondary" variant="caption">
                Snapshot: {formatAdminUtc(report.latest.snapshotCapturedAtUtc)} · Measured: {formatAdminUtc(report.latest.measuredAtUtc)}
              </Typography>
              <JournalAdminMetricGrid>
                <JournalAdminMetricCard caption="Database size at snapshot time" label="Snapshot size" value={formatAdminBytes(report.latest.databaseBytes)} />
                <JournalAdminMetricCard caption="Free pages SQLite can reuse; not necessarily recoverable disk space" label="Reusable database space" value={formatAdminBytes(report.latest.freelistBytes)} />
                <JournalAdminMetricCard caption="Tables, indexes and internal B-tree allocations" label="Allocated B-trees" value={formatAdminBytes(report.latest.btreeBytes)} />
                <JournalAdminMetricCard caption="Internal B-trees and other unattributed pages" label="Other space" value={formatAdminBytes(report.internalBytes + report.latest.unattributedBytes)} />
              </JournalAdminMetricGrid>
              <Typography variant="subtitle2">Largest tables and their indexes</Typography>
              <JournalAdminTable>
                <Table size="small">
                  <TableHead><TableRow><TableCell>Table</TableCell><TableCell align="right">Table size</TableCell><TableCell align="right">Indexes</TableCell><TableCell align="right">Total</TableCell></TableRow></TableHead>
                  <TableBody>
                    {report.tables.slice(0, 20).map(table => (
                      <TableRow key={table.name}>
                        <TableCell sx={{ overflowWrap: "anywhere" }}>{table.name}</TableCell>
                        <TableCell align="right">{formatAdminBytes(table.tableBytes)}</TableCell>
                        <TableCell align="right">{formatAdminBytes(table.indexBytes)}</TableCell>
                        <TableCell align="right">{formatAdminBytes(table.totalBytes)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </JournalAdminTable>
              <Typography color="text.secondary" variant="caption">Showing up to 20 of {formatAdminInteger(report.tables.length)} measured table groups, ordered by combined size. Index storage is included in the total.</Typography>
              <Box component="details">
                <Typography component="summary" sx={{ cursor: "pointer", fontWeight: 700, mb: 1 }}>Storage history ({formatAdminInteger(report.history.length)} snapshots)</Typography>
                <JournalAdminTable>
                  <Table size="small">
                    <TableHead><TableRow><TableCell>Snapshot date</TableCell><TableCell align="right">Database size</TableCell><TableCell align="right">Reusable space</TableCell></TableRow></TableHead>
                    <TableBody>
                      {[...report.history].reverse().map(sample => (
                        <TableRow key={sample.snapshotCapturedAtUtc}>
                          <TableCell>{formatAdminUtc(sample.snapshotCapturedAtUtc)}</TableCell>
                          <TableCell align="right">{formatAdminBytes(sample.databaseBytes)}</TableCell>
                          <TableCell align="right">{formatAdminBytes(sample.freelistBytes)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </JournalAdminTable>
              </Box>
            </>
          ) : (
            <Alert severity="info">{state.storageReport.status === "not_collected" ? "No detailed storage report is available yet. The current file sizes are shown above; this page does not start a database scan." : "The detailed storage report could not be read or validated. No unverified measurements are displayed."}</Alert>
          )}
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
