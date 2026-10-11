import { CATEGORY_ICONS, colorForCategory } from "../lib/categories";
import { MdPlace } from "react-icons/md";

const LABELS: Record<string, string> = { ristorazione: "Ristorazione", fontanella: "Fontanelle", unibo: "UniBo", museo: "Musei" };

/**
 * Colored label with the icon and the name of a category.
 * @param props.category category key
 * @returns the badge
 */
export default function CategoryBadge({ category }: { category: string }) {
  const color = colorForCategory(category);
  const Icon = CATEGORY_ICONS[category] ?? MdPlace;
  const label = LABELS[category] ?? category;

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold"
      style={{ backgroundColor: `${color}1a`, color }}
    >
      <Icon size={13} />
      {label}
    </span>
  );
}
