import { useEffect, useState } from "react";
import { View, TextInput, Text, TouchableOpacity, ScrollView, StyleSheet, ActivityIndicator } from "react-native";
import MapView, { Marker, Callout } from "react-native-maps";
import { useRouter } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { getAllPOIs, POI } from "../../src/services/api";

const CATEGORIES = [
  { key: "all", label: "Tutti", icon: "apps", color: "#0077cc" },
  { key: "ristorazione", label: "Ristorazione", icon: "restaurant", color: "#e67e22" },
  { key: "fontanella", label: "Fontanelle", icon: "water-drop", color: "#3498db" },
  { key: "unibo", label: "UniBo", icon: "school", color: "#9b59b6" },
  { key: "museo", label: "Musei", icon: "museum", color: "#e74c3c" },
];

function iconForCategory(category: string): string {
  switch (category) {
    case "ristorazione": return "restaurant";
    case "fontanella": return "water-drop";
    case "unibo": return "school";
    case "museo": return "museum";
    default: return "place";
  }
}

function colorForCategory(category: string): string {
  switch (category) {
    case "ristorazione": return "#e67e22";
    case "fontanella": return "#3498db";
    case "unibo": return "#9b59b6";
    case "museo": return "#e74c3c";
    default: return "#555";
  }
}

export default function MapScreen() {
  const [pois, setPois] = useState<POI[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [locationGranted, setLocationGranted] = useState(false);
  const router = useRouter();

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      setLocationGranted(status === "granted");
    })();

    getAllPOIs()
      .then((data) => setPois(data.filter((p) => !p.hidden)))
      .catch((err) => console.log("Error loading POIs:", err))
      .finally(() => setLoading(false));
  }, []);

  const filtered = pois.filter((p) => {
    const matchesCategory = selectedCategory === "all" || p.category === selectedCategory;
    const matchesSearch =
      search.trim().length === 0 ||
      p.name.toLowerCase().includes(search.trim().toLowerCase());
    return matchesCategory && matchesSearch;
  });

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
        showsUserLocation={locationGranted}
        showsMyLocationButton={locationGranted}
      >
        {filtered.map((poi) => (
          <Marker
            key={poi.id}
            coordinate={{ latitude: Number(poi.lat), longitude: Number(poi.lon) }}
          >
            <View style={[styles.markerIcon, { borderColor: colorForCategory(poi.category) }]}>
              <MaterialIcons
                name={iconForCategory(poi.category) as any}
                size={22}
                color={colorForCategory(poi.category)}
              />
            </View>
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

      <View style={styles.filterContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.key;
            return (
              <TouchableOpacity
                key={cat.key}
                style={[styles.chip, active && { backgroundColor: cat.color }]}
                onPress={() => setSelectedCategory(cat.key)}
              >
                <MaterialIcons
                  name={cat.icon as any}
                  size={16}
                  color={active ? "white" : cat.color}
                  style={{ marginRight: 6 }}
                />
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <TouchableOpacity style={styles.nearbyButton} onPress={() => router.push("/nearby")}>
        <MaterialIcons name="near-me" size={20} color="white" />
        <Text style={styles.nearbyButtonText}>Punti vicini interessanti</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  searchBar: {
    position: "absolute", top: 50, left: 16, right: 16,
    backgroundColor: "white", borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 4,
    shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 6, elevation: 4,
  },
  searchInput: { height: 40, fontSize: 16 },
  filterContainer: {
    position: "absolute", top: 105, left: 0, right: 0, paddingHorizontal: 12,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginRight: 8,
    shadowColor: "#000", shadowOpacity: 0.1, shadowRadius: 4, elevation: 2,
  },
  chipText: { fontSize: 14, color: "#333" },
  chipTextActive: { color: "white", fontWeight: "600" },
  markerIcon: {
    backgroundColor: "white",
    borderRadius: 20,
    padding: 4,
    borderWidth: 2,
  },
  callout: { width: 200, padding: 8 },
  calloutName: { fontWeight: "bold", fontSize: 15, marginBottom: 6 },
  calloutLink: { color: "#0077cc", fontSize: 14, fontWeight: "600" },
  nearbyButton: {
    position: "absolute", bottom: 30, alignSelf: "center",
    flexDirection: "row", alignItems: "center",
    backgroundColor: "#0077cc", borderRadius: 25,
    paddingHorizontal: 20, paddingVertical: 12,
    shadowColor: "#000", shadowOpacity: 0.3, shadowRadius: 6, elevation: 5,
  },
  nearbyButtonText: { color: "white", fontSize: 15, fontWeight: "600", marginLeft: 8 },
});