import { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { getSavedUser, clearAllLocalData, savePreferredCategory, getPreferredCategory } from "../../src/services/user";
import { updatePreferredCategory } from "../../src/services/api";
import LoadingView from "../../src/components/LoadingView";
import { CATEGORIES } from "../../src/lib/categories";

const PREFERRABLE_CATEGORIES = CATEGORIES.filter((c) => c.key !== "all");

/**
 * Profile screen: shows the user name, lets the user pick the preferred category (saved on the device and on the
 * back-end, it changes the ranking) and links to the history, geofences and location screens and to the reset.
 */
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
      console.warn("Failed to update preference:", err);
    }
  }


  /**
   * Deletes all the local data (user, preferences, location settings, offline cache) and goes back to the welcome screen.
   */
  async function handleReset() {
    await clearAllLocalData();
    router.replace("/");  
  }

  if (loading) return <LoadingView />;

 return (
    <View style={styles.container}>
      <Text style={styles.title}>Profile</Text>

      {user && (
        <View style={styles.card}>
          <Text style={styles.label}>Name</Text>
          <Text style={styles.value}>{user.name}</Text>
        </View>
      )}

      <Text style={styles.sectionTitle}>Preferred category</Text>
      <Text style={styles.hint}>Affects the order of nearby suggestions</Text>
      <View style={styles.chips}>
        {PREFERRABLE_CATEGORIES.map((cat) => {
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
        <Text style={styles.locationButtonText}>Suggestion history</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.locationButton}
        onPress={() => router.push("/geofences")}
      >
        <Text style={styles.locationButtonText}>My areas (geofences)</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.locationButton}
        onPress={() => router.push("/location-settings")}
      >
        <Text style={styles.locationButtonText}>Location (dev)</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.resetButton} onPress={handleReset}>
        <Text style={styles.resetText}>Reset (dev)</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, paddingTop: 60 },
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