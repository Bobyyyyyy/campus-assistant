import { View, ActivityIndicator, StyleSheet } from "react-native";

/**
 * Full-screen centered spinner, shown while a screen loads its data.
 */
export default function LoadingView() {
  return (
    <View style={styles.centered}>
      <ActivityIndicator size="large" />
    </View>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
});
