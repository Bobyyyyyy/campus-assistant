"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { MdMyLocation, MdSearch, MdStar } from "react-icons/md";
import { getNearby, getUser, type NearbyPOI } from "../services/api";
import { CATEGORIES } from "../lib/categories";
import { reasonLabel } from "../lib/reason";
import { getOrCreateDashboardUserId, logEvent } from "../lib/session";
import CategoryBadge from "./CategoryBadge";
import PoiDetailPanel from "./PoiDetailPanel";

const BOLOGNA_CENTER = { lat: 44.4949, lon: 11.3426 };
const PREFERRABLE_CATEGORIES = CATEGORIES.filter((c) => c.key !== "all");
const MAX_LOGGED_SUGGESTIONS = 20;

export default function SuggestionsClient() {
  const searchParams = useSearchParams();
  const initialLat = searchParams.get("lat");
  const initialLon = searchParams.get("lon");

  const [lat, setLat] = useState(initialLat ?? String(BOLOGNA_CENTER.lat));
  const [lon, setLon] = useState(initialLon ?? String(BOLOGNA_CENTER.lon));
  const [preferredCategory, setPreferredCategory] = useState("");
  const [results, setResults] = useState<NearbyPOI[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedPoiId, setSelectedPoiId] = useState<number | null>(null);

  function runSearch(categoryOverride?: string, coordsOverride?: { lat: number; lon: number }) {
    const category = categoryOverride !== undefined ? categoryOverride : preferredCategory;
    const latNum = coordsOverride ? coordsOverride.lat : Number(lat);
    const lonNum = coordsOverride ? coordsOverride.lon : Number(lon);
    if (Number.isNaN(latNum) || Number.isNaN(lonNum)) {
      setError("Coordinate non valide");
      return;
    }
    setLoading(true);
    setError(null);
    getNearby(latNum, lonNum, category || null)
      .then((data) => {
        setResults(data);
        for (const poi of data.slice(0, MAX_LOGGED_SUGGESTIONS)) {
          logEvent({
            eventType: "suggestion_shown",
            poiId: poi.id,
            reason: poi.reason,
            lat: latNum,
            lon: lonNum,
          });
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  function handleSelectPoi(poi: NearbyPOI) {
    setSelectedPoiId(poi.id);
    // Use the POI's own location: it's always known and it's what matters
    // for spatial analytics. No `reason` here: that explains why the
    // *suggestion* was shown, not why the user then clicked on it.
    logEvent({
      eventType: "poi_selected",
      poiId: poi.id,
      lat: Number(poi.lat),
      lon: Number(poi.lon),
    });
  }

  const didInit = useRef(false);
  useEffect(() => {
    // Guard against StrictMode's dev-only double-invocation of effects: this
    // effect logs events as a side effect, so it must run exactly once, not
    // "twice with the second cancelling the first" like a plain data fetch.
    if (didInit.current) return;
    didInit.current = true;

    // Load the saved preference (Profilo page) as the default filter, then run
    // once on mount with the default coordinates so the page isn't empty.
    getOrCreateDashboardUserId()
      .then((id) => getUser(id))
      .then((profile) => {
        const category = profile.preferred_category ?? "";
        setPreferredCategory(category);
        runSearch(category);
      })
      .catch(() => runSearch());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleLocate() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const newLat = pos.coords.latitude;
        const newLon = pos.coords.longitude;
        setLat(String(newLat));
        setLon(String(newLon));
        // Search immediately with the fresh coordinates: waiting for the
        // lat/lon state update would still read the stale closure value.
        runSearch(undefined, { lat: newLat, lon: newLon });
      },
      (err) => setError(err.message)
    );
  }

  return (
    <div className="relative flex h-full w-full">
      <div className="h-full flex-1 overflow-y-auto p-6">
        <h1 className="mb-1 text-2xl font-bold text-zinc-900">
          Suggerimenti nelle vicinanze
        </h1>
        <p className="mb-5 text-sm text-zinc-500">
          Interroga <code>/poi/nearby</code> per una posizione e mostra il motivo per cui
          ogni servizio è stato suggerito (distanza, apertura, categoria preferita).
        </p>

        <div className="mb-5 flex flex-wrap items-end gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-zinc-500">Latitudine</label>
            <input
              type="text"
              value={lat}
              onChange={(e) => setLat(e.target.value)}
              className="h-10 w-36 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-zinc-500">Longitudine</label>
            <input
              type="text"
              value={lon}
              onChange={(e) => setLon(e.target.value)}
              className="h-10 w-36 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-zinc-500">Categoria preferita</label>
            <select
              value={preferredCategory}
              onChange={(e) => setPreferredCategory(e.target.value)}
              className="h-10 w-44 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
            >
              <option value="">Nessuna</option>
              {PREFERRABLE_CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={handleLocate}
            className="flex h-10 items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
          >
            <MdMyLocation size={16} />
            Usa la mia posizione
          </button>

          <button
            onClick={() => runSearch()}
            className="flex h-10 items-center gap-1.5 rounded-lg bg-[#0077cc] px-4 text-sm font-semibold text-white hover:bg-[#0066b3]"
          >
            <MdSearch size={16} />
            Cerca
          </button>
        </div>

        {error && (
          <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            Errore: {error}
          </p>
        )}

        <div className="overflow-hidden rounded-lg border border-zinc-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Nome</th>
                <th className="px-4 py-3 font-semibold">Categoria</th>
                <th className="px-4 py-3 font-semibold">Distanza</th>
                <th className="px-4 py-3 font-semibold">Stato</th>
                <th className="px-4 py-3 font-semibold">Motivo suggerimento</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-zinc-400">
                    Caricamento...
                  </td>
                </tr>
              )}

              {!loading && results.length === 0 && !error && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-zinc-400">
                    Nessun risultato per questa posizione.
                  </td>
                </tr>
              )}

              {!loading &&
                results.map((poi) => (
                  <tr
                    key={poi.id}
                    onClick={() => handleSelectPoi(poi)}
                    className="cursor-pointer border-t border-zinc-100 hover:bg-zinc-50"
                  >
                    <td className="px-4 py-3 font-medium text-zinc-900">
                      <span className="inline-flex items-center gap-1.5">
                        {poi.is_preferred && (
                          <MdStar size={15} className="text-[#e67e22]" />
                        )}
                        {poi.name}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <CategoryBadge category={poi.category} />
                    </td>
                    <td className="px-4 py-3 text-zinc-600">
                      {Math.round(poi.distance_m)} m
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          poi.open_now
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {poi.open_now ? "Aperto" : "Chiuso"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-zinc-600">{reasonLabel(poi.reason)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      {selectedPoiId !== null && (
        <div className="h-full shrink-0">
          <PoiDetailPanel poiId={selectedPoiId} onClose={() => setSelectedPoiId(null)} />
        </div>
      )}
    </div>
  );
}
