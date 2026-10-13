"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import {
  getEventClusters,
  getHeatmapPoints,
  type ClusterResult,
  type EventType,
  type HeatmapPoint,
} from "../services/api";
import { CATEGORIES } from "../lib/categories";

const PREFERRABLE_CATEGORIES = CATEGORIES.filter((c) => c.key !== "all");
const MAX_LISTED_CLUSTERS = 10;

const EVENT_TYPE_OPTIONS: { value: EventType; label: string; note: string }[] = [
  {
    value: "suggestion_shown",
    label: "Richieste di suggerimenti",
    note: "Ogni punto è la posizione da cui è stata chiesta una ricerca \"nelle vicinanze\": mostra dove si trova la domanda, cioè le aree in cui vengono generati più suggerimenti.",
  },
  {
    value: "poi_selected",
    label: "PoI selezionati",
    note: "Ogni punto è la posizione del PoI scelto dall'utente: mostra quali luoghi vengono consultati più spesso, indipendentemente da dove si trovava chi li ha selezionati.",
  },
  {
    value: "notification_sent",
    label: "Notifiche inviate",
    note: "Ogni punto è la posizione a cui è stata inviata una notifica contestuale.",
  },
];

const HeatmapMap = dynamic(() => import("./HeatmapMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-zinc-100">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-300 border-t-[#0077cc]" />
    </div>
  ),
});

/**
 * Spatial analytics page: heatmap of the geolocated events (filters: category, event type, dates)
 * and list of the dense areas found with DBSCAN, whose distance (eps) and minimum number of events can be set.
 * Events that belong to no dense area are counted as isolated. The list shows the 10 largest areas.
 * @returns the page content
 */
export default function AnalyticsClient() {
  const [category, setCategory] = useState("");
  const [eventType, setEventType] = useState<EventType | "">("suggestion_shown");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [eps, setEps] = useState("150");
  const [minPoints, setMinPoints] = useState("5");

  const [points, setPoints] = useState<HeatmapPoint[]>([]);
  const [clusterResult, setClusterResult] = useState<ClusterResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setLoading(true);
      setError(null);
      const filters = {
        category: category || null,
        eventType: (eventType as EventType) || null,
        startDate: startDate || null,
        endDate: endDate || null,
      };
      Promise.all([
        getHeatmapPoints(filters),
        getEventClusters({ ...filters, eps: Number(eps), minPoints: Number(minPoints) }),
      ])
        .then(([heatmapPoints, clusters]) => {
          setPoints(heatmapPoints);
          setClusterResult(clusters);
        })
        .catch((err) => setError(err.message))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(timeout);
  }, [category, eventType, startDate, endDate, eps, minPoints]);

  const clusters = clusterResult?.clusters ?? [];
  const maxCount = Math.max(1, ...clusters.map((c) => c.count));

  return (
    <div className="flex h-full w-full flex-col overflow-y-auto p-6">
      <h1 className="mb-1 text-2xl font-bold text-zinc-900">Analytics spaziale</h1>
      <p className="mb-5 max-w-2xl text-sm font-medium text-zinc-700">
        {EVENT_TYPE_OPTIONS.find((o) => o.value === eventType)?.note ??
          null}
      </p>

      <div className="mb-5 flex flex-wrap items-end gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-zinc-500">Categoria</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-10 w-40 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
          >
            <option value="">Tutte</option>
            {PREFERRABLE_CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-zinc-500">Cosa mostrare</label>
          <select
            value={eventType}
            onChange={(e) => setEventType(e.target.value as EventType | "")}
            className="h-10 w-72 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
          >
            {EVENT_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-zinc-500">Dal</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="h-10 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-zinc-500">Al</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="h-10 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-zinc-500">Distanza zone (m)</label>
          <input
            type="number"
            min={10}
            max={5000}
            value={eps}
            onChange={(e) => setEps(e.target.value)}
            className="h-10 w-28 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-zinc-500">Eventi minimi</label>
          <input
            type="number"
            min={1}
            max={1000}
            value={minPoints}
            onChange={(e) => setMinPoints(e.target.value)}
            className="h-10 w-28 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
          />
        </div>

        <div className="ml-auto rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm">
          <span className="font-bold text-zinc-900">{points.length}</span>{" "}
          <span className="text-zinc-500">eventi geolocalizzati</span>
        </div>
      </div>

      {error && (
        <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          Errore: {error}
        </p>
      )}

      <div className="grid flex-1 grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="relative min-h-[420px] overflow-hidden rounded-lg border border-zinc-200 lg:col-span-2">
          {loading ? (
            <div className="flex h-full w-full items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-300 border-t-[#0077cc]" />
            </div>
          ) : (
            <HeatmapMap points={points} clusters={clusters} />
          )}
        </div>

        <div className="rounded-lg border border-zinc-200 p-5">
          <h2 className="mb-1 text-sm font-semibold uppercase tracking-wide text-zinc-500">
            Zone più frequentate
          </h2>
          <p className="mb-4 text-xs text-zinc-400">
            Aree dense trovate con DBSCAN: ogni evento ha almeno {minPoints} eventi a meno di {eps} m
          </p>
          <div className="flex flex-col gap-3">
            {!loading && clusters.length === 0 && (
              <p className="text-sm text-zinc-400">Nessuna zona densa per i parametri selezionati.</p>
            )}
            {clusters.slice(0, MAX_LISTED_CLUSTERS).map((cluster, index) => (
              <div key={`${cluster.lat}-${cluster.lon}`}>
                <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                  <span className="truncate font-medium text-zinc-700">
                    {index + 1}. {cluster.nearest_poi ?? "—"}
                  </span>
                  <span className="shrink-0 text-zinc-500">{cluster.count}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100">
                  <div
                    className="h-full rounded-full bg-[#0077cc]"
                    style={{ width: `${(cluster.count / maxCount) * 100}%` }}
                  />
                </div>
                <p className="mt-1 font-mono text-xs text-zinc-400">
                  {cluster.lat.toFixed(4)}, {cluster.lon.toFixed(4)} · raggio {cluster.radius_m} m
                </p>
              </div>
            ))}
          </div>
          {clusterResult && (
            <p className="mt-4 border-t border-zinc-100 pt-3 text-xs text-zinc-500">
              {clusterResult.noise} eventi isolati su {clusterResult.total}, fuori da ogni zona
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
