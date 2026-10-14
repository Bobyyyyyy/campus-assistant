import type { EventType } from "../services/api";

/**
 * Readable name of an event type.
 * @param type event type stored by the backend
 * @returns the label to show
 */
export function eventTypeLabel(type: EventType): string {
  switch (type) {
    case "suggestion_shown":
      return "Suggestion shown";
    case "poi_selected":
      return "PoI selected";
    case "notification_sent":
      return "Notification sent";
    default:
      return type;
  }
}

/**
 * Readable name of the reason of a suggestion.
 * @param reason reason code (preferred_category, open, nearby)
 * @returns the label to show; unknown values are returned as they are
 */
export function reasonLabel(reason: string): string {
  switch (reason) {
    case "preferred_category":
      return "Preferred category";
    case "open":
      return "Open now";
    case "nearby":
      return "Nearby";
    default:
      return reason;
  }
}
