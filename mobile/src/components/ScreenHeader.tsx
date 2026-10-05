import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { useRouter } from "expo-router";

type Props = {
  title?: string;
  hint?: string;
  backLabel?: string;
  onBack?: () => void;
};

/**
 * Header shared by the stack screens: a back button, plus an optional title
 * and hint below it.
 * @param title screen title, if any
 * @param hint short explanation shown under the title
 * @param backLabel text of the back button
 * @param onBack custom back action, defaults to going back in the navigation stack
 */
export default function ScreenHeader({ title, hint, backLabel = "‹ Back", onBack }: Props) {
  const router = useRouter();

  return (
    <View>
      <TouchableOpacity onPress={onBack ?? (() => router.back())} style={styles.back}>
        <Text style={styles.backText}>{backLabel}</Text>
      </TouchableOpacity>
      {title && <Text style={styles.title}>{title}</Text>}
      {hint && <Text style={styles.hint}>{hint}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  back: { marginBottom: 12 },
  backText: { color: "#0077cc", fontSize: 16 },
  title: { fontSize: 24, fontWeight: "bold", marginBottom: 6 },
  hint: { fontSize: 13, color: "#777", marginBottom: 16 },
});
