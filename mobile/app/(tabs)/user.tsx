import { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { getSavedUser, clearUser } from "../../src/services/user";

export default function UserScreen() {
  const [user, setUser] = useState<{ id: string; name: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    getSavedUser()
      .then((u) => setUser(u))
      .finally(() => setLoading(false));
  }, []);

  async function handleReset() {
    await clearUser();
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

      {user ? (
        <View style={styles.card}>
          <Text style={styles.label}>Nome</Text>
          <Text style={styles.value}>{user.name}</Text>
          <Text style={styles.label}>ID utente</Text>
          <Text style={styles.value}>{user.id}</Text>
        </View>
      ) : (
        <Text style={styles.value}>Nessun utente salvato</Text>
      )}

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
  card: {
    backgroundColor: "#f2f2f2",
    borderRadius: 12,
    padding: 20,
    marginBottom: 32,
  },
  label: { fontSize: 13, color: "#888", marginTop: 8 },
  value: { fontSize: 18, fontWeight: "500" },
  resetButton: {
    backgroundColor: "#cc3333",
    borderRadius: 10,
    padding: 14,
    alignItems: "center",
  },
  resetText: { color: "white", fontSize: 16, fontWeight: "600" },
});