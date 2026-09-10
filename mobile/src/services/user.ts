import AsyncStorage from "@react-native-async-storage/async-storage";
import { createUser } from "./api";

const USER_ID_KEY = "userId";
const USER_NAME_KEY = "userName";
const PREF_CATEGORY_KEY = "preferredCategory";

export async function getSavedUser(): Promise<{ id: string; name: string } | null> {
  const id = await AsyncStorage.getItem(USER_ID_KEY);
  const name = await AsyncStorage.getItem(USER_NAME_KEY);
  if (id === null || name === null) return null;
  return { id, name };
}

export async function registerUser(name: string): Promise<{ id: string; name: string }> {
  const id = await createUser(name);
  await AsyncStorage.setItem(USER_ID_KEY, id);
  await AsyncStorage.setItem(USER_NAME_KEY, name);
  return { id, name };
}

export async function clearUser(): Promise<void> {
  await AsyncStorage.removeItem("userId");
  await AsyncStorage.removeItem("userName");
}

export async function clearAllStorage(): Promise<void> {
  await AsyncStorage.clear();
}

export async function savePreferredCategory(category: string | null): Promise<void> {
  if (category === null) {
    await AsyncStorage.removeItem(PREF_CATEGORY_KEY);
  } else {
    await AsyncStorage.setItem(PREF_CATEGORY_KEY, category);
  }
}

export async function getPreferredCategory(): Promise<string | null> {
  return AsyncStorage.getItem(PREF_CATEGORY_KEY);
}