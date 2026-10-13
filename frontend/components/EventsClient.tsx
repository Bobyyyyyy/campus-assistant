"use client";

import { useEffect, useState } from "react";
import { MdChevronLeft, MdChevronRight } from "react-icons/md";
import {
  getEvents,
  type EventLogEntry,
  type EventType,
  type Feedback,
} from "../services/api";
import { CATEGORIES } from "../lib/categories";
import { eventTypeLabel, feedbackLabel } from "../lib/eventLabels";
import { reasonLabel } from "../lib/reason";
import CategoryBadge from "./CategoryBadge";

const PAGE_SIZE = 25;
const PREFERRABLE_CATEGORIES = CATEGORIES.filter((c) => c.key !== "all");
const EVENT_TYPES: EventType[] = ["suggestion_shown", "poi_selected", "notification_sent"];
const REASONS = ["preferred_category", "open", "nearby"];
const FEEDBACKS: Feedback[] = ["useful", "not_useful", "saved", "ignored"];

/**
 * Formats the timestamp of an event in the campus time zone.
 * @param iso timestamp as ISO string
 * @returns the date and time, e.g. "12/10/2026, 15:42"
 */
function formatTimestamp(iso: string): string {
  return new Date(iso).toLocaleString("it-IT", {
    timeZone: "Europe/Rome",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Log of the contextual events of all users (suggestions shown, POIs selected, notifications sent) with the
 * context in which they were generated: reason, feedback and position. Filters on type, category, reason,
 * feedback and date range, with pagination. Filters are debounced by 250 ms.
 * @returns the page content
 */
export default function EventsClient() {
  const [eventType, setEventType] = useState("");
  const [category, setCategory] = useState("");
  const [reason, setReason] = useState("");
  const [feedback, setFeedback] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [page, setPage] = useState(0);

  const [events, setEvents] = useState<EventLogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setLoading(true);
      setError(null);
      getEvents({
        eventType: (eventType as EventType) || null,
        category: category || null,
        reason: reason || null,
        feedback: (feedback as Feedback) || null,
        startDate: startDate || null,
        endDate: endDate || null,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      })
        .then((data) => {
          setEvents(data.items);
          setTotal(data.total);
        })
        .catch((err) => setError(err.message))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(timeout);
  }, [eventType, category, reason, feedback, startDate, endDate, page]);

  /**
   * Updates a filter and goes back to the first page, since the number of results changes.
   * @param setter state setter of the filter
   * @param value new value of the filter
   */
  function changeFilter(setter: (value: string) => void, value: string) {
    setter(value);
    setPage(0);
  }

  const firstShown = total === 0 ? 0 : page * PAGE_SIZE + 1;
  const lastShown = Math.min((page + 1) * PAGE_SIZE, total);

  return (
    <div className="h-full w-full overflow-y-auto p-6">
      <h1 className="mb-1 text-2xl font-bold text-zinc-900">Registro eventi</h1>
      <p className="mb-5 text-sm text-zinc-500">
        Eventi contestuali generati dal sistema: chi, quando, su quale PoI e perché.
      </p>

      <div className="mb-5 flex flex-wrap items-end gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-zinc-500">Tipo</label>
          <select
            value={eventType}
            onChange={(e) => changeFilter(setEventType, e.target.value)}
            className="h-10 w-44 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
          >
            <option value="">Tutti</option>
            {EVENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {eventTypeLabel(t)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-zinc-500">Categoria</label>
          <select
            value={category}
            onChange={(e) => changeFilter(setCategory, e.target.value)}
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
          <label className="text-xs font-semibold text-zinc-500">Motivo</label>
          <select
            value={reason}
            onChange={(e) => changeFilter(setReason, e.target.value)}
            className="h-10 w-44 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
          >
            <option value="">Tutti</option>
            {REASONS.map((r) => (
              <option key={r} value={r}>
                {reasonLabel(r)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-zinc-500">Feedback</label>
          <select
            value={feedback}
            onChange={(e) => changeFilter(setFeedback, e.target.value)}
            className="h-10 w-36 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
          >
            <option value="">Tutti</option>
            {FEEDBACKS.map((f) => (
              <option key={f} value={f}>
                {feedbackLabel(f)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-zinc-500">Dal</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => changeFilter(setStartDate, e.target.value)}
            className="h-10 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-zinc-500">Al</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => changeFilter(setEndDate, e.target.value)}
            className="h-10 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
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
              <th className="px-4 py-3 font-semibold">Data</th>
              <th className="px-4 py-3 font-semibold">Utente</th>
              <th className="px-4 py-3 font-semibold">Tipo</th>
              <th className="px-4 py-3 font-semibold">PoI</th>
              <th className="px-4 py-3 font-semibold">Motivo</th>
              <th className="px-4 py-3 font-semibold">Feedback</th>
              <th className="px-4 py-3 font-semibold">Posizione</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-zinc-400">
                  Caricamento...
                </td>
              </tr>
            )}

            {!loading && events.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-zinc-400">
                  Nessun evento trovato.
                </td>
              </tr>
            )}

            {!loading &&
              events.map((event) => (
                <tr key={event.id} className="border-t border-zinc-100">
                  <td className="whitespace-nowrap px-4 py-3 text-zinc-600">
                    {formatTimestamp(event.timestamp)}
                  </td>
                  <td className="px-4 py-3 text-zinc-700">{event.user_name ?? "—"}</td>
                  <td className="px-4 py-3 font-medium text-zinc-900">
                    {eventTypeLabel(event.event_type)}
                  </td>
                  <td className="px-4 py-3">
                    {event.poi_name ? (
                      <div className="flex flex-col items-start gap-1">
                        <span className="text-zinc-900">{event.poi_name}</span>
                        {event.poi_category && <CategoryBadge category={event.poi_category} />}
                      </div>
                    ) : (
                      <span className="text-zinc-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-zinc-600">
                    {event.reason ? reasonLabel(event.reason) : "—"}
                  </td>
                  <td className="px-4 py-3 text-zinc-600">
                    {event.feedback ? feedbackLabel(event.feedback) : "—"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-zinc-500">
                    {event.lat != null && event.lon != null
                      ? `${event.lat.toFixed(4)}, ${event.lon.toFixed(4)}`
                      : "—"}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between text-sm text-zinc-500">
        <span>
          {firstShown}–{lastShown} di {total}
        </span>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0}
            className="flex h-9 items-center gap-1 rounded-lg border border-zinc-300 bg-white px-3 font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-40"
          >
            <MdChevronLeft size={18} />
            Precedente
          </button>
          <button
            onClick={() => setPage((p) => p + 1)}
            disabled={lastShown >= total}
            className="flex h-9 items-center gap-1 rounded-lg border border-zinc-300 bg-white px-3 font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-40"
          >
            Successiva
            <MdChevronRight size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
