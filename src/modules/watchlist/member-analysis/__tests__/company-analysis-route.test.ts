// @vitest-environment node
import { randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, expect, it, vi } from "vitest";
import { GET, PATCH, POST } from "@/app/api/company-details/[symbol]/analysis/route";
import { openPristinePlatformTestDatabase } from "@/src/test/pristine-platform-test-database";
import { removePlatformDatabaseTestFixture } from "@/src/test/platform-database-fixture";
import { PlatformDiscordSignInService } from "@/src/modules/platform/server/authentication/platform-discord-sign-in-service";
import { platformAuthCookieName } from "@/src/modules/platform/server/authentication/platform-auth-cookies";
import { TRADERLINK_PLATFORM_SESSION_COOKIE } from "@/src/modules/platform/server/authentication/platform-session-service";
import { JOURNAL_MUTATION_REQUEST_HEADER } from "@/src/modules/platform/contracts/journal-request-security";

const origin = "https://company.example",
  ctx = { params: Promise.resolve({ symbol: "offl" }) };
function request(method: string, token: string, body?: object, allow = true) {
  const headers = new Headers({
    host: "company.example",
    origin,
    "sec-fetch-site": "same-origin",
    cookie: platformAuthCookieName(TRADERLINK_PLATFORM_SESSION_COOKIE) + "=" + token,
  });
  if (allow) headers.set(JOURNAL_MUTATION_REQUEST_HEADER, "1");
  return new Request(origin + "/api/company-details/offl/analysis", {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
}
afterEach(() => vi.unstubAllEnvs());
it("queues an authenticated off-list request, recovers it on reload, and independently changes the two switches", async () => {
  const root = mkdtempSync(join(tmpdir(), "company-analysis-route-"));
  try {
    const databasePath = join(root, "store.sqlite");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("TRADERLINK_PLATFORM_STORAGE_BACKEND", "sqlite_single_node");
    vi.stubEnv("TRADERLINK_PLATFORM_PUBLIC_ORIGIN", origin);
    vi.stubEnv("TRADERLINK_PLATFORM_DB_PATH", databasePath);
    vi.stubEnv("DISCORD_GUILD_ID", "100000000000000000");
    vi.stubEnv("TRADERSLINK_PREMIUM_DISCORD_ROLE_ID", "200000000000000000");
    const db = openPristinePlatformTestDatabase({ mode: "initializer", databasePath });
    let token: string;
    try {
      const signIn = new PlatformDiscordSignInService(db);
      const owner = signIn.signIn(
        {
          authSubject: "300000000000000001",
          username: "Synthetic",
          globalDisplayName: "Synthetic",
          avatarHash: null,
          guildId: "100000000000000000",
          roleIds: ["200000000000000000"],
          guildOwner: false,
          joinedAtUtc: null,
        },
        { deferDemoActivation: true },
      );
      token = owner.session.token;
      vi.stubEnv("TRADERLINK_MARKET_TOOLS_REVIEW_USER_IDS", owner.userId + "," + randomUUID());
    } finally {
      db.close();
    }
    expect((await GET(request("GET", "absent"), ctx)).status).toBe(401);
    const input = { requestId: randomUUID() };
    expect((await POST(request("POST", token, input, false), ctx)).status).toBe(403);
    expect((await POST(request("POST", token, { ...input, userId: "spoof" }), ctx)).status).toBe(400);
    const a = await POST(request("POST", token, input), ctx);
    expect(a.status).toBe(202);
    const first = await a.json();
    expect(first).toMatchObject({ symbol: "OFFL", analysis: null, job: { status: "queued" } });
    expect((await (await POST(request("POST", token, input), ctx)).json()).job.id).toBe(first.job.id);
    expect((await (await GET(request("GET", token), ctx)).json()).job.id).toBe(first.job.id);
    for (const patch of [
      { aboveFarthestTarget: true },
      { belowLowestPullback: true },
      { aboveFarthestTarget: false },
    ]) {
      const res = await PATCH(request("PATCH", token, patch), ctx);
      expect(res.status).toBe(200);
      expect((await res.json()).preferences).toMatchObject(patch);
    }
    expect((await (await GET(request("GET", token), ctx)).json()).preferences).toEqual({
      aboveFarthestTarget: false,
      belowLowestPullback: true,
    });
  } finally {
    await removePlatformDatabaseTestFixture(root);
  }
});
