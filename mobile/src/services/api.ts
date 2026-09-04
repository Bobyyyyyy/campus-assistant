const API_BASE = process.env.EXPO_PUBLIC_API_BASE;

export type POI = {
  id: number;
  name: string;
  category: string;
  address: string | null;
  lat: number;
  lon: number;
};

export async function getAllPOIs(): Promise<POI[]> {
  const url = `${API_BASE}/poi/getall`;
  console.log("Fetching URL:", url);
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Request failed: ${res.status}`);
  }
  return res.json();
}