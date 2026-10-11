"use client";

import { useState } from "react";
import { MdClose } from "react-icons/md";
import { createPOI, updatePOI, type POI } from "../services/api";
import { CATEGORIES } from "../lib/categories";

const EDITABLE_CATEGORIES = CATEGORIES.filter((c) => c.key !== "all");

/**
 * Modal form to create or edit a POI (name, category, address, coordinates, hidden). Opening hours are not editable here.
 * @param props.poi POI to edit, or null to create a new one
 * @param props.onClose called when the form is cancelled or closed
 * @param props.onSaved called after a successful save, so the parent can reload
 * @returns the modal
 */
export default function PoiFormModal({ poi, onClose, onSaved}: { poi: POI | null; onClose: () => void; onSaved: () => void}) {
  const isEdit = poi !== null;
  const [name, setName] = useState(poi?.name ?? "");
  const [category, setCategory] = useState(poi?.category ?? EDITABLE_CATEGORIES[0].key);
  const [address, setAddress] = useState(poi?.address ?? "");
  const [lat, setLat] = useState(poi ? String(poi.lat) : "");
  const [lon, setLon] = useState(poi ? String(poi.lon) : "");
  const [hidden, setHidden] = useState(poi?.hidden ?? false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Validates name and coordinates, then creates or updates the POI.
   * @param e submit event, used to prevent the page reload
   */  
  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const latNum = Number(lat);
    const lonNum = Number(lon);
    if (name.trim().length === 0) {
      setError("Il nome è obbligatorio");
      return;
    }
    if (Number.isNaN(latNum) || Number.isNaN(lonNum)) {
      setError("Coordinate non valide");
      return;
    }

    setSaving(true);
    setError(null);
    const input = {
      name: name.trim(),
      category,
      address: address.trim().length > 0 ? address.trim() : null,
      lat: latNum,
      lon: lonNum,
      hidden,
    };
    const request = isEdit ? updatePOI(poi!.id, input) : createPOI(input);
    request
      .then(() => onSaved())
      .catch((err) => setError(err.message))
      .finally(() => setSaving(false));
  }

  return (
    <div className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-lg bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
          <h2 className="text-lg font-bold text-zinc-900">
            {isEdit ? "Modifica PoI" : "Nuovo PoI"}
          </h2>
          <button
            onClick={onClose}
            className="rounded-full p-1 text-zinc-500 hover:bg-zinc-100"
            aria-label="Chiudi"
          >
            <MdClose size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 px-5 py-5">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-zinc-500">Nome</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-10 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
              autoFocus
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-zinc-500">Categoria</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-10 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
            >
              {EDITABLE_CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-zinc-500">Indirizzo</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="h-10 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
            />
          </div>

          <div className="flex gap-3">
            <div className="flex flex-1 flex-col gap-1">
              <label className="text-xs font-semibold text-zinc-500">Latitudine</label>
              <input
                type="text"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                className="h-10 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
              />
            </div>
            <div className="flex flex-1 flex-col gap-1">
              <label className="text-xs font-semibold text-zinc-500">Longitudine</label>
              <input
                type="text"
                value={lon}
                onChange={(e) => setLon(e.target.value)}
                className="h-10 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-zinc-700">
            <input
              type="checkbox"
              checked={hidden}
              onChange={(e) => setHidden(e.target.checked)}
            />
            Nascosto
          </label>

          <p className="text-xs text-zinc-400">
            Gli orari di apertura non sono modificabili da qui.
          </p>

          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
          )}

          <div className="mt-1 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#0077cc] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0066b3] disabled:opacity-60"
            >
              {saving ? "Salvataggio..." : "Salva"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
