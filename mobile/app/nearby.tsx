import { useEffect, useState } from "react";
import { View, Text, FlatList, StyleSheet, ActivityIndicator, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import * as Location from "expo-location";
import { getNearby, NearbyPOI } from "../src/services/api";
import { getPreferredCategory } from "../src/services/user";

export default function NearbyScreen() {
  const [items, setItems] = useState<NearbyPOI[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") {
          setError("Permesso di localizzazione negato");
          setLoading(false);
          return;
        }
        const loc = await Location.getCurrentPositionAsync({});
        const pref = await getPreferredCategory();
        const data = await getNearby(loc.coords.latitude, loc.coords.longitude, pref);
        setItems(data);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return <View style={styles.centered}><ActivityIndicator size="large" /></View>;
  }
  if (error) {
    return <View style={styles.centered}><Text>Errore: {error}</Text></View>;
  }

  return (
    <View style={styles.container}>
      <TouchableOpacity onPress={() => router.back()} style={styles.back}>
        <Text style={styles.backText}>‹ Indietro</Text>
      </TouchableOpacity>
      <Text style={styles.title}>Servizi vicini</Text>

      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.row}
            onPress={() => router.push(`/poi-detail?id=${item.id}`)}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.meta}>
                {Math.round(item.distance_m)} m · {item.category}
              </Text>
            </View>
            <View style={styles.badges}>
              {item.is_preferred && <Text style={styles.prefBadge}>★ Preferita</Text>}
              <Text style={[styles.statusBadge, item.open_now ? styles.open : styles.closed]}>
                {item.open_now ? "Aperto" : "Chiuso"}
              </Text>
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, paddingTop: 50, backgroundColor: "white" },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  back: { marginBottom: 8 },
  backText: { color: "#0077cc", fontSize: 16 },
  title: { fontSize: 24, fontWeight: "bold", marginBottom: 16 },
  row: {
    flexDirection: "row", alignItems: "center",
    paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#eee",
  },
  name: { fontSize: 16, fontWeight: "500" },
  meta: { fontSize: 13, color: "#888", marginTop: 2 },
  badges: { alignItems: "flex-end" },
  prefBadge: { fontSize: 12, color: "#e67e22", fontWeight: "600", marginBottom: 4 },
  statusBadge: { fontSize: 12, fontWeight: "600", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, overflow: "hidden" },
  open: { backgroundColor: "#d4f4dd", color: "#1a7a3a" },
  closed: { backgroundColor: "#f4d4d4", color: "#a33" },
});