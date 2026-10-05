import { useEffect, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { getPOIsByName, type POI } from "../services/api";
import { colorForCategory, labelForCategory } from "../lib/categories";

const SEARCH_DEBOUNCE_MS = 250;
const MAX_RESULTS = 6;

type Props = {
  selected: POI | null;
  onSelect: (poi: POI | null) => void;
};

/**
 * Form field to link a PoI: a search box with a suggestions dropdown (name,
 * address and category of each match) that turns into a chip once a PoI is
 * picked. The search text and results are kept inside the component, so a
 * parent that wants to reset them must remount it by changing its `key`.
 * @param selected the PoI currently picked, if any
 * @param onSelect called with the picked PoI, or null when the user clears it
 */
export default function PoiPicker({ selected, onSelect }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<POI[]>([]);

  // Debounced search: waits for the user to stop typing before calling the backend.
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length === 0) {
      setResults([]);
      return;
    }
    const timeout = setTimeout(() => {
      getPOIsByName(trimmed)
        .then((data) => setResults(data.slice(0, MAX_RESULTS)))
        .catch(() => setResults([]));
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timeout);
  }, [query]);

  /**
   * Picks a PoI from the dropdown and clears the search.
   * @param poi the PoI the user tapped
   */
  function handlePick(poi: POI) {
    setQuery("");
    setResults([]);
    onSelect(poi);
  }

  if (selected) {
    return (
      <View style={styles.selected}>
        <View style={{ flex: 1 }}>
          <Text style={styles.selectedText} numberOfLines={2}>
            {selected.name}
          </Text>
          {selected.address && (
            <Text style={styles.selectedAddress} numberOfLines={1}>
              {selected.address}
            </Text>
          )}
        </View>
        <TouchableOpacity onPress={() => onSelect(null)}>
          <MaterialIcons name="close" size={18} color="#888" />
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View>
      <TextInput
        style={styles.input}
        value={query}
        onChangeText={setQuery}
        placeholder="Search by name..."
      />
      {results.length > 0 && (
        <View style={styles.dropdown}>
          {results.map((p) => (
            <TouchableOpacity key={p.id} style={styles.option} onPress={() => handlePick(p)}>
              <Text style={styles.optionText} numberOfLines={3}>
                {p.name}
              </Text>
              {p.address && (
                <Text style={styles.optionAddress} numberOfLines={1}>
                  {p.address}
                </Text>
              )}
              <Text style={[styles.optionCategory, { color: colorForCategory(p.category) }]}>
                {labelForCategory(p.category)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    height: 42,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 14,
    backgroundColor: "white",
  },
  selected: {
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
  selectedText: { fontSize: 14, color: "#222" },
  selectedAddress: { fontSize: 12, color: "#777", marginTop: 2 },
  dropdown: {
    borderWidth: 1,
    borderColor: "#eee",
    borderRadius: 8,
    backgroundColor: "white",
    marginTop: 4,
    overflow: "hidden",
  },
  option: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#f2f2f2",
  },
  optionText: { fontSize: 14 },
  optionAddress: { fontSize: 12, color: "#888", marginTop: 2 },
  optionCategory: { fontSize: 11, fontWeight: "600", marginTop: 3 },
});
