import { useEffect, useState } from "react";
import { View, Text, FlatList, StyleSheet, TouchableOpacity } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";
import { getNearby, NearbyPOI, POI } from "../src/services/api";
import { getPreferredCategory, logEvent } from "../src/services/user";
import { getCurrentLocation, protectLocation, type Coords } from "../src/services/location";
import { loadCache, formatCachedAt } from "../src/lib/offlineCache";
import { haversineMeters } from "../src/lib/geo";
import { isOpenNow } from "../src/lib/openNow";
import { labelForCategory } from "../src/lib/categories";
import LoadingView from "../src/components/LoadingView";
import ScreenHeader from "../src/components/ScreenHeader";

/**
 * "Nearby services" screen: lists the PoIs around the user ranked by relevance
 * (preferred category, then open now, then distance). It uses the backend
 * nearby endpoint and falls back to the cached PoI list when offline.
 */

const POI_CACHE_KEY = "pois";
const RADIUS_M = 1000;
const MAX_LOGGED_SUGGESTIONS = 20;

/**
 * Offline fallback for the backend nearby ranking: computes distance, open
 * status and relevance locally from the cached PoIs, using the same ordering
 * as the backend.
 * @param cachedPois PoIs saved in the offline cache
 * @param latitude latitude of the search position
 * @param longitude longitude of the search position
 * @param preferredCategory category preferred by the user, if any
 * @returns the PoIs within RADIUS_M, sorted by relevance
 */
function nearbyFromCache(
  cachedPois: POI[],
  latitude: number,
  longitude: number,
  preferredCategory: string | null
): NearbyPOI[] {
  return cachedPois
    .map((p) => {
      const openNow = isOpenNow(p.hours);
      const isPreferred = preferredCategory !== null && p.category === preferredCategory;
      const reason = isPreferred ? "preferred_category" : openNow ? "open" : "nearby";
      return {
        ...p,
        distance_m: haversineMeters(latitude, longitude, p.lat, p.lon),
        open_now: openNow,
        is_preferred: isPreferred,
        reason,
      };
    })
    .filter((p) => p.distance_m <= RADIUS_M)
    .sort((a, b) => {
      if (a.is_preferred !== b.is_preferred) return a.is_preferred ? -1 : 1;
      if (a.open_now !== b.open_now) return a.open_now ? -1 : 1;
      return a.distance_m - b.distance_m;
    });
}

/**
 * Screen component: resolves the search position (lat/lon route params if
 * given, otherwise the current location), loads the nearby PoIs and renders them.
 */
export default function NearbyScreen() {
  const { lat, lon } = useLocalSearchParams<{ lat?: string; lon?: string }>();
  const [items, setItems] = useState<NearbyPOI[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [cachedAt, setCachedAt] = useState<number | null>(null);
  const router = useRouter();

  useEffect(() => {
    (async () => {
      try {
        // `local` is used for on-device computations (offline ranking), `sent` is
        // what leaves the device: the nearby query and the logged events.
        let local: Coords;
        let sent: Coords;

        if (lat && lon) {
          // Venue of an event, not the user's position: nothing to protect.
          local = { lat: Number(lat), lon: Number(lon) };
          sent = local;
        } else {
          local = await getCurrentLocation();
          sent = await protectLocation(local);
        }

        const pref = await getPreferredCategory();
        try {
          const data = await getNearby(sent.lat, sent.lon, pref);
          setItems(data);
          setOffline(false);
          for (const poi of data.slice(0, MAX_LOGGED_SUGGESTIONS)) {
            logEvent({
              eventType: "suggestion_shown",
              poiId: poi.id,
              reason: poi.reason,
              lat: sent.lat,
              lon: sent.lon,
            });
          }
        } catch (err) {
          const cached = await loadCache<POI[]>(POI_CACHE_KEY);
          if (!cached) throw err;
          setItems(nearbyFromCache(cached.data, local.lat, local.lon, pref));
          setOffline(true);
          setCachedAt(cached.savedAt);
        }
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [lat, lon]);

  if (loading) return <LoadingView />;
  if (error) {
    return <View style={styles.centered}><Text>Error: {error}</Text></View>;
  }

  return (
    <View style={styles.container}>
      <ScreenHeader title="Nearby services" />
      {offline && (
        <View style={styles.offlineBanner}>
          <MaterialIcons name="cloud-off" size={14} color="#92620a" />
          <Text style={styles.offlineBannerText}>
            Offline · data saved{cachedAt ? ` at ${formatCachedAt(cachedAt)}` : ""}
          </Text>
        </View>
      )}

      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            You're too far from all points of interest.
          </Text>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.row}
            onPress={() => router.push(`/poi-detail?id=${item.id}`)}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.meta}>
                {Math.round(item.distance_m)} m · {labelForCategory(item.category)}
              </Text>
            </View>
            <View style={styles.badges}>
              {item.is_preferred && <Text style={styles.prefBadge}>★ Preferred</Text>}
              <Text style={[styles.statusBadge, item.open_now ? styles.open : styles.closed]}>
                {item.open_now ? "Open" : "Closed"}
              </Text>
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, paddingTop: 50, backgroundColor: "white" },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  emptyText: { textAlign: "center", color: "#888", fontSize: 14, marginTop: 40 },
  offlineBanner: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: "#fff6e0", borderRadius: 8,
    paddingHorizontal: 12, paddingVertical: 6, marginBottom: 12,
  },
  offlineBannerText: { fontSize: 12, color: "#92620a", fontWeight: "600" },
  row: {
    flexDirection: "row", alignItems: "center",
    paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#eee",
  },
  name: { fontSize: 16, fontWeight: "500" },
  meta: { fontSize: 13, color: "#888", marginTop: 2 },
  badges: { alignItems: "flex-end" },
  prefBadge: { fontSize: 12, color: "#e67e22", fontWeight: "600", marginBottom: 4 },
  statusBadge: { fontSize: 12, fontWeight: "600", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, overflow: "hidden" },
  open: { backgroundColor: "#d4f4dd", color: "#1a7a3a" },
  closed: { backgroundColor: "#f4d4d4", color: "#a33" },
});