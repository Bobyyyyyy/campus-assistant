import type { EventType } from "../services/api";

/**
 * Translates an event type into an Italian label.
 * @param type event type
 * @returns the label to show
 */
export function eventTypeLabel(type: EventType): string {
  switch (type) {
    case "suggestion_shown":
      return "Suggerimento mostrato";
    case "poi_selected":
      return "PoI selezionato";
    case "notification_sent":
      return "Notifica inviata";
    default:
      return type;
  }
}
