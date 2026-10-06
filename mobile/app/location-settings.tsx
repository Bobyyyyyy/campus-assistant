import { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import MapView, { Marker, MapPressEvent } from "react-native-maps";
import { useRouter } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";
import * as Location from "expo-location";
import {
  getLocationMode,
  setLocationMode,
  getSimulatedLocation,
  setSimulatedLocation,
  getCurrentLocation,
  getPrivacyLevel,
  setPrivacyLevel,
  type LocationMode,
  type Coords,
} from "../src/services/location";
import { laplacePerturb, epsilonForLevel, type PrivacyLevel } from "../src/lib/privacy";
import { haversineMeters } from "../src/lib/geo";
import { triggerNotificationCheck } from "../src/services/notificationTrigger";
import LoadingView from "../src/components/LoadingView";
import ScreenHeader from "../src/components/ScreenHeader";

/**
 * Location settings screen (dev tools): switches between real and simulated
 * position, lets the user move the simulated point by tapping the map, and
 * configures the location-privacy level, showing the real and the perturbed
 * position side by side.
 */

const PRIVACY_LEVELS: { value: PrivacyLevel; label: string }[] = [
  { value: "off", label: "Off" },
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

const DEFAULT_REGION = {
  latitude: 44.4949,
  longitude: 11.3426,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

/**
 * Screen component: loads the saved mode, simulated point and privacy level,
 * then renders the controls and the preview map.
 */
export default function LocationSettingsScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<LocationMode>("real");
  const [simulated, setSimulated] = useState<Coords | null>(null);
  const [privacyLevel, setPrivacyLevelState] = useState<PrivacyLevel>("off");
  const [previewRaw, setPreviewRaw] = useState<Coords | null>(null);
  const [previewProtected, setPreviewProtected] = useState<Coords | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [savedMode, savedSim, savedLevel] = await Promise.all([
        getLocationMode(),
        getSimulatedLocation(),
        getPrivacyLevel(),
      ]);
      setMode(savedMode);
      setSimulated(savedSim);
      setPrivacyLevelState(savedLevel);
      setLoading(false);
      refreshPrivacyPreview(savedLevel);
    })();
  }, []);

  /**
   * Draws a fresh perturbation sample for the preview map: reads the true
   * position and applies the Laplace noise of the given level (no noise if off).
   * @param level privacy level used to compute the protected position
   */
  async function refreshPrivacyPreview(level: PrivacyLevel) {
    try {
      const raw = await getCurrentLocation();
      setPreviewRaw(raw);
      setPreviewError(null);
      const epsilon = epsilonForLevel(level);
      setPreviewProtected(epsilon === null ? null : laplacePerturb(raw.lat, raw.lon, epsilon));
    } catch (err: any) {
      setPreviewError(err.message);
    }
  }

  /**
   * Switches between real and simulated position, saves the choice and forces
   * an immediate notification check.
   * @param next the mode to activate
   */
  async function selectMode(next: LocationMode) {
    setMode(next);
    await setLocationMode(next);
    await refreshPrivacyPreview(privacyLevel);
    triggerNotificationCheck();
  }

  /**
   * Saves the new privacy level, refreshes the preview and forces an immediate
   * notification check, since the position used by the app changes.
   * @param next the privacy level to activate
   */
  async function selectPrivacyLevel(next: PrivacyLevel) {
    setPrivacyLevelState(next);
    await setPrivacyLevel(next);
    await refreshPrivacyPreview(next);
    triggerNotificationCheck();
  }

  /**
   * Moves the simulated position to the tapped point (only in simulated mode),
   * then refreshes the preview and forces an immediate notification check.
   * @param e map press event carrying the tapped coordinate
   */
  async function handleMapPress(e: MapPressEvent) {
    if (mode !== "simulated") return;
    const { latitude, longitude } = e.nativeEvent.coordinate;
    const coords = { lat: latitude, lon: longitude };
    setSimulated(coords);
    await setSimulatedLocation(latitude, longitude);
    await refreshPrivacyPreview(privacyLevel);
    triggerNotificationCheck();
  }

  /**
   * Copies the device's current GPS position into the simulated position, so
   * the simulation can start from where the user really is.
   */
  async function useRealPositionAsSimulated() {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;
      const loc = await Location.getCurrentPositionAsync({});
      const coords = { lat: loc.coords.latitude, lon: loc.coords.longitude };
      setSimulated(coords);
      await setSimulatedLocation(coords.lat, coords.lon);
      triggerNotificationCheck();
    } catch (err) {
      console.log("Failed to read real position:", err);
    }
  }

  if (loading) return <LoadingView />;

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Location (dev)"
        hint="In simulated mode, every screen that uses the location (map, nearby services, notifications) will use the point chosen here instead of the real GPS."
      />

      <View style={styles.modeRow}>
        <TouchableOpacity
          style={[styles.modeButton, mode === "real" && styles.modeButtonActive]}
          onPress={() => selectMode("real")}
        >
          <MaterialIcons name="gps-fixed" size={16} color={mode === "real" ? "white" : "#333"} />
          <Text style={[styles.modeButtonText, mode === "real" && styles.modeButtonTextActive]}>
            Real
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.modeButton, mode === "simulated" && styles.modeButtonActive]}
          onPress={() => selectMode("simulated")}
        >
          <MaterialIcons
            name="edit-location-alt"
            size={16}
            color={mode === "simulated" ? "white" : "#333"}
          />
          <Text
            style={[styles.modeButtonText, mode === "simulated" && styles.modeButtonTextActive]}
          >
            Simulated
          </Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>Location-aware privacy</Text>
      <Text style={styles.hint}>
        Geo-indistinguishability perturbation (planar Laplace): adds random noise to the position
        every time it is sent to the server (nearby services query and logged events). Decisions
        taken on the device keep using the exact position. The higher the level, the stronger the
        protection but the less accurate the suggestions from the server.
      </Text>
      <TouchableOpacity
        style={styles.evalLink}
        onPress={() => router.push("/privacy-evaluation")}
      >
        <MaterialIcons name="insights" size={16} color="#0077cc" />
        <Text style={styles.evalLinkText}>Evaluate privacy vs QoS impact</Text>
      </TouchableOpacity>

      <View style={styles.privacyRow}>
        {PRIVACY_LEVELS.map((l) => (
          <TouchableOpacity
            key={l.value}
            style={[styles.privacyChip, privacyLevel === l.value && styles.privacyChipActive]}
            onPress={() => selectPrivacyLevel(l.value)}
          >
            <Text
              style={[
                styles.privacyChipText,
                privacyLevel === l.value && styles.privacyChipTextActive,
              ]}
            >
              {l.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {mode === "simulated" && (
        <Text style={styles.mapHint}>Tap the map to move the simulated location</Text>
      )}
      <MapView
        style={styles.map}
        initialRegion={
          simulated
            ? {
                latitude: simulated.lat,
                longitude: simulated.lon,
                latitudeDelta: 0.02,
                longitudeDelta: 0.02,
              }
            : DEFAULT_REGION
        }
        onPress={handleMapPress}
      >
        {mode === "simulated" && simulated && (
          <Marker
            coordinate={{ latitude: simulated.lat, longitude: simulated.lon }}
            title="Simulated location"
          />
        )}
        {previewRaw && (
          <Marker
            coordinate={{ latitude: previewRaw.lat, longitude: previewRaw.lon }}
            title="Real location"
            pinColor="#0077cc"
          />
        )}
        {previewProtected && (
          <Marker
            coordinate={{ latitude: previewProtected.lat, longitude: previewProtected.lon }}
            title="Protected location (what the server sees)"
            pinColor="#e67e22"
          />
        )}
      </MapView>

      <View style={styles.footer}>
        {mode === "simulated" && (
          <Text style={styles.coordsText}>
            {simulated
              ? `${simulated.lat.toFixed(5)}, ${simulated.lon.toFixed(5)}`
              : "No location set"}
          </Text>
        )}
        {previewError && <Text style={styles.previewError}>Error: {previewError}</Text>}
        {previewRaw && previewProtected && (
          <Text style={styles.previewInfo}>
            Displacement introduced: ~
            {Math.round(
              haversineMeters(previewRaw.lat, previewRaw.lon, previewProtected.lat, previewProtected.lon)
            )}{" "}
            m
          </Text>
        )}
        <View style={styles.footerButtons}>
          {mode === "simulated" && (
            <TouchableOpacity style={styles.useRealButton} onPress={useRealPositionAsSimulated}>
              <MaterialIcons name="my-location" size={16} color="#0077cc" />
              <Text style={styles.useRealButtonText}>Use current real location</Text>
            </TouchableOpacity>
          )}
          {privacyLevel !== "off" && (
            <TouchableOpacity
              style={styles.useRealButton}
              onPress={() => {
                refreshPrivacyPreview(privacyLevel);
                triggerNotificationCheck();
              }}
            >
              <MaterialIcons name="shuffle" size={16} color="#0077cc" />
              <Text style={styles.useRealButtonText}>New sample</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "white", paddingTop: 50, paddingHorizontal: 20 },
  hint: { fontSize: 13, color: "#777", marginBottom: 18 },
  modeRow: { flexDirection: "row", gap: 10, marginBottom: 16 },
  modeButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#eee",
    borderRadius: 10,
    paddingVertical: 12,
  },
  modeButtonActive: { backgroundColor: "#0077cc" },
  modeButtonText: { fontSize: 14, fontWeight: "600", color: "#333" },
  modeButtonTextActive: { color: "white" },
  sectionTitle: { fontSize: 15, fontWeight: "700", marginBottom: 4, marginTop: 4 },
  evalLink: {
    flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 14,
  },
  evalLinkText: { color: "#0077cc", fontSize: 13, fontWeight: "600" },
  privacyRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
  privacyChip: {
    flex: 1,
    alignItems: "center",
    backgroundColor: "#eee",
    borderRadius: 10,
    paddingVertical: 10,
  },
  privacyChipActive: { backgroundColor: "#e67e22" },
  privacyChipText: { fontSize: 13, fontWeight: "600", color: "#333" },
  privacyChipTextActive: { color: "white" },
  mapHint: { fontSize: 12, color: "#888", marginBottom: 8 },
  map: { flex: 1, borderRadius: 12, overflow: "hidden" },
  footer: { paddingVertical: 14 },
  coordsText: { fontSize: 14, fontWeight: "600", color: "#333", marginBottom: 4 },
  previewError: { fontSize: 13, color: "#a33", marginBottom: 6 },
  previewInfo: { fontSize: 13, color: "#666", marginBottom: 10 },
  footerButtons: { flexDirection: "row", gap: 10 },
  useRealButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: "#0077cc",
    borderRadius: 8,
    paddingVertical: 10,
  },
  useRealButtonText: { color: "#0077cc", fontSize: 13, fontWeight: "600" },
});
