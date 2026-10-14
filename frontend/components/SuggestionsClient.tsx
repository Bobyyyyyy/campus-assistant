"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { MdMyLocation, MdSearch, MdStar } from "react-icons/md";
import { getGeofences, getNearby, type Geofence, type NearbyPOI } from "../services/api";
import { CATEGORIES } from "../lib/categories";
import { reasonLabel } from "../lib/reason";
import CategoryBadge from "./CategoryBadge";
import PoiDetailPanel from "./PoiDetailPanel";
import AreaPicker from "./AreaPicker";

const BOLOGNA_CENTER = { lat: 44.4949, lon: 11.3426 };
const PREFERRABLE_CATEGORIES = CATEGORIES.filter((c) => c.key !== "all");

/**
 * Suggestions page, a simulator of the ranking: the administrator clicks a position on the map (or chooses a
 * geofence), sets the search radius and a preferred category, queries /poi/nearby and sees distance, open/closed
 * status and reason of every result. With a geofence the server returns the PoIs inside it (circle or polygon) and
 * the distance is measured from its center. "lat" and "lon" in the URL pre-fill the position.
 * @returns the page content
 */
export default function SuggestionsClient() {
  const searchParams = useSearchParams();
  const initialLat = searchParams.get("lat");
  const initialLon = searchParams.get("lon");

  const [lat, setLat] = useState(initialLat ?? String(BOLOGNA_CENTER.lat));
  const [lon, setLon] = useState(initialLon ?? String(BOLOGNA_CENTER.lon));
  const [radius, setRadius] = useState("1000");
  const [geofences, setGeofences] = useState<Geofence[]>([]);
  const [geofenceId, setGeofenceId] = useState("");
  const [preferredCategory, setPreferredCategory] = useState("");
  const [results, setResults] = useState<NearbyPOI[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedPoiId, setSelectedPoiId] = useState<number | null>(null);

  /**
   * Runs the search with the position and the preferred category entered in the form, or inside the chosen geofence.
   * @param categoryOverride category to use instead of the one in the state (avoids stale state)
   * @param coordsOverride coordinates to use instead of the ones in the form (avoids stale state)
   * @param geofenceOverride geofence to use instead of the one in the state, or null for none (avoids stale state)
   */  
  function runSearch(
    categoryOverride?: string,
    coordsOverride?: { lat: number; lon: number },
    geofenceOverride?: Geofence | null
  ) {
    const category = categoryOverride !== undefined ? categoryOverride : preferredCategory;
    const geofence = geofenceOverride !== undefined ? geofenceOverride : selectedGeofence;

    const latNum = coordsOverride ? coordsOverride.lat : Number(lat);
    const lonNum = coordsOverride ? coordsOverride.lon : Number(lon);
    if (!geofence && (Number.isNaN(latNum) || Number.isNaN(lonNum))) {
      setError("Coordinate non valide");
      return;
    }
    setLoading(true);
    setError(null);
    getNearby(latNum, lonNum, category || null, Number(radius) || 1000, geofence?.id ?? null)
      .then((data) => {
        setResults(data);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  /**
   * Chooses a geofence (or goes back to the position on the map, if the id is empty) and searches right away.
   * @param id id of the chosen geofence, as a string; empty for none
   */
  function handleGeofenceChange(id: string) {
    setGeofenceId(id);
    runSearch(undefined, undefined, geofences.find((g) => String(g.id) === id) ?? null);
  }

  /**
   * Sets the position from a click on the map and searches right away.
   * @param pickedLat latitude of the click
   * @param pickedLon longitude of the click
   */
  function handleMapPick(pickedLat: number, pickedLon: number) {
    setLat(pickedLat.toFixed(5));
    setLon(pickedLon.toFixed(5));
    runSearch(undefined, { lat: pickedLat, lon: pickedLon });
  }

  const selectedGeofence = geofences.find((g) => String(g.id) === geofenceId) ?? null;
  const center: [number, number] | null =
    Number.isFinite(Number(lat)) && Number.isFinite(Number(lon)) ? [Number(lat), Number(lon)] : null;

  /**
   * Opens the detail panel of a POI.
   * @param poi the selected result
   */  
  function handleSelectPoi(poi: NearbyPOI) {
    setSelectedPoiId(poi.id);
  }

  const didInit = useRef(false);

  useEffect(() => {
    if (didInit.current) 
      return;

    didInit.current = true;

    getGeofences()
      .then(setGeofences)
      .catch(() => setGeofences([]));

    runSearch();
  }, []);

  /**
   * Gets the position from the browser and searches right away with those coordinates.
   */  
  function handleLocate() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const newLat = pos.coords.latitude;
        const newLon = pos.coords.longitude;
        setLat(String(newLat));
        setLon(String(newLon));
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
        
        <div className="mb-5 flex flex-wrap items-end gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-zinc-500">Area</label>
            <select
              value={geofenceId}
              onChange={(e) => handleGeofenceChange(e.target.value)}
              className="h-10 w-52 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
            >
              <option value="">Posizione sulla mappa</option>
              {geofences.map((g) => (
                <option key={g.id} value={g.id}>
                  Geofence: {g.name} ({g.shape === "circle" ? "cerchio" : "poligono"}){g.user_name ? ` - ${g.user_name}` : ""}
                </option>
              ))}
            </select>
          </div>
          {!geofenceId && (
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-zinc-500">Raggio (m)</label>
              <input
                type="number"
                min={50}
                value={radius}
                onChange={(e) => setRadius(e.target.value)}
                className="h-10 w-28 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
              />
            </div>
          )}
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

          <div className="basis-full">
            <p className="mb-2 text-xs text-zinc-500">
              {selectedGeofence
                ? selectedGeofence.shape === "circle"
                  ? "PoI dentro il cerchio del geofence, con la distanza dal suo centro."
                  : "PoI dentro il poligono del geofence, con la distanza dal suo centro."
                : `Clicca sulla mappa per scegliere la posizione (${lat}, ${lon}): la ricerca parte subito.`}
            </p>
            <AreaPicker
              center={center}
              radius={Number(radius) || null}
              geofence={selectedGeofence}
              onPick={selectedGeofence ? undefined : handleMapPick}
            />
          </div>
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
