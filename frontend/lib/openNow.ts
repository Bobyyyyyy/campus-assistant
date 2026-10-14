import type { Hours } from "../services/api";

const DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

/**
 * Checks whether a POI is open at a given time
 * @param hours opening hours of the POI
 * @param now time to check, the current time by default
 * @returns true if the POI is open
 */
export function isOpenNow(hours: Hours | null | undefined, now: Date = new Date()): boolean {
  if (!hours) 
    return true;
  
  const pythonWeekday = (now.getDay() + 6) % 7;
  const dayKey = DAY_KEYS[pythonWeekday];
  const slots = hours[dayKey] ?? [];
  const current = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  
  return slots.some(([open, close]) => open <= current && current <= close);
}
