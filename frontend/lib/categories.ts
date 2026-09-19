import {
  MdApps,
  MdRestaurant,
  MdWaterDrop,
  MdSchool,
  MdMuseum,
  MdPlace,
} from "react-icons/md";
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

export function iconForCategory(category: string): IconType {
  return CATEGORY_ICONS[category] ?? MdPlace;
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
      return "#555555";
  }
}
