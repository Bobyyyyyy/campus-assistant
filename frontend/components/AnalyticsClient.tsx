"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { getHeatmapPoints, type EventType, type HeatmapPoint } from "../services/api";
import { CATEGORIES } from "../lib/categories";

const PREFERRABLE_CATEGORIES = CATEGORIES.filter((c) => c.key !== "all");

const EVENT_TYPE_OPTIONS: { value: EventType; label: string; note: string }[] = [
  {
    value: "suggestion_shown",
    label: "Richieste di suggerimenti (dove si trovava l'utente)",
    note: "Ogni punto è la posizione da cui è stata chiesta una ricerca \"nelle vicinanze\": mostra dove si trova la domanda, cioè le aree in cui vengono generati più suggerimenti.",
  },
  {
    value: "poi_selected",
    label: "PoI selezionati (dove si trova il PoI)",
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

export default function AnalyticsClient() {
  const [category, setCategory] = useState("");
  const [eventType, setEventType] = useState<EventType | "">("suggestion_shown");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [points, setPoints] = useState<HeatmapPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setLoading(true);
      setError(null);
      getHeatmapPoints({
        category: category || null,
        eventType: (eventType as EventType) || null,
        startDate: startDate || null,
        endDate: endDate || null,
      })
        .then(setPoints)
        .catch((err) => setError(err.message))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(timeout);
  }, [category, eventType, startDate, endDate]);

  const topAreas = useMemo(() => {
    const buckets = new Map<string, { lat: number; lon: number; count: number }>();
    for (const p of points) {
      // ~111m grid cells: fine enough to separate nearby buildings, coarse
      // enough that a handful of clicks in the same spot count as one area.
      const key = `${p.lat.toFixed(3)},${p.lon.toFixed(3)}`;
      const bucket = buckets.get(key);
      if (bucket) {
        bucket.count += 1;
      } else {
        buckets.set(key, { lat: p.lat, lon: p.lon, count: 1 });
      }
    }
    const sorted = [...buckets.values()].sort((a, b) => b.count - a.count).slice(0, 8);
    const max = Math.max(1, ...sorted.map((b) => b.count));
    return sorted.map((b) => ({ ...b, pct: (b.count / max) * 100 }));
  }, [points]);

  return (
    <div className="flex h-full w-full flex-col overflow-y-auto p-6">
      <h1 className="mb-1 text-2xl font-bold text-zinc-900">Analytics spaziale</h1>
      <p className="mb-1 max-w-2xl text-sm text-zinc-500">
        Heatmap da <code>/events/heatmap</code>. &quot;Richieste di suggerimenti&quot; e &quot;PoI
        selezionati&quot; rispondono a due domande diverse — da dove si cercano i servizi,
        contro quali servizi vengono scelti — per questo di default sono mostrati
        separatamente e non mescolati insieme.
      </p>
      <p className="mb-5 max-w-2xl text-sm font-medium text-zinc-700">
        {EVENT_TYPE_OPTIONS.find((o) => o.value === eventType)?.note ??
          "Vista mista: attenzione, combina posizioni di ricerca e posizioni di PoI, due significati diversi."}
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
            <option value="">Tutti insieme (sconsigliato: mischia i due significati)</option>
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
            <HeatmapMap points={points} />
          )}
        </div>

        <div className="rounded-lg border border-zinc-200 p-5">
          <h2 className="mb-1 text-sm font-semibold uppercase tracking-wide text-zinc-500">
            Aree più frequentate
          </h2>
          <p className="mb-4 text-xs text-zinc-400">
            Eventi raggruppati per zona (~100 m), le più frequenti in cima.
          </p>
          <div className="flex flex-col gap-3">
            {!loading && topAreas.length === 0 && (
              <p className="text-sm text-zinc-400">Nessun dato per i filtri selezionati.</p>
            )}
            {topAreas.map((area) => (
              <div key={`${area.lat}-${area.lon}`}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="font-mono text-xs text-zinc-600">
                    {area.lat.toFixed(4)}, {area.lon.toFixed(4)}
                  </span>
                  <span className="text-zinc-500">{area.count}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100">
                  <div
                    className="h-full rounded-full bg-[#0077cc]"
                    style={{ width: `${area.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
