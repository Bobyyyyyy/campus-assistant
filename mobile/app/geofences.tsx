import { useCallback, useState } from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
} from "react-native";
import MapView, { Circle, Marker, Polygon, MapPressEvent } from "react-native-maps";
import { useFocusEffect, useRouter } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";
import {
  createGeofence,
  deleteGeofence,
  getAllGeofences,
  getPOIsByName,
  type Geofence,
  type GeofenceShape,
  type POI,
} from "../src/services/api";
import { loadCache, saveCache } from "../src/lib/offlineCache";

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

function shapeLabel(g: Geofence): string {
  if (g.shape === "circle") return `Cerchio · raggio ${Math.round(g.radius_m ?? 0)} m`;
  return `Poligono · ${g.points?.length ?? 0} punti`;
}

export default function GeofencesScreen() {
  const router = useRouter();
  const [geofences, setGeofences] = useState<Geofence[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const [shape, setShape] = useState<GeofenceShape>("circle");
  const [name, setName] = useState("");
  const [poiQuery, setPoiQuery] = useState("");
  const [poiResults, setPoiResults] = useState<POI[]>([]);
  const [selectedPoi, setSelectedPoi] = useState<POI | null>(null);
  const [center, setCenter] = useState<{ lat: number; lon: number } | null>(null);
  const [radius, setRadius] = useState(DEFAULT_RADIUS_M);
  const [points, setPoints] = useState<[number, number][]>([]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      getAllGeofences()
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

  function resetForm() {
    setShape("circle");
    setName("");
    setPoiQuery("");
    setPoiResults([]);
    setSelectedPoi(null);
    setCenter(null);
    setRadius(DEFAULT_RADIUS_M);
    setPoints([]);
    setFormError(null);
  }

  function startCreating() {
    resetForm();
    setCreating(true);
  }

  function handlePoiQueryChange(text: string) {
    setPoiQuery(text);
    if (text.trim().length === 0) {
      setPoiResults([]);
      return;
    }
    getPOIsByName(text.trim())
      .then((data) => setPoiResults(data.slice(0, 6)))
      .catch(() => setPoiResults([]));
  }

  function handleMapPress(e: MapPressEvent) {
    const { latitude, longitude } = e.nativeEvent.coordinate;
    if (shape === "circle") {
      setCenter({ lat: latitude, lon: longitude });
    } else {
      setPoints((prev) => [...prev, [latitude, longitude]]);
    }
  }

  function undoLastPoint() {
    setPoints((prev) => prev.slice(0, -1));
  }

  async function handleSave() {
    if (name.trim().length === 0) {
      setFormError("Il nome è obbligatorio");
      return;
    }
    if (shape === "circle" && !center) {
      setFormError("Tocca la mappa per posizionare il centro");
      return;
    }
    if (shape === "polygon" && points.length < 3) {
      setFormError("Servono almeno 3 punti per un poligono");
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const created = await createGeofence({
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

  function handleDelete(g: Geofence) {
    Alert.alert("Eliminare l'area?", g.name, [
      { text: "Annulla", style: "cancel" },
      {
        text: "Elimina",
        style: "destructive",
        onPress: () =>
          deleteGeofence(g.id)
            .then(() => {
              const updated = geofences.filter((x) => x.id !== g.id);
              setGeofences(updated);
              saveCache(GEOFENCE_CACHE_KEY, updated);
            })
            .catch((err) => Alert.alert("Errore", err.message)),
      },
    ]);
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (creating) {
    return (
      <View style={styles.container}>
        <TouchableOpacity onPress={() => setCreating(false)} style={styles.back}>
          <Text style={styles.backText}>‹ Annulla</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Nuova area</Text>

        <View style={styles.modeRow}>
          <TouchableOpacity
            style={[styles.modeButton, shape === "circle" && styles.modeButtonActive]}
            onPress={() => {
              setShape("circle");
              setPoints([]);
            }}
          >
            <Text style={[styles.modeButtonText, shape === "circle" && styles.modeButtonTextActive]}>
              Cerchio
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
              Poligono
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.mapHint}>
          {shape === "circle"
            ? "Tocca la mappa per posizionare il centro"
            : "Tocca la mappa per aggiungere i vertici (min. 3)"}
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
            <Text style={styles.undoButtonText}>Annulla ultimo punto ({points.length})</Text>
          </TouchableOpacity>
        )}

        <Text style={styles.fieldLabel}>Nome</Text>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          placeholder="Es. Biblioteca centrale"
        />

        <Text style={styles.fieldLabel}>PoI collegato (opz.)</Text>
        {selectedPoi ? (
          <View style={styles.selectedPoi}>
            <View style={{ flex: 1 }}>
              <Text style={styles.selectedPoiText} numberOfLines={2}>
                {selectedPoi.name}
              </Text>
              {selectedPoi.address && (
                <Text style={styles.selectedPoiAddress} numberOfLines={1}>
                  {selectedPoi.address}
                </Text>
              )}
            </View>
            <TouchableOpacity
              onPress={() => {
                setSelectedPoi(null);
                setPoiQuery("");
              }}
            >
              <MaterialIcons name="close" size={18} color="#888" />
            </TouchableOpacity>
          </View>
        ) : (
          <TextInput
            style={styles.input}
            value={poiQuery}
            onChangeText={handlePoiQueryChange}
            placeholder="Cerca per nome..."
          />
        )}
        {!selectedPoi && poiResults.length > 0 && (
          <View style={styles.poiDropdown}>
            {poiResults.map((p) => (
              <TouchableOpacity
                key={p.id}
                style={styles.poiOption}
                onPress={() => {
                  setSelectedPoi(p);
                  setPoiResults([]);
                }}
              >
                <Text numberOfLines={3} style={{ fontSize: 14 }}>
                  {p.name}
                </Text>
                {p.address && (
                  <Text style={styles.poiOptionAddress} numberOfLines={1}>
                    {p.address}
                  </Text>
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}

        {formError && <Text style={styles.formError}>{formError}</Text>}

        <TouchableOpacity
          style={[styles.saveButton, saving && { opacity: 0.6 }]}
          onPress={handleSave}
          disabled={saving}
        >
          <Text style={styles.saveButtonText}>{saving ? "Salvataggio..." : "Salva area"}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <TouchableOpacity onPress={() => router.back()} style={styles.back}>
        <Text style={styles.backText}>‹ Indietro</Text>
      </TouchableOpacity>
      <Text style={styles.title}>Le mie aree</Text>
      <Text style={styles.hint}>
        Definisci aree associate a edifici o servizi: riceverai una notifica quando entri o esci.
      </Text>

      <TouchableOpacity style={styles.newButton} onPress={startCreating}>
        <MaterialIcons name="add-location-alt" size={18} color="white" />
        <Text style={styles.newButtonText}>Nuova area</Text>
      </TouchableOpacity>

      <FlatList
        data={geofences}
        keyExtractor={(g) => String(g.id)}
        ListEmptyComponent={<Text style={styles.empty}>Nessuna area definita.</Text>}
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
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  back: { marginBottom: 12 },
  backText: { color: "#0077cc", fontSize: 16 },
  title: { fontSize: 24, fontWeight: "bold", marginBottom: 6 },
  hint: { fontSize: 13, color: "#777", marginBottom: 16 },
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
  selectedPoi: {
    minHeight: 42, borderWidth: 1, borderColor: "#0077cc", backgroundColor: "#0077cc0d",
    borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10,
    flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8,
  },
  selectedPoiText: { fontSize: 14, color: "#222" },
  selectedPoiAddress: { fontSize: 12, color: "#777", marginTop: 2 },
  poiOptionAddress: { fontSize: 12, color: "#888", marginTop: 2 },
  poiDropdown: {
    borderWidth: 1, borderColor: "#eee", borderRadius: 8, backgroundColor: "white",
    marginTop: 4, overflow: "hidden",
  },
  poiOption: { paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#f2f2f2" },
  formError: { color: "#a33", fontSize: 13, marginTop: 10 },
  saveButton: {
    backgroundColor: "#0077cc", borderRadius: 10, paddingVertical: 14,
    alignItems: "center", marginTop: 16, marginBottom: 20,
  },
  saveButtonText: { color: "white", fontSize: 15, fontWeight: "700" },
});
