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
 * Fetches the POIs within a radius of a position, or inside a geofence, ranked by relevance
 * @param lat latitude of the search center (ignored with a geofence)
 * @param lon longitude of the search center (ignored with a geofence)
 * @param preferredCategory category ranked first, or null for no preference
 * @param radius search radius in meters, 1000 by default (ignored with a geofence)
 * @param geofenceId id of a geofence: the POIs inside it are returned, with the distance from its center
 * @returns nearby POIs with distance, open_now, is_preferred and reason
 */
export async function getNearby(
  lat: number,
  lon: number,
  preferredCategory: string | null,
  radius = 1000,
  geofenceId: number | null = null
): Promise<NearbyPOI[]> {
  let url =
    geofenceId != null
      ? `${API_BASE}/poi/nearby?geofence_id=${geofenceId}`
      : `${API_BASE}/poi/nearby?lat=${lat}&lon=${lon}&radius=${radius}`;
  
  if (preferredCategory) 
    url += `&preferred_category=${preferredCategory}`;
  
  const res = await fetch(url);
  
  if (!res.ok) 
    throw new Error(`Request failed: ${res.status}`);
  
  return res.json();
}

export type EventType = "suggestion_shown" | "poi_selected" | "notification_sent";
export type Feedback = "useful" | "not_useful" | "saved" | "ignored";

export type TopPoiStat = { id: number; name: string; category: string; count: number };
export type CategoryCount = { category: string; count: number };
export type ReasonCount = { reason: string; count: number };
export type TimelinePoint = { day: string; count: number };
export type HourCategoryCount = { hour: number; category: string; count: number };
export type FeedbackCount = { feedback: Feedback; category: string; count: number };

export type AreaComparison = { inside: number; outside: number };

export type EventStats = {
  total_events: number;
  total_suggestions: number;
  total_selections: number;
  area_comparison: AreaComparison | null;
  top_pois: TopPoiStat[];
  by_category: CategoryCount[];
  by_reason: ReasonCount[];
  timeline: TimelinePoint[];
  by_hour: HourCategoryCount[];
  by_feedback: FeedbackCount[];
};

export type StatsFilters = {
  category?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  lat?: number | null;
  lon?: number | null;
  radius?: number | null;
  geofenceId?: number | null;
};

/**
 * Fetches aggregate statistics on the events
 * @param filters optional category, start/end date (YYYY-MM-DD) and area: a circle (lat, lon, radius in meters) or a geofence
 * @returns totals, events inside and outside the area, top POIs, counts by category and by reason, daily timeline,
 * counts by hour and by feedback
 */
export async function getEventStats(filters: StatsFilters = {}): Promise<EventStats> {
  const params = new URLSearchParams();
  if (filters.category) params.set("category", filters.category);
  if (filters.startDate) params.set("start_date", filters.startDate);
  if (filters.endDate) params.set("end_date", filters.endDate);
  
  if (filters.geofenceId != null) {
    params.set("geofence_id", String(filters.geofenceId));
  } else if (filters.lat != null && filters.lon != null) {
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

export type EventFilters = {
  eventType?: EventType | null;
  category?: string | null;
  reason?: string | null;
  feedback?: Feedback | null;
  startDate?: string | null;
  endDate?: string | null;
  limit?: number;
  offset?: number;
};

export type EventLogEntry = {
  id: number;
  timestamp: string;
  event_type: EventType;
  reason: string | null;
  feedback: Feedback | null;
  lat: number | null;
  lon: number | null;
  user_id: string;
  user_name: string | null;
  poi_id: number | null;
  poi_name: string | null;
  poi_category: string | null;
};

export type EventLogPage = { total: number; items: EventLogEntry[] };

/**
 * Fetches a page of the log of the contextual events of all users, most recent first
 * @param filters optional event type, category, reason, feedback, start/end date (YYYY-MM-DD), page size and offset
 * @returns the total number of matching events and the requested page
 */
export async function getEvents(filters: EventFilters = {}): Promise<EventLogPage> {
  const params = new URLSearchParams();
  if (filters.eventType) params.set("event_type", filters.eventType);
  if (filters.category) params.set("category", filters.category);
  if (filters.reason) params.set("reason", filters.reason);
  if (filters.feedback) params.set("feedback", filters.feedback);
  if (filters.startDate) params.set("start_date", filters.startDate);
  if (filters.endDate) params.set("end_date", filters.endDate);
  if (filters.limit != null) params.set("limit", String(filters.limit));
  if (filters.offset != null) params.set("offset", String(filters.offset));
  const query = params.toString();
  const res = await fetch(`${API_BASE}/events/${query ? `?${query}` : ""}`);

  if (!res.ok)
    throw new Error(`Request failed: ${res.status}`);

  return res.json();
}

export type EventCluster = {
  count: number;
  lat: number;
  lon: number;
  radius_m: number;
  nearest_poi: string | null;
};

export type ClusterResult = {
  eps: number;
  min_points: number;
  total: number;
  noise: number;
  clusters: EventCluster[];
};

export type ClusterFilters = HeatmapFilters & {
  eps?: number;
  minPoints?: number;
};

/**
 * Fetches the dense areas of the geolocated events, found with DBSCAN
 * @param filters optional category, event type, start/end date, eps (meters) and minimum number of events per area
 * @returns the clusters (center, size, radius, closest POI) and the number of events that belong to no cluster
 */
export async function getEventClusters(filters: ClusterFilters = {}): Promise<ClusterResult> {
  const params = new URLSearchParams();
  if (filters.category) params.set("category", filters.category);
  if (filters.eventType) params.set("event_type", filters.eventType);
  if (filters.startDate) params.set("start_date", filters.startDate);
  if (filters.endDate) params.set("end_date", filters.endDate);
  if (filters.eps != null) params.set("eps", String(filters.eps));
  if (filters.minPoints != null) params.set("min_points", String(filters.minPoints));
  const query = params.toString();
  const res = await fetch(`${API_BASE}/events/clusters${query ? `?${query}` : ""}`);

  if (!res.ok)
    throw new Error(`Request failed: ${res.status}`);

  return res.json();
}

export type Geofence = {
  id: number;
  user_id: string;
  user_name: string | null;
  name: string;
  poi_id: number | null;
  shape: "circle" | "polygon";
  center_lat: number | null;
  center_lon: number | null;
  radius_m: number | null;
  points: [number, number][] | null;
};

/**
 * Fetches the geofences defined from the app by all the users, with the name of the owner
 * @returns the list of geofences (circles with center and radius, polygons with their [lat, lon] points)
 */
export async function getGeofences(): Promise<Geofence[]> {
  const res = await fetch(`${API_BASE}/geofences/getall`);

  if (!res.ok)
    throw new Error(`Request failed: ${res.status}`);

  return res.json();
}
