import type { Geofence } from "../services/api";
import { haversineMeters } from "./geo";

/**
 * Client-side checking for geofences
 */

/** Ray-casting point-in-polygon test. `polygon` is a list of [lat, lon]. */
function isInsidePolygon(lat: number, lon: number, polygon: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [latI, lonI] = polygon[i];
    const [latJ, lonJ] = polygon[j];
    const intersects =
      latI > lat !== latJ > lat &&
      lon < ((lonJ - lonI) * (lat - latI)) / (latJ - latI) + lonI;
    if (intersects) inside = !inside;
  }
  return inside;
}

/**
 * Tells whether a position is inside a geofence: a circle with the Haversine distance from its center,
 * a polygon with the ray-casting test.
 * @param lat latitude of the position
 * @param lon longitude of the position
 * @param geofence the geofence to test
 * @returns true if the position is inside; false also for geofences without a valid shape
 */
export function isInsideGeofence(lat: number, lon: number, geofence: Geofence): boolean {
  if (geofence.shape === "circle") {
    if (geofence.center_lat == null || geofence.center_lon == null || geofence.radius_m == null) {
      return false;
    }
    return (
      haversineMeters(lat, lon, geofence.center_lat, geofence.center_lon) <= geofence.radius_m
    );
  }
  if (!geofence.points || geofence.points.length < 3) return false;
  return isInsidePolygon(lat, lon, geofence.points);
}
