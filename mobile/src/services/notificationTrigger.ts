type TriggerFn = () => void;

let trigger: TriggerFn | null = null;

/** Called once by the notification center hook to expose its tick function. */
export function registerNotificationTrigger(fn: TriggerFn): void {
  trigger = fn;
}

/**
 * Forces an immediate proximity/geofence/calendar check instead of waiting
 * for the next timer tick. Used after manually moving the simulated
 * location, so testing/demoing entry-exit doesn't require waiting up to
 * TICK_INTERVAL_MS.
 */
export function triggerNotificationCheck(): void {
  trigger?.();
}