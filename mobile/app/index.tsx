import { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { registerUser } from "../src/services/user";

/**
 * Welcome screen: asks for a name, registers the user and opens the map.
 */
export default function WelcomeScreen() {
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  /**
   * Registers the user with the entered name and opens the map.
   */
  async function handleContinue() {
    if (name.trim().length === 0) return;
    setLoading(true);
    try {
      await registerUser(name.trim());
      router.replace("/(tabs)/map");
    } catch (err) {
      console.warn("Failed to register user:", err);
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Welcome,</Text>
      <Text style={styles.subtitle}>enter your name</Text>
      <TextInput
        style={styles.input}
        placeholder="e.g. Alessandro"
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
          <Text style={styles.buttonText}>Continue</Text>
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