"use client";

import "leaflet/dist/leaflet.css";
import { MapContainer, TileLayer } from "react-leaflet";
import HeatLayer from "./HeatLayer";
import type { HeatmapPoint } from "../services/api";

const BOLOGNA_CENTER: [number, number] = [44.4949, 11.3426];

export default function HeatmapMap({ points }: { points: HeatmapPoint[] }) {
  return (
    <MapContainer
      center={BOLOGNA_CENTER}
      zoom={13}
      className="h-full w-full"
      zoomControl={false}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <HeatLayer points={points.map((p) => [p.lat, p.lon, 1])} />
    </MapContainer>
  );
}
