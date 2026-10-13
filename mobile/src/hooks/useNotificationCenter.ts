import { useCallback, useEffect, useRef, useState } from "react";
import { getNextCalendarEvent, Geofence, NextCalendarEvent, POI } from "../services/api";
import { getCurrentLocation, protectLocation, type Coords } from "../services/location";
import { loadCache } from "../lib/offlineCache";
import { isOpenNow } from "../lib/openNow";
import { haversineMeters } from "../lib/geo";
import { isInsideGeofence } from "../lib/geofence";
import { calendarNotificationDue } from "../lib/lateness";
import { getPreferredCategory, getSavedUser, logEvent } from "../services/user";
import { registerNotificationTrigger } from "../services/notificationTrigger";


/**
 * Centralized foreground notification center module.
 * Periodically monitors the user's location to evaluate three independent conditions:
 * proximity to preferred, open points of interest (POIs), calendar event reminders
 * at specified step intervals, and geofence boundary transitions (entry and exit).
 * Discovered notifications are appended to a sequential queue featuring timed auto-dismissal.
 */


const POI_CACHE_KEY = "pois";
const GEOFENCE_CACHE_KEY = "geofences";
const TICK_INTERVAL_MS = 10000; // lower (e.g. 20000) to speed up manual testing
const PROXIMITY_RADIUS_M = 1000;
const AUTO_DISMISS_MS = 8000;

export type AppNotification =
  | { kind: "proximity"; poi: POI; distance: number }
  | {
      kind: "calendar";
      event: NextCalendarEvent;
      minutesLeft: number;
      distance: number | null;
      late: boolean;
      walkMinutes: number | null;
    }
  | { kind: "geofence"; geofence: Geofence; transition: "enter" | "exit" };

  /**
 * Main hook orchestrating the notification polling cycle, managing
 * the presentation queue, and exposing the active notification dismissal handler.
 */
export function useNotificationCenter() {
  const [queue, setQueue] = useState<AppNotification[]>([]);
  const proximityNotified = useRef<Set<number>>(new Set());
  const calendarNotified = useRef<Set<string>>(new Set());
  const insideGeofences = useRef<Set<number> | null>(null);

  const enqueue = useCallback((n: AppNotification) => {
    setQueue((q) => [...q, n]);
  }, []);


  /**
  * Evaluates proximity to open POIs matching the user's preferred category
  * that haven't been notified yet, computing distance via the Haversine formula.
  */

  const checkProximity = useCallback(
    async (lat: number, lon: number, reported: Coords) => {
      const preferredCategory = await getPreferredCategory();
      if (!preferredCategory) return;

      const cached = await loadCache<POI[]>(POI_CACHE_KEY);
      if (!cached || cached.data.length === 0) return;

      const nearest = cached.data
        .filter(
          (p) =>
            p.category === preferredCategory &&
            isOpenNow(p.hours) &&
            !proximityNotified.current.has(p.id)
        )
        .map((p) => ({ poi: p, distance: haversineMeters(lat, lon, p.lat, p.lon) }))
        .filter((c) => c.distance <= PROXIMITY_RADIUS_M)
        .sort((a, b) => a.distance - b.distance)[0];

      if (!nearest) return;

      proximityNotified.current.add(nearest.poi.id);
      enqueue({ kind: "proximity", poi: nearest.poi, distance: nearest.distance });
      logEvent({
        eventType: "notification_sent",
        poiId: nearest.poi.id,
        lat: reported.lat,
        lon: reported.lon,
      });
    },
    [enqueue]
  );

  /**
   * Checks the next calendar event and enqueues a reminder when a threshold (30, 15, 10, 5 minutes) is crossed,
   * and a late alert when the walking time to the venue is longer than the time left. The distance is computed
   * only if the event has a venue; the decision is taken by calendarNotificationDue.
   */
  const checkCalendarReminder = useCallback(
    async (lat: number, lon: number, reported: Coords) => {
      const user = await getSavedUser();
      if (!user) return;

      const next = await getNextCalendarEvent(user.id);
      if (!next) return;

      const minutesLeft = (new Date(next.start_time).getTime() - Date.now()) / 60000;
      const distance =
        next.lat != null && next.lon != null ? haversineMeters(lat, lon, next.lat, next.lon) : null;

      const due = calendarNotificationDue(next.id, minutesLeft, distance, calendarNotified.current);
      if (!due) return;

      enqueue({
        kind: "calendar",
        event: next,
        minutesLeft: Math.ceil(minutesLeft),
        distance,
        late: due.late,
        walkMinutes: due.walkMinutes,
      });
      logEvent({
        eventType: "notification_sent",
        poiId: next.poi_id ?? null,
        lat: reported.lat,
        lon: reported.lon,
      });
    },
    [enqueue]
  );

  const checkGeofences = useCallback(
    async (lat: number, lon: number, reported: Coords) => {
      const cached = await loadCache<Geofence[]>(GEOFENCE_CACHE_KEY);
      if (!cached || cached.data.length === 0) return;

      const nowInside = new Set(
        cached.data.filter((g) => isInsideGeofence(lat, lon, g)).map((g) => g.id)
      );

      const previouslyInside = insideGeofences.current;
      insideGeofences.current = nowInside;
      if (!previouslyInside) return; // first run: just record the baseline

      for (const g of cached.data) {
        const wasInside = previouslyInside.has(g.id);
        const isInside = nowInside.has(g.id);
        if (isInside === wasInside) continue;

        const transition = isInside ? "enter" : "exit";
        enqueue({ kind: "geofence", geofence: g, transition });
        logEvent({
          eventType: "notification_sent",
          poiId: g.poi_id ?? null,
          lat: reported.lat,
          lon: reported.lon,
        });
      }
    },
    [enqueue]
  );


  /**
   * Obtains the user's current coordinates and executes all check routines
   * concurrently while isolating individual errors to avoid aborting the cycle.
   * Without a saved user it only clears the notification state.
   * The checks use the true position, since they run on the device; only the
   * position written in the logged events, which is sent to the back-end, is
   * the protected one.
   */
  const tick = useCallback(async () => {
    // After a reset there is no user: forget what was notified so that the next user starts clean
    if (!(await getSavedUser())) {
      proximityNotified.current.clear();
      calendarNotified.current.clear();
      insideGeofences.current = null;
      return;
    }

    let loc: Coords;
    try {
      loc = await getCurrentLocation();
    } catch (err) {
      console.log("Notification center: location fetch failed:", err);
      return;
    }
    const reported = await protectLocation(loc);

    await Promise.all([
      checkProximity(loc.lat, loc.lon, reported).catch((err) =>
        console.log("Proximity check failed:", err)
      ),
      checkCalendarReminder(loc.lat, loc.lon, reported).catch((err) =>
        console.log("Calendar reminder check failed:", err)
      ),
      checkGeofences(loc.lat, loc.lon, reported).catch((err) =>
        console.log("Geofence check failed:", err)
      ),
    ]);
  }, [checkProximity, checkCalendarReminder, checkGeofences]);

  useEffect(() => {
    const interval = setInterval(tick, TICK_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [tick]);

  useEffect(() => {
    registerNotificationTrigger(tick);
  }, [tick]);

  const current = queue[0] ?? null;

  const dismiss = useCallback(() => {
    setQueue((q) => q.slice(1));
  }, []);

  useEffect(() => {
    if (!current) return;
    const timeout = setTimeout(dismiss, AUTO_DISMISS_MS);
    return () => clearTimeout(timeout);
  }, [current, dismiss]);

  return { notification: current, dismiss };
}
