"use client";

import { useEffect, useState } from "react";
import { MdCheckCircle, MdPerson } from "react-icons/md";
import { getUser, updateUserPreferredCategory, type UserProfile } from "../services/api";
import { getOrCreateDashboardUserId } from "../lib/session";
import { CATEGORIES } from "../lib/categories";
import HistoryClient from "./HistoryClient";

const PREFERRABLE_CATEGORIES = CATEGORIES.filter((c) => c.key !== "all");

export default function ProfileClient() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getOrCreateDashboardUserId()
      .then((id) => getUser(id))
      .then(setProfile)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  function handleChangeCategory(value: string) {
    if (!profile) return;
    const category = value || null;
    setProfile({ ...profile, preferred_category: category });
    setSaving(true);
    setSaved(false);
    updateUserPreferredCategory(profile.id, category)
      .then(() => {
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
      })
      .catch((err) => setError(err.message))
      .finally(() => setSaving(false));
  }

  return (
    <div className="h-full w-full overflow-y-auto p-6">
      <h1 className="mb-1 text-2xl font-bold text-zinc-900">Profilo</h1>
      <p className="mb-5 max-w-xl text-sm text-zinc-500">
        Profilo minimale di questa sessione del browser (nessun login). La categoria
        preferita influenza il ranking dei risultati in{" "}
        <span className="font-medium text-zinc-700">Suggerimenti</span> e viene usata
        come pre-selezione di default in quella pagina.
      </p>

      {error && (
        <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          Errore: {error}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-zinc-400">Caricamento...</p>
      ) : (
        profile && (
          <div className="max-w-sm rounded-lg border border-zinc-200 p-5">
            <div className="mb-5 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0077cc]/10 text-[#0077cc]">
                <MdPerson size={22} />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
                  Utente
                </p>
                <p className="text-base font-medium text-zinc-900">{profile.name}</p>
              </div>
            </div>

            <label className="mb-1 block text-xs font-semibold text-zinc-500">
              Categoria preferita
            </label>
            <select
              value={profile.preferred_category ?? ""}
              onChange={(e) => handleChangeCategory(e.target.value)}
              className="h-10 w-full rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-[#0077cc]"
            >
              <option value="">Nessuna</option>
              {PREFERRABLE_CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>

            <div className="mt-2 h-5 text-xs">
              {saving && <span className="text-zinc-400">Salvataggio...</span>}
              {saved && (
                <span className="flex items-center gap-1 text-green-600">
                  <MdCheckCircle size={14} />
                  Preferenza salvata
                </span>
              )}
            </div>
          </div>
        )
      )}

      <div className="mt-8">
        <HistoryClient />
      </div>
    </div>
  );
}
