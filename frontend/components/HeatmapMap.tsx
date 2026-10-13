"use client";

import "leaflet/dist/leaflet.css";
import { Circle, MapContainer, TileLayer, Tooltip } from "react-leaflet";
import HeatLayer from "./HeatLayer";
import type { EventCluster, HeatmapPoint } from "../services/api";

const BOLOGNA_CENTER: [number, number] = [44.4949, 11.3426];
const MIN_CLUSTER_RADIUS_M = 30;

/**
 * Leaflet map centered on Bologna that draws the heatmap of the given points and the dense areas found by DBSCAN.
 * Loaded with next/dynamic (ssr: false) because Leaflet needs the browser.
 * @param props.points geolocated events, each drawn with weight 1
 * @param props.clusters dense areas, each drawn as a circle with the number of events
 * @returns the map
 */
export default function HeatmapMap({ points, clusters }: { points: HeatmapPoint[]; clusters: EventCluster[] }) {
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
      {clusters.map((c) => (
        <Circle
          key={`${c.lat}-${c.lon}`}
          center={[c.lat, c.lon]}
          radius={Math.max(c.radius_m, MIN_CLUSTER_RADIUS_M)}
          pathOptions={{ color: "#0077cc", weight: 2, fillColor: "#0077cc", fillOpacity: 0.08 }}
        >
          <Tooltip>{c.count} eventi</Tooltip>
        </Circle>
      ))}
    </MapContainer>
  );
}
