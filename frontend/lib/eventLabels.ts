import type { EventType, Feedback } from "../services/api";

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

/**
 * Translates the feedback given by a user into an Italian label.
 * @param feedback feedback value (useful, not_useful, saved, ignored)
 * @returns the label to show
 */
export function feedbackLabel(feedback: Feedback): string {
  switch (feedback) {
    case "useful":
      return "Utile";
    case "not_useful":
      return "Non utile";
    case "saved":
      return "Salvato";
    case "ignored":
      return "Ignorato";
    default:
      return feedback;
  }
}
