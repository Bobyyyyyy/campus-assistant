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

export type Hours = {
  [day: string]: [string, string][]; 
};

export type POIDetail = {
  id: number;
  name: string;
  category: string;
  address: string | null;
  hours: Hours | null;
  lat: number;
  lon: number;
};

export async function getPOI(id: string): Promise<POIDetail> {
  const res = await fetch(`${API_BASE}/poi/${id}`);
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json();
}

export async function getAllPOIs(): Promise<POI[]> {
  const res = await fetch(`${API_BASE}/poi/getall`);
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json();
}
export async function createUser(name: string): Promise<string> {
  const res = await fetch(`${API_BASE}/users/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  const data = await res.json();
  return data.id;
}