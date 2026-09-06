const API_BASE = process.env.EXPO_PUBLIC_API_BASE;

export type POI = {
  id: number;
  name: string;
  category: string;
  address: string | null;
  lat: number;
  lon: number;
  hidden: boolean;
};

export async function getAllPOIs(): Promise<POI[]> {
  const res = await fetch(`${API_BASE}/poi/getall`);
  if (!res.ok) {
    throw new Error(`Request failed: ${res.status}`);
  }
  return res.json();
}
