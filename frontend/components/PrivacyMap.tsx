"use client";

import "leaflet/dist/leaflet.css";
import { MapContainer, TileLayer, Marker, Circle, useMap } from "react-leaflet";
import { useEffect } from "react";
import { userLocationIcon, perturbedLocationIcon } from "../lib/markerIcon";

/**
 * Moves the map to the real position whenever it changes. Must be rendered inside a MapContainer.
 * @param props.location [lat, lon] of the real position
 * @returns nothing (side effect only)
 */
function RecenterOnLocation({ location }: { location: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.flyTo(location, map.getZoom());
  }, [location[0], location[1]]);
  return null;
}

/**
 * Map with the real position, the perturbed position and the circle of the perturbation radius.
 * Loaded with next/dynamic (ssr: false) because Leaflet needs the browser.
 * @param props.trueLocation [lat, lon] of the real position
 * @param props.perturbedLocation [lat, lon] after the perturbation
 * @param props.radius perturbation radius in meters; the circle is drawn only if greater than 0
 * @returns the map
 */
export default function PrivacyMap({ trueLocation, perturbedLocation, radius}: { trueLocation: [number, number]; perturbedLocation: [number, number]; radius: number}) {
  return (
    <MapContainer
      center={trueLocation}
      zoom={16}
      className="h-full w-full"
      zoomControl={false}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <RecenterOnLocation location={trueLocation} />

      {radius > 0 && (
        <Circle
          center={trueLocation}
          radius={radius}
          pathOptions={{ color: "#e67e22", fillColor: "#e67e22", fillOpacity: 0.08 }}
        />
      )}

      <Marker position={trueLocation} icon={userLocationIcon()} />
      <Marker position={perturbedLocation} icon={perturbedLocationIcon()} />
    </MapContainer>
  );
}
