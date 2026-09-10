import { useEffect, useState } from "react";
import { View, ActivityIndicator } from "react-native";
import { Stack, useRouter, useSegments } from "expo-router";
import { getSavedUser } from "../src/services/user";

export default function RootLayout() {
  const [checking, setChecking] = useState(true);
  const [hasUser, setHasUser] = useState(false);
  const router = useRouter();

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
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="poi-detail" />
      <Stack.Screen name="nearby" />
      <Stack.Screen name="add-event" />
      

      
    </Stack>
  );
}