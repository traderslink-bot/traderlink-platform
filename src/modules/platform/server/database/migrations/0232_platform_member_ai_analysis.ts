import type { PlatformMigration } from "../platform-migration-contract";

export const memberAiAnalysisMigration: PlatformMigration = Object.freeze({
  moduleNamespace: "platform",
  migrationId: "0232_platform_member_ai_analysis",
  executionOrder: 311,
  statements: Object.freeze([
    `CREATE TABLE platform_member_analysis_jobs (
      id TEXT PRIMARY KEY, symbol TEXT NOT NULL, activation TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('queued','running','succeeded','failed')),
      created_at INTEGER NOT NULL, dispatched_at INTEGER, runtime_boot TEXT, finished_at INTEGER, result_json TEXT
    ) STRICT;`,
    `CREATE UNIQUE INDEX platform_member_analysis_active ON platform_member_analysis_jobs(symbol,activation)
      WHERE status IN ('queued','running');`,
    `CREATE TABLE platform_member_analysis_requests (
      user_id TEXT NOT NULL REFERENCES platform_users(user_id) ON DELETE CASCADE,
      workspace_id TEXT NOT NULL REFERENCES platform_workspaces(workspace_id) ON DELETE CASCADE,
      request_key TEXT NOT NULL, job_id TEXT NOT NULL REFERENCES platform_member_analysis_jobs(id) ON DELETE CASCADE,
      PRIMARY KEY(user_id,workspace_id,request_key)
    ) STRICT;`,
    `CREATE INDEX platform_member_analysis_job_recipients ON platform_member_analysis_requests(job_id);`,
    `CREATE TABLE platform_member_analysis_preferences (
      user_id TEXT NOT NULL REFERENCES platform_users(user_id) ON DELETE CASCADE,
      workspace_id TEXT NOT NULL REFERENCES platform_workspaces(workspace_id) ON DELETE CASCADE,
      symbol TEXT NOT NULL, activation TEXT NOT NULL, above INTEGER NOT NULL CHECK(above IN (0,1)),
      below INTEGER NOT NULL CHECK(below IN (0,1)), basis TEXT, previous_price REAL, previous_at INTEGER,
      PRIMARY KEY(user_id,workspace_id,symbol,activation)
    ) STRICT;`,
    `CREATE INDEX platform_member_analysis_subscribed ON platform_member_analysis_preferences(symbol,activation)
      WHERE above=1 OR below=1;`,
  ]),
});
