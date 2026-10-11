"use client";

import { useEffect, useMemo, useState } from "react";
import { MdAdd, MdDelete, MdEdit, MdInfoOutline, MdPlace } from "react-icons/md";
import {
  deletePOI,
  getAllPOIs,
  getPOIsByCategory,
  getPOIsByName,
  type POI,
} from "../services/api";
import type { CategoryKey } from "../lib/categories";
import { logEvent } from "../lib/session";
import CategoryFilterBar from "./CategoryFilterBar";
import CategoryBadge from "./CategoryBadge";
import PoiDetailPanel from "./PoiDetailPanel";
import PoiFormModal from "./PoiFormModal";

/**
 * Table of POIs with search by name, category filter and CRUD (create, edit, delete).
 * Requests are debounced by 250 ms and use the endpoint matching the active filter.
 * @returns the page content
 */
export default function PoiListClient() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<CategoryKey>("all");
  const [pois, setPois] = useState<POI[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedPoiId, setSelectedPoiId] = useState<number | null>(null);
  const [editingPoi, setEditingPoi] = useState<POI | null | undefined>(undefined);
  const [refreshKey, setRefreshKey] = useState(0);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const trimmed = search.trim();

    const timeout = setTimeout(() => {
      setLoading(true);
      setError(null);

      const request =
        trimmed.length > 0
          ? getPOIsByName(trimmed)
          : category !== "all"
            ? getPOIsByCategory(category)
            : getAllPOIs();

      request
        .then((data) => {
          if (cancelled) return;
          setPois(data);
        })
        .catch((err) => {
          if (cancelled) return;
          setError(err.message);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [search, category, refreshKey]);

  /**
   * Asks for confirmation, deletes a POI and reloads the list; shows the error if the deletion fails.
   * @param poi the POI to delete
   */  
  function handleDelete(poi: POI) {
    if (!confirm(`Eliminare "${poi.name}"? L'operazione non è reversibile.`)) return;
    setDeleteError(null);
    deletePOI(poi.id)
      .then(() => setRefreshKey((k) => k + 1))
      .catch((err) => setDeleteError(err.message));
  }

  const filtered = useMemo(() => {
    return pois.filter((p) => {
      const matchesCategory = category === "all" || p.category === category;
      const matchesSearch =
        search.trim().length === 0 ||
        p.name.toLowerCase().includes(search.trim().toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [pois, category, search]);

  return (
    <div className="relative flex h-full w-full">
      <div className="h-full flex-1 overflow-y-auto p-6">
        <div className="mb-1 flex items-start justify-between gap-3">
          <h1 className="text-2xl font-bold text-zinc-900">Punti di interesse</h1>
          <button
            onClick={() => setEditingPoi(null)}
            className="flex shrink-0 items-center gap-1.5 rounded-lg bg-[#0077cc] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0066b3]"
          >
            <MdAdd size={18} />
            Nuovo PoI
          </button>
        </div>
        <p className="mb-5 text-sm text-zinc-500">
          Elenco dei PoI del campus, con ricerca per nome, filtro per categoria e
          gestione CRUD (creazione, modifica, eliminazione).
        </p>

        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="text"
            placeholder="Cerca per nome..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-10 w-full max-w-xs rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc] sm:w-64"
          />
          <CategoryFilterBar selected={category} onSelect={setCategory} />
        </div>

        {error && (
          <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            Errore: {error}
          </p>
        )}
        {deleteError && (
          <p className="mb-4 flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            <MdInfoOutline size={16} className="mt-0.5 shrink-0" />
            {deleteError}
          </p>
        )}

        <div className="overflow-hidden rounded-lg border border-zinc-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Nome</th>
                <th className="px-4 py-3 font-semibold">Categoria</th>
                <th className="px-4 py-3 font-semibold">Indirizzo</th>
                <th className="px-4 py-3 font-semibold">Coordinate</th>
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

              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-zinc-400">
                    Nessun PoI trovato.
                  </td>
                </tr>
              )}

              {!loading &&
                filtered.map((poi) => (
                  <tr
                    key={poi.id}
                    onClick={() => {
                      setSelectedPoiId(poi.id);
                      logEvent({
                        eventType: "poi_selected",
                        poiId: poi.id,
                        lat: Number(poi.lat),
                        lon: Number(poi.lon),
                      });
                    }}
                    className={`cursor-pointer border-t border-zinc-100 hover:bg-zinc-50 ${
                      poi.hidden ? "opacity-60" : ""
                    }`}
                  >
                    <td className="px-4 py-3 font-medium text-zinc-900">
                      {poi.name}
                      {poi.hidden && (
                        <span className="ml-2 rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-semibold text-zinc-500">
                          Nascosto
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <CategoryBadge category={poi.category} />
                    </td>
                    <td className="px-4 py-3 text-zinc-600">{poi.address ?? "—"}</td>
                    <td className="px-4 py-3 text-zinc-500">
                      {Number(poi.lat).toFixed(5)}, {Number(poi.lon).toFixed(5)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-3">
                        <span className="inline-flex items-center gap-1 text-sm font-semibold text-[#0077cc]">
                          <MdPlace size={15} />
                          Dettagli
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingPoi(poi);
                          }}
                          className="rounded-full p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-700"
                          aria-label={`Modifica ${poi.name}`}
                        >
                          <MdEdit size={16} />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(poi);
                          }}
                          className="rounded-full p-1.5 text-zinc-500 hover:bg-red-50 hover:text-red-600"
                          aria-label={`Elimina ${poi.name}`}
                        >
                          <MdDelete size={16} />
                        </button>
                      </div>
                    </td>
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

      {editingPoi !== undefined && (
        <PoiFormModal
          poi={editingPoi}
          onClose={() => setEditingPoi(undefined)}
          onSaved={() => {
            setEditingPoi(undefined);
            setRefreshKey((k) => k + 1);
          }}
        />
      )}
    </div>
  );
}
