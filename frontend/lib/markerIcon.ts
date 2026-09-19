import L from "leaflet";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { iconForCategory, colorForCategory } from "./categories";

const cache = new Map<string, L.DivIcon>();

export function poiMarkerIcon(category: string): L.DivIcon {
  const cached = cache.get(category);
  if (cached) return cached;

  const color = colorForCategory(category);
  const Icon = iconForCategory(category);
  const svg = renderToStaticMarkup(createElement(Icon, { size: 18, color }));

  const icon = L.divIcon({
    className: "campus-marker",
    html: `<div style="
        background:#fff;
        border-radius:9999px;
        padding:6px;
        border:2px solid ${color};
        box-shadow:0 1px 4px rgba(0,0,0,0.3);
        display:flex;
        align-items:center;
        justify-content:center;
        width:32px;
        height:32px;
      ">${svg}</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16],
  });

  cache.set(category, icon);
  return icon;
}

export function userLocationIcon(): L.DivIcon {
  return L.divIcon({
    className: "campus-user-marker",
    html: `<div style="
        background:#0077cc;
        border-radius:9999px;
        width:16px;
        height:16px;
        border:3px solid #fff;
        box-shadow:0 0 0 2px #0077cc, 0 1px 4px rgba(0,0,0,0.4);
      "></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
}

export function perturbedLocationIcon(): L.DivIcon {
  return L.divIcon({
    className: "campus-perturbed-marker",
    html: `<div style="
        background:#e67e22;
        border-radius:9999px;
        width:16px;
        height:16px;
        border:3px solid #fff;
        box-shadow:0 0 0 2px #e67e22, 0 1px 4px rgba(0,0,0,0.4);
      "></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
}
