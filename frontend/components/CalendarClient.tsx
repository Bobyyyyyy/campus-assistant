"use client";

import { useEffect, useState } from "react";
import { MdAdd, MdDelete, MdDirections, MdMyLocation, MdNearMe, MdWarning} from "react-icons/md";
import { createCalendarEvent, deleteCalendarEvent, getCalendarEvents, getNextCalendarEvent, getPOIsByName, type CalendarEventEntry, type NextCalendarEvent, type POI,} from "../services/api";
import { getOrCreateDashboardUserId } from "../lib/session";
import { haversineMeters } from "../lib/geo";
import CategoryBadge from "./CategoryBadge";

const NEAR_START_MINUTES = 20;
const FAR_DISTANCE_M = 300;

/**
 * Formats date and time in Italian (weekday, day, month, hour, minutes).
 * @param iso date as ISO string
 * @returns the formatted date
 */
function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("it-IT", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Computes the minutes left before a date.
 * @param iso date as ISO string
 * @returns minutes left, negative if the date is in the past
 */
function minutesUntil(iso: string): number {
  return Math.round((new Date(iso).getTime() - Date.now()) / 60000);
}

/**
 * Builds the countdown text: "in corso", "tra N min" or "tra Nh Mm".
 * @param iso start of the event as ISO string
 * @returns the countdown text
 */
function countdownLabel(iso: string): string {
  const minutes = minutesUntil(iso);

  if (minutes < 0) 
    return "in corso";

  if (minutes < 60) 
    return `tra ${minutes} min`;

  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;

  return `tra ${hours}h${rest > 0 ? ` ${rest}m` : ""}`;
}

/**
 * Internal agenda: next event with countdown, links for directions and nearby services, warning when the user is
 * more than 300 m from the room and the event starts within 20 minutes, entry form and table of events.
 * @returns the page content
 */
export default function CalendarClient() {
  const [userId, setUserId] = useState<string | null>(null);
  const [nextEvent, setNextEvent] = useState<NextCalendarEvent | null>(null);
  const [events, setEvents] = useState<CalendarEventEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [room, setRoom] = useState("");
  const [poiQuery, setPoiQuery] = useState("");
  const [poiResults, setPoiResults] = useState<POI[]>([]);
  const [selectedPoi, setSelectedPoi] = useState<POI | null>(null);
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [distance, setDistance] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);

  /**
   * Reloads the next event and the list of events, and resets the computed distance.
   * @param id identifier of the user
   */  
  function refresh(id: string) {
    Promise.all([getNextCalendarEvent(id), getCalendarEvents(id)])
      .then(([next, list]) => {
        setNextEvent(next);
        setEvents(list);
        setDistance(null);
      })
      .catch((err) => setError(err.message));
  }

  useEffect(() => {
    getOrCreateDashboardUserId()
      .then((id) => {
        setUserId(id);
        refresh(id);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const trimmed = poiQuery.trim();
    if (trimmed.length === 0) {
      return;
    }

    const timeout = setTimeout(() => {
      getPOIsByName(trimmed)
        .then((data) => setPoiResults(data.slice(0, 6)))
        .catch(() => setPoiResults([]));
    }, 250);

    return () => clearTimeout(timeout);
  }, [poiQuery]);

  /**
   * Validates title and start time, creates the event and clears the form.
   * @param e submit event, used to prevent the page reload
   */  
  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;
    if (title.trim().length === 0 || !startTime) {
      setFormError("Titolo e data/ora di inizio sono obbligatori");
      return;
    }
    setSaving(true);
    setFormError(null);
    createCalendarEvent(userId, {
      title: title.trim(),
      room: room.trim().length > 0 ? room.trim() : null,
      poi_id: selectedPoi?.id ?? null,
      start_time: new Date(startTime).toISOString(),
      end_time: endTime.length > 0 ? new Date(endTime).toISOString() : null,
    })
      .then(() => {
        setTitle("");
        setRoom("");
        setPoiQuery("");
        setSelectedPoi(null);
        setStartTime("");
        setEndTime("");
        refresh(userId);
      })
      .catch((err) => setFormError(err.message))
      .finally(() => setSaving(false));
  }

  /**
   * Asks for confirmation and deletes an agenda event.
   * @param id identifier of the agenda event
   */  
  function handleDelete(id: number) {
    if (!userId) 
      return;
    
    if (!confirm("Eliminare questo impegno dall'agenda?")) 
      return;
    
    deleteCalendarEvent(id)
      .then(() => refresh(userId))
      .catch((err) => setError(err.message));
  }

  /**
   * Reads the position from the browser and computes the distance from the POI of the next event.
   */  
  function handleCheckDistance() {
    if (!navigator.geolocation || !nextEvent?.lat || !nextEvent?.lon) 
      return;
    
    setLocating(true);
    
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDistance(
          haversineMeters(
            pos.coords.latitude,
            pos.coords.longitude,
            nextEvent.lat!,
            nextEvent.lon!
          )
        );
        setLocating(false);
      },
      () => setLocating(false)
    );
  }

  const mapsUrl = nextEvent?.lat && nextEvent?.lon
      ? `https://www.google.com/maps/dir/?api=1&destination=${nextEvent.lat},${nextEvent.lon}`
      : null;

  const nearbyUrl = nextEvent?.lat && nextEvent?.lon
      ? `/suggerimenti?lat=${nextEvent.lat}&lon=${nextEvent.lon}`
      : null;

  const isSoon = nextEvent ? minutesUntil(nextEvent.start_time) <= NEAR_START_MINUTES : false;
  const isFar = distance !== null && distance > FAR_DISTANCE_M;

  return (
    <div className="h-full w-full overflow-y-auto p-6">
      <h1 className="mb-1 text-2xl font-bold text-zinc-900">Calendario</h1>
      {error && (
        <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          Errore: {error}
        </p>
      )}

      {!loading && (
        <div className="mb-6 rounded-lg border border-zinc-200 p-5">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">
            Prossimo impegno
          </h2>

          {!nextEvent ? (
            <p className="text-sm text-zinc-400">Nessun impegno futuro in agenda.</p>
          ) : (
            <div>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="text-lg font-bold text-zinc-900">{nextEvent.title}</span>
                <span className="rounded-full bg-[#0077cc]/10 px-2.5 py-1 text-xs font-semibold text-[#0077cc]">
                  {countdownLabel(nextEvent.start_time)}
                </span>
                {nextEvent.poi_category && (
                  <CategoryBadge category={nextEvent.poi_category} />
                )}
              </div>
              <p className="mb-1 text-sm text-zinc-600">
                {formatDateTime(nextEvent.start_time)}
                {nextEvent.room && <> - Aula {nextEvent.room}</>}
                {nextEvent.poi_name && <> - {nextEvent.poi_name}</>}
              </p>

              {isSoon && isFar && (
                <p className="mb-3 mt-2 flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
                  <MdWarning size={16} />
                  Sei a {Math.round(distance!)} m dall&apos;aula e l&apos;impegno inizia{" "}
                  {countdownLabel(nextEvent.start_time)}: potresti fare tardi.
                </p>
              )}
              {distance !== null && !isFar && (
                <p className="mb-3 mt-2 text-sm text-green-700">
                  Sei a circa {Math.round(distance)} m dall&apos;aula.
                </p>
              )}

              <div className="mt-3 flex flex-wrap gap-2">
                {mapsUrl && (
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 rounded-lg bg-[#0077cc] px-3 py-2 text-sm font-semibold text-white hover:bg-[#0066b3]"
                  >
                    <MdDirections size={16} />
                    Percorso verso l&apos;aula
                  </a>
                )}
                {nearbyUrl && (
                  <a
                    href={nearbyUrl}
                    className="flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
                  >
                    <MdNearMe size={16} />
                    Servizi vicini prima della lezione
                  </a>
                )}
                {nextEvent.lat && nextEvent.lon && (
                  <button
                    onClick={handleCheckDistance}
                    disabled={locating}
                    className="flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-60"
                  >
                    <MdMyLocation size={16} />
                    {locating ? "Localizzazione..." : "Controlla la mia distanza"}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="mb-6 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">
          Nuovo impegno
        </h2>
        <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-zinc-500">Titolo *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Es. Lezione Sistemi Context-Aware"
              className="h-10 w-56 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-zinc-500">Aula *</label>
            <input
              type="text"
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              className="h-10 w-32 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
            />
          </div>

          <div className="relative flex flex-col gap-1">
            <label className="text-xs font-semibold text-zinc-500">PoI collegato *</label>
            {selectedPoi ? (
              <div className="flex h-10 w-48 items-center justify-between rounded-lg border border-[#0077cc] bg-[#0077cc]/5 px-3 text-sm">
                <span className="truncate text-zinc-800">{selectedPoi.name}</span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPoi(null);
                    setPoiQuery("");
                  }}
                  className="ml-2 text-zinc-400 hover:text-zinc-700"
                >
                  ×
                </button>
              </div>
            ) : (
              <input
                type="text"
                value={poiQuery}
                onChange={(e) => setPoiQuery(e.target.value)}
                placeholder="Cerca per nome..."
                className="h-10 w-48 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
              />
            )}
            {!selectedPoi && poiQuery.trim().length > 0 && poiResults.length > 0 && (
              <div className="absolute top-full z-10 mt-1 w-64 rounded-lg border border-zinc-200 bg-white py-1 shadow-lg">
                {poiResults.map((p) => (
                  <button
                    type="button"
                    key={p.id}
                    onClick={() => {
                      setSelectedPoi(p);
                      setPoiResults([]);
                    }}
                    className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-zinc-50"
                  >
                    <span className="truncate">{p.name}</span>
                    <CategoryBadge category={p.category} />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-zinc-500">Inizio *</label>
            <input
              type="datetime-local"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="h-10 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-zinc-500">Fine</label>
            <input
              type="datetime-local"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="h-10 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex h-10 items-center gap-1.5 rounded-lg bg-[#0077cc] px-4 text-sm font-semibold text-white hover:bg-[#0066b3] disabled:opacity-60"
          >
            <MdAdd size={18} />
            Aggiungi
          </button>
        </form>
        {formError && <p className="mt-2 text-sm text-red-700">{formError}</p>}
      </div>

      <div className="overflow-hidden rounded-lg border border-zinc-200">
        <table className="w-full text-left text-sm">
          <thead className="bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
            <tr>
              <th className="px-4 py-3 font-semibold">Data</th>
              <th className="px-4 py-3 font-semibold">Titolo</th>
              <th className="px-4 py-3 font-semibold">Aula</th>
              <th className="px-4 py-3 font-semibold">PoI</th>
              <th className="px-4 py-3 font-semibold"></th>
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
            {!loading && events.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-zinc-400">
                  Nessun impegno in agenda.
                </td>
              </tr>
            )}
            {!loading &&
              events.map((ev) => (
                <tr key={ev.id} className="border-t border-zinc-100">
                  <td className="whitespace-nowrap px-4 py-3 text-zinc-500">
                    {formatDateTime(ev.start_time)}
                  </td>
                  <td className="px-4 py-3 font-medium text-zinc-900">{ev.title}</td>
                  <td className="px-4 py-3 text-zinc-600">{ev.room ?? "—"}</td>
                  <td className="px-4 py-3">
                    {ev.poi_name ? (
                      <span className="flex items-center gap-2">
                        {ev.poi_name}
                        {ev.poi_category && <CategoryBadge category={ev.poi_category} />}
                      </span>
                    ) : (
                      <span className="text-zinc-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleDelete(ev.id)}
                      aria-label={`Elimina ${ev.title}`}
                      className="rounded-full p-1.5 text-zinc-500 hover:bg-red-50 hover:text-red-600"
                    >
                      <MdDelete size={16} />
                    </button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
