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

/**
 * Fetches all the POIs, hidden ones included (GET /poi/getall).
 * @returns list of POIs
 */
export async function getAllPOIs(): Promise<POI[]> {
  const res = await fetch(`${API_BASE}/poi/getall`);

  if (!res.ok) 
    throw new Error(`Request failed: ${res.status}`);

  return res.json();
}

/**
 * Fetches the detail of one POI, opening hours included (GET /poi/{id}).
 * @param id identifier of the POI
 * @returns the POI detail
 */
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

/**
 * Extracts the "detail" field of an error response, or a fallback if the body is not valid JSON.
 * @param res failed http response
 * @param fallback message used when no detail can be read
 * @returns the error message
 */
async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json();
    return typeof data.detail === "string" ? data.detail : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Creates a new POI
 * @param input POI data to save in the db
 * @returns the id of the created POI
 */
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

/**
 * Updates some fields of a POI
 * @param id identifier of the POI to update
 * @param input fields to change
 * @returns the id of the updated POI
 */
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

/**
 * Deletes a POI
 * @param id identifier of the POI to delete
 */
export async function deletePOI(id: number): Promise<void> {
  const res = await fetch(`${API_BASE}/poi/${id}`, { method: "DELETE" });
  
  if (!res.ok) 
    throw new Error(await readErrorMessage(res, `Request failed: ${res.status}`));
}

/**
 * Fetches the POIs of one category
 * @param category category key
 * @returns list of POIs of that category
 */
export async function getPOIsByCategory(category: string): Promise<POI[]> {
  const res = await fetch(`${API_BASE}/poi/by-category?category=${encodeURIComponent(category)}`);
  
  if (!res.ok) 
    throw new Error(`Request failed: ${res.status}`);
  
  return res.json();
}

/**
 * Searches POIs by name, partial matches included.
 * @param name text to look for in the name
 * @returns list of matching POIs
 */
export async function getPOIsByName(name: string): Promise<POI[]> {
  const res = await fetch(`${API_BASE}/poi/by-name?name=${encodeURIComponent(name)}`);
  
  if (!res.ok) 
    throw new Error(`Request failed: ${res.status}`);
  
  return res.json();
}

/**
 * Searches POIs by address. Not used by the UI at the moment.
 * @param address text to look for in the address
 * @returns list of matching POIs
 */
export async function getPOIsByAddress(address: string): Promise<POI[]> {
  const res = await fetch(`${API_BASE}/poi/by-address?address=${encodeURIComponent(address)}`);
  
  if (!res.ok) 
    throw new Error(`Request failed: ${res.status}`);
  
  return res.json();
}

/**
 * Fetches the POIs within 1000 m of a position, ranked by relevance
 * @param lat latitude of the search center
 * @param lon longitude of the search center
 * @param preferredCategory category ranked first, or null for no preference
 * @returns nearby POIs with distance, open_now, is_preferred and reason
 */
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

/**
 * Creates a user
 * @param name display name of the user
 * @param preferredCategory preferred category, null by default
 * @returns the created user profile
 */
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

/**
 * Reads a user profile
 * @param id identifier of the user
 * @returns the user profile
 */
export async function getUser(id: string): Promise<UserProfile> {
  const res = await fetch(`${API_BASE}/users/${id}`);
  
  if (!res.ok) 
    throw new Error(`Request failed: ${res.status}`);
  
  return res.json();
}

/**
 * Changes the preferred category of a user
 * @param id identifier of the user
 * @param preferredCategory new category, or null to clear it
 * @returns the user id and the saved category
 */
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

/**
 * Saves a contextual event in the db
 * @param event event data: user_id, event_type and optional poi_id, reason, lat, lon
 * @returns the id of the saved event
 */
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

/**
 * Fetches aggregate statistics on the events
 * @param filters optional category, start/end date (YYYY-MM-DD) and area (lat, lon, radius in meters)
 * @returns totals, top POIs, counts by category and by reason, daily timeline
 */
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

/**
 * Fetches the coordinates of the geolocated events for the heatmap
 * @param filters optional category, event type, start/end date
 * @returns list of { lat, lon } points
 */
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

/**
 * Fetches the event history of a user, most recent first
 * @param userId identifier of the user
 * @param limit number of max events to return
 * @returns user history
 */
export async function getUserHistory(userId: string, limit = 200): Promise<HistoryEntry[]> {
  const res = await fetch(`${API_BASE}/events/user/${userId}?limit=${limit}`);
  
  if (!res.ok) 
    throw new Error(`Request failed: ${res.status}`);
  
  return res.json();
}

/**
 * Saves or clears the feedback on an event
 * @param eventId identifier of the event
 * @param feedback feedback enum element ("useful", "not_useful", "saved", "ignored"), or null to remove it
 * @returns the event id and the saved feedback
 */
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

/**
 * Adds an event to the agenda of a user
 * @param userId identifier of the user
 * @param input title, room, poi_id, start_time and end_time (ISO strings, nullable except title and start_time)
 * @returns the id of the created agenda event
 */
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

/**
 * Lists the agenda events of a user
 * @param userId identifier of the user
 * @returns agenda events
 */
export async function getCalendarEvents(userId: string): Promise<CalendarEventEntry[]> {
  const res = await fetch(`${API_BASE}/calendar/user/${userId}`);
  
  if (!res.ok) 
    throw new Error(`Request failed: ${res.status}`);
  
  return res.json();
}

/**
 * Fetches the next upcoming agenda event of a user
 * @param userId identifier of the user
 * @returns the next event with the POI coordinates, or null if there is none
 */
export async function getNextCalendarEvent(userId: string): Promise<NextCalendarEvent | null> {
  const res = await fetch(`${API_BASE}/calendar/user/${userId}/next`);
  
  if (!res.ok) 
    throw new Error(`Request failed: ${res.status}`);
  
  return res.json();
}

/**
 * Deletes an agenda event
 * @param id identifier of the agenda event
 */
export async function deleteCalendarEvent(id: number): Promise<void> {
  const res = await fetch(`${API_BASE}/calendar/${id}`, { method: "DELETE" });
  
  if (!res.ok) 
    throw new Error(await readErrorMessage(res, `Request failed: ${res.status}`));
}
