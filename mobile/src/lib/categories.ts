import type { MaterialIcons } from "@expo/vector-icons";

export type IconName = keyof typeof MaterialIcons.glyphMap;

export type CategoryKey = "all" | "ristorazione" | "fontanella" | "unibo" | "museo";

export type CategoryConfig = {
  key: CategoryKey;
  label: string;
  icon: IconName;
  color: string;
};

export const CATEGORIES: CategoryConfig[] = [
  { key: "all", label: "All", icon: "apps", color: "#0077cc" },
  { key: "ristorazione", label: "Food", icon: "restaurant", color: "#e67e22" },
  { key: "fontanella", label: "Fountains", icon: "water-drop", color: "#3498db" },
  { key: "unibo", label: "UniBo", icon: "school", color: "#9b59b6" },
  { key: "museo", label: "Museums", icon: "museum", color: "#e74c3c" },
];

/**
 * Display name of a PoI category.
 * @param category category value as stored by the backend
 * @returns the English label, or the raw value if the category is unknown
 */
export function labelForCategory(category: string): string {
  return CATEGORIES.find((c) => c.key === category)?.label ?? category;
}

/**
 * Icon of a PoI category.
 * @param category category value as stored by the backend
 * @returns the name of a Material icon, a generic place icon if the category is unknown
 */
export function iconForCategory(category: string): IconName {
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

/**
 * Color of a PoI category.
 * @param category category value as stored by the backend
 * @returns the color of the marker, gray if the category is unknown
 */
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
