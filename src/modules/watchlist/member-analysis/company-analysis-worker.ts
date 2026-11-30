import type Database from "better-sqlite3";
import { parseTradersLinkAiRead } from "@/src/lib/live-watchlist/traderslink-ai-read";
import { PlatformNotificationRepository } from "@/src/modules/platform/server/notifications/platform-notification-repository";
import type { WorkspaceRole } from "@/src/modules/platform/contracts/workspace-access-scope";
import { withPlatformWorkerDatabase } from "@/src/modules/platform/server/database/open-platform-database";
import { requestWatchlistRuntimeRaw } from "../server/runtime/watchlist-runtime-admin-client";
import { CompanyAnalysisRepository, type MemberAnalysisJob } from "./company-analysis-repository";
import { companyAnalysisOwner } from "./company-analysis-service";
import { companyAnalysisDestination } from "./company-analysis-contract";

type RemoteState = { boot: string; status: "unknown" | "running" | "failed" | "succeeded"; read?: unknown };
type Transport = (job: MemberAnalysisJob, start: boolean) => Promise<RemoteState | null>;
type WithDb = <T>(work: (db: Database.Database) => T) => T;
const transport: Transport = async (job, start) => {
  const r = await requestWatchlistRuntimeRaw({
    method: start ? "POST" : "GET",
    path: "/api/runtime/member-analysis?id=" + encodeURIComponent(job.id),
    timeoutMs: 10000,
    ...(start
      ? {
          body: JSON.stringify({
            symbol: job.symbol,
            activation: job.activation,
            boot: job.runtime_boot,
            dispatchedAt: job.dispatched_at,
          }),
        }
      : {}),
  });
  if (!r.ok) return null;
  let v: RemoteState;
  try {
    v = JSON.parse(r.body);
  } catch {
    return null;
  }
  return v && typeof v.boot === "string" && ["unknown", "running", "failed", "succeeded"].includes(v.status)
    ? v
    : null;
};

function settle(db: Database.Database, job: MemberAnalysisJob, result: unknown, now: number) {
  const read = result ? parseTradersLinkAiRead(JSON.stringify(result)) : null;
  const success =
    !!read && read.symbol === job.symbol && "generationId" in read && read.generationId === job.id;
  db.transaction(() => {
    const written = db
      .prepare(
        `UPDATE platform_member_analysis_jobs SET status=?,finished_at=?,result_json=?
      WHERE id=? AND status IN ('queued','running')`,
      )
      .run(success ? "succeeded" : "failed", now, success ? JSON.stringify(read) : null, job.id);
    if (!written.changes || !success) return;
    for (const who of new CompanyAnalysisRepository(db).recipients(job.id)) {
      if (!companyAnalysisOwner(db, who)) continue;
      const member = db
        .prepare(
          "SELECT role FROM platform_workspace_memberships WHERE user_id=? AND workspace_id=? AND status='active'",
        )
        .get(who.userId, who.workspaceId) as { role: WorkspaceRole } | undefined;
      if (!member) continue;
      new PlatformNotificationRepository(db).create({
        scope: { ...who, workspaceRole: member.role, allowedAccountIds: [], activeAccountId: null },
        journalAccountId: null,
        category: "ai_review",
        kind: "ai_review_ready",
        sourceEventKey: "company_analysis_" + job.id.replaceAll("-", ""),
        title: job.symbol + " analysis is ready",
        summary: "Open Company Details to view the analysis.",
        destinationPath: companyAnalysisDestination(job.symbol),
        occurredAtUtc: new Date(now).toISOString(),
        webPushDelivery: false,
        remoteDelivery: false,
      });
    }
  }).immediate();
}

export async function runCompanyAnalysisJob(
  withDb: WithDb = withPlatformWorkerDatabase,
  remote: Transport = transport,
  now = Date.now,
) {
  const job = withDb(
    (db) =>
      db
        .prepare(
          `SELECT * FROM platform_member_analysis_jobs WHERE status IN ('queued','running')
    ORDER BY CASE status WHEN 'running' THEN 0 ELSE 1 END,created_at,rowid LIMIT 1`,
        )
        .get() as MemberAnalysisJob | undefined,
  );
  if (!job) return;
  const admitted = () =>
    withDb((db) =>
      new CompanyAnalysisRepository(db).recipients(job.id).some((w) => companyAnalysisOwner(db, w)),
    );
  if (!admitted()) {
    withDb((db) => settle(db, job, null, now()));
    return;
  }
  const state = await remote(job, false);
  // A lost HTTP acknowledgement is recoverable as long as the same Runtime process holds the request.
  if (!state) {
    if (now() - (job.dispatched_at ?? job.created_at) > 30 * 60_000)
      withDb((db) => settle(db, job, null, now()));
    return;
  }
  if (job.runtime_boot && job.runtime_boot !== state.boot) {
    withDb((db) => settle(db, job, null, now()));
    return;
  }
  if (state.status === "failed" || state.status === "succeeded") {
    withDb((db) => settle(db, job, state.status === "succeeded" ? state.read : null, now()));
    return;
  }
  if (state.status === "running") {
    if (job.dispatched_at !== null && now() - job.dispatched_at > 30 * 60_000)
      withDb((db) => settle(db, job, null, now()));
    return;
  }
  if (job.dispatched_at !== null && now() - job.dispatched_at > 5 * 60_000) {
    withDb((db) => settle(db, job, null, now()));
    return;
  }
  if (job.status === "queued") {
    const at = now(),
      changed = withDb(
        (db) =>
          db
            .prepare(
              `UPDATE platform_member_analysis_jobs SET status='running',runtime_boot=?,dispatched_at=?
      WHERE id=? AND status='queued'`,
            )
            .run(state.boot, at, job.id).changes,
      );
    if (!changed) return;
    job.runtime_boot = state.boot;
    job.dispatched_at = at;
  }
  if (admitted()) await remote(job, true);
}
