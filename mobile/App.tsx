import { useEffect, useState } from "react";
import { StyleSheet, View, ActivityIndicator, Text } from "react-native";
import MapView, { Marker } from "react-native-maps";
import { getAllPOIs, POI } from "./src/services/api";

export default function App() {
  const [pois, setPois] = useState<POI[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getAllPOIs()
      .then((data) => {
        console.log("Received POIs:", data.length);
        console.log("First POI:", JSON.stringify(data[0]));
        setPois(data);
      })
      .catch((err) => {
        console.log("Fetch error:", err.message);
        setError(err.message);
      })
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
        latitude: 44.4949, // Bologna center
        longitude: 11.3426,
        latitudeDelta: 0.05,
        longitudeDelta: 0.05,
      }}
    >
      {pois.map((poi) => (
        <Marker
          key={poi.id}
          coordinate={{
            latitude: Number(poi.lat),   // force number: string coords won't render
            longitude: Number(poi.lon),
          }}
          title={poi.name}
          description={poi.category}
        />
      ))}
    </MapView>
  );
}

const styles = StyleSheet.create({
  map: { flex: 1 },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
});