/**
 * Empirical benchmarking screen evaluating the trade-off between location privacy and Quality of Service (QoS).
 * Runs Monte Carlo simulations by perturbing true coordinates using the Laplace mechanism across multiple privacy levels.
 * Measures key metrics including spatial displacement, nearest Point of Interest (POI) mismatch rate, and distance error,
 * visualizing the results through proportional comparison bars.
 */

import { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { POI } from "../src/services/api";
import { getRawCurrentLocation } from "../src/services/location";
import { loadCache } from "../src/lib/offlineCache";
import { isOpenNow } from "../src/lib/openNow";
import { haversineMeters } from "../src/lib/geo";
import { laplacePerturb, PRIVACY_LEVEL_EPSILON, type PrivacyLevel } from "../src/lib/privacy";
import ScreenHeader from "../src/components/ScreenHeader";

const POI_CACHE_KEY = "pois";
const TRIALS_PER_LEVEL = 300;

const LEVELS: { value: PrivacyLevel; label: string; color: string }[] = [
  { value: "off", label: "Off", color: "#888" },
  { value: "low", label: "Low", color: "#3498db" },
  { value: "medium", label: "Medium", color: "#e67e22" },
  { value: "high", label: "High", color: "#e74c3c" },
];

type LevelResult = {
  level: PrivacyLevel;
  avgDisplacementM: number;
  suggestionMismatchRate: number; // fraction of trials where the nearest open POI changes
  avgDistanceErrorM: number; // avg |reported distance - true distance| to the true nearest POI
};


/**
 * Finds the nearest currently open Point of Interest relative to the supplied coordinates,
 * filtering available entries and sorting them by great-circle distance.
 */
function nearestOpenPoi(lat: number, lon: number, pois: POI[]): { poi: POI; distance: number } | null {
  return pois
    .filter((p) => isOpenNow(p.hours))
    .map((p) => ({ poi: p, distance: haversineMeters(lat, lon, p.lat, p.lon) }))
    .sort((a, b) => a.distance - b.distance)[0] ?? null;
}




/**
 * Runs a series of Monte Carlo iterations for a given privacy level,
 * calculating metric displacement introduced by Laplace noise, recommendation error rates,
 * and reported distance deviation against true values.
 */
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
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<LevelResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);


  /**
   * Executes the evaluation pipeline by fetching raw coordinates and cached POIs,
   * triggering trial cycles across all configured privacy tiers, and handling error states.
   */
  async function runEvaluation() {
    setRunning(true);
    setError(null);
    try {
      const [loc, cached] = await Promise.all([
        getRawCurrentLocation(),
        loadCache<POI[]>(POI_CACHE_KEY),
      ]);
      if (!cached || cached.data.length === 0) {
        throw new Error("No PoIs in cache: open the map online first");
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
      <ScreenHeader
        title="Privacy vs Quality of Service"
        hint={`Monte Carlo simulation (${TRIALS_PER_LEVEL} samples per level) on the current location: measures how much the Laplace perturbation protects the position (average displacement) and how much it degrades the suggestions (how often the nearest open PoI changes, and the error on the reported distance).`}
      />

      {error && <Text style={styles.errorText}>Error: {error}</Text>}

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
        <Text style={styles.runButtonText}>{running ? "Computing..." : "Run evaluation"}</Text>
      </TouchableOpacity>

      {results && (
        <View style={styles.results}>
          <Text style={styles.sectionLabel}>Privacy — average displacement from the real location</Text>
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
            QoS — % of times the suggested nearest open PoI changes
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
            QoS — average error on the reported distance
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
