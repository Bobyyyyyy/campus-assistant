"use client";

import "leaflet/dist/leaflet.css";
import { MapContainer, TileLayer, Marker, Circle, useMap } from "react-leaflet";
import { useEffect } from "react";
import { userLocationIcon, perturbedLocationIcon } from "../lib/markerIcon";

function RecenterOnLocation({ location }: { location: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.flyTo(location, map.getZoom());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location[0], location[1]]);
  return null;
}

export default function PrivacyMap({
  trueLocation,
  perturbedLocation,
  radius,
}: {
  trueLocation: [number, number];
  perturbedLocation: [number, number];
  radius: number;
}) {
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
