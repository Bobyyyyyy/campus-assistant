import type { EventType } from "../services/api";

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

export function reasonLabel(reason: string): string {
  switch (reason) {
    case "preferred_category":
      return "Categoria preferita";
    case "open":
      return "Aperto ora";
    case "nearby":
      return "Nelle vicinanze";
    default:
      return reason;
  }
}
