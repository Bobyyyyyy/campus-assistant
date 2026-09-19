"use client";

import { useEffect } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet.heat";

export default function HeatLayer({ points }: { points: [number, number, number][] }) {
  const map = useMap();

  useEffect(() => {
    const layer = L.heatLayer(points, {
      radius: 22,
      blur: 18,
      maxZoom: 17,
      gradient: { 0.2: "#3498db", 0.5: "#0077cc", 0.75: "#e67e22", 1: "#e74c3c" },
    });
    layer.addTo(map);
    return () => {
      layer.remove();
    };
  }, [map, points]);

  return null;
}
