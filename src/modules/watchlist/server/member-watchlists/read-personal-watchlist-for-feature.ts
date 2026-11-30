import "server-only";

import { readPrivateWatchlistPilotPageIdentity } from "../access/private-watchlist-owner-pilot-access";
import { withReadonlyPlatformDatabase } from "@/src/modules/platform/server/database/open-readonly-platform-database";
import { PrivateWatchlistListRepository } from "./private-watchlist-lists";

/** Server component adapter for displaying the viewer's selected list on another dashboard feature. */
export async function readPersonalWatchlistForFeature(listId: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u.test(listId)) return null;
  const identity = await readPrivateWatchlistPilotPageIdentity();
  if (!identity) return null;
  return withReadonlyPlatformDatabase({}, database =>
    new PrivateWatchlistListRepository(database).readDisplayList(identity.scope.userId, listId, new Date().toISOString()));
}
