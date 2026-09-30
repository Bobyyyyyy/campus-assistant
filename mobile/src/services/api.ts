const API_BASE = process.env.EXPO_PUBLIC_API_BASE;

export type POI = {
  id: number;
  name: string;
  category: string;
  address: string | null;
  lat: number;
  lon: number;
  hidden: boolean;
  hours?: Hours | null;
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

export type NearbyPOI = POI & {
  distance_m: number;
  open_now: boolean;
  is_preferred: boolean;
  reason: string;
};

export type CalendarEventEntry = {
  id: number;
  title: string;
  room: string | null;
  poi_id: number | null;
  poi_name: string | null;
  poi_category: string | null;
  start_time: string;
  end_time: string | null;
};

export type NextCalendarEvent = CalendarEventEntry & {
  lat: number | null;
  lon: number | null;
};

export type GeofenceShape = "circle" | "polygon";

export type Geofence = {
  id: number;
  name: string;
  poi_id: number | null;
  shape: GeofenceShape;
  center_lat: number | null;
  center_lon: number | null;
  radius_m: number | null;
  points: [number, number][] | null; // polygon only: [lat, lon][]
};

export type GeofenceInput = {
  name: string;
  poi_id?: number | null;
  shape: GeofenceShape;
  center_lat?: number | null;
  center_lon?: number | null;
  radius_m?: number | null;
  points?: [number, number][] | null;
};

export async function getAllGeofences(): Promise<Geofence[]> {
  const res = await fetch(`${API_BASE}/geofences/getall`);
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json();
}

export async function createGeofence(input: GeofenceInput): Promise<Geofence> {
  const res = await fetch(`${API_BASE}/geofences/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json();
}

export async function deleteGeofence(id: number): Promise<void> {
  const res = await fetch(`${API_BASE}/geofences/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
}

export type EventType = "suggestion_shown" | "poi_selected" | "notification_sent";

export type ContextEvent = {
  user_id: string;
  event_type: EventType;
  poi_id?: number | null;
  reason?: string | null;
  lat?: number | null;
  lon?: number | null;
};

export async function postEvent(event: ContextEvent): Promise<{ id: number }> {
  const res = await fetch(`${API_BASE}/events/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(event),
  });
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json();
}

export type Feedback = "useful" | "not_useful" | "saved" | "ignored";

export type HistoryEntry = {
  id: number;
  event_type: EventType;
  poi_id: number | null;
  poi_name: string | null;
  poi_category: string | null;
  reason: string | null;
  lat: number | null;
  lon: number | null;
  feedback: Feedback | null;
  timestamp: string;
};

export async function getUserHistory(userId: string, limit = 200): Promise<HistoryEntry[]> {
  const res = await fetch(`${API_BASE}/events/user/${userId}?limit=${limit}`);
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json();
}

export async function setEventFeedback(
  eventId: number,
  feedback: Feedback | null
): Promise<{ id: number; feedback: Feedback | null }> {
  const res = await fetch(`${API_BASE}/events/${eventId}/feedback`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ feedback }),
  });
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json();
}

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

export async function updatePreferredCategory(userId: string, category: string | null): Promise<void> {
  const res = await fetch(`${API_BASE}/users/${userId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ preferred_category: category }),
  });
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
}


export async function getNearby(
  lat: number, lon: number, preferredCategory: string | null
): Promise<NearbyPOI[]> {
  let url = `${API_BASE}/poi/nearby?lat=${lat}&lon=${lon}&radius=1000`;
  if (preferredCategory) url += `&preferred_category=${preferredCategory}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json();
}


export async function getCalendarEvents(userId: string): Promise<CalendarEventEntry[]> {
  const res = await fetch(`${API_BASE}/calendar/user/${userId}`);
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json();
}

export async function getNextCalendarEvent(userId: string): Promise<NextCalendarEvent | null> {
  const res = await fetch(`${API_BASE}/calendar/user/${userId}/next`);
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json();
}

export async function createCalendarEvent(event: {
  user_id: string;
  title: string;
  room: string | null;
  poi_id: number | null;
  start_time: string;
  end_time: string | null;
}): Promise<{ id: number }> {
  const res = await fetch(`${API_BASE}/calendar/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(event),
  });
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json();
}

export async function deleteCalendarEvent(id: number): Promise<void> {
  const res = await fetch(`${API_BASE}/calendar/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
}

export async function getPOIsByName(name: string): Promise<POI[]> {
  const res = await fetch(`${API_BASE}/poi/by-name?name=${encodeURIComponent(name)}`);
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json();
}