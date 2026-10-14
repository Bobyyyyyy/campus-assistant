"use client";

import "leaflet/dist/leaflet.css";
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from "react-leaflet";
import { useEffect } from "react";
import type { POI } from "../services/api";
import { poiMarkerIcon, userLocationIcon } from "../lib/markerIcon";

const BOLOGNA_CENTER: [number, number] = [44.4949, 11.3426];

/**
 * Keeps the map on the user: it flies to their position whenever it changes
 * @param props.location [lat, lon] of the user
 */
function RecenterOnLocation({ location }: { location: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (location) map.flyTo(location, 16);
  }, [location, map]);
  return null;
}

/**
 * Map of the main page: draws the POI markers with their popups, the user position and the search radius.
 * @param props.pois POIs to draw
 * @param props.userLocation [lat, lon] of the user
 * @param props.onSelectPoi called with the POI when "Mostra di più" is clicked in its popup
 * @param props.radiusCircle optional circle { center, radius in meters } to draw
 * @returns the map
 */
export default function CampusMap({pois, userLocation, onSelectPoi, radiusCircle}: {
 pois: POI[];
 userLocation: [number, number] | null;
 onSelectPoi: (poi: POI) => void;
 radiusCircle?: { center: [number, number]; radius: number } | null;
}) {
  return (
    <MapContainer
      center={BOLOGNA_CENTER}
      zoom={14}
      className="h-full w-full"
      zoomControl={false}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <RecenterOnLocation location={userLocation} />

      {userLocation && (
        <Marker position={userLocation} icon={userLocationIcon()} />
      )}

      {radiusCircle && (
        <Circle
          center={radiusCircle.center}
          radius={radiusCircle.radius}
          pathOptions={{ color: "#0077cc", fillColor: "#0077cc", fillOpacity: 0.08 }}
        />
      )}

      {pois.map((poi) => (
        <Marker
          key={poi.id}
          position={[Number(poi.lat), Number(poi.lon)]}
          icon={poiMarkerIcon(poi.category)}
        >
          <Popup>
            <div className="min-w-[160px] p-1">
              <p className="mb-1.5 text-[15px] font-bold text-zinc-900">{poi.name}</p>
              <button
                onClick={() => onSelectPoi(poi)}
                className="text-sm font-semibold text-[#0077cc] hover:underline"
              >
                Mostra di più ›
              </button>
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
