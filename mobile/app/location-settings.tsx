import { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from "react-native";
import MapView, { Marker, MapPressEvent } from "react-native-maps";
import { useRouter } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";
import * as Location from "expo-location";
import {
  getLocationMode,
  setLocationMode,
  getSimulatedLocation,
  setSimulatedLocation,
  getRawCurrentLocation,
  getPrivacyLevel,
  setPrivacyLevel,
  type LocationMode,
  type Coords,
} from "../src/services/location";
import { laplacePerturb, epsilonForLevel, type PrivacyLevel } from "../src/lib/privacy";
import { haversineMeters } from "../src/lib/geo";
import { triggerNotificationCheck } from "../src/services/notificationTrigger";

const PRIVACY_LEVELS: { value: PrivacyLevel; label: string }[] = [
  { value: "off", label: "Off" },
  { value: "low", label: "Bassa" },
  { value: "medium", label: "Media" },
  { value: "high", label: "Alta" },
];

const DEFAULT_REGION = {
  latitude: 44.4949,
  longitude: 11.3426,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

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

  async function refreshPrivacyPreview(level: PrivacyLevel) {
    try {
      const raw = await getRawCurrentLocation();
      setPreviewRaw(raw);
      setPreviewError(null);
      const epsilon = epsilonForLevel(level);
      setPreviewProtected(epsilon === null ? null : laplacePerturb(raw.lat, raw.lon, epsilon));
    } catch (err: any) {
      setPreviewError(err.message);
    }
  }

  async function selectMode(next: LocationMode) {
    setMode(next);
    await setLocationMode(next);
    await refreshPrivacyPreview(privacyLevel);
    triggerNotificationCheck();
  }

  async function selectPrivacyLevel(next: PrivacyLevel) {
    setPrivacyLevelState(next);
    await setPrivacyLevel(next);
    await refreshPrivacyPreview(next);
    triggerNotificationCheck();
  }

  async function handleMapPress(e: MapPressEvent) {
    if (mode !== "simulated") return;
    const { latitude, longitude } = e.nativeEvent.coordinate;
    const coords = { lat: latitude, lon: longitude };
    setSimulated(coords);
    await setSimulatedLocation(latitude, longitude);
    await refreshPrivacyPreview(privacyLevel);
    triggerNotificationCheck();
  }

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

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <TouchableOpacity onPress={() => router.back()} style={styles.back}>
        <Text style={styles.backText}>‹ Indietro</Text>
      </TouchableOpacity>
      <Text style={styles.title}>Posizione (dev)</Text>
      <Text style={styles.hint}>
        In modalità simulata, tutte le schermate che usano la posizione (mappa, servizi vicini,
        notifiche) useranno il punto scelto qui invece del GPS reale.
      </Text>

      <View style={styles.modeRow}>
        <TouchableOpacity
          style={[styles.modeButton, mode === "real" && styles.modeButtonActive]}
          onPress={() => selectMode("real")}
        >
          <MaterialIcons name="gps-fixed" size={16} color={mode === "real" ? "white" : "#333"} />
          <Text style={[styles.modeButtonText, mode === "real" && styles.modeButtonTextActive]}>
            Reale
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
            Simulata
          </Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>Privacy location-aware</Text>
      <Text style={styles.hint}>
        Perturbazione geo-indistinguishability (Laplace planare): aggiunge rumore casuale alla
        posizione prima che venga usata da mappa, servizi vicini e notifiche. Più alto il livello,
        più forte la protezione ma meno precisi i suggerimenti.
      </Text>
      <TouchableOpacity
        style={styles.evalLink}
        onPress={() => router.push("/privacy-evaluation")}
      >
        <MaterialIcons name="insights" size={16} color="#0077cc" />
        <Text style={styles.evalLinkText}>Valuta impatto privacy vs QoS</Text>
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
        <Text style={styles.mapHint}>Tocca la mappa per spostare la posizione simulata</Text>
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
            title="Posizione simulata"
          />
        )}
        {previewRaw && (
          <Marker
            coordinate={{ latitude: previewRaw.lat, longitude: previewRaw.lon }}
            title="Posizione reale"
            pinColor="#0077cc"
          />
        )}
        {previewProtected && (
          <Marker
            coordinate={{ latitude: previewProtected.lat, longitude: previewProtected.lon }}
            title="Posizione protetta (inviata all'app)"
            pinColor="#e67e22"
          />
        )}
      </MapView>

      <View style={styles.footer}>
        {mode === "simulated" && (
          <Text style={styles.coordsText}>
            {simulated
              ? `${simulated.lat.toFixed(5)}, ${simulated.lon.toFixed(5)}`
              : "Nessuna posizione impostata"}
          </Text>
        )}
        {previewError && <Text style={styles.previewError}>Errore: {previewError}</Text>}
        {previewRaw && previewProtected && (
          <Text style={styles.previewInfo}>
            Spostamento introdotto: ~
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
              <Text style={styles.useRealButtonText}>Usa posizione reale attuale</Text>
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
              <Text style={styles.useRealButtonText}>Nuovo campione</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "white", paddingTop: 50, paddingHorizontal: 20 },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  back: { marginBottom: 12 },
  backText: { color: "#0077cc", fontSize: 16 },
  title: { fontSize: 24, fontWeight: "bold", marginBottom: 6 },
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
