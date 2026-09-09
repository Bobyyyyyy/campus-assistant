import { useEffect, useState } from "react";
import { View, Text, TextInput, StyleSheet, ActivityIndicator } from "react-native";
import MapView, { Marker, Callout } from "react-native-maps";
import { getAllPOIs, POI } from "../../src/services/api";

import { useRouter } from "expo-router";

export default function MapScreen() {
  const [pois, setPois] = useState<POI[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const router = useRouter();
  useEffect(() => {
    getAllPOIs()
      .then((data) => setPois(data.filter((p) => !p.hidden)))
      .catch((err) => console.log("Error loading POIs:", err))
      .finally(() => setLoading(false));
  }, []);

  const filtered =
    search.trim().length === 0
      ? pois
      : pois.filter((p) =>
          p.name.toLowerCase().includes(search.trim().toLowerCase())
        );

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <MapView
        style={styles.map}
        initialRegion={{
          latitude: 44.4949,
          longitude: 11.3426,
          latitudeDelta: 0.05,
          longitudeDelta: 0.05,
        }}
      >
        {filtered.map((poi) => (
          <Marker
            key={poi.id}
            coordinate={{ latitude: Number(poi.lat), longitude: Number(poi.lon) }}
        >
            <Callout onPress={() => router.push(`/poi-detail?id=${poi.id}`)}>
            <View style={styles.callout}>
                <Text style={styles.calloutName}>{poi.name}</Text>
                <Text style={styles.calloutLink}>Mostra di più ›</Text>
            </View>
            </Callout>
        </Marker>
        ))}
      </MapView>

      <View style={styles.searchBar}>
        <TextInput
          style={styles.searchInput}
          placeholder="Cerca POI..."
          value={search}
          onChangeText={setSearch}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  callout: { width: 200, padding: 8 },
  calloutName: { fontWeight: "bold", fontSize: 15, marginBottom: 6 },
  calloutLink: { color: "#0077cc", fontSize: 14, fontWeight: "600" },
  container: { flex: 1 },
  map: { flex: 1 },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  searchBar: {
    position: "absolute",
    top: 50,
    left: 16,
    right: 16,
    backgroundColor: "white",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 4,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
  searchInput: { height: 40, fontSize: 16 },
  
});