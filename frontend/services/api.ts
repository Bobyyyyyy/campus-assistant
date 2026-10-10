const API_BASE = process.env.NEXT_PUBLIC_API_BASE;

export type POI = {
  id: number;
  name: string;
  category: string;
  address: string | null;
  lat: number;
  lon: number;
  hidden?: boolean;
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

export async function getAllPOIs(): Promise<POI[]> {
  const res = await fetch(`${API_BASE}/poi/getall`);

  if (!res.ok) 
    throw new Error(`Request failed: ${res.status}`);

  return res.json();
}

export async function getPOI(id: number | string): Promise<POIDetail> {
  const res = await fetch(`${API_BASE}/poi/${id}`);

  if (!res.ok) 
    throw new Error(`Request failed: ${res.status}`);

  return res.json();
}

export type POIInput = {
  name: string;
  category: string;
  address: string | null;
  lat: number;
  lon: number;
  hidden?: boolean;
};

async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json();
    return typeof data.detail === "string" ? data.detail : fallback;
  } catch {
    return fallback;
  }
}

export async function createPOI(input: POIInput): Promise<{ id: number }> {
  const res = await fetch(`${API_BASE}/poi/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  if (!res.ok) 
    throw new Error(await readErrorMessage(res, `Request failed: ${res.status}`));

  return res.json();
}

export async function updatePOI( id: number, input: Partial<POIInput>): Promise<{ id: number }> {
  const res = await fetch(`${API_BASE}/poi/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  if (!res.ok) 
    throw new Error(await readErrorMessage(res, `Request failed: ${res.status}`));
  
  return res.json();
}

export async function deletePOI(id: number): Promise<void> {
  const res = await fetch(`${API_BASE}/poi/${id}`, { method: "DELETE" });
  
  if (!res.ok) 
    throw new Error(await readErrorMessage(res, `Request failed: ${res.status}`));
}

export async function getPOIsByCategory(category: string): Promise<POI[]> {
  const res = await fetch(`${API_BASE}/poi/by-category?category=${encodeURIComponent(category)}`);
  
  if (!res.ok) 
    throw new Error(`Request failed: ${res.status}`);
  
  return res.json();
}

export async function getPOIsByName(name: string): Promise<POI[]> {
  const res = await fetch(`${API_BASE}/poi/by-name?name=${encodeURIComponent(name)}`);
  
  if (!res.ok) 
    throw new Error(`Request failed: ${res.status}`);
  
  return res.json();
}

export async function getPOIsByAddress(address: string): Promise<POI[]> {
  const res = await fetch(`${API_BASE}/poi/by-address?address=${encodeURIComponent(address)}`);
  
  if (!res.ok) 
    throw new Error(`Request failed: ${res.status}`);
  
  return res.json();
}

export async function getNearby( lat: number, lon: number, preferredCategory: string | null ): Promise<NearbyPOI[]> {
  let url = `${API_BASE}/poi/nearby?lat=${lat}&lon=${lon}&radius=1000`;
  
  if (preferredCategory) 
    url += `&preferred_category=${preferredCategory}`;
  
  const res = await fetch(url);
  
  if (!res.ok) 
    throw new Error(`Request failed: ${res.status}`);
  
  return res.json();
}

export type UserProfile = { id: string; name: string; preferred_category: string | null };

export async function createUser( name: string, preferredCategory: string | null = null ): Promise<UserProfile> {
  const res = await fetch(`${API_BASE}/users/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, preferred_category: preferredCategory }),
  });
  
  if (!res.ok) 
    throw new Error(`Request failed: ${res.status}`);
  
  return res.json();
}

export async function getUser(id: string): Promise<UserProfile> {
  const res = await fetch(`${API_BASE}/users/${id}`);
  
  if (!res.ok) 
    throw new Error(`Request failed: ${res.status}`);
  
  return res.json();
}

export async function updateUserPreferredCategory( id: string, preferredCategory: string | null ): Promise<{ id: string; preferred_category: string | null }> {
  const res = await fetch(`${API_BASE}/users/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ preferred_category: preferredCategory }),
  });
  
  if (!res.ok) 
    throw new Error(`Request failed: ${res.status}`);
  
  return res.json();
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
  
  if (!res.ok) 
    throw new Error(`Request failed: ${res.status}`);
  
  return res.json();
}

export type TopPoiStat = { id: number; name: string; category: string; count: number };
export type CategoryCount = { category: string; count: number };
export type ReasonCount = { reason: string; count: number };
export type TimelinePoint = { day: string; count: number };

export type EventStats = {
  total_events: number;
  total_suggestions: number;
  total_selections: number;
  top_pois: TopPoiStat[];
  by_category: CategoryCount[];
  by_reason: ReasonCount[];
  timeline: TimelinePoint[];
};

export type StatsFilters = {
  category?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  lat?: number | null;
  lon?: number | null;
  radius?: number | null;
};

export async function getEventStats(filters: StatsFilters = {}): Promise<EventStats> {
  const params = new URLSearchParams();
  if (filters.category) params.set("category", filters.category);
  if (filters.startDate) params.set("start_date", filters.startDate);
  if (filters.endDate) params.set("end_date", filters.endDate);
  
  if (filters.lat != null && filters.lon != null) {
    params.set("lat", String(filters.lat));
    params.set("lon", String(filters.lon));
    if (filters.radius != null) params.set("radius", String(filters.radius));
  }
  const query = params.toString();
  const res = await fetch(`${API_BASE}/events/stats${query ? `?${query}` : ""}`);
  
  if (!res.ok) 
    throw new Error(`Request failed: ${res.status}`);
 
  return res.json();
}

export type HeatmapFilters = {
  category?: string | null;
  eventType?: EventType | null;
  startDate?: string | null;
  endDate?: string | null;
};

export type HeatmapPoint = { lat: number; lon: number };

export async function getHeatmapPoints(filters: HeatmapFilters = {}): Promise<HeatmapPoint[]> {
  const params = new URLSearchParams();
  if (filters.category) params.set("category", filters.category);
  if (filters.eventType) params.set("event_type", filters.eventType);
  if (filters.startDate) params.set("start_date", filters.startDate);
  if (filters.endDate) params.set("end_date", filters.endDate);
 
  const query = params.toString();
  const res = await fetch(`${API_BASE}/events/heatmap${query ? `?${query}` : ""}`);
 
  if (!res.ok) 
    throw new Error(`Request failed: ${res.status}`);
 
  return res.json();
}

export type Feedback = "useful" | "not_useful";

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
  
  if (!res.ok) 
    throw new Error(`Request failed: ${res.status}`);
  
  return res.json();
}

export async function setEventFeedback( eventId: number, feedback: Feedback | null ): Promise<{ id: number; feedback: Feedback | null }> {
  const res = await fetch(`${API_BASE}/events/${eventId}/feedback`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ feedback }),
  });
  
  if (!res.ok) 
    throw new Error(`Request failed: ${res.status}`);
  
  return res.json();
}

export type CalendarEventInput = {
  title: string;
  room: string | null;
  poi_id: number | null;
  start_time: string;
  end_time: string | null;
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

export async function createCalendarEvent( userId: string, input: CalendarEventInput ): Promise<{ id: number }> {
  const res = await fetch(`${API_BASE}/calendar/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ user_id: userId, ...input }),
  });
  
  if (!res.ok) 
    throw new Error(await readErrorMessage(res, `Request failed: ${res.status}`));
  
  return res.json();
}

export async function getCalendarEvents(userId: string): Promise<CalendarEventEntry[]> {
  const res = await fetch(`${API_BASE}/calendar/user/${userId}`);
  
  if (!res.ok) 
    throw new Error(`Request failed: ${res.status}`);
  
  return res.json();
}

export async function getNextCalendarEvent(userId: string): Promise<NextCalendarEvent | null> {
  const res = await fetch(`${API_BASE}/calendar/user/${userId}/next`);
  
  if (!res.ok) 
    throw new Error(`Request failed: ${res.status}`);
  
  return res.json();
}

export async function deleteCalendarEvent(id: number): Promise<void> {
  const res = await fetch(`${API_BASE}/calendar/${id}`, { method: "DELETE" });
  
  if (!res.ok) 
    throw new Error(await readErrorMessage(res, `Request failed: ${res.status}`));
}
