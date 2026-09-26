export type CategoryKey = "all" | "ristorazione" | "fontanella" | "unibo" | "museo";

export type CategoryConfig = {
  key: CategoryKey;
  label: string;
  icon: string;
  color: string;
};

export const CATEGORIES: CategoryConfig[] = [
  { key: "all", label: "Tutti", icon: "apps", color: "#0077cc" },
  { key: "ristorazione", label: "Ristorazione", icon: "restaurant", color: "#e67e22" },
  { key: "fontanella", label: "Fontanelle", icon: "water-drop", color: "#3498db" },
  { key: "unibo", label: "UniBo", icon: "school", color: "#9b59b6" },
  { key: "museo", label: "Musei", icon: "museum", color: "#e74c3c" },
];

export function iconForCategory(category: string): string {
  switch (category) {
    case "ristorazione":
      return "restaurant";
    case "fontanella":
      return "water-drop";
    case "unibo":
      return "school";
    case "museo":
      return "museum";
    default:
      return "place";
  }
}

export function colorForCategory(category: string): string {
  switch (category) {
    case "ristorazione":
      return "#e67e22";
    case "fontanella":
      return "#3498db";
    case "unibo":
      return "#9b59b6";
    case "museo":
      return "#e74c3c";
    default:
      return "#555";
  }
}
