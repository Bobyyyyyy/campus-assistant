const WALKING_SPEED_M_PER_MIN = 80; // about 4.8 km/h
const DETOUR_FACTOR = 1.3; // the straight line is shorter than the real path
const LATE_WINDOW_MIN = 30; // "late" is only evaluated in the last 30 minutes before the start

/** Minutes before the start of an event at which a reminder is sent. */
export const REMINDER_THRESHOLDS_MIN = [30, 15, 10, 5];

/**
 * Estimates how long it takes to walk to a place.
 * @param distanceM straight-line distance in meters
 * @returns the walking time in minutes, rounded up
 */
export function walkingMinutes(distanceM: number): number {
  return Math.ceil((distanceM * DETOUR_FACTOR) / WALKING_SPEED_M_PER_MIN);
}

/**
 * Tells whether the user cannot reach a place before an event starts, walking.
 * @param distanceM straight-line distance from the venue in meters
 * @param minutesLeft minutes left before the start
 * @returns true if the walking time is longer than the time left
 */
export function isRunningLate(distanceM: number, minutesLeft: number): boolean {
  return walkingMinutes(distanceM) > minutesLeft;
}

/**
 * Decides whether a notification must be sent for the next calendar event. A reminder is sent when a
 * threshold (30, 15, 10, 5 minutes) is crossed, and a late alert is sent once, as soon as the user cannot
 * reach the venue in time within the last 30 minutes. Thresholds that were skipped (e.g. a check was
 * missed, or the app was opened late) are not sent one after the other: only the most recent one counts.
 * @param eventId identifier of the event
 * @param minutesLeft minutes left before the start (can be fractional)
 * @param distanceM distance from the venue in meters, or null if the event has no venue
 * @param notified keys already notified, updated when a notification is due
 * @returns null if nothing is due, otherwise whether the user is late and the walking time
 */
export function calendarNotificationDue(
  eventId: number,
  minutesLeft: number,
  distanceM: number | null,
  notified: Set<string>
): { late: boolean; walkMinutes: number | null } | null {
  if (minutesLeft <= 0) return null;

  const crossed = REMINDER_THRESHOLDS_MIN.filter((t) => minutesLeft <= t);
  const current = crossed.length > 0 ? Math.min(...crossed) : null;
  const thresholdDue = current !== null && !notified.has(`${eventId}:${current}`);

  const late = distanceM !== null && isRunningLate(distanceM, minutesLeft);
  const lateDue = late && minutesLeft <= LATE_WINDOW_MIN && !notified.has(`${eventId}:late`);

  if (!thresholdDue && !lateDue) return null;

  for (const t of crossed) notified.add(`${eventId}:${t}`);
  if (lateDue) notified.add(`${eventId}:late`);

  return { late, walkMinutes: distanceM !== null ? walkingMinutes(distanceM) : null };
}
