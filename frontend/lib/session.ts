import { createUser, getUser, postEvent, type EventType } from "../services/api";

const STORAGE_KEY = "campusAssistantDashboardUserId";

let cachedUserId: string | null = null;
let pendingUserId: Promise<string> | null = null;

/**
 * Creates a new "Dashboard Web" user on the backend and stores its id in localStorage.
 * @returns the id of the new user
 */
async function createFreshDashboardUser(): Promise<string> {
  const user = await createUser("Dashboard Web");
  try {
    localStorage.setItem(STORAGE_KEY, user.id);
  } catch {}
  cachedUserId = user.id;
  return user.id;
}

/**
 * Returns the id of the dashboard user. Reuses the cached or stored id after checking that it still exists
 * on the backend, otherwise creates a new user. Concurrent calls share the same request.
 * @returns the user id
 */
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

/**
 * Sends an event to the backend on behalf of a user.
 * @param userId identifier of the user
 * @param input event data to save in the db
 * @returns http response
 */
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

/**
 * Logs an event without blocking the UI
 * If the user no longer exists (404) a new one is created and the request is retried once.
 * @param input event data to save in the db
 */
export function logEvent(input: LogEventInput): void {
  getOrCreateDashboardUserId()
    .then((userId) =>
      postEventAs(userId, input).catch((err) => {
        if (!String(err?.message).includes("404")) throw err;
        return createFreshDashboardUser().then((freshId) => postEventAs(freshId, input));
      })
    )
    .catch((err) => console.warn("Failed to log event:", err));
}
