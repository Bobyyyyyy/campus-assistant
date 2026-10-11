"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MdMap, MdPlace, MdBarChart, MdPerson, MdWhatshot, MdEvent, MdShield } from "react-icons/md";

const LINKS = [
  { href: "/", label: "Mappa", icon: MdMap },
  { href: "/poi", label: "Punti di interesse", icon: MdPlace },
  { href: "/calendario", label: "Calendario", icon: MdEvent },
  { href: "/statistiche", label: "Statistiche", icon: MdBarChart },
  { href: "/analytics", label: "Analytics spaziale", icon: MdWhatshot },
  { href: "/privacy", label: "Privacy", icon: MdShield },
  { href: "/profilo", label: "Profilo", icon: MdPerson },
];

/**
 * Top navigation bar with the links to every section, highlighting the current page.
 * To add a page, add an entry to the LINKS array.
 * @returns the navigation bar
 */
export default function NavBar() {
  const pathname = usePathname();

  return (
    <header className="z-[1200] flex h-14 shrink-0 items-center gap-1 border-b border-zinc-200 bg-white px-4 shadow-sm">
      <span className="mr-4 text-lg font-bold text-[#0077cc]">CampusSense</span>
      <nav className="flex items-center gap-1">
        {LINKS.map((link) => {
          const active = pathname === link.href;
          const Icon = link.icon;
          return (
            <Link
              key={link.href}
              href={link.href}
              className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors"
              style={{
                backgroundColor: active ? "#0077cc" : "transparent",
                color: active ? "#ffffff" : "#333333",
              }}
            >
              <Icon size={17} />
              {link.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
