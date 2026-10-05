import type { EventType } from "../services/api";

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
