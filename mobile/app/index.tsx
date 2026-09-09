import { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { registerUser } from "../src/services/user";

export default function WelcomeScreen() {
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleContinue() {
    if (name.trim().length === 0) return;
    setLoading(true);
    try {
      await registerUser(name.trim());
      router.replace("/(tabs)/map");
    } catch (err) {
      console.log("Failed to register user:", err);
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Benvenuto,</Text>
      <Text style={styles.subtitle}>inserisci il tuo nome</Text>
      <TextInput
        style={styles.input}
        placeholder="es. Alessandro"
        value={name}
        onChangeText={setName}
        autoFocus
      />
      <TouchableOpacity
        style={[styles.button, name.trim().length === 0 && styles.buttonDisabled]}
        onPress={handleContinue}
        disabled={name.trim().length === 0 || loading}
      >
        {loading ? (
          <ActivityIndicator color="white" />
        ) : (
          <Text style={styles.buttonText}>Continua</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", padding: 24 },
  title: { fontSize: 34, fontWeight: "bold", marginBottom: 4 },
  subtitle: { fontSize: 18, color: "#666", marginBottom: 24 },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    marginBottom: 20,
  },
  button: {
    backgroundColor: "#0077cc",
    borderRadius: 10,
    padding: 16,
    alignItems: "center",
  },
  buttonDisabled: { backgroundColor: "#aaa" },
  buttonText: { color: "white", fontSize: 16, fontWeight: "600" },
});