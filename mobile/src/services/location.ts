import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { epsilonForLevel, laplacePerturb, type PrivacyLevel } from "../lib/privacy";

export type LocationMode = "real" | "simulated";
export type Coords = { lat: number; lon: number };

const MODE_KEY = "locationMode";
const SIM_LAT_KEY = "simulatedLat";
const SIM_LON_KEY = "simulatedLon";
const PRIVACY_LEVEL_KEY = "privacyLevel";
const GPS_TIMEOUT_MS = 8000;

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error(message)), ms)),
  ]);
}

export async function getLocationMode(): Promise<LocationMode> {
  const mode = await AsyncStorage.getItem(MODE_KEY);
  return mode === "simulated" ? "simulated" : "real";
}

export async function setLocationMode(mode: LocationMode): Promise<void> {
  await AsyncStorage.setItem(MODE_KEY, mode);
}

export async function getSimulatedLocation(): Promise<Coords | null> {
  const [lat, lon] = await Promise.all([
    AsyncStorage.getItem(SIM_LAT_KEY),
    AsyncStorage.getItem(SIM_LON_KEY),
  ]);
  if (lat === null || lon === null) return null;
  return { lat: Number(lat), lon: Number(lon) };
}

export async function setSimulatedLocation(lat: number, lon: number): Promise<void> {
  await AsyncStorage.setItem(SIM_LAT_KEY, String(lat));
  await AsyncStorage.setItem(SIM_LON_KEY, String(lon));
}

export async function getPrivacyLevel(): Promise<PrivacyLevel> {
  const level = await AsyncStorage.getItem(PRIVACY_LEVEL_KEY);
  if (level === "low" || level === "medium" || level === "high") return level;
  return "off";
}

export async function setPrivacyLevel(level: PrivacyLevel): Promise<void> {
  await AsyncStorage.setItem(PRIVACY_LEVEL_KEY, level);
}

/**
 * The device/simulated position with no privacy protection applied — used
 * only where the true position is genuinely needed (e.g. showing "real vs
 * protected" side by side in the privacy settings screen for the demo).
 * Everything else must go through getCurrentLocation().
 */
export async function getRawCurrentLocation(): Promise<Coords> {
  const mode = await getLocationMode();
  if (mode === "simulated") {
    const sim = await getSimulatedLocation();
    if (sim) return sim;
  }

  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== "granted") {
    throw new Error("Permesso di localizzazione negato");
  }
  // getCurrentPositionAsync has no built-in timeout: on a simulator/emulator
  // with no GPS fix it can hang forever, freezing any UI awaiting it.
  const loc = await withTimeout(
    Location.getCurrentPositionAsync({}),
    GPS_TIMEOUT_MS,
    "Timeout: nessun fix GPS disponibile. Usa la posizione simulata."
  );
  return { lat: loc.coords.latitude, lon: loc.coords.longitude };
}

/**
 * Single entry point every screen should use to get "where the user is":
 * transparently returns the simulated point when that mode is active,
 * otherwise falls back to the real GPS position — and applies the
 * configured location-privacy protection (planar Laplace perturbation)
 * before handing the coordinate to the rest of the app.
 */
export async function getCurrentLocation(): Promise<Coords> {
  const raw = await getRawCurrentLocation();
  const level = await getPrivacyLevel();
  const epsilon = epsilonForLevel(level);
  if (epsilon === null) return raw;
  return laplacePerturb(raw.lat, raw.lon, epsilon);
}
