import { useEffect, useState } from "react";
import { StyleSheet, View, ActivityIndicator, Text } from "react-native";
import MapView, { Marker, Callout } from "react-native-maps";
import * as Location from "expo-location";
import { getAllPOIs, POI } from "./src/services/api";

export default function App() {
  const [pois, setPois] = useState<POI[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [locationGranted, setLocationGranted] = useState(false);

  useEffect(() => {
    // Ask for location permission
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      setLocationGranted(status === "granted");
      if (status !== "granted") {
        console.log("Location permission denied");
      }
    })();

    // Fetch POIs
    getAllPOIs()
      .then((data) => setPois(data.filter((poi) => !poi.hidden)))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centered}>
        <Text>Error: {error}</Text>
      </View>
    );
  }

  return (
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
     {pois.map((poi) => (
      <Marker
        key={poi.id}
        coordinate={{
          latitude: Number(poi.lat),
          longitude: Number(poi.lon),
        }}
      >
        <Callout tooltip>
          <View style={styles.callout}>
            <Text style={styles.calloutTitle}>{poi.name}</Text>
            <Text style={styles.calloutCategory}>{poi.category}</Text>
            {poi.address ? (
              <Text style={styles.calloutAddress}>{poi.address}</Text>
            ) : null}
          </View>
        </Callout>
      </Marker> 
))}
    </MapView>
  );
}

const styles = StyleSheet.create({
  map: { flex: 1 },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  callout: {
    width: 220,
    backgroundColor: "white",
    borderRadius: 8,
    padding: 10,
  },
  calloutTitle: {
    fontWeight: "bold",
    fontSize: 15,
    marginBottom: 2,
  },
  calloutCategory: {
    color: "#555",
    fontSize: 13,
    marginBottom: 4,
  },
  calloutAddress: {
    fontSize: 12,
    color: "#333",
  },
});