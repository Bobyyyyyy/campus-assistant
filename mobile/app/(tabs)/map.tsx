import { useCallback, useEffect, useRef, useState } from "react";
import { View, TextInput, Text, TouchableOpacity, ScrollView, StyleSheet, ActivityIndicator } from "react-native";
import MapView, { Circle, Marker, Callout, Polygon } from "react-native-maps";
import { useFocusEffect, useRouter } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { getAllPOIs, Geofence, POI } from "../../src/services/api";
import { CATEGORIES, colorForCategory, iconForCategory } from "../../src/lib/categories";
import { loadCache, saveCache, formatCachedAt } from "../../src/lib/offlineCache";
import { isOpenNow } from "../../src/lib/openNow";
import { getLocationMode, getSimulatedLocation, type Coords } from "../../src/services/location";

const POI_CACHE_KEY = "pois";
const GEOFENCE_CACHE_KEY = "geofences";

export default function MapScreen() {
  const [pois, setPois] = useState<POI[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [openNowOnly, setOpenNowOnly] = useState(false);
  const [locationGranted, setLocationGranted] = useState(false);
  const [simulatedLocation, setSimulatedLocation] = useState<Coords | null>(null);
  const [geofences, setGeofences] = useState<Geofence[]>([]);
  const [offline, setOffline] = useState(false);
  const [cachedAt, setCachedAt] = useState<number | null>(null);
  const router = useRouter();
  const hasLoadedOnce = useRef(false);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      setLocationGranted(status === "granted");
    })();
  }, []);

  // The simulated location can be changed from the location-settings screen
  // while this tab stays mounted in the background, so re-read it on focus.
  useFocusEffect(
    useCallback(() => {
      (async () => {
        const mode = await getLocationMode();
        if (mode === "simulated") {
          setSimulatedLocation(await getSimulatedLocation());
        } else {
          setSimulatedLocation(null);
        }
      })();
    }, [])
  );

  // Geofences are fetched/cached by the geofences screen; here we just read
  // whatever is cached to draw the areas as an overlay.
  useFocusEffect(
    useCallback(() => {
      loadCache<Geofence[]>(GEOFENCE_CACHE_KEY).then((cached) => {
        if (cached) setGeofences(cached.data);
      });
    }, [])
  );

  useFocusEffect(
    useCallback(() => {
      if (!hasLoadedOnce.current) setLoading(true);

      getAllPOIs()
        .then((data) => {
          const visible = data.filter((p) => !p.hidden);
          setPois(visible);
          setOffline(false);
          saveCache(POI_CACHE_KEY, visible);
        })
        .catch(async (err) => {
          console.log("Error loading POIs, falling back to cache:", err);
          const cached = await loadCache<POI[]>(POI_CACHE_KEY);
          if (cached) {
            setPois(cached.data);
            setOffline(true);
            setCachedAt(cached.savedAt);
          }
        })
        .finally(() => {
          hasLoadedOnce.current = true;
          setLoading(false);
        });
    }, [])
  );

  const filtered = pois.filter((p) => {
    const matchesCategory = selectedCategory === "all" || p.category === selectedCategory;
    const matchesSearch =
      search.trim().length === 0 ||
      p.name.toLowerCase().includes(search.trim().toLowerCase());
    const matchesOpenNow = !openNowOnly || isOpenNow(p.hours);
    return matchesCategory && matchesSearch && matchesOpenNow;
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
        showsUserLocation={locationGranted && !simulatedLocation}
        showsMyLocationButton={locationGranted && !simulatedLocation}
      >
        {simulatedLocation && (
          <Marker
            coordinate={{ latitude: simulatedLocation.lat, longitude: simulatedLocation.lon }}
            title="Posizione simulata"
          >
            <View style={styles.simulatedMarker}>
              <MaterialIcons name="edit-location-alt" size={18} color="white" />
            </View>
          </Marker>
        )}
        {geofences.map((g) =>
          g.shape === "circle" && g.center_lat != null && g.center_lon != null && g.radius_m ? (
            <Circle
              key={g.id}
              center={{ latitude: g.center_lat, longitude: g.center_lon }}
              radius={g.radius_m}
              fillColor="#9b59b622"
              strokeColor="#9b59b6"
            />
          ) : g.shape === "polygon" && g.points && g.points.length >= 3 ? (
            <Polygon
              key={g.id}
              coordinates={g.points.map(([lat, lon]) => ({ latitude: lat, longitude: lon }))}
              fillColor="#9b59b622"
              strokeColor="#9b59b6"
            />
          ) : null
        )}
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
          <TouchableOpacity
            style={[styles.chip, openNowOnly && { backgroundColor: "#0077cc" }]}
            onPress={() => setOpenNowOnly((v) => !v)}
          >
            <MaterialIcons
              name="schedule"
              size={16}
              color={openNowOnly ? "white" : "#0077cc"}
              style={{ marginRight: 6 }}
            />
            <Text style={[styles.chipText, openNowOnly && styles.chipTextActive]}>
              Aperti ora
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {offline && (
        <View style={styles.offlineBanner}>
          <MaterialIcons name="cloud-off" size={14} color="#92620a" />
          <Text style={styles.offlineBannerText}>
            Offline · dati salvati
            {cachedAt ? ` alle ${formatCachedAt(cachedAt)}` : ""}
          </Text>
        </View>
      )}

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
  offlineBanner: {
    position: "absolute", top: 155, left: 16, right: 16,
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: "#fff6e0", borderRadius: 8,
    paddingHorizontal: 12, paddingVertical: 6,
    shadowColor: "#000", shadowOpacity: 0.1, shadowRadius: 4, elevation: 2,
  },
  offlineBannerText: { fontSize: 12, color: "#92620a", fontWeight: "600" },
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
  simulatedMarker: {
    backgroundColor: "#0077cc",
    borderRadius: 20,
    padding: 6,
    borderWidth: 2,
    borderColor: "white",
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