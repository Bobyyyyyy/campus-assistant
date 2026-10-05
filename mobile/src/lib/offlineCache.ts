import AsyncStorage from "@react-native-async-storage/async-storage";

const PREFIX = "offlineCache:";

/**
 * Abstract function to save data in async-storage
 * @param key cache key for the saved data
 * @param data 
 */
export async function saveCache<T>(key: string, data: T): Promise<void> {
  try {
    await AsyncStorage.setItem(
      PREFIX + key,
      JSON.stringify({ data, savedAt: Date.now() })
    );
  } catch {
    // best-effort only
  }
}

/**
 * 
 * @param key cache key string
 * @returns cache data if saved
 */
export async function loadCache<T>(
  key: string
): Promise<{ data: T; savedAt: number } | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * 
 * @param savedAt time
 * @returns formatted string for cached text
 */
export function formatCachedAt(savedAt: number): string {
  return new Date(savedAt).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
}
