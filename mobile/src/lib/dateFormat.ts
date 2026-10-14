const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Two-digit number, with a leading zero if needed. */
function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** ISO string -> "Mon 05/10 14:30". */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return `${WEEKDAYS_SHORT[d.getDay()]} ${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

/** Date picked in the form -> "05/10/2026 14:30", or a placeholder when unset. */
export function formatPickerValue(d: Date | null): string {
  if (!d) return "Select";
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}
