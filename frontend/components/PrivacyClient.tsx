"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { MdMyLocation, MdRefresh, MdPlayArrow, MdCheck, MdClose } from "react-icons/md";
import { getNearby, type NearbyPOI } from "../services/api";
import { perturbCoordinate } from "../lib/privacy";
import { haversineMeters } from "../lib/geo";
import CategoryBadge from "./CategoryBadge";

const BOLOGNA_CENTER = { lat: 44.4949, lon: 11.3426 };
const RADIUS_LEVELS = [0, 100, 250, 500, 1000, 1500, 2000];
const TRIALS_PER_LEVEL = 4;
const TOP_N = 5;

const PrivacyMap = dynamic(() => import("./PrivacyMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-zinc-100">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-300 border-t-[#0077cc]" />
    </div>
  ),
});

type AnalysisRow = {
  radius: number;
  overlapPct: number;
  avgDistanceError: number | null;
};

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

  const [analysis, setAnalysis] = useState<AnalysisRow[] | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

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

  function runAnalysis() {
    setAnalyzing(true);
    setError(null);
    getNearby(lat, lon, null)
      .then((trueData) => {
        const trueTop = trueData.slice(0, TOP_N);
        const trueTopIds = trueTop.map((p) => p.id);
        const trueDistanceById = new Map(trueTop.map((p) => [p.id, p.distance_m]));

        return Promise.all(
          RADIUS_LEVELS.map((r) =>
            Promise.all(
              Array.from({ length: TRIALS_PER_LEVEL }, () => {
                const p = perturbCoordinate(lat, lon, r);
                return getNearby(p.lat, p.lon, null);
              })
            ).then((trials) => {
              let overlapSum = 0;
              let errorSum = 0;
              let errorCount = 0;
              for (const trialResults of trials) {
                const trialIds = new Set(trialResults.slice(0, TOP_N).map((p) => p.id));
                const overlap = trueTopIds.filter((id) => trialIds.has(id)).length;
                overlapSum += overlap / TOP_N;
                for (const p of trialResults) {
                  const trueDist = trueDistanceById.get(p.id);
                  if (trueDist !== undefined) {
                    errorSum += Math.abs(p.distance_m - trueDist);
                    errorCount += 1;
                  }
                }
              }
              const row: AnalysisRow = {
                radius: r,
                overlapPct: (overlapSum / TRIALS_PER_LEVEL) * 100,
                avgDistanceError: errorCount > 0 ? errorSum / errorCount : null,
              };
              return row;
            })
          )
        );
      })
      .then(setAnalysis)
      .catch((err) => setError(err.message))
      .finally(() => setAnalyzing(false));
  }

  const displacement = useMemo(
    () => haversineMeters(lat, lon, perturbed.lat, perturbed.lon),
    [lat, lon, perturbed]
  );

  const perturbedTopIds = useMemo(
    () => new Set(perturbedResults.slice(0, TOP_N).map((p) => p.id)),
    [perturbedResults]
  );

  const maxError = useMemo(
    () => Math.max(1, ...(analysis ?? []).map((r) => r.avgDistanceError ?? 0)),
    [analysis]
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

      <div className="rounded-lg border border-zinc-200 p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">
            Impatto privacy vs qualità del servizio
          </h2>
          <button
            onClick={runAnalysis}
            disabled={analyzing}
            className="flex items-center gap-1.5 rounded-lg bg-[#0077cc] px-3 py-2 text-sm font-semibold text-white hover:bg-[#0066b3] disabled:opacity-60"
          >
            <MdPlayArrow size={16} />
            {analyzing ? "Analisi in corso..." : "Esegui analisi"}
          </button>
        </div>

        {!analysis && !analyzing && (
          <p className="text-sm text-zinc-400">
            Esegue {RADIUS_LEVELS.length} livelli di raggio × {TRIALS_PER_LEVEL} campioni
            casuali ciascuno, confrontando ogni volta i risultati con quelli ottenuti dalla
            posizione reale.
          </p>
        )}

        {analysis && (
          <div className="flex flex-col gap-4">
            {analysis.map((row) => (
              <div key={row.radius} className="grid grid-cols-[80px_1fr_1fr] items-center gap-4">
                <span className="text-sm font-semibold text-zinc-700">{row.radius} m</span>

                <div>
                  <div className="mb-1 flex justify-between text-xs text-zinc-500">
                    <span>Qualità risultati (overlap top-{TOP_N})</span>
                    <span>{row.overlapPct.toFixed(0)}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100">
                    <div
                      className="h-full rounded-full bg-green-500"
                      style={{ width: `${row.overlapPct}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-xs text-zinc-500">
                    <span>Errore medio di distanza</span>
                    <span>
                      {row.avgDistanceError !== null
                        ? `${Math.round(row.avgDistanceError)} m`
                        : "n/d"}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100">
                    <div
                      className="h-full rounded-full bg-[#e67e22]"
                      style={{
                        width: `${((row.avgDistanceError ?? 0) / maxError) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            ))}
            <p className="mt-1 text-xs text-zinc-400">
              Raggio 0 m = nessuna perturbazione (baseline). All&apos;aumentare del raggio
              la privacy aumenta, ma l&apos;overlap con i risultati reali scende e l&apos;errore
              di distanza riportato cresce: è il trade-off privacy / qualità del servizio.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
