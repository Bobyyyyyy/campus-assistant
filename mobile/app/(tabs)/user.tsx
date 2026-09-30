import { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { getSavedUser, clearUser, savePreferredCategory, getPreferredCategory } from "../../src/services/user";
import { updatePreferredCategory } from "../../src/services/api";

const CATEGORIES = [
  { key: "ristorazione", label: "Ristorazione" },
  { key: "fontanella", label: "Fontanelle" },
  { key: "unibo", label: "UniBo" },
  { key: "museo", label: "Musei" },
];

export default function UserScreen() {
  const [user, setUser] = useState<{ id: string; name: string } | null>(null);
  const [preferred, setPreferred] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    (async () => {
      const u = await getSavedUser();
      setUser(u);
      const pref = await getPreferredCategory();
      setPreferred(pref);
      setLoading(false);
    })();
  }, []);

    async function selectCategory(cat: string) {
    if (!user) return;
    const newValue = preferred === cat ? null : cat;
    setPreferred(newValue);
    await savePreferredCategory(newValue);
    try {
      await updatePreferredCategory(user.id, newValue);
    } catch (err) {
      console.log("Failed to update preference:", err);
    }
  }


  async function handleReset() {
    await clearUser();
    await savePreferredCategory(null);
    router.replace("/");   // back to the welcome screen
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

 return (
    <View style={styles.container}>
      <Text style={styles.title}>Profilo</Text>

      {user && (
        <View style={styles.card}>
          <Text style={styles.label}>Nome</Text>
          <Text style={styles.value}>{user.name}</Text>
        </View>
      )}

      <Text style={styles.sectionTitle}>Categoria preferita</Text>
      <Text style={styles.hint}>Influenza l'ordine dei suggerimenti vicini</Text>
      <View style={styles.chips}>
        {CATEGORIES.map((cat) => {
          const active = preferred === cat.key;
          return (
            <TouchableOpacity
              key={cat.key}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => selectCategory(cat.key)}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {cat.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <TouchableOpacity
        style={styles.locationButton}
        onPress={() => router.push("/history")}
      >
        <Text style={styles.locationButtonText}>Storico suggerimenti</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.locationButton}
        onPress={() => router.push("/geofences")}
      >
        <Text style={styles.locationButtonText}>Le mie aree (geofence)</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.locationButton}
        onPress={() => router.push("/location-settings")}
      >
        <Text style={styles.locationButtonText}>Posizione (dev)</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.resetButton} onPress={handleReset}>
        <Text style={styles.resetText}>Reset (dev)</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, paddingTop: 60 },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  title: { fontSize: 28, fontWeight: "bold", marginBottom: 24 },
  card: { backgroundColor: "#f2f2f2", borderRadius: 12, padding: 20, marginBottom: 28 },
  label: { fontSize: 13, color: "#888" },
  value: { fontSize: 18, fontWeight: "500" },
  sectionTitle: { fontSize: 16, fontWeight: "600", marginBottom: 4 },
  hint: { fontSize: 13, color: "#888", marginBottom: 14 },
  chips: { flexDirection: "row", flexWrap: "wrap", marginBottom: 40 },
  chip: {
    backgroundColor: "#eee", borderRadius: 20,
    paddingHorizontal: 16, paddingVertical: 10, marginRight: 8, marginBottom: 8,
  },
  chipActive: { backgroundColor: "#0077cc" },
  chipText: { fontSize: 14, color: "#333" },
  chipTextActive: { color: "white", fontWeight: "600" },
  locationButton: {
    backgroundColor: "#eee", borderRadius: 10, padding: 14, alignItems: "center", marginBottom: 12,
  },
  locationButtonText: { color: "#333", fontSize: 16, fontWeight: "600" },
  resetButton: { backgroundColor: "#cc3333", borderRadius: 10, padding: 14, alignItems: "center" },
  resetText: { color: "white", fontSize: 16, fontWeight: "600" },
});