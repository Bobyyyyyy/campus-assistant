"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { MdNearMe, MdMyLocation, MdAccessTime, MdGpsFixed } from "react-icons/md";
import { getAllPOIs, type POI } from "../services/api";
import type { CategoryKey } from "../lib/categories";
import { logEvent } from "../lib/session";
import { isOpenNow } from "../lib/openNow";
import { haversineMeters } from "../lib/geo";
import SearchBar from "./SearchBar";
import CategoryFilterBar from "./CategoryFilterBar";
import PoiDetailPanel from "./PoiDetailPanel";

const CampusMap = dynamic(() => import("./CampusMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-zinc-100">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-300 border-t-[#0077cc]" />
    </div>
  ),
});

const BOLOGNA_CENTER: [number, number] = [44.4949, 11.3426];

const RADIUS_PRESETS = [
  { label: "250 m", value: 250 },
  { label: "500 m", value: 500 },
  { label: "1 km", value: 1000 },
  { label: "2 km", value: 2000 },
];

/**
 * Map page: loads the visible POIs and filters them by category, name, "open now" and proximity (selectable radius).
 * Manages the position of the user and the detail panel.
 * @returns the page content
 */
export default function MapPageClient() {
  const router = useRouter();
  const [pois, setPois] = useState<POI[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<CategoryKey>("all");
  const [selectedPoiId, setSelectedPoiId] = useState<number | null>(null);
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);
  const [openNowOnly, setOpenNowOnly] = useState(false);
  const [nearbyOnly, setNearbyOnly] = useState(false);
  const [nearbyRadius, setNearbyRadius] = useState(1000);

  useEffect(() => {
    getAllPOIs()
      .then((data) => setPois(data.filter((p) => !p.hidden)))
      .catch((err) => console.error("Error loading POIs:", err))
      .finally(() => setLoading(false));
  }, []);

  const nearbyCenter = userLocation ?? BOLOGNA_CENTER;

  const filtered = useMemo(() => {
    return pois.filter((p) => {
      const matchesCategory = selectedCategory === "all" || p.category === selectedCategory;

      const matchesSearch =
        search.trim().length === 0 ||
        p.name.toLowerCase().includes(search.trim().toLowerCase());

      const matchesOpenNow = !openNowOnly || isOpenNow(p.hours);

      const matchesNearby =
        !nearbyOnly ||
        haversineMeters(nearbyCenter[0], nearbyCenter[1], Number(p.lat), Number(p.lon)) <=
        nearbyRadius;

      return matchesCategory && matchesSearch && matchesOpenNow && matchesNearby;
    });
  }, [pois, selectedCategory, search, openNowOnly, nearbyOnly, nearbyRadius, nearbyCenter]);

  /**
   * Asks the browser for the position of the user and stores it.
   */
  function handleLocate() {
    if (!navigator.geolocation)
      return;

    navigator.geolocation.getCurrentPosition(
      (pos) => setUserLocation([pos.coords.latitude, pos.coords.longitude]),
      (err) => console.error("Geolocation error:", err)
    );
  }

  /**
   * Turns the "Nelle vicinanze" filter on or off, asking for the position if it is not known yet.
   */
  function handleToggleNearby() {
    const next = !nearbyOnly;
    setNearbyOnly(next);
    if (next && !userLocation) handleLocate();
  }

  /**
   * Opens the detail panel of a POI and logs a poi_selected event at the POI location.
   * @param poi the selected POI
   */  
  function handleSelectPoi(poi: POI) {
    setSelectedPoiId(poi.id);
    logEvent({
      eventType: "poi_selected",
      poiId: poi.id,
      lat: Number(poi.lat),
      lon: Number(poi.lon),
    });
  }

  /**
   * Navigates to /suggerimenti with the position of the user, or without coordinates if it is not available.
   */  
  function handleNearbySuggestions() {
    if (userLocation) {
      router.push(`/suggerimenti?lat=${userLocation[0]}&lon=${userLocation[1]}`);
      return;
    }
    if (!navigator.geolocation) {
      router.push("/suggerimenti");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation([pos.coords.latitude, pos.coords.longitude]);
        router.push(`/suggerimenti?lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`);
      },
      () => {
        router.push("/suggerimenti");
      }
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div className="absolute inset-0">
        {loading ? (
          <div className="flex h-full w-full items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-300 border-t-[#0077cc]" />
          </div>
        ) : (
          <CampusMap
            pois={filtered}
            userLocation={userLocation}
            onSelectPoi={handleSelectPoi}
            radiusCircle={nearbyOnly ? { center: nearbyCenter, radius: nearbyRadius } : null}
          />
        )}
      </div>

      <div className="pointer-events-none absolute left-4 right-4 top-4 z-[1000] flex flex-col items-start gap-3 sm:right-auto">
        <div className="w-72 sm:w-80">
          <SearchBar value={search} onChange={setSearch} />
        </div>

        <div className="max-w-full">
          <CategoryFilterBar selected={selectedCategory} onSelect={setSelectedCategory} />
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <button
            onClick={() => setOpenNowOnly((v) => !v)}
            className="flex shrink-0 items-center rounded-full px-4 py-2 text-sm shadow-[0_1px_4px_rgba(0,0,0,0.1)] transition-colors"
            style={{
              backgroundColor: openNowOnly ? "#0077cc" : "#ffffff",
              color: openNowOnly ? "#ffffff" : "#333333",
            }}
          >
            <MdAccessTime size={16} className="mr-1.5" />
            <span className={openNowOnly ? "font-semibold" : ""}>Aperto ora</span>
          </button>

          <button
            onClick={handleToggleNearby}
            className="flex shrink-0 items-center rounded-full px-4 py-2 text-sm shadow-[0_1px_4px_rgba(0,0,0,0.1)] transition-colors"
            style={{
              backgroundColor: nearbyOnly ? "#0077cc" : "#ffffff",
              color: nearbyOnly ? "#ffffff" : "#333333",
            }}
          >
            <MdGpsFixed size={16} className="mr-1.5" />
            <span className={nearbyOnly ? "font-semibold" : ""}>Nelle vicinanze</span>
          </button>

          {nearbyOnly && (
            <div className="flex shrink-0 items-center gap-1 rounded-full bg-white px-1.5 py-1 shadow-[0_1px_4px_rgba(0,0,0,0.1)]">
              {RADIUS_PRESETS.map((preset) => {
                const active = nearbyRadius === preset.value;
                return (
                  <button
                    key={preset.value}
                    onClick={() => setNearbyRadius(preset.value)}
                    className="rounded-full px-2.5 py-1 text-xs font-medium transition-colors"
                    style={{
                      backgroundColor: active ? "#0077cc" : "transparent",
                      color: active ? "#ffffff" : "#555555",
                    }}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <button
        onClick={handleLocate}
        className="pointer-events-auto absolute bottom-8 right-6 z-[1000] flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#0077cc] shadow-[0_2px_6px_rgba(0,0,0,0.3)] hover:bg-zinc-50"
        aria-label="Trova la mia posizione"
      >
        <MdMyLocation size={22} />
      </button>

      <button
        onClick={handleNearbySuggestions}
        className="pointer-events-auto absolute bottom-8 left-1/2 z-[1000] flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#0077cc] px-5 py-3 text-[15px] font-semibold text-white shadow-[0_2px_6px_rgba(0,0,0,0.3)] hover:bg-[#0066b3]"
      >
        <MdNearMe size={20} />
        Punti vicini interessanti
      </button>

      {selectedPoiId !== null && (
        <div className="pointer-events-none absolute inset-y-0 right-0 z-[1100] flex">
          <PoiDetailPanel poiId={selectedPoiId} onClose={() => setSelectedPoiId(null)} />
        </div>
      )}
    </div>
  );
}
