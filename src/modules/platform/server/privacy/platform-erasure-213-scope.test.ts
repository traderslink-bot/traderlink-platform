import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import { expect, test } from "vitest";
import { PlatformUserRepository } from "../identity/platform-user-repository";
import { PlatformWorkspaceRepository } from "../identity/platform-workspace-repository";
import { platformMigrationManifest } from "../database/platform-migration-manifest";
import { runPlatformMigrations } from "../database/run-platform-migrations";
import { captureErasureClosure } from "./platform-erasure-closure";

const at="2026-11-30T04:00:00.000Z";
const tables=["platform_member_analysis_jobs","platform_member_analysis_requests","platform_member_analysis_preferences",
  "platform_private_watchlist_lists","platform_private_watchlist_list_tickers","platform_private_watchlist_list_preferences",
  "platform_private_watchlist_list_saves","platform_private_watchlist_list_events"] as const;

test("schema 213 erases all member-owned analysis and named-list rows without deleting another member's shared job",()=>{
  const db=new Database(":memory:");
  try {
    db.pragma("foreign_keys=ON");runPlatformMigrations(db,{manifest:platformMigrationManifest});
    const users=new PlatformUserRepository(db,{allowedAuthProviders:["email"]});
    const workspaces=new PlatformWorkspaceRepository(db);
    const target=randomUUID(),other=randomUUID(),targetWorkspace=randomUUID(),otherWorkspace=randomUUID();
    for(const [user,workspace,subject] of [[target,targetWorkspace,"target"],[other,otherWorkspace,"other"]] as const){
      users.createUser({userId:user,authProvider:"email",authSubject:subject,displayName:subject,createdAtUtc:at,updatedAtUtc:at});
      workspaces.createWorkspaceWithOwner({workspaceId:workspace,ownerUserId:user,displayName:subject,defaultTradingTimezone:"America/Toronto",createdAtUtc:at});
    }
    db.prepare("INSERT INTO platform_private_watchlist_entries VALUES (?,?,'active',?,?)").run(target,"TEST",at,at);
    db.prepare("INSERT INTO platform_private_watchlist_lists VALUES (?,?,?,'target','main',?,?,NULL)").run(target,target,"Target",at,at);
    db.prepare("INSERT INTO platform_private_watchlist_list_tickers VALUES (?,?,? ,NULL,'active',?,?,0,'note')").run(target,target,"TEST",at,at);
    db.prepare("INSERT INTO platform_private_watchlist_list_preferences VALUES (?,?,?)").run(target,target,at);
    db.prepare("INSERT INTO platform_private_watchlist_list_saves VALUES (?,?,?,?,NULL,NULL,?)").run(target,randomUUID(),target,"TEST",at);
    db.prepare("INSERT INTO platform_private_watchlist_list_events(user_id,list_id,kind,symbol,instrument_id,created_at_utc) VALUES (?,?,'ticker_removed','TEST',NULL,?)").run(target,target,at);
    const job=randomUUID();db.prepare("INSERT INTO platform_member_analysis_jobs(id,symbol,activation,status,created_at) VALUES (?,'TEST','regular','succeeded',1)").run(job);
    const request=db.prepare("INSERT INTO platform_member_analysis_requests VALUES (?,?,?,?)");
    request.run(target,targetWorkspace,"target",job);request.run(other,otherWorkspace,"other",job);
    db.prepare("INSERT INTO platform_member_analysis_preferences(user_id,workspace_id,symbol,activation,above,below) VALUES (?,?,'TEST','regular',1,0)").run(target,targetWorkspace);

    const roots=[...tables.flatMap(table=>["user_id","workspace_id"].filter(column=>
      (db.prepare(`PRAGMA table_info(${table})`).all() as {name:string}[]).some(row=>row.name===column)).map(column=>({table,column,
        value:column==="user_id"?target:targetWorkspace,workspaceId:targetWorkspace})))];
    db.transaction(()=>{db.pragma("defer_foreign_keys=ON");const closure=captureErasureClosure(db,roots);
      try{closure.deleteRows();}finally{closure.dispose();}}).immediate();
    for(const table of tables.filter(table=>table!=="platform_member_analysis_jobs"))
      expect(db.prepare(`SELECT 1 FROM ${table} WHERE user_id=?`).get(target)).toBeUndefined();
    expect(db.prepare("SELECT 1 FROM platform_member_analysis_jobs WHERE id=?").get(job)).toBeTruthy();
    expect(db.prepare("SELECT 1 FROM platform_member_analysis_requests WHERE user_id=?").get(other)).toBeTruthy();
    expect(db.pragma("foreign_key_check")).toEqual([]);
  } finally { db.close(); }
},20_000);
