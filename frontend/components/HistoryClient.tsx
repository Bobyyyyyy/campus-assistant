"use client";

import { useEffect, useState } from "react";
import { MdThumbDown, MdThumbUp } from "react-icons/md";
import { getUserHistory, setEventFeedback, type Feedback, type HistoryEntry } from "../services/api";
import { getOrCreateDashboardUserId } from "../lib/session";
import { eventTypeLabel } from "../lib/eventLabels";
import { reasonLabel } from "../lib/reason";
import CategoryBadge from "./CategoryBadge";

/**
 * Formats an ISO date in Italian format (dd/mm/yyyy, hh:mm).
 * @param iso date as ISO string
 * @returns the formatted date
 */
function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("it-IT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Table of the event history of the user (type, POI, reason, feedback), embedded in the profile page.
 * @returns the history table
 */
export default function HistoryClient() {
  const [userId, setUserId] = useState<string | null>(null);
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getOrCreateDashboardUserId()
      .then((id) => {
        setUserId(id);
        return getUserHistory(id);
      })
      .then(setEntries)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  /**
   * Saves the feedback on a suggestion: updates the UI immediately and restores the previous value if saving fails.
   * Choosing the same feedback again removes it.
   * @param entry history row being rated
   * @param value feedback chosen by the user
   */  
  function handleFeedback(entry: HistoryEntry, value: Feedback) {
    const next = entry.feedback === value ? null : value;

    setEntries((prev) =>
      prev.map((e) => (e.id === entry.id ? { ...e, feedback: next } : e))
    );

    setEventFeedback(entry.id, next).catch((err) => {
      console.warn("Failed to save feedback:", err);
      setEntries((prev) =>
        prev.map((e) => (e.id === entry.id ? { ...e, feedback: entry.feedback } : e))
      );
    });
  }

  return (
    <div>
      <h2 className="mb-1 text-sm font-semibold uppercase tracking-wide text-zinc-500">
        Storico suggerimenti
      </h2>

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
              <th className="px-4 py-3 font-semibold">Tipo</th>
              <th className="px-4 py-3 font-semibold">PoI</th>
              <th className="px-4 py-3 font-semibold">Motivo</th>
              <th className="px-4 py-3 font-semibold">Feedback</th>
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

            {!loading && entries.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-zinc-400">
                  Nessun evento registrato finora. Naviga la mappa o cerca suggerimenti
                  per popolare lo storico.
                </td>
              </tr>
            )}

            {!loading &&
              entries.map((entry) => (
                <tr key={entry.id} className="border-t border-zinc-100">
                  <td className="whitespace-nowrap px-4 py-3 text-zinc-500">
                    {formatTimestamp(entry.timestamp)}
                  </td>
                  <td className="px-4 py-3 text-zinc-700">
                    {eventTypeLabel(entry.event_type)}
                  </td>
                  <td className="px-4 py-3">
                    {entry.poi_name ? (
                      <span className="flex items-center gap-2">
                        <span className="font-medium text-zinc-900">{entry.poi_name}</span>
                        {entry.poi_category && (
                          <CategoryBadge category={entry.poi_category} />
                        )}
                      </span>
                    ) : (
                      <span className="text-zinc-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-zinc-600">
                    {entry.event_type === "suggestion_shown" && entry.reason
                      ? reasonLabel(entry.reason)
                      : "—"}
                  </td>
                  <td className="px-4 py-3">
                    {entry.event_type === "suggestion_shown" ? (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleFeedback(entry, "useful")}
                          aria-label="Utile"
                          className={`rounded-full p-1.5 ${
                            entry.feedback === "useful"
                              ? "bg-green-100 text-green-700"
                              : "text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600"
                          }`}
                        >
                          <MdThumbUp size={15} />
                        </button>
                        <button
                          onClick={() => handleFeedback(entry, "not_useful")}
                          aria-label="Non utile"
                          className={`rounded-full p-1.5 ${
                            entry.feedback === "not_useful"
                              ? "bg-red-100 text-red-700"
                              : "text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600"
                          }`}
                        >
                          <MdThumbDown size={15} />
                        </button>
                      </div>
                    ) : (
                      <span className="text-zinc-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
