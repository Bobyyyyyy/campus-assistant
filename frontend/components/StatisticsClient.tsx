"use client";

import { useEffect, useMemo, useState } from "react";
import { MdMyLocation } from "react-icons/md";
import {
  getAllPOIs,
  getEventStats,
  getGeofences,
  type EventStats,
  type Geofence,
  type POI,
} from "../services/api";
import { CATEGORIES, colorForCategory, labelForCategory } from "../lib/categories";
import { reasonLabel } from "../lib/reason";
import HourlyChart from "./HourlyChart";
import FeedbackChart from "./FeedbackChart";
import AreaPicker from "./AreaPicker";

const PREFERRABLE_CATEGORIES = CATEGORIES.filter((c) => c.key !== "all");
const BOLOGNA_CENTER = { lat: "44.4949", lon: "11.3426" };

/**
 * Aggregate statistics with filters on category, date range and area (a circle chosen on a map, or a geofence): counters,
 * events inside and outside the area, charts by category,
 * most viewed POIs, suggestion reasons, events by hour of the day, user feedback, trend over time and composition
 * of the catalog. Filters are debounced by 250 ms.
 * @returns the page content
 */
export default function StatisticsClient() {
  const [pois, setPois] = useState<POI[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [category, setCategory] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [areaEnabled, setAreaEnabled] = useState(false);
  const [lat, setLat] = useState(BOLOGNA_CENTER.lat);
  const [lon, setLon] = useState(BOLOGNA_CENTER.lon);
  const [radius, setRadius] = useState("1000");
  const [geofences, setGeofences] = useState<Geofence[]>([]);
  const [geofenceId, setGeofenceId] = useState("");

  const [stats, setStats] = useState<EventStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(true);
  const [statsError, setStatsError] = useState<string | null>(null);

  useEffect(() => {
    getGeofences()
      .then(setGeofences)
      .catch(() => setGeofences([]));
  }, []);

  useEffect(() => {
    getAllPOIs()
      .then(setPois)
      .catch((err) => setCatalogError(err.message))
      .finally(() => setLoadingCatalog(false));
  }, []);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setLoadingStats(true);
      setStatsError(null);
      getEventStats({
        category: category || null,
        startDate: startDate || null,
        endDate: endDate || null,
        lat: areaEnabled && !geofenceId ? Number(lat) : null,
        lon: areaEnabled && !geofenceId ? Number(lon) : null,
        radius: areaEnabled && !geofenceId ? Number(radius) : null,
        geofenceId: areaEnabled && geofenceId ? Number(geofenceId) : null,
      })
        .then(setStats)
        .catch((err) => setStatsError(err.message))
        .finally(() => setLoadingStats(false));
    }, 250);
    return () => clearTimeout(timeout);
  }, [category, startDate, endDate, areaEnabled, lat, lon, radius, geofenceId]);

  /**
   * Sets the center of the area filter from the browser position and enables the filter.
   */
  function handleLocateArea() {
    if (!navigator.geolocation)
      return;

    navigator.geolocation.getCurrentPosition((pos) => {
      setLat(String(pos.coords.latitude));
      setLon(String(pos.coords.longitude));
      setAreaEnabled(true);
    });
  }

  /**
   * Sets the center of the area filter from a click on the map.
   * @param pickedLat latitude of the click
   * @param pickedLon longitude of the click
   */
  function handleAreaPick(pickedLat: number, pickedLon: number) {
    setLat(pickedLat.toFixed(5));
    setLon(pickedLon.toFixed(5));
  }

  const selectedGeofence = geofences.find((g) => String(g.id) === geofenceId) ?? null;
  const areaCenter: [number, number] | null =
    Number.isFinite(Number(lat)) && Number.isFinite(Number(lon)) ? [Number(lat), Number(lon)] : null;

  const visible = useMemo(() => pois.filter((p) => !p.hidden), [pois]);

  const catalogPerCategory = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of visible)
      counts[p.category] = (counts[p.category] ?? 0) + 1;

    return toBars(Object.entries(counts).map(([category, count]) => ({ category, count })));
  }, [visible]);

  const usagePerCategory = useMemo(
    () => toBars(stats?.by_category ?? []),
    [stats]
  );

  const topPois = useMemo(() => {
    const max = Math.max(1, ...(stats?.top_pois ?? []).map((p) => p.count));
    return (stats?.top_pois ?? []).map((p) => ({ ...p, pct: (p.count / max) * 100 }));
  }, [stats]);

  const byReason = useMemo(() => {
    const max = Math.max(1, ...(stats?.by_reason ?? []).map((r) => r.count));
    return (stats?.by_reason ?? []).map((r) => ({ ...r, pct: (r.count / max) * 100 }));
  }, [stats]);

  const timeline = useMemo(() => {
    const max = Math.max(1, ...(stats?.timeline ?? []).map((t) => t.count));
    return (stats?.timeline ?? []).map((t) => ({ ...t, pct: (t.count / max) * 100 }));
  }, [stats]);

  return (
    <div className="h-full w-full overflow-y-auto p-6">
      <h1 className="mb-1 text-2xl font-bold text-zinc-900">Statistiche</h1>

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

        <label className="flex h-10 items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-700">
          <input
            type="checkbox"
            checked={areaEnabled}
            onChange={(e) => setAreaEnabled(e.target.checked)}
          />
          Filtra per area
        </label>

        {areaEnabled && (
          <>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-zinc-500">Area</label>
              <select
                value={geofenceId}
                onChange={(e) => setGeofenceId(e.target.value)}
                className="h-10 w-52 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
              >
                <option value="">Cerchio sulla mappa</option>
                {geofences.map((g) => (
                  <option key={g.id} value={g.id}>
                    Geofence: {g.name} ({g.shape === "circle" ? "cerchio" : "poligono"}){g.user_name ? ` - ${g.user_name}` : ""}
                  </option>
                ))}
              </select>
            </div>

            {!geofenceId && (
              <>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-zinc-500">Raggio (m)</label>
                  <input
                    type="number"
                    min={10}
                    value={radius}
                    onChange={(e) => setRadius(e.target.value)}
                    className="h-10 w-24 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
                  />
                </div>
                <button
                  onClick={handleLocateArea}
                  className="flex h-10 items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
                >
                  <MdMyLocation size={16} />
                  Usa la mia posizione
                </button>
              </>
            )}

            <div className="basis-full">
              <p className="mb-2 text-xs text-zinc-500">
                {geofenceId
                  ? "Statistiche limitate agli eventi che cadono dentro il geofence scelto."
                  : `Clicca sulla mappa per scegliere il centro dell'area (${lat}, ${lon}).`}
              </p>
              <AreaPicker
                center={areaCenter}
                radius={Number(radius) || null}
                geofence={selectedGeofence}
                onPick={geofenceId ? undefined : handleAreaPick}
              />
            </div>
          </>
        )}
      </div>

      {statsError && (
        <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          Errore statistiche: {statsError}
        </p>
      )}
      {catalogError && (
        <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          Errore catalogo: {catalogError}
        </p>
      )}

      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label="Suggerimenti generati" value={stats?.total_suggestions ?? 0} />
        <StatCard label="PoI selezionati" value={stats?.total_selections ?? 0} />
        <StatCard label="PoI totali (catalogo)" value={visible.length} />
        <StatCard label="Categorie" value={CATEGORIES.length - 1} />
      </div>

      {stats?.area_comparison && (
        <div className="mb-6">
          <Panel title="Eventi dentro e fuori dall'area" loading={loadingStats}>
            <BarRow
              label="Dentro l'area"
              count={stats.area_comparison.inside}
              pct={(stats.area_comparison.inside / Math.max(1, stats.area_comparison.inside, stats.area_comparison.outside)) * 100}
              color="#0077cc"
            />
            <BarRow
              label="Fuori dall'area"
              count={stats.area_comparison.outside}
              pct={(stats.area_comparison.outside / Math.max(1, stats.area_comparison.inside, stats.area_comparison.outside)) * 100}
              color="#a1a1aa"
            />
          </Panel>
        </div>
      )}

      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Categorie più richieste (suggerimenti)" loading={loadingStats}>
          {usagePerCategory.length === 0 ? (
            <EmptyNote />
          ) : (
            usagePerCategory.map(({ key, count, pct }) => (
              <BarRow
                key={key}
                label={labelForCategory(key)}
                count={count}
                pct={pct}
                color={colorForCategory(key)}
              />
            ))
          )}
        </Panel>

        <Panel title="PoI per categoria (catalogo)" loading={loadingCatalog}>
          {catalogPerCategory.length === 0 ? (
            <EmptyNote />
          ) : (
            catalogPerCategory.map(({ key, count, pct }) => (
              <BarRow
                key={key}
                label={labelForCategory(key)}
                count={count}
                pct={pct}
                color={colorForCategory(key)}
              />
            ))
          )}
        </Panel>

        <Panel title="PoI più consultati" loading={loadingStats}>
          {topPois.length === 0 ? (
            <EmptyNote />
          ) : (
            topPois.map((p) => (
              <BarRow
                key={p.id}
                label={p.name}
                count={p.count}
                pct={p.pct}
                color={colorForCategory(p.category)}
              />
            ))
          )}
        </Panel>

        <Panel title="Motivo dei suggerimenti" loading={loadingStats}>
          {byReason.length === 0 ? (
            <EmptyNote />
          ) : (
            byReason.map((r) => (
              <BarRow
                key={r.reason}
                label={reasonLabel(r.reason)}
                count={r.count}
                pct={r.pct}
                color="#0077cc"
              />
            ))
          )}
        </Panel>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Eventi per ora del giorno" loading={loadingStats}>
          {(stats?.by_hour ?? []).length === 0 ? (
            <EmptyNote />
          ) : (
            <HourlyChart data={stats?.by_hour ?? []} />
          )}
        </Panel>

        <Panel title="Feedback degli utenti" loading={loadingStats}>
          {(stats?.by_feedback ?? []).length === 0 ? (
            <EmptyNote />
          ) : (
            <FeedbackChart data={stats?.by_feedback ?? []} />
          )}
        </Panel>
      </div>

      <Panel title="Suggerimenti nel tempo" loading={loadingStats}>
        {timeline.length === 0 ? (
          <EmptyNote />
        ) : (
          timeline.map((t) => (
            <BarRow key={t.day} label={t.day} count={t.count} pct={t.pct} color="#0077cc" />
          ))
        )}
      </Panel>
    </div>
  );
}

/**
 * Sorts items by count and computes each width as a percentage of the maximum.
 * @param items categories with their counts
 * @returns bars with key, count and pct (0-100)
 */
function toBars(items: { category: string; count: number }[]) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return [...items]
    .sort((a, b) => b.count - a.count)
    .map((i) => ({ key: i.category, count: i.count, pct: (i.count / max) * 100 }));
}

/**
 * Box with a title that shows "Caricamento..." instead of the content while loading.
 * @param props.title title of the box
 * @param props.loading true while the data is loading
 * @param props.children content of the box
 * @returns the box
 */
function Panel({ title, loading, children }: { title: string; loading: boolean; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-zinc-200 p-5">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-zinc-500">
        {title}
      </h2>
      {loading ? (
        <p className="text-sm text-zinc-400">Caricamento...</p>
      ) : (
        <div className="flex flex-col gap-4">{children}</div>
      )}
    </div>
  );
}

/**
 * Message shown when no data matches the active filters.
 * @returns the message
 */
function EmptyNote() {
  return <p className="text-sm text-zinc-400">Nessun dato disponibile per i filtri selezionati.</p>;
}

/**
 * Row of a bar chart: label, count and a bar proportional to the value.
 * @param props.label text of the row
 * @param props.count value shown on the right
 * @param props.pct width of the bar, from 0 to 100
 * @param props.color color of the bar
 * @returns the row
 */
function BarRow({ label, count, pct, color }: { label: string; count: number; pct: number; color: string }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-3 text-sm">
        <span className="truncate font-medium text-zinc-700">{label}</span>
        <span className="shrink-0 text-zinc-500">{count}</span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-100">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

/**
 * Card with a number and its description.
 * @param props.label description of the number
 * @param props.value number to show
 * @returns the card
 */
function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-zinc-200 p-4">
      <p className="text-2xl font-bold text-zinc-900">{value}</p>
      <p className="text-xs font-medium text-zinc-500">{label}</p>
    </div>
  );
}
