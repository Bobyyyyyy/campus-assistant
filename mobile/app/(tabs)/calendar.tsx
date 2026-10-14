import { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Linking,
  Alert,
  Platform,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import {
  createCalendarEvent,
  deleteCalendarEvent,
  getCalendarEvents,
  getNextCalendarEvent,
  type CalendarEventEntry,
  type NextCalendarEvent,
  type POI,
} from "../../src/services/api";
import { getSavedUser } from "../../src/services/user";
import { getCurrentLocation } from "../../src/services/location";
import { haversineMeters } from "../../src/lib/geo";
import { isRunningLate, walkingMinutes } from "../../src/lib/lateness";
import { colorForCategory, labelForCategory } from "../../src/lib/categories";
import { formatDateTime, formatPickerValue } from "../../src/lib/dateFormat";
import LoadingView from "../../src/components/LoadingView";
import PoiPicker from "../../src/components/PoiPicker";

/**
 * Calendar screen: the user's personal schedule. It shows the next event with a
 * live countdown, directions and a "you might be late" warning (the distance is measured automatically), a form to add
 * events (optionally linked to a PoI) and the list of all events with delete.
 */


/**
 * Minutes left before an event starts.
 * @param iso start time of the event, as an ISO string
 * @param now current time in milliseconds
 * @returns the rounded number of minutes, negative if the event already started
 */
function minutesUntil(iso: string, now: number): number {
  return Math.round((new Date(iso).getTime() - now) / 60000);
}

/**
 * Human-readable countdown to the start of an event.
 * @param iso start time of the event, as an ISO string
 * @param now current time in milliseconds
 * @returns "in progress", "in N min" or "in Nh Mm"
 */
function countdownLabel(iso: string, now: number): string {
  const minutes = minutesUntil(iso, now);
  if (minutes < 0) return "in progress";
  if (minutes < 60) return `in ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `in ${hours}h${rest > 0 ? ` ${rest}m` : ""}`;
}

const DISTANCE_REFRESH_MS = 30000;

type PickerTarget = "start" | "end" | null;

/**
 * Screen component: loads the user's events, keeps the countdown up to date
 * locally (no refetch) and renders the next event card, the form and the list.
 */
export default function CalendarScreen() {
  const router = useRouter();

  const [userId, setUserId] = useState<string | null>(null);
  const [nextEvent, setNextEvent] = useState<NextCalendarEvent | null>(null);
  const [events, setEvents] = useState<CalendarEventEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [room, setRoom] = useState("");
  const [selectedPoi, setSelectedPoi] = useState<POI | null>(null);
  const [poiPickerKey, setPoiPickerKey] = useState(0);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [pickerTarget, setPickerTarget] = useState<PickerTarget>(null);
  const [pickerStage, setPickerStage] = useState<"date" | "time">("date");

  const [distance, setDistance] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(interval);
  }, []);

  /**
   * Reloads the next event and the full event list from the backend.
   * @param id id of the current user
   */
  function refresh(id: string) {
    Promise.all([getNextCalendarEvent(id), getCalendarEvents(id)])
      .then(([next, list]) => {
        setNextEvent(next);
        setEvents(list);
      })
      .catch((err) => setError(err.message));
  }

  useEffect(() => {
    getSavedUser()
      .then((user) => {
        if (!user) {
          setError("No saved user");
          return;
        }
        setUserId(user.id);
        refresh(user.id);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  /**
   * Opens the date picker for the start or the end of the event.
   * @param target which of the two dates is being edited
   */
  function openPicker(target: "start" | "end") {
    setPickerTarget(target);
    setPickerStage("date");
  }

  /**
   * Stores the date chosen in the picker. Android cannot pick date and time at
   * once, so it asks for the date first and then for the time; iOS updates the
   * value on every change of the spinner.
   * @param event picker event, used to detect that the user dismissed the dialog
   * @param selected the date (or time) chosen by the user
   */
  function handlePickerChange(event: DateTimePickerEvent, selected?: Date) {
    if (Platform.OS === "android") {
      if (event.type === "dismissed" || !selected || !pickerTarget) {
        setPickerTarget(null);
        return;
      }
      if (pickerStage === "date") {
        const base = pickerTarget === "start" ? startDate : endDate;
        const merged = new Date(selected);
        if (base) merged.setHours(base.getHours(), base.getMinutes());
        if (pickerTarget === "start") setStartDate(merged);
        else setEndDate(merged);
        setPickerStage("time");
        return;
      }
      const base = pickerTarget === "start" ? startDate : endDate;
      const merged = base ? new Date(base) : new Date(selected);
      merged.setHours(selected.getHours(), selected.getMinutes());
      if (pickerTarget === "start") setStartDate(merged);
      else setEndDate(merged);
      setPickerTarget(null);
      return;
    }

    if (selected && pickerTarget) {
      if (pickerTarget === "start") setStartDate(selected);
      else setEndDate(selected);
    }
  }

  /**
   * Closes the iOS picker, which has no confirm step of its own .
   */
  function closeIosPicker() {
    setPickerTarget(null);
  }

  /**
   * Validates the form (title and start date are required) and creates the
   * event on the backend, then clears the form and reloads the lists.
   */
  function handleSubmit() {
    if (!userId) return;
    if (title.trim().length === 0 || !startDate) {
      setFormError("Title and start date/time are required");
      return;
    }
    setSaving(true);
    setFormError(null);
    createCalendarEvent({
      user_id: userId,
      title: title.trim(),
      room: room.trim().length > 0 ? room.trim() : null,
      poi_id: selectedPoi?.id ?? null,
      start_time: startDate.toISOString(),
      end_time: endDate ? endDate.toISOString() : null,
    })
      .then(() => {
        setTitle("");
        setRoom("");
        setPoiPickerKey((k) => k + 1);
        setSelectedPoi(null);
        setStartDate(null);
        setEndDate(null);
        refresh(userId);
      })
      .catch((err) => setFormError(err.message))
      .finally(() => setSaving(false));
  }

  /**
   * Asks for confirmation and, if confirmed, deletes the event and reloads the lists.
   * @param ev the event to delete
   */
  function handleDelete(ev: CalendarEventEntry) {
    if (!userId) return;
    Alert.alert("Delete event?", ev.title, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () =>
          deleteCalendarEvent(ev.id)
            .then(() => refresh(userId))
            .catch((err) => setError(err.message)),
      },
    ]);
  }

  const venueLat = nextEvent?.lat ?? null;
  const venueLon = nextEvent?.lon ?? null;

  /**
   * Measures the distance between the user's current location (real or simulated, the exact one since the
   * calculation stays on the device) and the place of the next event; without a place there is nothing to measure.
   */
  const updateDistance = useCallback(async () => {
    if (venueLat === null || venueLon === null) {
      setDistance(null);
      return;
    }
    setLocating(true);
    try {
      const loc = await getCurrentLocation();
      setDistance(haversineMeters(loc.lat, loc.lon, venueLat, venueLon));
    } catch (err) {
      console.log("Failed to get location:", err);
    } finally {
      setLocating(false);
    }
  }, [venueLat, venueLon]);

  // Measures the distance when the tab is opened or the next event changes, and every 30 s while the tab is
  // shown, so that the late warning follows the user (the position is a local read: nothing is sent to the server).
  useFocusEffect(
    useCallback(() => {
      updateDistance();
      const interval = setInterval(updateDistance, DISTANCE_REFRESH_MS);
      return () => clearInterval(interval);
    }, [updateDistance])
  );

  /**
   * Opens Google Maps with directions to the place of the next event.
   */
  function openDirections() {
    if (!nextEvent?.lat || !nextEvent?.lon) return;
    Linking.openURL(
      `https://www.google.com/maps/dir/?api=1&destination=${nextEvent.lat},${nextEvent.lon}`
    );
  }

  /**
   * Opens the nearby services screen centered on the place of the next event,
   * instead of on the user's own position.
   */
  function openNearby() {
    if (!nextEvent?.lat || !nextEvent?.lon) return;
    router.push(`/nearby?lat=${nextEvent.lat}&lon=${nextEvent.lon}`);
  }

  // Same rule of the late notification: the walking time to the room is longer than the time left
  const isLate =
    nextEvent !== null && distance !== null && isRunningLate(distance, minutesUntil(nextEvent.start_time, now));

  if (loading) return <LoadingView />;

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={{ padding: 20, paddingTop: 50 }}
      data={events}
      keyExtractor={(item) => String(item.id)}
      ListHeaderComponent={
        <>
          <Text style={styles.title}>Calendar</Text>
          <Text style={styles.subtitle}>
            Your schedule. When you link a PoI, the next event shows directions and the services
            nearby.
          </Text>

          {error && <Text style={styles.errorBanner}>Error: {error}</Text>}

          <View style={styles.card}>
            <Text style={styles.sectionLabel}>Next event</Text>
            {!nextEvent ? (
              <Text style={styles.empty}>No upcoming events in your schedule.</Text>
            ) : (
              <View>
                <View style={styles.nextHeaderRow}>
                 <Text style={styles.nextTitle}>{nextEvent.title}</Text>
                  <View style={styles.countdownBadge}>
                    <Text style={styles.countdownText}>
                      {countdownLabel(nextEvent.start_time, now)}
                    </Text>
                  </View>
                  {nextEvent.poi_category && (
                    <View
                      style={[
                        styles.categoryBadge,
                        { backgroundColor: `${colorForCategory(nextEvent.poi_category)}1a` },
                      ]}
                    >
                      <Text
                        style={[
                          styles.categoryBadgeText,
                          { color: colorForCategory(nextEvent.poi_category) },
                        ]}
                      >
                        {labelForCategory(nextEvent.poi_category)}
                      </Text>
                    </View>
                  )}
                </View>
                <Text style={styles.meta}>
                  {formatDateTime(nextEvent.start_time)}
                  {nextEvent.room ? ` · Room ${nextEvent.room}` : ""}
                  {nextEvent.poi_name ? ` · ${nextEvent.poi_name}` : ""}
                </Text>

                {isLate && (
                  <View style={styles.warningBox}>
                    <MaterialIcons name="warning" size={16} color="#92620a" />
                    <Text style={styles.warningText}>
                      You're {Math.round(distance!)} m from the room, about {walkingMinutes(distance!)} min on foot,
                      and the event starts {countdownLabel(nextEvent.start_time, now)}: you might be late.
                    </Text>
                  </View>
                )}
                {distance === null && locating && venueLat !== null && (
                  <Text style={styles.distanceMeasuring}>Measuring distance...</Text>
                )}
                {distance !== null && !isLate && (
                  <Text style={styles.distanceOk}>
                    You're about {Math.round(distance)} m from the room.
                  </Text>
                )}

                <View style={styles.actionsRow}>
                  {nextEvent.lat && nextEvent.lon && (
                    <TouchableOpacity style={styles.primaryButton} onPress={openDirections}>
                      <MaterialIcons name="directions" size={16} color="white" />
                      <Text style={styles.primaryButtonText}>Directions</Text>
                    </TouchableOpacity>
                  )}
                  {nextEvent.lat && nextEvent.lon && (
                    <TouchableOpacity style={styles.secondaryButton} onPress={openNearby}>
                      <MaterialIcons name="near-me" size={16} color="#333" />
                      <Text style={styles.secondaryButtonText}>Nearby services</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            )}
          </View>

          <View style={styles.formCard}>
            <Text style={styles.sectionLabel}>New event</Text>

            <Text style={styles.fieldLabel}>Title</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder="E.g. Context-Aware Systems lecture"
            />

            <Text style={styles.fieldLabel}>Room</Text>
            <TextInput style={styles.input} value={room} onChangeText={setRoom} />

            <Text style={styles.fieldLabel}>Linked PoI</Text>
            <PoiPicker key={poiPickerKey} selected={selectedPoi} onSelect={setSelectedPoi} />

            <View style={styles.dateRow}>
              <View style={styles.dateField}>
                <Text style={styles.fieldLabel}>Start</Text>
                <TouchableOpacity style={styles.dateButton} onPress={() => openPicker("start")}>
                  <Text style={styles.dateButtonText}>{formatPickerValue(startDate)}</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.dateField}>
                <Text style={styles.fieldLabel}>End (optional)</Text>
                <TouchableOpacity style={styles.dateButton} onPress={() => openPicker("end")}>
                  <Text style={styles.dateButtonText}>{formatPickerValue(endDate)}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {pickerTarget && (
              <DateTimePicker
                value={
                  (pickerTarget === "start" ? startDate : endDate) ?? new Date()
                }
                mode={Platform.OS === "android" ? pickerStage : "datetime"}
                display={Platform.OS === "ios" ? "spinner" : "default"}
                onChange={handlePickerChange}
              />
            )}
            {Platform.OS === "ios" && pickerTarget && (
              <TouchableOpacity style={styles.doneButton} onPress={closeIosPicker}>
                <Text style={styles.doneButtonText}>Done</Text>
              </TouchableOpacity>
            )}

            {formError && <Text style={styles.formError}>{formError}</Text>}

            <TouchableOpacity
              style={[styles.addButton, saving && { opacity: 0.6 }]}
              onPress={handleSubmit}
              disabled={saving}
            >
              <MaterialIcons name="add" size={18} color="white" />
              <Text style={styles.addButtonText}>Add</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionLabel}>Your events</Text>
          {events.length === 0 && <Text style={styles.empty}>No events in your schedule.</Text>}
        </>
      }
      renderItem={({ item }) => (
        <View style={styles.eventRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.eventTitle}>{item.title}</Text>
            <Text style={styles.eventMeta}>
              {formatDateTime(item.start_time)}
              {item.room ? ` · Room ${item.room}` : ""}
              {item.poi_name ? ` · ${item.poi_name}` : ""}
            </Text>
          </View>
          <TouchableOpacity onPress={() => handleDelete(item)} style={styles.deleteButton}>
            <MaterialIcons name="delete" size={18} color="#a33" />
          </TouchableOpacity>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "white" },
  title: { fontSize: 24, fontWeight: "bold", marginBottom: 4 },
  subtitle: { fontSize: 13, color: "#777", marginBottom: 16 },
  errorBanner: {
    backgroundColor: "#fdecea",
    color: "#a33",
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
    fontSize: 13,
  },
  card: { borderWidth: 1, borderColor: "#eee", borderRadius: 10, padding: 16, marginBottom: 16 },
  sectionLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#888",
    textTransform: "uppercase",
    marginBottom: 10,
  },
  empty: { color: "#aaa", fontSize: 14 },
  nextHeaderRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 6 },
  nextTitle: { fontSize: 17, fontWeight: "700" },
  countdownBadge: { backgroundColor: "#0077cc1a", borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  countdownText: { color: "#0077cc", fontSize: 12, fontWeight: "700" },
  categoryBadge: { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  categoryBadgeText: { fontSize: 12, fontWeight: "700" },
  meta: { fontSize: 13, color: "#666", marginBottom: 4 },
  warningBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#fff6e0",
    borderRadius: 8,
    padding: 10,
    marginTop: 8,
  },
  warningText: { flex: 1, color: "#92620a", fontSize: 13 },
  distanceOk: { color: "#1a7a3a", fontSize: 13, marginTop: 8 },
  distanceMeasuring: { color: "#777", fontSize: 13, marginTop: 8 },
  actionsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  primaryButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#0077cc",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  primaryButtonText: { color: "white", fontSize: 13, fontWeight: "600" },
  secondaryButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  secondaryButtonText: { color: "#333", fontSize: 13, fontWeight: "600" },
  formCard: { backgroundColor: "#fafafa", borderRadius: 10, padding: 16, marginBottom: 16 },
  fieldLabel: { fontSize: 12, fontWeight: "600", color: "#888", marginBottom: 4, marginTop: 8 },
  input: {
    height: 42,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 14,
    backgroundColor: "white",
  },
  dateRow: { flexDirection: "row", gap: 12 },
  dateField: { flex: 1 },
  dateButton: {
    height: 42,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    paddingHorizontal: 12,
    justifyContent: "center",
    backgroundColor: "white",
  },
  dateButtonText: { fontSize: 13, color: "#333" },
  doneButton: { alignSelf: "flex-end", paddingVertical: 8, paddingHorizontal: 4 },
  doneButtonText: { color: "#0077cc", fontWeight: "600" },
  formError: { color: "#a33", fontSize: 13, marginTop: 10 },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#0077cc",
    borderRadius: 8,
    height: 44,
    marginTop: 14,
  },
  addButtonText: { color: "white", fontSize: 14, fontWeight: "700" },
  eventRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  eventTitle: { fontSize: 15, fontWeight: "600" },
  eventMeta: { fontSize: 12, color: "#888", marginTop: 2 },
  deleteButton: { padding: 8 },
});
