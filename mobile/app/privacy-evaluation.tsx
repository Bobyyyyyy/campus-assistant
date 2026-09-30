import { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";
import { POI } from "../src/services/api";
import { getRawCurrentLocation } from "../src/services/location";
import { loadCache } from "../src/lib/offlineCache";
import { isOpenNow } from "../src/lib/openNow";
import { haversineMeters } from "../src/lib/geo";
import { laplacePerturb, PRIVACY_LEVEL_EPSILON, type PrivacyLevel } from "../src/lib/privacy";

const POI_CACHE_KEY = "pois";
const TRIALS_PER_LEVEL = 300;

const LEVELS: { value: PrivacyLevel; label: string; color: string }[] = [
  { value: "off", label: "Off", color: "#888" },
  { value: "low", label: "Bassa", color: "#3498db" },
  { value: "medium", label: "Media", color: "#e67e22" },
  { value: "high", label: "Alta", color: "#e74c3c" },
];

type LevelResult = {
  level: PrivacyLevel;
  avgDisplacementM: number;
  suggestionMismatchRate: number; // fraction of trials where the nearest open POI changes
  avgDistanceErrorM: number; // avg |reported distance - true distance| to the true nearest POI
};

function nearestOpenPoi(lat: number, lon: number, pois: POI[]): { poi: POI; distance: number } | null {
  return pois
    .filter((p) => isOpenNow(p.hours))
    .map((p) => ({ poi: p, distance: haversineMeters(lat, lon, p.lat, p.lon) }))
    .sort((a, b) => a.distance - b.distance)[0] ?? null;
}

function runTrials(trueLat: number, trueLon: number, pois: POI[], level: PrivacyLevel): LevelResult {
  const trueNearest = nearestOpenPoi(trueLat, trueLon, pois);

  let displacementSum = 0;
  let mismatchCount = 0;
  let distanceErrorSum = 0;

  for (let i = 0; i < TRIALS_PER_LEVEL; i++) {
    const epsilon = level === "off" ? null : PRIVACY_LEVEL_EPSILON[level];
    const point = epsilon === null ? { lat: trueLat, lon: trueLon } : laplacePerturb(trueLat, trueLon, epsilon);

    displacementSum += haversineMeters(trueLat, trueLon, point.lat, point.lon);

    const perturbedNearest = nearestOpenPoi(point.lat, point.lon, pois);
    if (trueNearest && perturbedNearest && trueNearest.poi.id !== perturbedNearest.poi.id) {
      mismatchCount++;
    }
    if (trueNearest) {
      const reportedDistance = haversineMeters(point.lat, point.lon, trueNearest.poi.lat, trueNearest.poi.lon);
      distanceErrorSum += Math.abs(reportedDistance - trueNearest.distance);
    }
  }

  return {
    level,
    avgDisplacementM: displacementSum / TRIALS_PER_LEVEL,
    suggestionMismatchRate: mismatchCount / TRIALS_PER_LEVEL,
    avgDistanceErrorM: distanceErrorSum / TRIALS_PER_LEVEL,
  };
}

function Bar({ pct, color }: { pct: number; color: string }) {
  return (
    <View style={styles.barTrack}>
      <View style={[styles.barFill, { width: `${Math.min(100, pct)}%`, backgroundColor: color }]} />
    </View>
  );
}

export default function PrivacyEvaluationScreen() {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<LevelResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runEvaluation() {
    setRunning(true);
    setError(null);
    try {
      const [loc, cached] = await Promise.all([
        getRawCurrentLocation(),
        loadCache<POI[]>(POI_CACHE_KEY),
      ]);
      if (!cached || cached.data.length === 0) {
        throw new Error("Nessun PoI in cache: apri prima la mappa online");
      }
      const levelResults = LEVELS.map((l) => runTrials(loc.lat, loc.lon, cached.data, l.value));
      setResults(levelResults);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setRunning(false);
    }
  }

  const maxDisplacement = results ? Math.max(...results.map((r) => r.avgDisplacementM), 1) : 1;

  return (
    <View style={styles.container}>
      <TouchableOpacity onPress={() => router.back()} style={styles.back}>
        <Text style={styles.backText}>‹ Indietro</Text>
      </TouchableOpacity>
      <Text style={styles.title}>Privacy vs Qualità del servizio</Text>
      <Text style={styles.hint}>
        Simulazione Monte Carlo ({TRIALS_PER_LEVEL} campioni per livello) sulla posizione attuale:
        misura quanto la perturbazione Laplace protegge la posizione (spostamento medio) e quanto
        degrada i suggerimenti (quante volte cambia il PoI aperto più vicino, e l'errore sulla
        distanza riportata).
      </Text>

      {error && <Text style={styles.errorText}>Errore: {error}</Text>}

      <TouchableOpacity
        style={[styles.runButton, running && { opacity: 0.6 }]}
        onPress={runEvaluation}
        disabled={running}
      >
        {running ? (
          <ActivityIndicator color="white" size="small" />
        ) : (
          <MaterialIcons name="play-arrow" size={18} color="white" />
        )}
        <Text style={styles.runButtonText}>{running ? "Calcolo..." : "Esegui valutazione"}</Text>
      </TouchableOpacity>

      {results && (
        <View style={styles.results}>
          <Text style={styles.sectionLabel}>Privacy — spostamento medio dalla posizione reale</Text>
          {results.map((r) => {
            const meta = LEVELS.find((l) => l.value === r.level)!;
            return (
              <View key={r.level} style={styles.row}>
                <Text style={styles.rowLabel}>{meta.label}</Text>
                <Bar pct={(r.avgDisplacementM / maxDisplacement) * 100} color={meta.color} />
                <Text style={styles.rowValue}>{Math.round(r.avgDisplacementM)} m</Text>
              </View>
            );
          })}

          <Text style={[styles.sectionLabel, { marginTop: 20 }]}>
            QoS — % volte in cui cambia il PoI aperto più vicino suggerito
          </Text>
          {results.map((r) => {
            const meta = LEVELS.find((l) => l.value === r.level)!;
            return (
              <View key={r.level} style={styles.row}>
                <Text style={styles.rowLabel}>{meta.label}</Text>
                <Bar pct={r.suggestionMismatchRate * 100} color={meta.color} />
                <Text style={styles.rowValue}>{Math.round(r.suggestionMismatchRate * 100)}%</Text>
              </View>
            );
          })}

          <Text style={[styles.sectionLabel, { marginTop: 20 }]}>
            QoS — errore medio sulla distanza riportata
          </Text>
          {results.map((r) => {
            const meta = LEVELS.find((l) => l.value === r.level)!;
            const maxErr = Math.max(...results.map((x) => x.avgDistanceErrorM), 1);
            return (
              <View key={r.level} style={styles.row}>
                <Text style={styles.rowLabel}>{meta.label}</Text>
                <Bar pct={(r.avgDistanceErrorM / maxErr) * 100} color={meta.color} />
                <Text style={styles.rowValue}>{Math.round(r.avgDistanceErrorM)} m</Text>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "white", paddingTop: 50, paddingHorizontal: 20 },
  back: { marginBottom: 12 },
  backText: { color: "#0077cc", fontSize: 16 },
  title: { fontSize: 22, fontWeight: "bold", marginBottom: 6 },
  hint: { fontSize: 13, color: "#777", marginBottom: 16 },
  errorText: { color: "#a33", fontSize: 13, marginBottom: 12 },
  runButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#0077cc",
    borderRadius: 10,
    paddingVertical: 14,
    marginBottom: 20,
  },
  runButtonText: { color: "white", fontSize: 15, fontWeight: "700" },
  results: { flex: 1 },
  sectionLabel: { fontSize: 12, fontWeight: "700", color: "#888", textTransform: "uppercase", marginBottom: 10 },
  row: { flexDirection: "row", alignItems: "center", marginBottom: 10, gap: 10 },
  rowLabel: { width: 56, fontSize: 13, fontWeight: "600", color: "#333" },
  rowValue: { width: 56, fontSize: 12, color: "#666", textAlign: "right" },
  barTrack: { flex: 1, height: 14, backgroundColor: "#f0f0f0", borderRadius: 7, overflow: "hidden" },
  barFill: { height: "100%", borderRadius: 7 },
});
