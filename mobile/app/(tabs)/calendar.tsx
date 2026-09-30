import { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Linking,
  Alert,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import {
  createCalendarEvent,
  deleteCalendarEvent,
  getCalendarEvents,
  getNextCalendarEvent,
  getPOIsByName,
  type CalendarEventEntry,
  type NextCalendarEvent,
  type POI,
} from "../../src/services/api";
import { getSavedUser } from "../../src/services/user";
import { getCurrentLocation } from "../../src/services/location";
import { haversineMeters } from "../../src/lib/geo";
import { colorForCategory } from "../../src/lib/categories";

const NEAR_START_MINUTES = 20;
const FAR_DISTANCE_M = 300;

const WEEKDAYS_SHORT = ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"];

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return `${WEEKDAYS_SHORT[d.getDay()]} ${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function formatPickerValue(d: Date | null): string {
  if (!d) return "Seleziona";
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function minutesUntil(iso: string, now: number): number {
  return Math.round((new Date(iso).getTime() - now) / 60000);
}

function countdownLabel(iso: string, now: number): string {
  const minutes = minutesUntil(iso, now);
  if (minutes < 0) return "in corso";
  if (minutes < 60) return `tra ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `tra ${hours}h${rest > 0 ? ` ${rest}m` : ""}`;
}

type PickerTarget = "start" | "end" | null;

export default function CalendarScreen() {
  const router = useRouter();

  const [userId, setUserId] = useState<string | null>(null);
  const [nextEvent, setNextEvent] = useState<NextCalendarEvent | null>(null);
  const [events, setEvents] = useState<CalendarEventEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [room, setRoom] = useState("");
  const [poiQuery, setPoiQuery] = useState("");
  const [poiResults, setPoiResults] = useState<POI[]>([]);
  const [selectedPoi, setSelectedPoi] = useState<POI | null>(null);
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

  function refresh(id: string) {
    Promise.all([getNextCalendarEvent(id), getCalendarEvents(id)])
      .then(([next, list]) => {
        setNextEvent(next);
        setEvents(list);
        setDistance(null);
      })
      .catch((err) => setError(err.message));
  }

  useEffect(() => {
    getSavedUser()
      .then((user) => {
        if (!user) {
          setError("Nessun utente salvato");
          return;
        }
        setUserId(user.id);
        refresh(user.id);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const trimmed = poiQuery.trim();
    if (trimmed.length === 0) {
      setPoiResults([]);
      return;
    }
    const timeout = setTimeout(() => {
      getPOIsByName(trimmed)
        .then((data) => setPoiResults(data.slice(0, 6)))
        .catch(() => setPoiResults([]));
    }, 250);
    return () => clearTimeout(timeout);
  }, [poiQuery]);

  function openPicker(target: "start" | "end") {
    setPickerTarget(target);
    setPickerStage("date");
  }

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

  function closeIosPicker() {
    setPickerTarget(null);
  }

  function handleSubmit() {
    if (!userId) return;
    if (title.trim().length === 0 || !startDate) {
      setFormError("Titolo e data/ora di inizio sono obbligatori");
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
        setPoiQuery("");
        setSelectedPoi(null);
        setStartDate(null);
        setEndDate(null);
        refresh(userId);
      })
      .catch((err) => setFormError(err.message))
      .finally(() => setSaving(false));
  }

  function handleDelete(ev: CalendarEventEntry) {
    if (!userId) return;
    Alert.alert("Eliminare impegno?", ev.title, [
      { text: "Annulla", style: "cancel" },
      {
        text: "Elimina",
        style: "destructive",
        onPress: () =>
          deleteCalendarEvent(ev.id)
            .then(() => refresh(userId))
            .catch((err) => setError(err.message)),
      },
    ]);
  }

  async function handleCheckDistance() {
    if (!nextEvent?.lat || !nextEvent?.lon) return;
    setLocating(true);
    try {
      const loc = await getCurrentLocation();
      setDistance(haversineMeters(loc.lat, loc.lon, nextEvent.lat, nextEvent.lon));
    } catch (err) {
      console.log("Failed to get location:", err);
    } finally {
      setLocating(false);
    }
  }

  function openDirections() {
    if (!nextEvent?.lat || !nextEvent?.lon) return;
    Linking.openURL(
      `https://www.google.com/maps/dir/?api=1&destination=${nextEvent.lat},${nextEvent.lon}`
    );
  }

  function openNearby() {
    if (!nextEvent?.lat || !nextEvent?.lon) return;
    router.push(`/nearby?lat=${nextEvent.lat}&lon=${nextEvent.lon}`);
  }

  const isSoon = nextEvent ? minutesUntil(nextEvent.start_time, now) <= NEAR_START_MINUTES : false;
  const isFar = distance !== null && distance > FAR_DISTANCE_M;

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={{ padding: 20, paddingTop: 50 }}
      data={events}
      keyExtractor={(item) => String(item.id)}
      ListHeaderComponent={
        <>
          <Text style={styles.title}>Calendario</Text>
          <Text style={styles.subtitle}>
            Agenda dei tuoi impegni. Collegando un PoI, il prossimo impegno mostra il percorso e
            i servizi nelle vicinanze.
          </Text>

          {error && <Text style={styles.errorBanner}>Errore: {error}</Text>}

          <View style={styles.card}>
            <Text style={styles.sectionLabel}>Prossimo impegno</Text>
            {!nextEvent ? (
              <Text style={styles.empty}>Nessun impegno futuro in agenda.</Text>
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
                        {nextEvent.poi_category}
                      </Text>
                    </View>
                  )}
                </View>
                <Text style={styles.meta}>
                  {formatDateTime(nextEvent.start_time)}
                  {nextEvent.room ? ` · Aula ${nextEvent.room}` : ""}
                  {nextEvent.poi_name ? ` · ${nextEvent.poi_name}` : ""}
                </Text>

                {isSoon && isFar && (
                  <View style={styles.warningBox}>
                    <MaterialIcons name="warning" size={16} color="#92620a" />
                    <Text style={styles.warningText}>
                      Sei a {Math.round(distance!)} m dall'aula e l'impegno inizia{" "}
                      {countdownLabel(nextEvent.start_time, now)}: potresti fare tardi.
                    </Text>
                  </View>
                )}
                {distance !== null && !isFar && (
                  <Text style={styles.distanceOk}>
                    Sei a circa {Math.round(distance)} m dall'aula.
                  </Text>
                )}

                <View style={styles.actionsRow}>
                  {nextEvent.lat && nextEvent.lon && (
                    <TouchableOpacity style={styles.primaryButton} onPress={openDirections}>
                      <MaterialIcons name="directions" size={16} color="white" />
                      <Text style={styles.primaryButtonText}>Percorso</Text>
                    </TouchableOpacity>
                  )}
                  {nextEvent.lat && nextEvent.lon && (
                    <TouchableOpacity style={styles.secondaryButton} onPress={openNearby}>
                      <MaterialIcons name="near-me" size={16} color="#333" />
                      <Text style={styles.secondaryButtonText}>Servizi vicini</Text>
                    </TouchableOpacity>
                  )}
                  {nextEvent.lat && nextEvent.lon && (
                    <TouchableOpacity
                      style={styles.secondaryButton}
                      onPress={handleCheckDistance}
                      disabled={locating}
                    >
                      <MaterialIcons name="my-location" size={16} color="#333" />
                      <Text style={styles.secondaryButtonText}>
                        {locating ? "Localizzazione..." : "Controlla distanza"}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            )}
          </View>

          <View style={styles.formCard}>
            <Text style={styles.sectionLabel}>Nuovo impegno</Text>

            <Text style={styles.fieldLabel}>Titolo</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder="Es. Lezione Sistemi Context-Aware"
            />

            <Text style={styles.fieldLabel}>Aula</Text>
            <TextInput style={styles.input} value={room} onChangeText={setRoom} />

            <Text style={styles.fieldLabel}>PoI collegato</Text>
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
                onChangeText={setPoiQuery}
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
                    <Text style={styles.poiOptionText} numberOfLines={3}>
                      {p.name}
                    </Text>
                    {p.address && (
                      <Text style={styles.poiOptionAddress} numberOfLines={1}>
                        {p.address}
                      </Text>
                    )}
                    <Text style={[styles.poiOptionCategory, { color: colorForCategory(p.category) }]}>
                      {p.category}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <View style={styles.dateRow}>
              <View style={styles.dateField}>
                <Text style={styles.fieldLabel}>Inizio</Text>
                <TouchableOpacity style={styles.dateButton} onPress={() => openPicker("start")}>
                  <Text style={styles.dateButtonText}>{formatPickerValue(startDate)}</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.dateField}>
                <Text style={styles.fieldLabel}>Fine (opz.)</Text>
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
                <Text style={styles.doneButtonText}>Fatto</Text>
              </TouchableOpacity>
            )}

            {formError && <Text style={styles.formError}>{formError}</Text>}

            <TouchableOpacity
              style={[styles.addButton, saving && { opacity: 0.6 }]}
              onPress={handleSubmit}
              disabled={saving}
            >
              <MaterialIcons name="add" size={18} color="white" />
              <Text style={styles.addButtonText}>Aggiungi</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionLabel}>I tuoi impegni</Text>
          {events.length === 0 && <Text style={styles.empty}>Nessun impegno in agenda.</Text>}
        </>
      }
      renderItem={({ item }) => (
        <View style={styles.eventRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.eventTitle}>{item.title}</Text>
            <Text style={styles.eventMeta}>
              {formatDateTime(item.start_time)}
              {item.room ? ` · Aula ${item.room}` : ""}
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
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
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
  selectedPoi: {
    minHeight: 42,
    borderWidth: 1,
    borderColor: "#0077cc",
    backgroundColor: "#0077cc0d",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  selectedPoiText: { fontSize: 14, color: "#222" },
  selectedPoiAddress: { fontSize: 12, color: "#777", marginTop: 2 },
  poiDropdown: {
    borderWidth: 1,
    borderColor: "#eee",
    borderRadius: 8,
    backgroundColor: "white",
    marginTop: 4,
    overflow: "hidden",
  },
  poiOption: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#f2f2f2",
  },
  poiOptionText: { fontSize: 14 },
  poiOptionAddress: { fontSize: 12, color: "#888", marginTop: 2 },
  poiOptionCategory: { fontSize: 11, fontWeight: "600", marginTop: 3 },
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
