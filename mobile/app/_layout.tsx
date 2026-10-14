import { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Stack, useRouter } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";
import { getVerifiedUser } from "../src/services/user";
import { useNotificationCenter } from "../src/hooks/useNotificationCenter";
import LoadingView from "../src/components/LoadingView";

/**
 * Text of the banner of a notification
 * @param notification the notification to show
 * @returns the message of the banner
 */
function notificationText(
  notification: NonNullable<ReturnType<typeof useNotificationCenter>["notification"]>
): string {
  if (notification.kind === "proximity") {
    return `You're near ${notification.poi.name} (open now) · ${Math.round(
      notification.distance
    )} m away`;
  }
  if (notification.kind === "geofence") {
    const event = notification.transition === "enter" ? "Entry detected" : "Exit detected";
    return `Rule "${notification.geofence.name}": ${event}`;
  }
  if (notification.late && notification.distance != null && notification.walkMinutes != null) {
    return (
      `You're running late for ${notification.event.title}: ${Math.round(notification.distance)} m away, ` +
      `about ${notification.walkMinutes} min on foot, ${notification.minutesLeft} min left`
    );
  }
  const distancePart =
    notification.distance != null ? ` · ${Math.round(notification.distance)} m away` : "";
  return `${notification.event.title} in ${notification.minutesLeft} min${distancePart}`;
}

/**
 * Icon of the banner of a notification, according to its kind.
 * @param notification the notification to show
 * @returns the name of a Material icon
 */
function notificationIcon(
  notification: NonNullable<ReturnType<typeof useNotificationCenter>["notification"]>
): keyof typeof MaterialIcons.glyphMap {
  if (notification.kind === "proximity") return "notifications-active";
  if (notification.kind === "geofence") {
    return notification.transition === "enter" ? "login" : "logout";
  }
  return notification.late ? "warning" : "event";
}

/**
 * Root layout: checks that the saved user is still valid, mounts the notification center, draws the banner above
 * the navigation stack and redirects to the map when there is a user.
 */
export default function RootLayout() {
  const [checking, setChecking] = useState(true);
  const [hasUser, setHasUser] = useState(false);
  const router = useRouter();
  const { notification, dismiss } = useNotificationCenter();

  useEffect(() => {
    getVerifiedUser()
      .then((user) => setHasUser(user !== null))
      .catch((err) => console.warn("Failed to verify the saved user:", err))
      .finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    if (checking) return;
    if (hasUser) {
      router.replace("/(tabs)/map");
    }
  }, [checking, hasUser]);

  if (checking) return <LoadingView />;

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