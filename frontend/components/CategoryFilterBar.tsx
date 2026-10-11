"use client";

import { CATEGORIES, type CategoryKey } from "../lib/categories";

/**
 * Bar of category chips: highlights the selected category and notifies the parent when another one is chosen.
 * @param props.selected key of the active category
 * @param props.onSelect called with the key of the clicked category
 * @returns the filter bar
 */
export default function CategoryFilterBar({ selected, onSelect }: { selected: CategoryKey; onSelect: (key: CategoryKey) => void }) {
  return (
    <div className="pointer-events-auto flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
      {CATEGORIES.map((cat) => {
        const active = selected === cat.key;
        const Icon = cat.icon;
        return (
          <button
            key={cat.key}
            onClick={() => onSelect(cat.key)}
            className="flex shrink-0 items-center rounded-full px-4 py-2 text-sm shadow-[0_1px_4px_rgba(0,0,0,0.1)] transition-colors"
            style={{
              backgroundColor: active ? cat.color : "#ffffff",
              color: active ? "#ffffff" : "#333333",
            }}
          >
            <Icon size={16} color={active ? "#ffffff" : cat.color} className="mr-1.5" />
            <span className={active ? "font-semibold" : ""}>{cat.label}</span>
          </button>
        );
      })}
    </div>
  );
}
