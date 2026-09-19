import type { Hours } from "../services/api";

const DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

/**
 * Mirrors the backend's is_open_now, but evaluated in the browser's local
 * time: opening hours describe real-world wall-clock time (e.g. Bologna),
 * which is what actually matters here, unlike the server's own clock.
 */
export function isOpenNow(hours: Hours | null | undefined, now: Date = new Date()): boolean {
  if (!hours) return true;
  const pythonWeekday = (now.getDay() + 6) % 7; // JS Sun=0..Sat=6 -> Mon=0..Sun=6
  const dayKey = DAY_KEYS[pythonWeekday];
  const slots = hours[dayKey] ?? [];
  const current = `${String(now.getHours()).padStart(2, "0")}:${String(
    now.getMinutes()
  ).padStart(2, "0")}`;
  return slots.some(([open, close]) => open <= current && current <= close);
}
