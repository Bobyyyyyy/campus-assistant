import AsyncStorage from "@react-native-async-storage/async-storage";
import { createUser, postEvent, userExists, type EventType } from "./api";

const USER_ID_KEY = "userId";
const USER_NAME_KEY = "userName";
const PREF_CATEGORY_KEY = "preferredCategory";

/**
 * 
 * @returns an user name and ID if saved in AsyncStorage
 */
export async function getSavedUser(): Promise<{ id: string; name: string } | null> {
  const id = await AsyncStorage.getItem(USER_ID_KEY);
  const name = await AsyncStorage.getItem(USER_NAME_KEY);
  if (id === null || name === null) return null;
  return { id, name };
}


/**
 * Returns the saved user after checking that the server still knows it. If the server answers that the user does
 * not exist (e.g. the database was recreated), the local data is deleted so that the app asks to register again.
 * If the server cannot be reached the saved user is kept, to let the app work offline.
 * @returns the user name and ID, or null if there is no valid user
 */
export async function getVerifiedUser(): Promise<{ id: string; name: string } | null> {
  const user = await getSavedUser();
  if (!user) return null;

  try {
    if (!(await userExists(user.id))) {
      await clearAllLocalData();
      return null;
    }
  } catch {
    // offline or server error: keep the saved user
  }
  return user;
}

/**
 * 
 * @param name name of the user you want to register
 * @returns the id and the name of the registered user
 */
export async function registerUser(name: string): Promise<{ id: string; name: string }> {
  const id = await createUser(name);
  await AsyncStorage.setItem(USER_ID_KEY, id);
  await AsyncStorage.setItem(USER_NAME_KEY, name);
  return { id, name };
}


/**
 * Deletes everything the app keeps on the device: the user, the preferences, the location settings
 * and the offline cache (PoIs and geofences), so that the next user starts from scratch.
 */
export async function clearAllLocalData(): Promise<void> {
  await AsyncStorage.clear();
}

/**
 * 
 * @param category PoI category to set as favorite 
 */
export async function savePreferredCategory(category: string | null): Promise<void> {
  if (category === null) {
    await AsyncStorage.removeItem(PREF_CATEGORY_KEY);
  } else {
    await AsyncStorage.setItem(PREF_CATEGORY_KEY, category);
  }
}


/**
 * 
 * @returns PoI category set as favorite
 */
export async function getPreferredCategory(): Promise<string | null> {
  return AsyncStorage.getItem(PREF_CATEGORY_KEY);
}

type LogEventInput = {
  eventType: EventType;
  poiId?: number | null;
  reason?: string | null;
  lat?: number | null;
  lon?: number | null;
};


/**
 * 
 * @param input event to log in the DB
 * fire-and-forget so the UI never gets blocked
 */
export function logEvent(input: LogEventInput): void {
  getSavedUser()
    .then((user) => {
      if (!user) return;
      return postEvent({
        user_id: user.id,
        event_type: input.eventType,
        poi_id: input.poiId ?? null,
        reason: input.reason ?? null,
        lat: input.lat ?? null,
        lon: input.lon ?? null,
      });
    })
    .catch((err) => console.warn("Failed to log event:", err));
} 