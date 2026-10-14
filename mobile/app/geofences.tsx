import { useCallback, useState } from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from "react-native";
import MapView, { Circle, Marker, Polygon, MapPressEvent } from "react-native-maps";
import { useFocusEffect } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";
import {
  createGeofence,
  deleteGeofence,
  getUserGeofences,
  type Geofence,
  type GeofenceShape,
  type POI,
} from "../src/services/api";
import { getSavedUser } from "../src/services/user";
import { loadCache, saveCache } from "../src/lib/offlineCache";
import LoadingView from "../src/components/LoadingView";
import PoiPicker from "../src/components/PoiPicker";
import ScreenHeader from "../src/components/ScreenHeader";

/**
 * Geofences screen: lists the user's areas (circles or polygons) and lets them
 * create new ones by drawing on the map, optionally linked to a PoI, or delete
 * existing ones. The list is cached offline, and the same cache is read by the
 * notification center to detect entry/exit events and by the map to draw the areas.
 */

const GEOFENCE_CACHE_KEY = "geofences";
const RADIUS_STEP_M = 25;
const DEFAULT_RADIUS_M = 100;
const MIN_RADIUS_M = 25;
const MAX_RADIUS_M = 1000;

const DEFAULT_REGION = {
  latitude: 44.4949,
  longitude: 11.3426,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

/**
 * Short description of a geofence for the list rows.
 * @param g the geofence to describe
 * @returns "Circle · radius N m" for circles, "Polygon · N points" for polygons
 */
function shapeLabel(g: Geofence): string {
  if (g.shape === "circle") {
    return `Circle · radius ${Math.round(g.radius_m ?? 0)} m`;
  }
  return `Polygon · ${g.points?.length ?? 0} points`;
}

/**
 * Screen component: shows the list of geofences, or the creation form when
 * the user starts a new area.
 */
export default function GeofencesScreen() {
  const [geofences, setGeofences] = useState<Geofence[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const [shape, setShape] = useState<GeofenceShape>("circle");
  const [name, setName] = useState("");
  const [selectedPoi, setSelectedPoi] = useState<POI | null>(null);
  const [poiPickerKey, setPoiPickerKey] = useState(0);
  const [center, setCenter] = useState<{ lat: number; lon: number } | null>(null);
  const [radius, setRadius] = useState(DEFAULT_RADIUS_M);
  const [points, setPoints] = useState<[number, number][]>([]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      getSavedUser()
        .then((user) => {
          if (!user) throw new Error("No saved user");
          return getUserGeofences(user.id);
        })
        .then((data) => {
          setGeofences(data);
          saveCache(GEOFENCE_CACHE_KEY, data);
        })
        .catch(async (err) => {
          console.log("Failed to load geofences, falling back to cache:", err);
          const cached = await loadCache<Geofence[]>(GEOFENCE_CACHE_KEY);
          if (cached) setGeofences(cached.data);
        })
        .finally(() => setLoading(false));
    }, [])
  );

  /**
   * Clears every field of the creation form back to its default value.
   */
  function resetForm() {
    setShape("circle");
    setName("");
    setPoiPickerKey((k) => k + 1);
    setSelectedPoi(null);
    setCenter(null);
    setRadius(DEFAULT_RADIUS_M);
    setPoints([]);
    setFormError(null);
  }

  /**
   * Opens the creation form with empty fields.
   */
  function startCreating() {
    resetForm();
    setCreating(true);
  }

  /**
   * Handles a tap on the map: sets the center of a circle, or adds a vertex to
   * a polygon, depending on the selected shape.
   * @param e map press event carrying the tapped coordinate
   */
  function handleMapPress(e: MapPressEvent) {
    const { latitude, longitude } = e.nativeEvent.coordinate;
    if (shape === "circle") {
      setCenter({ lat: latitude, lon: longitude });
    } else {
      setPoints((prev) => [...prev, [latitude, longitude]]);
    }
  }

  /**
   * Removes the last vertex added to the polygon being drawn.
   */
  function undoLastPoint() {
    setPoints((prev) => prev.slice(0, -1));
  }

  /**
   * Validates the form (name, center or at least 3 vertices) and, if valid,
   * creates the geofence on the backend, then updates the list and its offline cache.
   */
  async function handleSave() {
    if (name.trim().length === 0) {
      setFormError("The name is required");
      return;
    }
    if (shape === "circle" && !center) {
      setFormError("Tap the map to place the center");
      return;
    }
    if (shape === "polygon" && points.length < 3) {
      setFormError("A polygon needs at least 3 points");
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const user = await getSavedUser();
      if (!user) throw new Error("No saved user");

      const created = await createGeofence({
        user_id: user.id,
        name: name.trim(),
        poi_id: selectedPoi?.id ?? null,
        shape,
        center_lat: shape === "circle" ? center!.lat : null,
        center_lon: shape === "circle" ? center!.lon : null,
        radius_m: shape === "circle" ? radius : null,
        points: shape === "polygon" ? points : null,
      });
      const updated = [...geofences, created];
      setGeofences(updated);
      saveCache(GEOFENCE_CACHE_KEY, updated);
      setCreating(false);
      resetForm();
    } catch (err: any) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  /**
   * Asks for confirmation and, if confirmed, deletes the geofence on the
   * backend and removes it from the list and its offline cache.
   * @param g the geofence to delete
   */
  function handleDelete(g: Geofence) {
    Alert.alert("Delete this area?", g.name, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () =>
          deleteGeofence(g.id)
            .then(() => {
              const updated = geofences.filter((x) => x.id !== g.id);
              setGeofences(updated);
              saveCache(GEOFENCE_CACHE_KEY, updated);
            })
            .catch((err) => Alert.alert("Error", err.message)),
      },
    ]);
  }

  if (loading) return <LoadingView />;

  if (creating) {
    return (
      <View style={styles.container}>
        <ScreenHeader
          title="New area"
          backLabel="‹ Cancel"
          onBack={() => setCreating(false)}
        />

        <View style={styles.modeRow}>
          <TouchableOpacity
            style={[styles.modeButton, shape === "circle" && styles.modeButtonActive]}
            onPress={() => {
              setShape("circle");
              setPoints([]);
            }}
          >
            <Text style={[styles.modeButtonText, shape === "circle" && styles.modeButtonTextActive]}>
              Circle
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modeButton, shape === "polygon" && styles.modeButtonActive]}
            onPress={() => {
              setShape("polygon");
              setCenter(null);
            }}
          >
            <Text
              style={[styles.modeButtonText, shape === "polygon" && styles.modeButtonTextActive]}
            >
              Polygon
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.mapHint}>
          {shape === "circle"
            ? "Tap the map to place the center"
            : "Tap the map to add vertices (min. 3)"}
        </Text>

        <MapView style={styles.map} initialRegion={DEFAULT_REGION} onPress={handleMapPress}>
          {shape === "circle" && center && (
            <>
              <Marker coordinate={{ latitude: center.lat, longitude: center.lon }} />
              <Circle
                center={{ latitude: center.lat, longitude: center.lon }}
                radius={radius}
                fillColor="#0077cc22"
                strokeColor="#0077cc"
              />
            </>
          )}
          {shape === "polygon" && points.length > 0 && (
            <>
              {points.map(([lat, lon], i) => (
                <Marker key={i} coordinate={{ latitude: lat, longitude: lon }} />
              ))}
              {points.length >= 3 && (
                <Polygon
                  coordinates={points.map(([lat, lon]) => ({ latitude: lat, longitude: lon }))}
                  fillColor="#0077cc22"
                  strokeColor="#0077cc"
                />
              )}
            </>
          )}
        </MapView>

        {shape === "circle" && (
          <View style={styles.radiusRow}>
            <TouchableOpacity
              style={styles.radiusButton}
              onPress={() => setRadius((r) => Math.max(MIN_RADIUS_M, r - RADIUS_STEP_M))}
            >
              <MaterialIcons name="remove" size={20} color="#0077cc" />
            </TouchableOpacity>
            <Text style={styles.radiusText}>{radius} m</Text>
            <TouchableOpacity
              style={styles.radiusButton}
              onPress={() => setRadius((r) => Math.min(MAX_RADIUS_M, r + RADIUS_STEP_M))}
            >
              <MaterialIcons name="add" size={20} color="#0077cc" />
            </TouchableOpacity>
          </View>
        )}
        {shape === "polygon" && points.length > 0 && (
          <TouchableOpacity onPress={undoLastPoint} style={styles.undoButton}>
            <Text style={styles.undoButtonText}>Undo last point ({points.length})</Text>
          </TouchableOpacity>
        )}

        <Text style={styles.fieldLabel}>Name</Text>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          placeholder="E.g. Main library"
        />

        <Text style={styles.fieldLabel}>Linked PoI (optional)</Text>
        <PoiPicker key={poiPickerKey} selected={selectedPoi} onSelect={setSelectedPoi} />

        {formError && <Text style={styles.formError}>{formError}</Text>}

        <TouchableOpacity
          style={[styles.saveButton, saving && { opacity: 0.6 }]}
          onPress={handleSave}
          disabled={saving}
        >
          <Text style={styles.saveButtonText}>{saving ? "Saving..." : "Save area"}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="My areas"
        hint="Define areas tied to buildings or services: you'll get a notification when you enter or leave them."
      />

      <TouchableOpacity style={styles.newButton} onPress={startCreating}>
        <MaterialIcons name="add-location-alt" size={18} color="white" />
        <Text style={styles.newButtonText}>New area</Text>
      </TouchableOpacity>

      <FlatList
        data={geofences}
        keyExtractor={(g) => String(g.id)}
        ListEmptyComponent={<Text style={styles.empty}>No areas defined.</Text>}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.meta}>{shapeLabel(item)}</Text>
            </View>
            <TouchableOpacity onPress={() => handleDelete(item)} style={styles.deleteButton}>
              <MaterialIcons name="delete" size={18} color="#a33" />
            </TouchableOpacity>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "white", paddingTop: 50, paddingHorizontal: 20 },
  newButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#0077cc",
    borderRadius: 10,
    paddingVertical: 12,
    marginBottom: 16,
  },
  newButtonText: { color: "white", fontSize: 15, fontWeight: "600" },
  empty: { color: "#aaa", fontSize: 14, textAlign: "center", marginTop: 20 },
  row: {
    flexDirection: "row", alignItems: "center",
    paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#eee",
  },
  name: { fontSize: 16, fontWeight: "500" },
  meta: { fontSize: 13, color: "#888", marginTop: 2 },
  deleteButton: { padding: 8 },
  modeRow: { flexDirection: "row", gap: 10, marginBottom: 8 },
  modeButton: {
    flex: 1, alignItems: "center", backgroundColor: "#eee", borderRadius: 10, paddingVertical: 10,
  },
  modeButtonActive: { backgroundColor: "#0077cc" },
  modeButtonText: { fontSize: 14, fontWeight: "600", color: "#333" },
  modeButtonTextActive: { color: "white" },
  mapHint: { fontSize: 12, color: "#888", marginBottom: 8 },
  map: { height: 260, borderRadius: 12, overflow: "hidden" },
  radiusRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 16,
    marginTop: 10, marginBottom: 4,
  },
  radiusButton: {
    borderWidth: 1, borderColor: "#0077cc", borderRadius: 20, padding: 6,
  },
  radiusText: { fontSize: 16, fontWeight: "600", minWidth: 70, textAlign: "center" },
  undoButton: { alignSelf: "center", marginTop: 10, marginBottom: 4 },
  undoButtonText: { color: "#0077cc", fontSize: 13, fontWeight: "600" },
  fieldLabel: { fontSize: 12, fontWeight: "600", color: "#888", marginBottom: 4, marginTop: 12 },
  input: {
    height: 42, borderWidth: 1, borderColor: "#ccc", borderRadius: 8,
    paddingHorizontal: 12, fontSize: 14, backgroundColor: "white",
  },
  formError: { color: "#a33", fontSize: 13, marginTop: 10 },
  saveButton: {
    backgroundColor: "#0077cc", borderRadius: 10, paddingVertical: 14,
    alignItems: "center", marginTop: 16, marginBottom: 20,
  },
  saveButtonText: { color: "white", fontSize: 15, fontWeight: "700" },
});
