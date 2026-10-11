"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { MdMyLocation, MdRefresh, MdCheck, MdClose } from "react-icons/md";
import { getNearby, type NearbyPOI } from "../services/api";
import { perturbCoordinate } from "../lib/privacy";
import { haversineMeters } from "../lib/geo";
import CategoryBadge from "./CategoryBadge";

const BOLOGNA_CENTER = { lat: 44.4949, lon: 11.3426 };
const TOP_N = 5;

const PrivacyMap = dynamic(() => import("./PrivacyMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-zinc-100">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-300 border-t-[#0077cc]" />
    </div>
  ),
});

/**
 * Location privacy page: the user picks the perturbation radius and sees the real and perturbed position on a map,
 * the applied displacement and the comparison between the top 5 suggestions of the two positions.
 * @returns the page content
 */
export default function PrivacyClient() {
  const [lat, setLat] = useState(BOLOGNA_CENTER.lat);
  const [lon, setLon] = useState(BOLOGNA_CENTER.lon);
  const [radius, setRadius] = useState(500);
  const [rerollKey, setRerollKey] = useState(0);
  const [perturbed, setPerturbed] = useState(() =>
    perturbCoordinate(BOLOGNA_CENTER.lat, BOLOGNA_CENTER.lon, 500)
  );

  const [trueResults, setTrueResults] = useState<NearbyPOI[]>([]);
  const [perturbedResults, setPerturbedResults] = useState<NearbyPOI[]>([]);
  const [loadingCompare, setLoadingCompare] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timeout = setTimeout(() => {
      const p = perturbCoordinate(lat, lon, radius);
      setPerturbed(p);
      setLoadingCompare(true);
      setError(null);
      Promise.all([getNearby(lat, lon, null), getNearby(p.lat, p.lon, null)])
        .then(([trueData, perturbedData]) => {
          setTrueResults(trueData);
          setPerturbedResults(perturbedData);
        })
        .catch((err) => setError(err.message))
        .finally(() => setLoadingCompare(false));
    }, 300);
    return () => clearTimeout(timeout);
  }, [lat, lon, radius, rerollKey]);

  /**
   * Uses the position from the browser as the real position.
   */  
  function handleLocate() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude);
        setLon(pos.coords.longitude);
      },
      (err) => setError(err.message)
    );
  }

  const displacement = useMemo(
    () => haversineMeters(lat, lon, perturbed.lat, perturbed.lon),
    [lat, lon, perturbed]
  );

  const perturbedTopIds = useMemo(
    () => new Set(perturbedResults.slice(0, TOP_N).map((p) => p.id)),
    [perturbedResults]
  );

  return (
    <div className="h-full w-full overflow-y-auto p-6">
      <h1 className="mb-1 text-2xl font-bold text-zinc-900">Privacy location-aware</h1>
      <p className="mb-5 max-w-2xl text-sm text-zinc-500">
        Tecnica di <strong>perturbazione spaziale</strong>: prima di interrogare{" "}
        <code>/poi/nearby</code>, la posizione reale viene spostata di un offset casuale
        entro un raggio scelto, distribuito uniformemente sull&apos;area del cerchio (non
        solo sul bordo). Più il raggio cresce, più aumenta la privacy, ma peggiora la
        qualità dei suggerimenti ricevuti.
      </p>

      {error && (
        <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          Errore: {error}
        </p>
      )}

      <div className="mb-6 flex flex-wrap items-end gap-4 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-zinc-500">
            Raggio di perturbazione: {radius} m
          </label>
          <input
            type="range"
            min={0}
            max={2000}
            step={50}
            value={radius}
            onChange={(e) => setRadius(Number(e.target.value))}
            className="w-64 accent-[#0077cc]"
          />
        </div>

        <button
          onClick={() => setRerollKey((k) => k + 1)}
          className="flex h-10 items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
        >
          <MdRefresh size={16} />
          Nuova perturbazione
        </button>

        <button
          onClick={handleLocate}
          className="flex h-10 items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
        >
          <MdMyLocation size={16} />
          Usa la mia posizione
        </button>

        <div className="ml-auto rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm">
          <span className="font-bold text-zinc-900">{Math.round(displacement)} m</span>{" "}
          <span className="text-zinc-500">offset applicato in questo campione</span>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="min-h-[320px] overflow-hidden rounded-lg border border-zinc-200">
          <PrivacyMap
            trueLocation={[lat, lon]}
            perturbedLocation={[perturbed.lat, perturbed.lon]}
            radius={radius}
          />
        </div>

        <div className="rounded-lg border border-zinc-200 p-5">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">
            Top {TOP_N} suggerimenti: reale vs perturbata
          </h2>
          {loadingCompare ? (
            <p className="text-sm text-zinc-400">Caricamento...</p>
          ) : (
            <div className="flex flex-col gap-2">
              {trueResults.slice(0, TOP_N).map((poi) => {
                const stillPresent = perturbedTopIds.has(poi.id);
                return (
                  <div
                    key={poi.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-zinc-100 px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      {stillPresent ? (
                        <MdCheck size={16} className="shrink-0 text-green-600" />
                      ) : (
                        <MdClose size={16} className="shrink-0 text-red-500" />
                      )}
                      <span className="truncate text-sm font-medium text-zinc-900">
                        {poi.name}
                      </span>
                      <CategoryBadge category={poi.category} />
                    </div>
                    <span className="shrink-0 text-xs text-zinc-500">
                      {Math.round(poi.distance_m)} m
                    </span>
                  </div>
                );
              })}
              {trueResults.length === 0 && (
                <p className="text-sm text-zinc-400">Nessun risultato per questa posizione.</p>
              )}
              <p className="mt-2 text-xs text-zinc-400">
                <MdCheck size={12} className="mb-0.5 inline text-green-600" /> ancora nella
                top {TOP_N} con la posizione perturbata ·{" "}
                <MdClose size={12} className="mb-0.5 inline text-red-500" /> uscito dalla
                top {TOP_N} (o non più raggiungibile) a causa del rumore introdotto.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
