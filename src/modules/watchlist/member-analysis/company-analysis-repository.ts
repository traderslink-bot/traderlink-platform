import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import type { CompanyAnalysisPreferences } from "./company-analysis-contract";

export type AnalysisRecipient = { userId: string; workspaceId: string };
export type AnalysisListing = { symbol: string; activation: string };
export type MemberAnalysisJob = AnalysisListing & {
  id: string;
  status: "queued" | "running" | "succeeded" | "failed";
  created_at: number;
  dispatched_at: number | null;
  runtime_boot: string | null;
  finished_at: number | null;
  result_json: string | null;
};
type RecipientListing = AnalysisRecipient & AnalysisListing;
export type StoredPreferences = {
  user_id: string;
  workspace_id: string;
  above: number;
  below: number;
  previous_price: number | null;
  previous_at: number | null;
  basis: string | null;
};

export class CompanyAnalysisRepository {
  constructor(private readonly db: Database.Database) {}

  enqueue(who: RecipientListing, key: string, now: number): MemberAnalysisJob {
    return this.db
      .transaction(() => {
        const previous = this.db
          .prepare(
            `SELECT j.* FROM platform_member_analysis_requests r
        JOIN platform_member_analysis_jobs j ON j.id=r.job_id WHERE r.user_id=? AND r.workspace_id=? AND r.request_key=?`,
          )
          .get(who.userId, who.workspaceId, key) as MemberAnalysisJob | undefined;
        if (previous) {
          if (previous.symbol !== who.symbol || previous.activation !== who.activation)
            throw new Error("Request belongs to another listing.");
          return previous;
        }
        const active = this.db
          .prepare(
            `SELECT * FROM platform_member_analysis_jobs WHERE symbol=? AND activation=?
        AND status IN ('queued','running')`,
          )
          .get(who.symbol, who.activation) as MemberAnalysisJob | undefined;
        const id = active?.id ?? randomUUID();
        if (!active)
          this.db
            .prepare(
              `INSERT INTO platform_member_analysis_jobs(id,symbol,activation,status,created_at)
        VALUES(?,?,?,'queued',?)`,
            )
            .run(id, who.symbol, who.activation, now);
        this.db
          .prepare(
            `INSERT INTO platform_member_analysis_requests(user_id,workspace_id,request_key,job_id)
        VALUES(?,?,?,?)`,
          )
          .run(who.userId, who.workspaceId, key, id);
        return this.db
          .prepare("SELECT * FROM platform_member_analysis_jobs WHERE id=?")
          .get(id) as MemberAnalysisJob;
      })
      .immediate();
  }

  latest(who: RecipientListing, successfulOnly = false): MemberAnalysisJob | undefined {
    return this.db
      .prepare(
        `SELECT j.* FROM platform_member_analysis_jobs j WHERE j.symbol=? AND j.activation=?
      AND EXISTS(SELECT 1 FROM platform_member_analysis_requests r WHERE r.job_id=j.id AND r.user_id=? AND r.workspace_id=?)
      AND (?=0 OR j.status='succeeded') ORDER BY j.created_at DESC,j.rowid DESC LIMIT 1`,
      )
      .get(who.symbol, who.activation, who.userId, who.workspaceId, Number(successfulOnly)) as
      MemberAnalysisJob | undefined;
  }

  recipients(jobId: string): AnalysisRecipient[] {
    return this.db
      .prepare(
        `SELECT DISTINCT user_id AS userId,workspace_id AS workspaceId
      FROM platform_member_analysis_requests WHERE job_id=?`,
      )
      .all(jobId) as AnalysisRecipient[];
  }

  preferences(who: RecipientListing): StoredPreferences | undefined {
    return this.db
      .prepare(
        `SELECT * FROM platform_member_analysis_preferences
      WHERE user_id=? AND workspace_id=? AND symbol=? AND activation=?`,
      )
      .get(who.userId, who.workspaceId, who.symbol, who.activation) as StoredPreferences | undefined;
  }

  savePreferences(
    who: RecipientListing,
    patch: Partial<CompanyAnalysisPreferences>,
    baseline: { basis: string; price: number | null; at: number | null },
  ) {
    this.db
      .transaction(() => {
        const old = this.preferences(who);
        const retain = old && (old.above || old.below) && old.basis === baseline.basis;
        this.db
          .prepare(
            `INSERT INTO platform_member_analysis_preferences(user_id,workspace_id,symbol,activation,above,below,basis,previous_price,previous_at)
        VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id,workspace_id,symbol,activation) DO UPDATE SET
        above=excluded.above,below=excluded.below,basis=excluded.basis,previous_price=excluded.previous_price,previous_at=excluded.previous_at`,
          )
          .run(
            who.userId,
            who.workspaceId,
            who.symbol,
            who.activation,
            Number(patch.aboveFarthestTarget ?? Boolean(old?.above)),
            Number(patch.belowLowestPullback ?? Boolean(old?.below)),
            baseline.basis,
            retain ? old.previous_price : baseline.price,
            Math.max(old?.previous_at ?? 0, baseline.at ?? 0),
          );
      })
      .immediate();
  }

  subscribers(listing: AnalysisListing): StoredPreferences[] {
    return this.db
      .prepare(
        `SELECT * FROM platform_member_analysis_preferences WHERE symbol=? AND activation=?
      AND (above=1 OR below=1)`,
      )
      .all(listing.symbol, listing.activation) as StoredPreferences[];
  }

  advanceQuote(who: RecipientListing, basis: string, price: number, at: number) {
    this.db
      .prepare(
        `UPDATE platform_member_analysis_preferences SET basis=?,previous_price=?,previous_at=?
      WHERE user_id=? AND workspace_id=? AND symbol=? AND activation=? AND (previous_at IS NULL OR previous_at<?)`,
      )
      .run(basis, price, at, who.userId, who.workspaceId, who.symbol, who.activation, at);
  }
}
