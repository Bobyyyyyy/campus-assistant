import { useEffect, useState } from "react";
import { View, Text, ScrollView, StyleSheet, ActivityIndicator, TouchableOpacity, Linking } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { getPOI, POIDetail } from "../src/services/api";
import { logEvent } from "../src/services/user";

const DAYS: { key: string; label: string }[] = [
  { key: "mon", label: "Lunedì" },
  { key: "tue", label: "Martedì" },
  { key: "wed", label: "Mercoledì" },
  { key: "thu", label: "Giovedì" },
  { key: "fri", label: "Venerdì" },
  { key: "sat", label: "Sabato" },
  { key: "sun", label: "Domenica" },
];

function formatSlots(slots: [string, string][] | undefined): string {
  if (!slots || slots.length === 0) return "Chiuso";
  return slots.map(([open, close]) => `${open}–${close}`).join(", ");
}

export default function PoiDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [poi, setPoi] = useState<POIDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (!id) return;
    getPOI(id)
      .then((data) => {
        setPoi(data);
        logEvent({
          eventType: "poi_selected",
          poiId: data.id,
          lat: data.lat,
          lon: data.lon,
        });
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (error || !poi) {
    return (
      <View style={styles.centered}>
        <Text>Errore: {error ?? "POI non trovato"}</Text>
      </View>
    );
  }

  const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${poi.lat},${poi.lon}`;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 20 }}>
      <TouchableOpacity onPress={() => router.back()} style={styles.back}>
        <Text style={styles.backText}>‹ Indietro</Text>
      </TouchableOpacity>

      <Text style={styles.name}>{poi.name}</Text>
      <Text style={styles.category}>{poi.category}</Text>

      {poi.address ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Indirizzo</Text>
          <Text style={styles.text}>{poi.address}</Text>
        </View>
      ) : null}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Orari</Text>
        {poi.hours ? (
          <View style={styles.table}>
            {DAYS.map((day) => (
              <View key={day.key} style={styles.row}>
                <Text style={styles.dayCell}>{day.label}</Text>
                <Text style={styles.hoursCell}>{formatSlots(poi.hours![day.key])}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={styles.text}>Sempre disponibile</Text>
        )}
      </View>

      <TouchableOpacity style={styles.mapsButton} onPress={() => Linking.openURL(mapsUrl)}>
        <Text style={styles.mapsButtonText}>Apri percorso su Maps</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "white" },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  back: { marginBottom: 12 },
  backText: { color: "#0077cc", fontSize: 16 },
  name: { fontSize: 26, fontWeight: "bold", marginBottom: 4 },
  category: { fontSize: 16, color: "#777", marginBottom: 20 },
  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 14, fontWeight: "600", color: "#888", marginBottom: 8, textTransform: "uppercase" },
  text: { fontSize: 16 },
  table: { borderWidth: 1, borderColor: "#eee", borderRadius: 8, overflow: "hidden" },
  row: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#eee" },
  dayCell: { flex: 1, padding: 10, fontWeight: "500", backgroundColor: "#f7f7f7" },
  hoursCell: { flex: 2, padding: 10 },
  mapsButton: { backgroundColor: "#0077cc", borderRadius: 10, padding: 16, alignItems: "center", marginTop: 8 },
  mapsButtonText: { color: "white", fontSize: 16, fontWeight: "600" },
});