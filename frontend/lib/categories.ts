import { MdApps, MdRestaurant, MdWaterDrop, MdSchool, MdMuseum, MdPlace } from "react-icons/md";
import type { IconType } from "react-icons";

export type CategoryKey = "all" | "ristorazione" | "fontanella" | "unibo" | "museo";

export type CategoryConfig = {
  key: CategoryKey;
  label: string;
  icon: IconType;
  color: string;
};

export const CATEGORIES: CategoryConfig[] = [
  { key: "all", label: "Tutti", icon: MdApps, color: "#0077cc" },
  { key: "ristorazione", label: "Ristorazione", icon: MdRestaurant, color: "#e67e22" },
  { key: "fontanella", label: "Fontanelle", icon: MdWaterDrop, color: "#3498db" },
  { key: "unibo", label: "UniBo", icon: MdSchool, color: "#9b59b6" },
  { key: "museo", label: "Musei", icon: MdMuseum, color: "#e74c3c" },
];

export const CATEGORY_ICONS: Record<string, IconType> = {
  ristorazione: MdRestaurant,
  fontanella: MdWaterDrop,
  unibo: MdSchool,
  museo: MdMuseum,
};

/**
 * Returns the icon of a category, or a generic place icon if the category is unknown.
 * @param category category key
 * @returns the icon component
 */
export function iconForCategory(category: string): IconType {
  return CATEGORY_ICONS[category] ?? MdPlace;
}

/**
 * Returns the color of a category, or gray if the category is unknown.
 * @param category category key
 * @returns hex color string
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
      return "#555555";
  }
}

/**
 * Returns the display name of a category; events without a POI are grouped under "Altro".
 * @param category category key
 * @returns the label to show, or the key itself if the category is unknown
 */
export function labelForCategory(category: string): string {
  if (category === "altro")
    return "Altro";

  return CATEGORIES.find((c) => c.key === category)?.label ?? category;
}
