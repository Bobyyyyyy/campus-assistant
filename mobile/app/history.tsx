import { useEffect, useState } from "react";
import { View, Text, FlatList, StyleSheet, ActivityIndicator, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";
import {
  getUserHistory,
  setEventFeedback,
  type Feedback,
  type HistoryEntry,
} from "../src/services/api";
import { getSavedUser } from "../src/services/user";
import { eventTypeLabel, reasonLabel } from "../src/lib/eventLabels";
import { colorForCategory } from "../src/lib/categories";

const WEEKDAYS_SHORT = ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"];

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  return `${WEEKDAYS_SHORT[d.getDay()]} ${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

const FEEDBACK_OPTIONS: { value: Feedback; icon: keyof typeof MaterialIcons.glyphMap; label: string; color: string }[] = [
  { value: "useful", icon: "thumb-up", label: "Utile", color: "#1a7a3a" },
  { value: "not_useful", icon: "thumb-down", label: "Non utile", color: "#a33" },
  { value: "saved", icon: "bookmark", label: "Salvato", color: "#0077cc" },
  { value: "ignored", icon: "visibility-off", label: "Ignorato", color: "#888" },
];

export default function HistoryScreen() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getSavedUser()
      .then((user) => {
        if (!user) {
          setError("Nessun utente salvato");
          return;
        }
        setUserId(user.id);
        return getUserHistory(user.id);
      })
      .then((data) => {
        if (data) setEntries(data);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  function handleFeedback(entry: HistoryEntry, value: Feedback) {
    const next = entry.feedback === value ? null : value;
    setEntries((prev) => prev.map((e) => (e.id === entry.id ? { ...e, feedback: next } : e)));
    setEventFeedback(entry.id, next).catch((err) => {
      console.warn("Failed to save feedback:", err);
      setEntries((prev) =>
        prev.map((e) => (e.id === entry.id ? { ...e, feedback: entry.feedback } : e))
      );
    });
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
      <TouchableOpacity onPress={() => router.back()} style={styles.back}>
        <Text style={styles.backText}>‹ Indietro</Text>
      </TouchableOpacity>
      <Text style={styles.title}>Storico suggerimenti</Text>
      <Text style={styles.hint}>
        Suggerimenti ricevuti e PoI selezionati. Per i suggerimenti puoi indicare un feedback.
      </Text>

      {error && <Text style={styles.errorBanner}>Errore: {error}</Text>}

      <FlatList
        data={entries}
        keyExtractor={(e) => String(e.id)}
        ListEmptyComponent={
          !error ? <Text style={styles.empty}>Nessun evento registrato finora.</Text> : null
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View style={styles.rowHeader}>
              <Text style={styles.rowType}>{eventTypeLabel(item.event_type)}</Text>
              <Text style={styles.rowTime}>{formatTimestamp(item.timestamp)}</Text>
            </View>

            {item.poi_name ? (
              <Text style={styles.poiText}>
                {item.poi_name}
                {item.poi_category && (
                  <Text style={{ color: colorForCategory(item.poi_category) }}>
                    {" "}
                    · {item.poi_category}
                  </Text>
                )}
              </Text>
            ) : null}

            {item.event_type === "suggestion_shown" && item.reason && (
              <Text style={styles.reasonText}>{reasonLabel(item.reason)}</Text>
            )}

            {(item.event_type === "suggestion_shown" || item.event_type === "notification_sent") && (
              <View style={styles.feedbackRow}>
                {FEEDBACK_OPTIONS.map((opt) => {
                  const active = item.feedback === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      onPress={() => handleFeedback(item, opt.value)}
                      style={[
                        styles.feedbackButton,
                        active && { backgroundColor: `${opt.color}1a` },
                      ]}
                    >
                      <MaterialIcons
                        name={opt.icon}
                        size={16}
                        color={active ? opt.color : "#aaa"}
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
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
  errorBanner: {
    backgroundColor: "#fdecea", color: "#a33", padding: 10, borderRadius: 8,
    marginBottom: 12, fontSize: 13,
  },
  empty: { color: "#aaa", fontSize: 14, textAlign: "center", marginTop: 20 },
  row: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#eee" },
  rowHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  rowType: { fontSize: 15, fontWeight: "600", color: "#222" },
  rowTime: { fontSize: 12, color: "#999" },
  poiText: { fontSize: 14, color: "#444", marginBottom: 2 },
  reasonText: { fontSize: 12, color: "#888", marginBottom: 6 },
  feedbackRow: { flexDirection: "row", gap: 8, marginTop: 6 },
  feedbackButton: {
    width: 32, height: 32, borderRadius: 16,
    alignItems: "center", justifyContent: "center",
  },
});
