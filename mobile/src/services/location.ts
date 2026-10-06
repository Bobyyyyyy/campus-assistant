import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { epsilonForLevel, laplacePerturb, type PrivacyLevel } from "../lib/privacy";

export type LocationMode = "real" | "simulated";
export type Coords = { lat: number; lon: number };

const MODE_KEY = "locationMode";
const SIM_LAT_KEY = "simulatedLat";
const SIM_LON_KEY = "simulatedLon";
const PRIVACY_LEVEL_KEY = "privacyLevel";
const GPS_TIMEOUT_MS = 20000;
const LAST_KNOWN_MAX_AGE_MS = 5 * 60 * 1000;

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error(message)), ms)),
  ]);
}

/**
 * 
 * @returns current location mode
 */
export async function getLocationMode(): Promise<LocationMode> {
  const mode = await AsyncStorage.getItem(MODE_KEY);
  return mode === "simulated" ? "simulated" : "real";
}

/**
 * 
 * @param mode new location mode
 */
export async function setLocationMode(mode: LocationMode): Promise<void> {
  await AsyncStorage.setItem(MODE_KEY, mode);
}


/**
 * 
 * @returns simulated position
 */
export async function getSimulatedLocation(): Promise<Coords | null> {
  const [lat, lon] = await Promise.all([
    AsyncStorage.getItem(SIM_LAT_KEY),
    AsyncStorage.getItem(SIM_LON_KEY),
  ]);
  if (lat === null || lon === null) return null;
  return { lat: Number(lat), lon: Number(lon) };
}

/**
 * 
 * @param lat latitude of simulated position
 * @param lon longitude of simulated position
 */
export async function setSimulatedLocation(lat: number, lon: number): Promise<void> {
  await AsyncStorage.setItem(SIM_LAT_KEY, String(lat));
  await AsyncStorage.setItem(SIM_LON_KEY, String(lon));
}


/**
 * 
 * @returns location-aware privacy level
 */
export async function getPrivacyLevel(): Promise<PrivacyLevel> {
  const level = await AsyncStorage.getItem(PRIVACY_LEVEL_KEY);
  if (level === "low" || level === "medium" || level === "high") return level;
  return "off";
}


/**
 * 
 * @param level new location-aware privacy level
 */
export async function setPrivacyLevel(level: PrivacyLevel): Promise<void> {
  await AsyncStorage.setItem(PRIVACY_LEVEL_KEY, level);
}


/**
 * The true position of the user: the simulated point when that mode is active,
 * otherwise the real GPS position. It is meant for decisions taken on the device
 * (distances, geofences, proximity, offline ranking) and must never be sent to
 * the back-end as it is: pass it through protectLocation() first.
 * @returns the true (simulated or real) position of the user
 */
export async function getCurrentLocation(): Promise<Coords> {
  const mode = await getLocationMode();
  if (mode === "simulated") {
    const sim = await getSimulatedLocation();
    if (sim) return sim;
  }


  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== "granted") {
    throw new Error("Location permission denied");
  }
  const lastKnown = await Location.getLastKnownPositionAsync({ maxAge: LAST_KNOWN_MAX_AGE_MS });
  if (lastKnown) {
    return { lat: lastKnown.coords.latitude, lon: lastKnown.coords.longitude };
  }

  // getCurrentPositionAsync has no built-in timeout: on a simulator/emulator
  // with no GPS fix it can hang forever, freezing any UI awaiting it.
  const loc = await withTimeout(
    Location.getCurrentPositionAsync({}),
    GPS_TIMEOUT_MS,
    "Timeout: no GPS fix available. Use the simulated location."
  );
  return { lat: loc.coords.latitude, lon: loc.coords.longitude };
}

/**
 * Applies the configured location-privacy level (planar Laplace perturbation)
 * to a position. Every position of the user that leaves the device (nearby
 * query, logged events) goes through this function. A fresh noise sample is
 * drawn at each call.
 * @param position the true position to protect
 * @returns the perturbed position, or the same one when the level is off
 */
export async function protectLocation(position: Coords): Promise<Coords> {
  const level = await getPrivacyLevel();
  const epsilon = epsilonForLevel(level);
  if (epsilon === null) return position;
  return laplacePerturb(position.lat, position.lon, epsilon);
}
