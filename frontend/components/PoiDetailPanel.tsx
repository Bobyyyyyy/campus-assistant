"use client";

import { useEffect, useState } from "react";
import { getPOI, type POIDetail } from "../services/api";
import { CATEGORY_ICONS, colorForCategory } from "../lib/categories";
import { MdClose, MdPlace } from "react-icons/md";

const DAYS: { key: string; label: string }[] = [
  { key: "mon", label: "Lunedì" },
  { key: "tue", label: "Martedì" },
  { key: "wed", label: "Mercoledì" },
  { key: "thu", label: "Giovedì" },
  { key: "fri", label: "Venerdì" },
  { key: "sat", label: "Sabato" },
  { key: "sun", label: "Domenica" },
];

/**
 * Formats the opening slots of a day as text, e.g. "09:00–13:00, 14:00–18:00".
 * @param slots list of [open, close] slots, possibly undefined
 * @returns the text, or "Chiuso" if there are no slots
 */
function formatSlots(slots: [string, string][] | undefined): string {
  if (!slots || slots.length === 0) 
    return "Chiuso";
  
  return slots.map(([open, close]) => `${open}–${close}`).join(", ");
}

/**
 * Side panel with name, category, address, weekly hours and a Google Maps link. Reloads when the POI changes.
 * @param props.poiId identifier of the POI to show
 * @param props.onClose called when the close button is clicked
 * @returns the panel
 */
export default function PoiDetailPanel({ poiId, onClose}: { poiId: number; onClose: () => void}) {
  const [poi, setPoi] = useState<POIDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    setPoi(null);
    getPOI(poiId)
      .then(setPoi)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [poiId]);

  const color = poi ? colorForCategory(poi.category) : "#555";
  const Icon = poi ? (CATEGORY_ICONS[poi.category] ?? MdPlace) : null;
  const mapsUrl = poi
    ? `https://www.google.com/maps/dir/?api=1&destination=${poi.lat},${poi.lon}`
    : "#";

  return (
    <div className="pointer-events-auto flex h-full w-full max-w-sm flex-col overflow-y-auto bg-white shadow-[-2px_0_10px_rgba(0,0,0,0.15)]">
      <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
        <span className="text-sm font-semibold text-zinc-500">Dettagli</span>
        <button
          onClick={onClose}
          className="rounded-full p-1 text-zinc-500 hover:bg-zinc-100"
          aria-label="Chiudi"
        >
          <MdClose size={20} />
        </button>
      </div>

      <div className="flex-1 px-5 py-5">
        {loading && (
          <div className="flex justify-center py-10">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-zinc-300 border-t-[#0077cc]" />
          </div>
        )}

        {error && !loading && <p className="text-zinc-700">Errore: {error}</p>}

        {poi && !loading && (
          <>
            <div className="mb-1 flex items-center gap-2">
              {Icon && (
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2"
                  style={{ borderColor: color }}
                >
                  <Icon size={16} color={color} />
                </span>
              )}
              <h2 className="text-2xl font-bold text-zinc-900">{poi.name}</h2>
            </div>
            <p className="mb-6 text-base capitalize text-zinc-500">{poi.category}</p>

            {poi.address && (
              <div className="mb-6">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">
                  Indirizzo
                </p>
                <p className="text-base text-zinc-900">{poi.address}</p>
              </div>
            )}

            <div className="mb-6">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">
                Orari
              </p>
              {poi.hours ? (
                <div className="overflow-hidden rounded-lg border border-zinc-100">
                  {DAYS.map((day) => (
                    <div
                      key={day.key}
                      className="flex border-b border-zinc-100 last:border-b-0"
                    >
                      <span className="w-28 shrink-0 bg-zinc-50 px-2.5 py-2 text-sm font-medium text-zinc-700">
                        {day.label}
                      </span>
                      <span className="px-2.5 py-2 text-sm text-zinc-900">
                        {formatSlots(poi.hours![day.key])}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-base text-zinc-900">Sempre disponibile</p>
              )}
            </div>

            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block rounded-[10px] bg-[#0077cc] px-4 py-4 text-center text-base font-semibold text-white hover:bg-[#0066b3]"
            >
              Apri percorso su Maps
            </a>
          </>
        )}
      </div>
    </div>
  );
}
