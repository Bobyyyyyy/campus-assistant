import { useEffect, useState } from "react";
import { View, Text, ActivityIndicator, TouchableOpacity, StyleSheet } from "react-native";
import { Stack, useRouter, useSegments } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";
import { getSavedUser } from "../src/services/user";
import { useNotificationCenter } from "../src/hooks/useNotificationCenter";

function notificationText(
  notification: NonNullable<ReturnType<typeof useNotificationCenter>["notification"]>
): string {
  if (notification.kind === "proximity") {
    return `Sei vicino a ${notification.poi.name} (aperta ora) · a ${Math.round(
      notification.distance
    )} m`;
  }
  if (notification.kind === "geofence") {
    const event = notification.transition === "enter" ? "Ingresso rilevato" : "Uscita rilevata";
    return `Regola "${notification.geofence.name}": ${event}`;
  }
  const distancePart =
    notification.distance != null ? ` · a ${Math.round(notification.distance)} m` : "";
  return `${notification.event.title} tra ${notification.minutesLeft} min${distancePart}`;
}

function notificationIcon(
  notification: NonNullable<ReturnType<typeof useNotificationCenter>["notification"]>
): keyof typeof MaterialIcons.glyphMap {
  if (notification.kind === "proximity") return "notifications-active";
  if (notification.kind === "geofence") {
    return notification.transition === "enter" ? "login" : "logout";
  }
  return "event";
}

export default function RootLayout() {
  const [checking, setChecking] = useState(true);
  const [hasUser, setHasUser] = useState(false);
  const router = useRouter();
  const { notification, dismiss } = useNotificationCenter();

  useEffect(() => {
  console.log("Checking for saved user...");
  getSavedUser()
    .then((user) => {
      console.log("getSavedUser result:", user);
      setHasUser(user !== null);
      setChecking(false);
    })
    .catch((err) => {
      console.log("getSavedUser ERROR:", err);
      setChecking(false);  
    });
}, []);

  useEffect(() => {
    if (checking) return;
    if (hasUser) {
      router.replace("/(tabs)/map");
    }
  }, [checking, hasUser]);

  if (checking) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="poi-detail" />
        <Stack.Screen name="nearby" />
        <Stack.Screen name="location-settings" />
        <Stack.Screen name="geofences" />
        <Stack.Screen name="history" />
        <Stack.Screen name="privacy-evaluation" />
      </Stack>

      {notification && (
        <TouchableOpacity
          style={styles.notificationBanner}
          onPress={() => {
            dismiss();
            if (notification.kind === "proximity") {
              router.push(`/poi-detail?id=${notification.poi.id}`);
            } else if (notification.kind === "geofence") {
              router.push("/geofences");
            } else {
              router.push("/(tabs)/calendar");
            }
          }}
        >
          <MaterialIcons name={notificationIcon(notification)} size={18} color="#0077cc" />
          <Text style={styles.notificationText} numberOfLines={2}>
            {notificationText(notification)}
          </Text>
          <TouchableOpacity onPress={dismiss} hitSlop={8}>
            <MaterialIcons name="close" size={18} color="#888" />
          </TouchableOpacity>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  notificationBanner: {
    position: "absolute", top: 55, left: 16, right: 16,
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: "white", borderRadius: 8,
    paddingHorizontal: 12, paddingVertical: 10,
    borderWidth: 1, borderColor: "#0077cc33",
    shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 6, elevation: 4,
  },
  notificationText: { flex: 1, fontSize: 13, color: "#222", fontWeight: "500" },
});