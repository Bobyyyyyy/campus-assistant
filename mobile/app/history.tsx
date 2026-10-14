import { useEffect, useState } from "react";
import { View, Text, FlatList, StyleSheet, TouchableOpacity } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import {
  getUserHistory,
  setEventFeedback,
  type Feedback,
  type HistoryEntry,
} from "../src/services/api";
import { getSavedUser } from "../src/services/user";
import { eventTypeLabel, reasonLabel } from "../src/lib/eventLabels";
import { colorForCategory, labelForCategory } from "../src/lib/categories";
import { formatDateTime } from "../src/lib/dateFormat";
import LoadingView from "../src/components/LoadingView";
import ScreenHeader from "../src/components/ScreenHeader";

const FEEDBACK_OPTIONS: { value: Feedback; icon: keyof typeof MaterialIcons.glyphMap; label: string; color: string }[] = [
  { value: "useful", icon: "thumb-up", label: "Useful", color: "#1a7a3a" },
  { value: "not_useful", icon: "thumb-down", label: "Not useful", color: "#a33" },
  { value: "saved", icon: "bookmark", label: "Saved", color: "#0077cc" },
  { value: "ignored", icon: "visibility-off", label: "Ignored", color: "#888" },
];

/**
 * History screen: lists the events of the user (suggestions shown, PoIs opened, notifications) with their reason,
 * and lets the user give a feedback (useful, not useful, saved, ignored) to each of them.
 */
export default function HistoryScreen() {
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getSavedUser()
      .then((user) => {
        if (!user) {
          setError("No saved user");
          return;
        }
        return getUserHistory(user.id);
      })
      .then((data) => {
        if (data) setEntries(data);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  /**
   * Sets or clears the feedback of an event: the list is updated at once and restored if the server refuses it.
   * @param entry the event to rate
   * @param value the chosen feedback; choosing the current one clears it
   */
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

  if (loading) return <LoadingView />;

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Suggestion history"
        hint="Suggestions received and PoIs selected. You can give feedback on suggestions."
      />

      {error && <Text style={styles.errorBanner}>Error: {error}</Text>}

      <FlatList
        data={entries}
        keyExtractor={(e) => String(e.id)}
        ListEmptyComponent={
          !error ? <Text style={styles.empty}>No events recorded yet.</Text> : null
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View style={styles.rowHeader}>
              <Text style={styles.rowType}>{eventTypeLabel(item.event_type)}</Text>
              <Text style={styles.rowTime}>{formatDateTime(item.timestamp)}</Text>
            </View>

            {item.poi_name ? (
              <Text style={styles.poiText}>
                {item.poi_name}
                {item.poi_category && (
                  <Text style={{ color: colorForCategory(item.poi_category) }}>
                    {" "}
                    · {labelForCategory(item.poi_category)}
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
