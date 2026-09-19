import { createUser, getUser, postEvent, type EventType } from "../services/api";

const STORAGE_KEY = "campusAssistantDashboardUserId";

let cachedUserId: string | null = null;
let pendingUserId: Promise<string> | null = null;

async function createFreshDashboardUser(): Promise<string> {
  const user = await createUser("Dashboard Web");
  try {
    localStorage.setItem(STORAGE_KEY, user.id);
  } catch {
    // per-viewer convenience only; a lost id just means a new one next time
  }
  cachedUserId = user.id;
  return user.id;
}

export async function getOrCreateDashboardUserId(): Promise<string> {
  if (cachedUserId) return cachedUserId;
  if (pendingUserId) return pendingUserId;

  pendingUserId = (async () => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(STORAGE_KEY);
    } catch {
      stored = null;
    }

    if (stored) {
      // The id in localStorage may no longer exist server-side (e.g. the
      // database was reset). Validate it once per session instead of
      // trusting it forever, otherwise every call silently 404s from then on.
      const stillExists = await getUser(stored)
        .then(() => true)
        .catch(() => false);
      if (stillExists) {
        cachedUserId = stored;
        return stored;
      }
    }

    return createFreshDashboardUser();
  })();

  return pendingUserId;
}

type LogEventInput = {
  eventType: EventType;
  poiId?: number | null;
  reason?: string | null;
  lat?: number | null;
  lon?: number | null;
};

function postEventAs(userId: string, input: LogEventInput) {
  return postEvent({
    user_id: userId,
    event_type: input.eventType,
    poi_id: input.poiId ?? null,
    reason: input.reason ?? null,
    lat: input.lat ?? null,
    lon: input.lon ?? null,
  });
}

/** Fire-and-forget: logging must never break the dashboard UI. */
export function logEvent(input: LogEventInput): void {
  getOrCreateDashboardUserId()
    .then((userId) =>
      postEventAs(userId, input).catch((err) => {
        // The cached id was valid at session start but no longer is (e.g. the
        // database was reset mid-session): recover once instead of dropping
        // every event silently from now on.
        if (!String(err?.message).includes("404")) throw err;
        return createFreshDashboardUser().then((freshId) => postEventAs(freshId, input));
      })
    )
    .catch((err) => console.warn("Failed to log event:", err));
}
