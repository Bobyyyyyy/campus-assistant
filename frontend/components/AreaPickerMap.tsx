"use client";

import { useEffect } from "react";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { Circle, MapContainer, Marker, Polygon, TileLayer, useMap, useMapEvents } from "react-leaflet";
import type { Geofence } from "../services/api";
import { userLocationIcon } from "../lib/markerIcon";

const BOLOGNA_CENTER: [number, number] = [44.4949, 11.3426];

/**
 * Calls a function with the position where the map is clicked.
 * @param props.onPick function called with latitude and longitude of the click, or undefined to ignore the clicks
 * @returns nothing (side effect only)
 */
function ClickHandler({ onPick }: { onPick?: (lat: number, lon: number) => void }) {
  useMapEvents({
    click(event) {
      onPick?.(event.latlng.lat, event.latlng.lng);
    },
  });
  return null;
}

/**
 * Moves the map to follow the chosen area: it fits the geofence when there is one, otherwise it
 * centers on the chosen point keeping the zoom.
 * @param props.center chosen point, or null
 * @param props.geofence selected geofence, or null
 * @returns nothing (side effect only)
 */
function FollowArea({ center, geofence }: { center: [number, number] | null; geofence: Geofence | null }) {
  const map = useMap();

  useEffect(() => {
    if (geofence?.shape === "circle" && geofence.center_lat != null && geofence.center_lon != null) {
      // L.circle().getBounds() needs the circle to be on the map, so the bounds are computed from the center:
      // toBounds takes the side in meters of the square around the point, i.e. twice the radius
      map.fitBounds(L.latLng(geofence.center_lat, geofence.center_lon).toBounds((geofence.radius_m ?? 0) * 2), {
        padding: [20, 20],
      });
    } else if (geofence?.shape === "polygon" && geofence.points) {
      map.fitBounds(L.polygon(geofence.points).getBounds(), { padding: [20, 20] });
    } else if (center) {
      map.panTo(center);
    }
  }, [map, center, geofence]);

  return null;
}

/**
 * Small Leaflet map to choose an area: a click sets the center, the circle shows the radius, and a geofence
 * (circle or polygon) is drawn when selected. Loaded with next/dynamic (ssr: false) because Leaflet needs the browser.
 * @param props.center chosen center as [lat, lon], or null if none yet
 * @param props.radius radius in meters of the circle around the center, or null to show only the marker
 * @param props.geofence geofence to draw instead of the circle, or null
 * @param props.onPick function called with the position clicked on the map; clicks are ignored if missing
 * @param props.height height of the map in pixels
 * @returns the map
 */
export default function AreaPickerMap({
  center,
  radius,
  geofence,
  onPick,
  height = 260,
}: {
  center: [number, number] | null;
  radius: number | null;
  geofence: Geofence | null;
  onPick?: (lat: number, lon: number) => void;
  height?: number;
}) {
  return (
    <MapContainer
      center={center ?? BOLOGNA_CENTER}
      zoom={14}
      style={{ height, width: "100%", cursor: onPick ? "crosshair" : "grab" }}
      className="rounded-lg"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ClickHandler onPick={onPick} />
      <FollowArea center={center} geofence={geofence} />

      {geofence?.shape === "circle" && geofence.center_lat != null && geofence.center_lon != null && (
        <Circle
          center={[geofence.center_lat, geofence.center_lon]}
          radius={geofence.radius_m ?? 0}
          pathOptions={{ color: "#0077cc", fillOpacity: 0.12 }}
        />
      )}
      {geofence?.shape === "polygon" && geofence.points && (
        <Polygon positions={geofence.points} pathOptions={{ color: "#0077cc", fillOpacity: 0.12 }} />
      )}

      {!geofence && center && (
        <>
          <Marker position={center} icon={userLocationIcon()} />
          {radius != null && (
            <Circle center={center} radius={radius} pathOptions={{ color: "#0077cc", fillOpacity: 0.12 }} />
          )}
        </>
      )}
    </MapContainer>
  );
}
