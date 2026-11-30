import "server-only";

import type Database from "better-sqlite3";
import { isCanonicalUuidV4 } from "@/src/modules/platform/server/database/platform-migration-contract";
import { withReadonlyPlatformDatabase } from "@/src/modules/platform/server/database/open-readonly-platform-database";
import type { AnalysisRecipient } from "./company-analysis-repository";

export const COMPANY_ANALYSIS_OWNER_USER_IDS = "TRADERLINK_COMPANY_ANALYSIS_OWNER_USER_IDS";

function isListedCompanyAnalysisOwner(userId: string): boolean {
  const ids = process.env[COMPANY_ANALYSIS_OWNER_USER_IDS]?.split(",").map((id) => id.trim()) ?? [];
  return ids.length === 2 && ids.every(isCanonicalUuidV4) && ids[0] !== ids[1] && ids.includes(userId);
}

export function companyAnalysisOwner(db: Database.Database, who: AnalysisRecipient): boolean {
  return isListedCompanyAnalysisOwner(who.userId) && !!db.prepare(
    `SELECT 1 FROM platform_workspace_memberships m
     JOIN platform_users u ON m.user_id=u.user_id
     JOIN platform_workspaces w ON m.workspace_id=w.workspace_id
     WHERE m.user_id=? AND m.workspace_id=? AND m.status='active' AND u.status='active' AND w.status='active'`,
  ).get(who.userId, who.workspaceId);
}

export function canAccessCompanyAnalysis(who: AnalysisRecipient): boolean {
  if (!isListedCompanyAnalysisOwner(who.userId)) return false;
  try {
    return withReadonlyPlatformDatabase({}, (db) => companyAnalysisOwner(db, who));
  } catch {
    return false;
  }
}
