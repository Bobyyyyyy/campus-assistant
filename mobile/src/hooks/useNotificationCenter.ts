import { useCallback, useEffect, useRef, useState } from "react";
import { getNextCalendarEvent, Geofence, NextCalendarEvent, POI } from "../services/api";
import { getCurrentLocation } from "../services/location";
import { loadCache } from "../lib/offlineCache";
import { isOpenNow } from "../lib/openNow";
import { haversineMeters } from "../lib/geo";
import { isInsideGeofence } from "../lib/geofence";
import { getPreferredCategory, getSavedUser, logEvent } from "../services/user";
import { registerNotificationTrigger } from "../services/notificationTrigger";

const POI_CACHE_KEY = "pois";
const GEOFENCE_CACHE_KEY = "geofences";
const TICK_INTERVAL_MS = 120000; // demo value; raise once verified (e.g. to 120000)
const PROXIMITY_RADIUS_M = 1000;
const CALENDAR_REMINDER_STEP_MIN = 5;
const AUTO_DISMISS_MS = 8000;

export type AppNotification =
  | { kind: "proximity"; poi: POI; distance: number }
  | { kind: "calendar"; event: NextCalendarEvent; minutesLeft: number; distance: number | null }
  | { kind: "geofence"; geofence: Geofence; transition: "enter" | "exit" };

/**
 * App-wide, foreground-only notification center. A single timer runs a set
 * of independent checkers (proximity to a preferred-category POI, upcoming
 * calendar event countdown) and queues whatever they find, so two checkers
 * firing on the same tick don't clobber each other.
 */
export function useNotificationCenter() {
  const [queue, setQueue] = useState<AppNotification[]>([]);
  const proximityNotified = useRef<Set<number>>(new Set());
  const calendarNotified = useRef<Set<string>>(new Set());
  // null until the first check runs, so we can record a baseline without
  // firing spurious "enter" notifications for fences the user was already in.
  const insideGeofences = useRef<Set<number> | null>(null);

  const enqueue = useCallback((n: AppNotification) => {
    setQueue((q) => [...q, n]);
  }, []);

  const checkProximity = useCallback(
    async (lat: number, lon: number) => {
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
        lat,
        lon,
      });
    },
    [enqueue]
  );

  const checkCalendarReminder = useCallback(
    async (lat: number, lon: number) => {
      const user = await getSavedUser();
      if (!user) return;

      const next = await getNextCalendarEvent(user.id);
      if (!next) return;

      const minutesLeft = Math.round((new Date(next.start_time).getTime() - Date.now()) / 60000);
      if (minutesLeft <= 0 || minutesLeft % CALENDAR_REMINDER_STEP_MIN !== 0) return;

      const key = `${next.id}:${minutesLeft}`;
      if (calendarNotified.current.has(key)) return;
      calendarNotified.current.add(key);

      const distance =
        next.lat != null && next.lon != null ? haversineMeters(lat, lon, next.lat, next.lon) : null;

      enqueue({ kind: "calendar", event: next, minutesLeft, distance });
      logEvent({
        eventType: "notification_sent",
        poiId: next.poi_id ?? null,
        lat,
        lon,
      });
    },
    [enqueue]
  );

  const checkGeofences = useCallback(
    async (lat: number, lon: number) => {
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
          lat,
          lon,
        });
      }
    },
    [enqueue]
  );

  const tick = useCallback(async () => {
    let loc;
    try {
      loc = await getCurrentLocation();
    } catch (err) {
      console.log("Notification center: location fetch failed:", err);
      return;
    }

    await Promise.all([
      checkProximity(loc.lat, loc.lon).catch((err) =>
        console.log("Proximity check failed:", err)
      ),
      checkCalendarReminder(loc.lat, loc.lon).catch((err) =>
        console.log("Calendar reminder check failed:", err)
      ),
      checkGeofences(loc.lat, loc.lon).catch((err) =>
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
