import type { Hours } from "../services/api";

const DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];


/**
 * 
 * @param hours open hours of PoI
 * @param now current date
 * @returns true if the PoI is open, false otherwise
 */
export function isOpenNow(hours: Hours | null | undefined, now: Date = new Date()): boolean {
  if (!hours) return true;
  const pythonWeekday = (now.getDay() + 6) % 7;
  const dayKey = DAY_KEYS[pythonWeekday];
  const slots = hours[dayKey] ?? [];
  const current = `${String(now.getHours()).padStart(2, "0")}:${String(
    now.getMinutes()
  ).padStart(2, "0")}`;
  return slots.some(([open, close]) => open <= current && current <= close);
}
